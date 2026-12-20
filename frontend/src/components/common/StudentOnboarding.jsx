import { useEffect, useState } from "react";
import api from "../../api/api";
import styles from "./StudentOnboarding.module.css";

const fields = [
  ["dateOfBirth", "Date of birth", "date"], ["gender", "Gender", "text"],
  ["address", "Street address", "text"], ["city", "City", "text"],
  ["state", "State", "text"], ["country", "Country", "text"], ["pincode", "Postal code", "text"],
  ["currentPassword", "Current password", "password"], ["newPassword", "New password", "password"],
];

export default function StudentOnboarding() {
  const [required, setRequired] = useState(false);
  const [form, setForm] = useState({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    api.get("/general/student-onboarding").then(({ data }) => {
      if (active) { setRequired(data.required); setForm(data.profile || {}); }
    }).catch(() => {});
    return () => { active = false; };
  }, []);
  if (!required) return null;
  const submit = async e => {
    e.preventDefault(); setBusy(true); setError("");
    try { await api.post("/general/student-onboarding", form); setRequired(false); setForm({}); }
    catch (err) { setError(err.response?.data?.message || "Could not save your details."); }
    finally { setBusy(false); }
  };
  return <div className={styles.overlay}>
    <section role="dialog" aria-modal="true" aria-labelledby="onboarding-title" className={styles.card}>
      <h2 id="onboarding-title">Complete your student profile</h2>
      <p>Add your remaining details and replace your initial password to continue.</p>
      <form onSubmit={submit}>
        <div className={styles.fields}>{fields.map(([key, label, type]) => <label key={key}>{label}
          <input required type={type} maxLength={type === "password" ? 72 : 300}
            autoComplete={key === "currentPassword" ? "current-password" : key === "newPassword" ? "new-password" : undefined}
            value={form[key] || ""} onChange={e => setForm(v => ({ ...v, [key]: e.target.value }))}/>
        </label>)}</div>
        {error && <p role="alert">{error}</p>}
        <button disabled={busy}>{busy ? "Saving…" : "Save and continue"}</button>
      </form>
    </section>
  </div>;
}
