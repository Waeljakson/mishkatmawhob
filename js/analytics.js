// ===================== التحليل: الدرجات، المئين، مؤشر الموهبة، تحليل الأسئلة =====================
import { BANK, ABILITIES, MAWHIBA, TEACHER_TRAITS, PARENT_TRAITS, PER_AXIS, levelOf, TALENT_DOMAINS } from './data.js?v=41';

export const AB_KEYS = Object.keys(ABILITIES);

// البنك الحالي: من قاعدة البيانات إن وُجد (الأسئلة المعتمدة فقط)، وإلا البنك الأساسي المرفق بالمنصة
let CUR = BANK, QMAP = {};
export function setBank(active, all) {
  CUR = { L1: [], L2: [], L3: [] };
  (active || []).forEach(q => { if (CUR[q.level]) CUR[q.level].push(q); });
  if (!active || !active.length) CUR = BANK;
  QMAP = {};
  Object.values(BANK).forEach(l => l.forEach(q => { QMAP[q.id] = q; }));
  (all || active || []).forEach(q => { QMAP[q.id] = q; });
}
setBank(null);
export const getBank = () => CUR;
export const qById = id => QMAP[id];
const shuffleArr = arr => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// سحب اختبار متوازن: لكل قدرة PER_AXIS أسئلة (1 سهل، 2 متوسط، 2 صعب قدر الإمكان)
export function drawTest(level, per = PER_AXIS, bySection = false) {
  const out = [];
  AB_KEYS.forEach(a => {
    const pool = CUR[level].filter(q => q.a === a);
    const easy = Math.max(1, Math.round(per / 4)), med = Math.ceil((per - easy) / 2);
    const want = [[1, easy], [2, med], [3, per - easy - med]], picked = [];
    want.forEach(([d, n]) => shuffleArr(pool.filter(q => q.d === d)).slice(0, n).forEach(q => picked.push(q)));
    shuffleArr(pool.filter(q => !picked.includes(q))).slice(0, per - picked.length).forEach(q => picked.push(q));
    const mine = picked.slice(0, per).sort((x, y) => x.d - y.d); // داخل القسم: من الأسهل إلى الأصعب
    out.push(...(bySection ? mine : mine));
  });
  return bySection ? out : shuffleArr(out);
}

// تصحيح إجابات اختبار: answers = { qid: true/false } للأسئلة التي ظهرت للطالب
export function scoreTest(level, answers) {
  const ids = Object.keys(answers), scores = {};
  AB_KEYS.forEach(a => {
    const mine = ids.filter(id => QMAP[id]?.a === a);
    scores[a] = mine.length ? Math.round(mine.filter(id => answers[id]).length / mine.length * 100) : 0;
  });
  const total = ids.length ? Math.round(ids.filter(id => answers[id]).length / ids.length * 100) : 0;
  return { scores, total };
}
export const resultLevel = (r, s) => r.level || (s ? levelOf(s.stage, s.grade) : 'L1');

// رتبة مئينية للقيمة داخل مجموعة قيم
export function percentileRank(value, values) {
  if (!values.length) return null;
  const below = values.filter(v => v < value).length;
  const equal = values.filter(v => v === value).length;
  return Math.round((below + 0.5 * equal) / values.length * 100);
}

export const latestResult = (results, studentId) =>
  results.filter(r => r.studentId === studentId).sort((a, b) => (b.date || '').localeCompare(a.date || ''))[0] || null;

