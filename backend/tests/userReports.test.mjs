import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import express from "express";
import mongoose from "mongoose";
import jwt from "jsonwebtoken";

test("user reports, moderation and analytics", { skip: !process.env.TEST_MONGO_URI }, async () => {
  process.env.JWT_SECRET = "isolated-report-test-secret";
  process.env.EMAIL_FROM = ""; // Never send real email in tests.
  const [{ default: User }, { default: Profile }, { default: Notification }, { default: routes }] = await Promise.all([
    import("../models/User.ts"), import("../models/alumniprofile.ts"), import("../models/Notification.ts"),
    import("../routes/index.routes.ts"),
  ]);
  const dbName = "user_reports_test_" + randomUUID().replaceAll("-", "");
  let server;
  try {
    await mongoose.connect(process.env.TEST_MONGO_URI, { dbName });
    const [admin, student, alumni] = await User.create([
      { email: "admin@example.test", password: "test", role: "ADMIN", status: "APPROVED" },
      { email: "student@example.test", password: "test", role: "STUDENT", status: "APPROVED" },
      { email: "alumni@example.test", password: "test", role: "ALUMNI", status: "PENDING" },
    ]);
    await Profile.create({ email: alumni.email, department: "CSE", batch: "2022" });
    const token = u => jwt.sign({ id: u._id.toString() }, process.env.JWT_SECRET);
    const app = express();
    app.use(express.json());
    app.use("/api", routes);
    server = await new Promise(resolve => { const s = app.listen(0, "127.0.0.1", () => resolve(s)); });
    const base = `http://127.0.0.1:${server.address().port}`;
    const call = async (path, user, method = "GET", body) => {
      const res = await fetch(base + "/api" + path, { method, headers: {
        ...(user ? { Authorization: "Bearer " + token(user) } : {}),
        ...(body ? { "Content-Type": "application/json" } : {}),
      }, ...(body ? { body: JSON.stringify(body) } : {}) });
      return { status: res.status, data: await res.json() };
    };
    const payload = { targetId: alumni._id.toString(), reason: "Harassment", description: "Test incident" };
    assert.equal((await call("/user-reports", null, "POST", payload)).status, 401);
    assert.equal((await call("/user-reports", student, "POST", { ...payload, targetId: student._id.toString() })).status, 400);
    assert.equal((await call("/user-reports", student, "POST", { ...payload, reason: "Invalid" })).status, 400);
    const submitted = await call("/user-reports", student, "POST", payload);
    assert.equal(submitted.status, 201);
    assert.equal((await call("/hod/user-reports", student)).status, 403);
    const queue = await call("/hod/user-reports", admin);
    assert.equal(queue.status, 200);
    assert.equal(queue.data.reports[0].reporter.email, student.email);
    const warn = await call("/hod/user-reports/" + submitted.data.reportId, admin, "PATCH", { action: "WARNED", message: "Please follow the rules." });
    assert.equal(warn.status, 200);
    assert.equal(warn.data.emailStatus, "NOT_APPLICABLE");
    const notification = await Notification.findOne({ recipient: alumni._id }).lean();
    assert.equal(notification.description, "Please follow the rules.");
    assert.equal(notification.sender, null);
    assert.equal((await call("/hod/user-reports/" + submitted.data.reportId, admin, "PATCH", { action: "DISMISSED" })).status, 409);
    const second = await call("/user-reports", student, "POST", payload);
    assert.equal((await call("/hod/user-reports/" + second.data.reportId, admin, "PATCH", { action: "SUSPENDED" })).status, 200);
    assert.equal((await call("/user-reports", alumni, "POST", { ...payload, targetId: student._id.toString() })).status, 403);
    assert.equal((await call("/general/profile", alumni)).status, 403);
    assert.equal((await call("/hod/user-reports/" + second.data.reportId, admin, "PATCH", { action: "RESTORED" })).status, 200);
    assert.equal((await call("/user-reports", alumni, "POST", { ...payload, targetId: student._id.toString() })).status, 201);
    const analytics = await call("/hod/user-report-analytics", admin);
    assert.equal(analytics.status, 200);
    assert.equal(analytics.data.analytics.roles.reduce((n, r) => n + r.total, 0), 2);
    assert.equal(analytics.data.analytics.departments.find(r => r.label === "CSE").total, 1);
    assert.equal(analytics.data.analytics.registrations.reduce((n, r) => n + r.total, 0), 2);
    const filtered = await call("/hod/user-report-analytics?role=ALUMNI&department=CSE", admin);
    assert.equal(filtered.data.analytics.roles[0].total, 1);
    assert.equal((await call("/hod/user-report-analytics?from=invalid", admin)).status, 400);
    assert.equal((await call("/hod/user-report-analytics", student)).status, 403);
    const template = await fetch(base + "/api/hod/users/import/template", { headers: { Authorization: "Bearer " + token(admin) } });
    assert.equal(template.status, 200);
    const ExcelJS = (await import("exceljs")).default;
    const book = new ExcelJS.Workbook();
    const sheet = book.addWorksheet("Students");
    sheet.addRow(["name", "email", "department", "batch", "programme", "password"]);
    sheet.addRow(["New Student", "new@example.test", "IT", "2025", "", "Password123"]);
    sheet.addRow(["Bad Student", "bad-email", "", "", "", "short"]);
    const buffer = await book.xlsx.writeBuffer();
    const upload = async commit => {
      const form = new FormData();
      form.append("file", new Blob([buffer]), "students.xlsx");
      const response = await fetch(base + "/api/hod/users/import?commit=" + commit, {
        method: "POST", headers: { Authorization: "Bearer " + token(admin) }, body: form
      });
      assert.equal(response.status, 200);
      return response.json();
    };
    const preview = await upload(false);
    assert.equal(preview.rows[0].errors.length, 0);
    assert.ok(preview.rows[1].errors.length > 0);
    assert.equal(await User.countDocuments({ email: "new@example.test" }), 0);
    const imported = await upload(true);
    assert.equal(imported.inserted, 1);
    assert.equal(await User.countDocuments({ email: "new@example.test" }), 1);
    const search = await call("/search?q=New%20Student", admin);
    assert.equal(search.status, 200);
    assert.equal(search.data.members[0].email, "new@example.test");

  } finally {
    if (server) await new Promise(resolve => server.close(resolve));
    if (mongoose.connection.readyState === 1) await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
});
