// ===================== استيراد ملف الطلاب (تصدير نظام نور) =====================
// يقرأ الملف كما هو: ورقة «School Info» (مرحلة المدرسة) وورقة «Student Info Table»
// (الجوال، الفصل، رقم الصف، اسم الطالب، رقم الطالب).
// لا يُحفظ رقم الطالب (الهوية) في قاعدة البيانات؛ يُحفظ بصمة مشفّرة منه فقط لمطابقة الطالب عند الرفع التالي.
import { STAGES } from './data.js?v=25';

const XLSX_URL = 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js';
let loading = null;
function loadXLSX() {
  if (window.XLSX) return Promise.resolve(window.XLSX);
  return loading || (loading = new Promise((res, rej) => {
    const s = document.createElement('script'); s.src = XLSX_URL; s.onload = () => res(window.XLSX); s.onerror = () => rej(new Error('تعذر تحميل قارئ ملفات Excel')); document.head.appendChild(s);
  }));
}
const ORD = ['الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس'];
// رقم الصف في نور: أول رقمين = الصف (01–06 ابتدائي، 07–09 متوسط، 10–12 أو 13–15 ثانوي)
export function mapGrade(code, schoolStage) {
  const n = parseInt(String(code).padStart(4, '0').slice(0, 2), 10);
  if (n >= 1 && n <= 6) return { stage: 'primary', grade: ORD[n - 1] };
  if (n >= 7 && n <= 9) return { stage: 'middle', grade: ORD[n - 7] };
  if (n >= 10 && n <= 12) return { stage: 'secondary', grade: ORD[n - 10] };
  if (n >= 13 && n <= 15) return { stage: 'secondary', grade: ORD[n - 13] };
  return null;
}
export async function idHash(id) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('mishkat-student:' + String(id).trim()));
  return Array.from(new Uint8Array(buf), b => b.toString(16).padStart(2, '0')).join('').slice(0, 32);
}
const clean = v => String(v ?? '').replace(/\s+/g, ' ').trim();

export async function parseNoorFile(file) {
  const XLSX = await loadXLSX();
  const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' });
  let schoolName = '', schoolStage = '', rows = [];
  for (const name of wb.SheetNames) {
    const grid = XLSX.utils.sheet_to_json(wb.Sheets[name], { header: 1, raw: false, defval: '' });
    grid.forEach(r => r.forEach((c, i) => {
      if (clean(c) === 'اسم المدرسة') schoolName = clean(r[i + 1]);
      if (clean(c) === 'مرحلة المدرسة') schoolStage = clean(r[i + 1]);
    }));
    const hi = grid.findIndex(r => r.some(c => clean(c) === 'اسم الطالب'));
    if (hi < 0) continue;
    const H = grid[hi].map(clean), col = k => H.indexOf(k);
    const iName = col('اسم الطالب'), iId = col('رقم الطالب'), iGrade = col('رقم الصف'), iClass = col('الفصل'), iPhone = col('الجوال');
    grid.slice(hi + 1).forEach(r => {
      const name = clean(r[iName]); if (!name) return;
      rows.push({ name, sid: clean(r[iId]), gradeCode: clean(r[iGrade]), section: clean(r[iClass]), phone: clean(r[iPhone]).replace(/\D/g, '') });
    });
  }
  const bad = [];
  const students = [];
  for (const r of rows) {
    const g = mapGrade(r.gradeCode, schoolStage);
    if (!g) { bad.push(r); continue; }
    students.push({ name: r.name, stage: g.stage, grade: g.grade, section: r.section, phone: r.phone, gradeCode: r.gradeCode, ref: r.sid ? await idHash(r.sid) : null });
  }
  return { schoolName, schoolStage, students, bad, total: rows.length };
}

export function summary(students) {
  const m = {};
  students.forEach(s => { const k = `${STAGES[s.stage].name} — الصف ${s.grade}`; m[k] = m[k] || { n: 0, sec: new Set() }; m[k].n++; if (s.section) m[k].sec.add(s.section); });
  return Object.entries(m).map(([k, v]) => ({ k, n: v.n, sec: [...v.sec].sort().join('، ') }));
}
