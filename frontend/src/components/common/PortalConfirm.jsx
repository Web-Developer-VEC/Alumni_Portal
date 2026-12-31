import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AlertTriangle } from "lucide-react";
import styles from "./PortalConfirm.module.css";

let requestConfirmation = null;
export function confirmAction(message) {
  return requestConfirmation ? requestConfirmation(message) : Promise.resolve(false);
}
export default function PortalConfirm() {
  const [request, setRequest] = useState(null);
  const pending = useRef(null);
  const cancelRef = useRef(null);
  useEffect(() => {
    requestConfirmation = message => new Promise(resolve => {
      if (pending.current) { resolve(false); return; }
      pending.current = resolve; setRequest(message);
    });
    return () => { requestConfirmation = null; pending.current?.(false); pending.current = null; };
  }, []);
  const finish = answer => {
    const resolve = pending.current; pending.current = null; setRequest(null); resolve?.(answer);
  };
  useEffect(() => {
    if (!request) return;
    const previous = document.activeElement;
    cancelRef.current?.focus();
    const onKey = e => { if (e.key === "Escape") { e.preventDefault(); finish(false); } };
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("keydown", onKey); previous?.focus?.(); };
  }, [request]);
  if (!request) return null;
  return createPortal(<div className={styles.overlay} onMouseDown={e => { if (e.target === e.currentTarget) finish(false); }}>
    <section role="alertdialog" aria-modal="true" aria-labelledby="confirm-title" aria-describedby="confirm-message" className={styles.card}>
      <span className={styles.icon}><AlertTriangle size={22}/></span>
      <h2 id="confirm-title">Confirm action</h2><p id="confirm-message">{request}</p>
      <div><button ref={cancelRef} onClick={() => finish(false)}>Cancel</button>
        <button className={styles.confirm} onClick={() => finish(true)}>Confirm</button></div>
    </section>
  </div>, document.body);
}