// يبني صورة كاملة لكل طالب: آخر نتيجة، مئين، ترشيحات، مؤشر الموهبة، التصنيف، التنبيهات
export function buildProfiles(students, results, nominations) {
  const latest = {};
  students.forEach(s => { latest[s.id] = latestResult(results, s.id); });
  const byStage = {};
  students.forEach(s => {
    const r = latest[s.id];
    if (!r) return;
    const L = resultLevel(r, s);
    if (!byStage[L]) byStage[L] = { total: [], ...Object.fromEntries(AB_KEYS.map(a => [a, []])) };
    byStage[L].total.push(r.total);
    AB_KEYS.forEach(a => byStage[L][a].push(r.scores[a]));
  });

  return students.map(s => {
    const r = latest[s.id];
    const pool = r ? byStage[resultLevel(r, s)] : null;
    const pct = r ? percentileRank(r.total, pool.total) : null;
    const abPct = r ? Object.fromEntries(AB_KEYS.map(a => [a, percentileRank(r.scores[a], pool[a])])) : null;
    const noms = nominations.filter(n => n.studentId === s.id);
    const tN = noms.filter(n => n.by === 'teacher' && (!n.domain || n.domain === 'cognitive'));
    const talents = Object.keys(TALENT_DOMAINS).filter(d => d !== 'cognitive').map(d => {
      const L = noms.filter(n => n.by === 'teacher' && n.domain === d);
      return L.length ? { domain: d, score: Math.round(L.reduce((x, n) => x + n.score, 0) / L.length), count: L.length } : null;
    }).filter(Boolean);
    const pN = noms.filter(n => n.by === 'parent');
    const avg = arr => arr.length ? Math.round(arr.reduce((x, n) => x + n.score, 0) / arr.length) : null;
    const teacherScore = avg(tN), parentScore = avg(pN);

    // مؤشر الموهبة المركب: الاختبار 60% + المعلم 25% + ولي الأمر 15% (يُعاد توزيع الأوزان عند غياب مصدر)
    // لا يُحسب المؤشر دون اختبار؛ الترشيحات وحدها تجعل الطالب «بانتظار الاختبار»
    const parts = [[pct, 0.6], [teacherScore, 0.25], [parentScore, 0.15]].filter(p => p[0] !== null);
    const wsum = parts.reduce((x, p) => x + p[1], 0);
    const index = pct !== null ? Math.round(parts.reduce((x, p) => x + p[0] * p[1], 0) / wsum) : null;

    let category = 'none';
    if (index !== null) category = index >= 85 ? 'strong' : index >= 70 ? 'promising' : 'regular';
    else if (noms.length) category = 'pending';

    const flags = [];
    if (pct !== null && pct >= 85 && s.academicAvg && s.academicAvg < 85) flags.push({ k: 'hidden', t: 'موهوب خفي: قدراته عالية ومعدله الدراسي متوسط' });
    if (pct !== null && pct >= 90 && !tN.length) flags.push({ k: 'unnoticed', t: 'أداؤه مرتفع ولم يرشحه أي معلم' });
    if (pct !== null && pct >= 80 && !(s.stage === 'primary' && s.grade === 'الثالث') && MAWHIBA.supportedGrades.some(g => g.stage === s.stage && g.grade === s.grade)) flags.push({ k: 'supported', t: 'صفه من صفوف الترشيح المدعوم في موهبة' });
    talents.filter(t => t.score >= 67).forEach(t => flags.push({ k: 'talent', t: `موهبة ${TALENT_DOMAINS[t.domain].name} ${TALENT_DOMAINS[t.domain].ic}` }));
    if (abPct) { const top = AB_KEYS.filter(a => abPct[a] >= 90); if (top.length) flags.push({ k: 'ability', t: 'متميز في: ' + top.map(a => ABILITIES[a].short).join('، ') }); }

    return { ...s, talents, level: r ? resultLevel(r, s) : levelOf(s.stage, s.grade), result: r, pct, abPct, teacherScore, parentScore, nominations: noms, index, category, flags, testedCount: results.filter(x => x.studentId === s.id).length };
  });
}

export const CATEGORY = {
  strong: { t: 'مرشح قوي', cls: 'b-strong' },
  promising: { t: 'واعد – متابعة', cls: 'b-prom' },
  regular: { t: 'عادي', cls: 'b-reg' },
  pending: { t: 'مرشَّح – بانتظار الاختبار', cls: 'b-prom' },
  review: { t: 'بانتظار مراجعة المنسق', cls: 'b-none' },
  none: { t: 'لم يُقيَّم', cls: 'b-none' },
};

// تحليل الأسئلة: معامل الصعوبة (نسبة الإجابة الصحيحة) ومعامل التمييز (الفئة العليا 27% − الدنيا 27%)
// كل طالب يرى عينة من البنك، فيُحسب كل سؤال على من ظهر لهم فقط
export function itemAnalysis(level, rs) {
  if (rs.length < 4) return { n: rs.length, items: [] };
  const sorted = [...rs].sort((a, b) => b.total - a.total);
  const k = Math.max(1, Math.round(rs.length * 0.27));
  const upper = sorted.slice(0, k), lower = sorted.slice(-k);
  const has = (r, id) => Object.prototype.hasOwnProperty.call(r.answers, id);
  const p = (grp, id) => { const g = grp.filter(r => has(r, id)); return g.length ? g.filter(r => r.answers[id]).length / g.length : null; };
  const items = CUR[level].map(q => {
    const n = rs.filter(r => has(r, q.id)).length;
    if (n < 3) return { ...q, n, diff: null, disc: null, note: 'بيانات غير كافية' };
    const diff = p(rs, q.id), pu = p(upper, q.id), pl = p(lower, q.id);
    const disc = pu !== null && pl !== null ? pu - pl : null;
    let note = 'جيد';
    if (disc !== null && disc < 0.2) note = 'ضعيف التمييز – يُراجع';
    else if (diff > 0.9) note = 'سهل جدًا';
    else if (diff < 0.15) note = 'صعب جدًا';
    else if (disc !== null && disc >= 0.4) note = 'ممتاز في التمييز';
    return { ...q, n, diff: Math.round(diff * 100), disc: disc === null ? null : Math.round(disc * 100) / 100, note };
  }).sort((a, b) => (b.n >= 3) - (a.n >= 3));
  return { n: rs.length, items };
}

export function traitScore(ratings) { // ratings: قيم 1–4
  return Math.round((ratings.reduce((a, b) => a + b, 0) - ratings.length) / (ratings.length * 3) * 100);
}

