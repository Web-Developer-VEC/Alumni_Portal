import { useState } from "react";
import { toast } from "react-toastify";
import api from "../../api/api";
import styles from "./UserReports.module.css";
import AcademicFields from "./AcademicFields";
import { ReportDialog } from "./ReportUserButton";

export default function UserImport({ onBack, onImported }) {
  const [file, setFile] = useState(null);
  const [rows, setRows] = useState([]);
  const [busy, setBusy] = useState(false);
  const [finished, setFinished] = useState(false);
  const [edits, setEdits] = useState({});
  const [editing, setEditing] = useState(null);
  const template = async () => {
    try {
      const res = await api.get("/hod/users/import/template", { responseType: "blob" });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement("a"); a.href = url; a.download = "student-import-template.xlsx"; a.click(); URL.revokeObjectURL(url);
    } catch { toast.error("Could not download template"); }
  };
  const upload = async (commit, changes = edits) => {
    if (!file) return;
    setBusy(true);
    try {
      const form = new FormData(); form.append("file", file); form.append("overrides", JSON.stringify(changes));
      const { data } = await api.post("/hod/users/import", form, { params: { commit: String(commit) } });
      setRows(data.rows || []);
      setEdits(changes);
      if (commit) { setFinished(true); toast.success(`Imported ${data.inserted} students`); onImported(); }
      return true;
    } catch (err) { toast.error(err.response?.data?.message || "Import failed"); return false; }
    finally { setBusy(false); }
  };
  const valid = rows.filter(r => !r.errors.length).length;
  return <section className={styles.panel}>
    <div className={styles.heading}><h2>Import students</h2><button className={styles.secondary} onClick={onBack}>Back to users</button></div>
    <p className={styles.muted}>Download the XLSX template, replace the example row, and upload up to 2,000 students. Each row needs an initial password of 8–72 bytes.</p>
    <div className={styles.filters}>
      <button className={styles.secondary} onClick={template}>Download template</button>
      <input type="file" accept=".xlsx" disabled={busy} onChange={e => { setFile(e.target.files?.[0] || null); setRows([]); setEdits({}); setEditing(null); setFinished(false); }}/>
      <button className={styles.primary} disabled={!file || busy} onClick={() => upload(false)}>Validate file</button>
    </div>
    {rows.length > 0 && <>
      <p className={styles.muted}>{rows.length} rows · {valid} valid · {rows.length - valid} with errors</p>
      <div style={{overflowX:"auto"}}><table style={{width:"100%",textAlign:"left",fontSize:12,borderCollapse:"collapse"}}>
        <thead><tr>{["Row","Name","Email","Register number","Mobile","Department","Batch","Programme","Validation","Action"].map(h => <th key={h} style={{padding:8}}>{h}</th>)}</tr></thead>
        <tbody>{rows.map(r => <tr key={r.row} style={{background:r.errors.length ? "#fff0ef" : "#f0f8ef",borderBottom:"1px solid #eee"}}>
          {[r.row,r.name,r.email,r.registerNumber,r.mobileNumber,r.department,r.batch,r.programme,r.errors.join("; ") || "Valid"].map((v,i) => <td key={i} style={{padding:8}}>{v}</td>)}
          <td style={{padding:8}}>{!!r.errors.length && !finished && <button className={styles.secondary} disabled={busy} onClick={() => setEditing({
            row: r.row, fullName: r.name, email: r.email, registerNumber: r.registerNumber, mobileNumber: r.mobileNumber,
            department: r.department, batch: r.batch, programme: r.programme, ...(edits[r.row] || {})
          })}>Edit</button>}</td>
        </tr>)}</tbody>
      </table></div>
      <button className={styles.primary} disabled={busy || !valid || finished} onClick={() => upload(true)} style={{marginTop:12}}>Insert {valid} valid students</button>
      <p className={styles.muted}>Edit invalid rows here or update the spreadsheet. Remaining invalid rows are skipped.</p>
    </>}
    {editing && <ReportDialog title={`Edit student · Row ${editing.row}`} onClose={() => { if (!busy) setEditing(null); }}>
      <form className={styles.form} onSubmit={async e => {
        e.preventDefault();
        const { row, ...values } = editing;
        if (!values.password) delete values.password;
        const changes = { ...edits, [row]: values };
        if (await upload(false, changes)) setEditing(null);
      }}>
        {[["fullName","Full name"],["email","Email"],["registerNumber","Register number"],["mobileNumber","Mobile number"]].map(([key,label]) =>
          <label key={key}>{label}<input type={key === "email" ? "email" : "text"} required value={editing[key] || ""}
            onChange={e => setEditing(v => ({ ...v, [key]: e.target.value }))}/></label>)}
        <AcademicFields data={editing} onChange={patch => setEditing(v => ({ ...v, ...patch }))}/>
        <label>Replacement initial password (optional)<input type="password" autoComplete="new-password" value={editing.password || ""}
          onChange={e => setEditing(v => ({ ...v, password: e.target.value }))}/></label>
        <p className={styles.muted}>Leave the password blank to keep the spreadsheet password.</p>
        <div className={styles.actions}><button type="button" className={styles.secondary} disabled={busy} onClick={() => setEditing(null)}>Cancel</button>
          <button className={styles.primary} disabled={busy}>{busy ? "Validating…" : "Save and revalidate"}</button></div>
      </form>
    </ReportDialog>}
  </section>;
}
