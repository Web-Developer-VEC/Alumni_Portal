import type { Request, Response } from "express";
import ExcelJS from "exceljs";
import bcrypt from "bcryptjs";
import User from "../../models/User.js";
import Profile from "../../models/alumniprofile.js";
import { PutObjectCommand } from "@aws-sdk/client-s3";
import { s3Client } from "../../config/aws.js";
import { validAcademicPair, validBatch, normalizeAcademicPair } from "../../utils/academicCatalog.js";

const columns = ["fullName", "email", "registerNumber", "programme", "department", "batch", "mobileNumber", "password"] as const;
type Row = Record<typeof columns[number], string>;

export const downloadUserTemplate = async (_req: Request, res: Response) => {
  const book = new ExcelJS.Workbook();
  const sheet = book.addWorksheet("Students");
  sheet.columns = columns.map(key => ({ header: key, key, width: key === "email" ? 32 : 20 }));
  sheet.getRow(1).font = { bold: true };
  sheet.addRow({ fullName: "Example Student", email: "student@example.com", registerNumber: "123456789", programme: "B.Tech.", department: "Artificial Intelligence and Data Science", batch: "2024 - 2028", mobileNumber: "+91 9876543210", password: "ReplaceThis123" });
  sheet.getColumn("registerNumber").numFmt = "@";
  sheet.getColumn("mobileNumber").numFmt = "@";
  const buffer = await book.xlsx.writeBuffer();
  if (process.env.AWS_BUCKET_NAME) {
    try {
      await s3Client.send(new PutObjectCommand({ Bucket: process.env.AWS_BUCKET_NAME,
        Key: "templates/student-import-template.xlsx", Body: Buffer.from(buffer),
        ContentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", ServerSideEncryption: "AES256" }));
    } catch (error) { console.error("Could not save student template to S3:", error); }
  }
  res.type("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  res.attachment("student-import-template.xlsx").send(Buffer.from(buffer));
};

export const importStudents = async (req: Request, res: Response): Promise<void> => {
  if (!req.file?.buffer) { res.status(400).json({ message: "Upload an XLSX template" }); return; }
  const book = new ExcelJS.Workbook();
  try { await book.xlsx.load(req.file.buffer as any); }
  catch { res.status(400).json({ message: "Invalid XLSX file" }); return; }
  const sheet = book.getWorksheet("Students") || book.worksheets[0];
  if (!sheet || sheet.rowCount > 2001) { res.status(400).json({ message: "Use a sheet with at most 2,000 students" }); return; }
  const headers = Array.from({ length: sheet.columnCount }, (_, i) => sheet.getRow(1).getCell(i + 1).text.trim().toLowerCase());
  const legacy = ["name", "email", "department", "batch", "programme", "password"];
  const expected = headers.join(",") === legacy.join(",") ? legacy : columns.map(c => c.toLowerCase());
  if (headers.join(",") !== expected.join(",")) { res.status(400).json({ message: "Use the provided template columns in order" }); return; }
  let overrides: Record<string, Partial<Row>> = {};
  try {
    if (req.body?.overrides) {
      const parsed = JSON.parse(req.body.overrides);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error();
      overrides = parsed;
    }
  } catch { res.status(400).json({ message: "Invalid row edits" }); return; }
  const rows: { row: number; data: Row; errors: string[] }[] = [];
  sheet.eachRow((row, n) => {
    if (n === 1) return;
    const data = Object.fromEntries(columns.map(key => [key, ""])) as Row;
    expected.forEach((key, i) => {
      const canonical = key === "name" ? "fullName" : columns.find(c => c.toLowerCase() === key);
      if (canonical) data[canonical] = row.getCell(i + 1).text.trim();
    });
    const edit = overrides[String(n)];
    if (edit && typeof edit === "object") {
      for (const key of columns) {
        if (typeof edit[key] === "string") data[key] = edit[key]!.trim();
      }
    }
    if (Object.values(data).every(v => !v)) return;
    data.email = data.email.toLowerCase();
    const pair = normalizeAcademicPair(data.programme, data.department);
    if (pair) Object.assign(data, pair);
    const errors: string[] = [];
    if (!data.fullName) errors.push("Name is required");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) errors.push("Invalid email");
    if (!data.department) errors.push("Department is required");
    if (!data.batch) errors.push("Batch is required");
    if (!data.programme) errors.push("Programme is required");
    if (!validAcademicPair(data.programme, data.department)) errors.push("Choose a valid programme and branch");
    if (!validBatch(data.batch)) errors.push("Batch must be YYYY - YYYY with end after start");
    if (expected !== legacy && !data.registerNumber) errors.push("Register number is required");
    if (expected !== legacy && (!/^\+?[\d\s()-]{8,20}$/.test(data.mobileNumber) ||
        data.mobileNumber.replace(/\D/g, "").length < 8 || data.mobileNumber.replace(/\D/g, "").length > 15)) errors.push("Invalid mobile number");
    if (data.password.length < 8 || Buffer.byteLength(data.password) > 72) errors.push("Password must be 8–72 bytes");
    if (expected.some((key, i) => {
      const canonical = key === "name" ? "fullName" : columns.find(c => c.toLowerCase() === key);
      return (!canonical || typeof edit?.[canonical] !== "string") && row.getCell(i + 1).value !== null && typeof row.getCell(i + 1).value === "object";
    })) errors.push("Use plain text cells");
    rows.push({ row: n, data, errors });
  });
  if (!rows.length) { res.status(400).json({ message: "No student rows found" }); return; }
  const counts = new Map<string, number>();
  rows.forEach(r => counts.set(r.data.email, (counts.get(r.data.email) || 0) + 1));
  const existing = await User.find({ email: { $in: [...counts.keys()] } }).select("email").lean();
  const emails = new Set(existing.map(u => u.email.toLowerCase()));
  const registers = new Map<string, number>();
  rows.forEach(r => { if (r.data.registerNumber) registers.set(r.data.registerNumber, (registers.get(r.data.registerNumber) || 0) + 1); });
  const profiles = await Profile.find({ registerNumber: { $in: [...registers.keys()] } }).select("registerNumber").lean();
  const existingRegisters = new Set(profiles.map(p => p.registerNumber));
  rows.forEach(r => {
    if (counts.get(r.data.email)! > 1) r.errors.push("Duplicate email in file");
    if (emails.has(r.data.email)) r.errors.push("Account already exists");
    if (r.data.registerNumber && (registers.get(r.data.registerNumber) || 0) > 1) r.errors.push("Duplicate register number in file");
    if (r.data.registerNumber && existingRegisters.has(r.data.registerNumber)) r.errors.push("Register number already exists");
  });
  let inserted = 0;
  if (req.query.commit === "true") {
    for (const r of rows.filter(r => !r.errors.length)) {
      try {
        const password = await bcrypt.hash(r.data.password, 12);
        const user = await User.create({ name: r.data.fullName, displayName: r.data.fullName, email: r.data.email, password, role: "STUDENT", status: "APPROVED", isActive: true, needsStudentOnboarding: true });
        try {
          await Profile.updateOne({ email: r.data.email }, { $set: { fullName: r.data.fullName, department: r.data.department, batch: r.data.batch, programme: r.data.programme, registerNumber: r.data.registerNumber, mobileNumber: r.data.mobileNumber } }, { upsert: true });
        } catch (error) {
          await User.deleteOne({ _id: user._id });
          throw error;
        }
        inserted++;
      } catch { r.errors.push("Insert failed; check account and profile before retrying"); }
    }
  }
  res.json({ rows: rows.map(({ row, data, errors }) => ({ row, name: data.fullName, email: data.email, department: data.department, batch: data.batch, programme: data.programme, registerNumber: data.registerNumber, mobileNumber: data.mobileNumber, errors })), inserted });
};
