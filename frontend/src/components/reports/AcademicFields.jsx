import { useEffect, useState } from "react";
import api from "../../api/api";
import CustomSelect from "../common/CustomSelect";
const years = Array.from({ length: 81 }, (_, i) => 1980 + i);
export default function AcademicFields({ data, onChange, inputClass }) {
  const [catalog, setCatalog] = useState({});
  useEffect(() => { api.get("/hod/academic-catalog").then(r => setCatalog(r.data.catalog)).catch(() => {}); }, []);
  const [start = "", end = ""] = (data.batch || "").split(" - ");
  const s = data.batchStart ?? start, e = data.batchEnd ?? end;
  const updateYear = (a, b) => onChange({ batch: a && b ? `${a} - ${b}` : "", batchStart: a, batchEnd: b });
  return <>
    <label>Programme<CustomSelect className={inputClass} value={data.programme || ""} onChange={ev => onChange({ programme: ev.target.value, department: "" })} aria-label="Programme">
      <option value="">Select programme</option>{Object.keys(catalog).map(p => <option key={p}>{p}</option>)}
    </CustomSelect></label>
    <label>Branch<CustomSelect className={inputClass} value={data.department || ""} onChange={ev => onChange({ department: ev.target.value })} aria-label="Branch">
      <option value="">Select branch</option>{(catalog[data.programme] || []).map(b => <option key={b}>{b}</option>)}
    </CustomSelect></label>
    <label>Batch start year<CustomSelect className={inputClass} value={s} onChange={ev => updateYear(ev.target.value, "")} aria-label="Batch start year">
      <option value="">Start year</option>{years.map(y => <option key={y}>{y}</option>)}
    </CustomSelect></label>
    <label>Batch end year<CustomSelect className={inputClass} value={e} onChange={ev => updateYear(s, ev.target.value)} aria-label="Batch end year">
      <option value="">End year</option>{years.filter(y => y > Number(s)).map(y => <option key={y}>{y}</option>)}
    </CustomSelect></label>
  </>;
}