// ============ بيانات تجريبية ============
function rng(seed) { let s = seed; return () => (s = (s * 9301 + 49297) % 233280) / 233280; }
const NAMES = ['عبدالله', 'محمد', 'فيصل', 'سلطان', 'خالد', 'عمر', 'يوسف', 'إبراهيم', 'سعود', 'تركي', 'نواف', 'عبدالرحمن', 'ريان', 'مازن', 'زياد', 'حمد', 'بدر', 'أنس', 'راكان', 'هشام', 'ماجد', 'سلمان', 'ياسر', 'عبدالعزيز', 'وليد', 'معاذ', 'إياد', 'طلال', 'فارس', 'نايف'];
const FAMS = ['الشهري', 'القحطاني', 'الدوسري', 'الغامدي', 'العتيبي', 'الزهراني', 'المطيري', 'الحربي', 'الشمري', 'السبيعي', 'الهاجري', 'العمري'];

export function makeCode(existing) {
  let c; do { c = 'M' + Math.floor(1000 + Math.random() * 9000); } while (existing.has(c)); existing.add(c); return c;
}
export const makePin = () => String(Math.floor(100000 + Math.random() * 900000));

export function demoData() {
  const R = rng(7), codes = new Set();
  const plan = [['primary', ['الثالث', 'الرابع', 'الخامس', 'السادس']], ['middle', ['الأول', 'الثاني', 'الثالث']], ['secondary', ['الأول', 'الثاني', 'الثالث']]];
  const students = [], results = [], nominations = [];
  let n = 0;
  plan.forEach(([stage, grades]) => {
    for (let i = 0; i < 12; i++) {
      const grade = grades[i % grades.length];
      const id = 'demo' + (++n);
      const ability = R();
      const academicAvg = Math.round(Math.min(100, 70 + R() * 28 + (ability > 0.85 && R() > 0.5 ? -15 : 0)));
      students.push({ id, name: `${NAMES[(n * 7) % NAMES.length]} ${NAMES[(n * 3 + 5) % NAMES.length]} ${FAMS[n % FAMS.length]}`, stage, grade, section: String(1 + (i % 2)), code: makeCode(codes), pin: '123456', academicAvg, mawhiba: { registered: ability > 0.75, score: null } });
      if (R() < 0.85) {
        const answers = {}, level = levelOf(stage, grade);
        drawTest(level).forEach(q => { const prob = 0.25 + ability * 0.7 - (q.d - 2) * 0.15; answers[q.id] = R() < prob; });
        const { scores, total } = scoreTest(level, answers);
        results.push({ id: 'r' + id, studentId: id, stage, level, date: '2026-11-' + String(10 + (n % 18)).padStart(2, '0'), answers, scores, total, durationSec: Math.round(500 + R() * 700) });
      }
      if (ability > 0.55 && R() < 0.6) {
        const ratings = TEACHER_TRAITS.map(() => Math.max(1, Math.min(4, Math.round(1 + ability * 3 + (R() - 0.5)))));
        nominations.push({ id: 'nt' + id, studentId: id, by: 'teacher', byName: 'أ. سعيد العمري', ratings, score: traitScore(ratings), note: '', date: '2026-11-20' });
      }
      if (R() < 0.35) {
        const ratings = PARENT_TRAITS.map(() => Math.max(1, Math.min(4, Math.round(1.5 + ability * 2.5 + (R() - 0.5)))));
        nominations.push({ id: 'np' + id, studentId: id, by: 'parent', byName: 'ولي الأمر', ratings, score: traitScore(ratings), note: '', date: '2026-11-22' });
      }
    }
  });
  return { students, results, nominations };
}

// ============ التقرير المنشور لولي الأمر والطالب ============
// يحسبه المنسق (لأنه الوحيد الذي يرى كل الأقران) ويحفظه داخل سجل الطالب
export function reportOf(p, stageAvgFn) {
  return { pct: p.pct, abPct: p.abPct, index: p.index, category: p.category, flags: p.flags, teacherScore: p.teacherScore, parentScore: p.parentScore,
    stageAvg: stageAvgFn(p.level), resultId: p.result?.id || null };
}
// يبني ملف الطالب لولي الأمر/الطالب من بياناته الخاصة والتقرير المنشور
export function profileFromOwn(student, results, nominations) {
  const rep = student.report || {};
  const result = latestResult(results, student.id);
  const fresh = result && rep.resultId === result.id;
  return { ...student, level: result ? resultLevel(result, student) : levelOf(student.stage, student.grade), result, nominations, testedCount: results.length,
    pct: fresh ? rep.pct : null, abPct: fresh ? rep.abPct : null, index: fresh ? rep.index : null,
    category: fresh ? rep.category : (result ? 'review' : (nominations.length ? 'pending' : 'none')),
    flags: fresh ? (rep.flags || []).filter(f => f.k === 'ability' || f.k === 'supported' || f.k === 'talent') : [],
    teacherScore: rep.teacherScore ?? null, parentScore: rep.parentScore ?? null, stageAvg: rep.stageAvg || null };
}
