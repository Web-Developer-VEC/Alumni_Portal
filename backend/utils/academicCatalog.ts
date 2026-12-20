export const academicCatalog: Record<string, string[]> = {
  "B.E.": ["Automobile Engineering", "Civil Engineering", "Computer Science and Engineering", "Computer Science and Engineering (Cyber Security)", "Electrical and Electronics Engineering", "Electronics and Communication Engineering", "Electronics and Instrumentation Engineering", "Mechanical Engineering"],
  "B.Tech.": ["Artificial Intelligence and Data Science", "Information Technology"],
  "M.E.": ["Computer Science and Engineering"],
  "M.B.A.": ["Master of Business Administration"],
  "Ph.D.": ["Computer Science and Engineering", "Electrical and Electronics Engineering", "Electronics and Communication Engineering", "Information Technology", "Mechanical Engineering", "Physics"],
};
export const programmeDurations: Record<string, number[]> = {
  "B.E.": [4], "B.Tech.": [4], "M.E.": [2], "M.B.A.": [2], "Ph.D.": [3, 4, 5, 6],
};
export function validProgrammeBatch(programme: string, batch: string) {
  if (!validBatch(batch)) return false;
  const [start = 0, end = 0] = batch.split(" - ").map(Number);
  return start <= new Date().getFullYear() && !!programmeDurations[programme]?.includes(end - start);
}
export const validBatch = (batch: unknown) => {
  if (typeof batch !== "string" || !/^\d{4} - \d{4}$/.test(batch)) return false;
  const [start = 0, end = 0] = batch.split(" - ").map(Number);
  return end > start;
};
export const validAcademicPair = (program: unknown, branch: unknown) =>
  typeof program === "string" && typeof branch === "string" && !!academicCatalog[program]?.includes(branch);
const normalized = (s: string) => s.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]/g, "");
export function normalizeAcademicPair(program: string, branch: string) {
  const p = Object.keys(academicCatalog).find(k => normalized(k) === normalized(program));
  if (!p) return null;
  const aliases: Record<string, string> = { aids: "Artificial Intelligence and Data Science", cse: "Computer Science and Engineering", it: "Information Technology", ece: "Electronics and Communication Engineering" };
  const b = aliases[normalized(branch)] || branch;
  const match = academicCatalog[p]?.find(k => normalized(k) === normalized(b));
  return match ? { programme: p, department: match } : null;
}
