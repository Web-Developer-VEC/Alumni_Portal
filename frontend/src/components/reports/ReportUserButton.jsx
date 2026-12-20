import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Flag, X } from "lucide-react";
import { toast } from "react-toastify";
import { REPORT_REASONS, submitUserReport } from "../../api/userReports";
import styles from "./UserReports.module.css";
import CustomSelect from "../common/CustomSelect";

export function ReportDialog({ title, onClose, children }) {
  const dialogRef = useRef(null);
  useEffect(() => {
    const previous = document.activeElement;
    const dialog = dialogRef.current;
    if (dialog && !dialog.contains(document.activeElement)) dialog.querySelector("button, input, select, textarea")?.focus();
    return () => { if (previous instanceof HTMLElement) previous.focus(); };
  }, []);
  useEffect(() => {
    const onKey = (event) => {
      if (event.key === "Escape") { onClose(); return; }
      if (event.key !== "Tab" || !dialogRef.current) return;
      const controls = [...dialogRef.current.querySelectorAll("button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex='0']")];
      if (!controls.length) return;
      const first = controls[0], last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);
  return createPortal(
    <div className={styles.overlay} onMouseDown={onClose}>
      <section ref={dialogRef} role="dialog" aria-modal="true" aria-label={title} className={styles.dialog} onMouseDown={e => e.stopPropagation()}>
        <div className={styles.heading}><h2>{title}</h2><button type="button" className={styles.iconButton} aria-label="Close" onClick={onClose}><X size={18}/></button></div>
        {children}
      </section>
    </div>, document.body
  );
}

export default function ReportUserButton({ userId }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);
  const close = () => { if (!busy) { setOpen(false); setReason(""); setDescription(""); } };
  const submit = async (e) => {
    e.preventDefault();
    if (!reason || !description.trim()) return;
    setBusy(true);
    try {
      await submitUserReport({ targetId: userId, reason, description: description.trim() });
      setOpen(false); setReason(""); setDescription("");
      toast.success("Report submitted for admin review");
    } catch (err) { toast.error(err.response?.data?.message || "Could not submit report"); }
    finally { setBusy(false); }
  };
  return <>
    <button type="button" className={styles.secondary} onClick={() => setOpen(true)}><Flag size={15}/> Report user</button>
    {open && <ReportDialog title="Report user" onClose={close}>
      <p className={styles.muted}>Describe the issue for an administrator. Your identity is visible only to admins.</p>
      <form className={styles.form} onSubmit={submit}>
        <label>Reason<CustomSelect value={reason} onChange={e => setReason(e.target.value)} placeholder="Select a reason" aria-label="Report reason">
          <option value="">Select a reason</option>{REPORT_REASONS.map(r => <option key={r}>{r}</option>)}
        </CustomSelect></label>
        <label>Description<textarea required maxLength={3000} rows={5} value={description} onChange={e => setDescription(e.target.value)} placeholder="Explain what happened…"/></label>
        <div className={styles.actions}><button type="button" className={styles.secondary} onClick={close} disabled={busy}>Cancel</button>
          <button className={styles.primary} disabled={busy}>{busy ? "Submitting…" : "Submit report"}</button></div>
      </form>
    </ReportDialog>}
  </>;
}
