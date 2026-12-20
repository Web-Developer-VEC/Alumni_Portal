import styles from "./AnalyticsVisuals.module.css";

export default function AnalyticsVisuals({ data }) {
  const roles = data.roles || [];
  const total = roles.reduce((n, r) => n + r.total, 0);
  const students = roles.find(r => r.label === "STUDENT")?.total || 0;
  const percent = total ? students / total * 100 : 0;
  const months = data.registrations || [];
  const max = Math.max(1, ...months.map(r => r.total));
  const points = months.map((r, i) => [12 + i * 376 / Math.max(1, months.length - 1), 132 - r.total / max * 112]);
  const line = points.map(p => p.join(",")).join(" ");
  const departments = (data.departments || []).slice(0, 5);
  return <div className={styles.grid}>
    <section className={styles.card}><h3>Account mix</h3>
      <div className={styles.mix}><div className={styles.donut} style={{ background: `conic-gradient(#800000 0% ${percent}%, #dca54c ${percent}% 100%)` }}>
        <div><strong>{total.toLocaleString("en-IN")}</strong><small>Accounts</small></div>
      </div><div className={styles.legend}>{roles.map(r => <div key={r.label}><span>{r.label}</span><b>{r.total}</b></div>)}</div></div>
    </section>
    <section className={styles.card}><h3>Registration trend</h3><p>Monthly registrations</p>
      {months.length ? <><svg viewBox="0 0 400 150" role="img" aria-label="Monthly registration trend">
        {[20, 76, 132].map(y => <line key={y} x1="12" x2="388" y1={y} y2={y} stroke="#eadfd8" strokeDasharray="4 4"/>)}
        <polyline points={line} fill="none" stroke="#800000" strokeWidth="3" strokeLinejoin="round"/>
        {points.map(([x,y], i) => <circle key={i} cx={x} cy={y} r="4" fill="#800000"><title>{months[i].label}: {months[i].total}</title></circle>)}
      </svg><div className={styles.range}><span>{months[0].label}</span><span>{months.at(-1).label}</span></div></> : <p>No registrations in this period.</p>}
    </section>
    <section className={styles.card}><h3>Leading departments</h3>
      {departments.map((r, i) => <div className={styles.department} key={r.label}><div><span>{r.label}</span><b>{r.total}</b></div>
        <i style={{ width: `${r.total / Math.max(1, departments[0].total) * 100}%`, background: ["#800000","#a43e30","#c26742","#d58e42","#e5af59"][i] }}/></div>)}
      {!departments.length && <p>No department data.</p>}
    </section>
  </div>;
}
