// ===================== كشّاف الموهوبين — التطبيق =====================
import { isQuota, quotaWhen } from './quota.js?v=46';
import { SITE, DEMO_PASSWORDS, APP_VERSION } from './config.js?v=46';
import { STAGES, ABILITIES, BANK, TEST_MINUTES, LEVELS, levelOf, PER_AXIS, TALENT_DOMAINS, TEACHER_TRAITS, PARENT_TRAITS, TRAIT_SCALE, MAWHIBA, PARENT_GUIDE, isEligible, SCOPE_TEXT, MOCK, isInternalOnly, INTERNAL_NOTE } from './data.js?v=46';
import { createMock, mockTotal } from './mock.js?v=46';
import { createCompetitions } from './competitions.js?v=46';
import { createMawhibaTrack } from './mawhibaTrack.js?v=46';
import { db, initDB, uid } from './db.js?v=46';
import { createAssistant } from './assistant.js?v=46';
import { createQBank } from './qbank.js?v=46';
import { parseNoorFile, summary as noorSummary } from './noor.js?v=46';
import { createWhatsApp } from './whatsapp.js?v=46';
import { createPrograms, studentProgramsHTML } from './programs.js?v=46';
import { buildReport } from './report.js?v=46';
import { createAchievements } from './achievements.js?v=46';
import { createChallenges } from './challenges.js?v=46';
import { AB_KEYS, scoreTest, buildProfiles, CATEGORY, itemAnalysis, traitScore, demoData, makeCode, makePin, reportOf, profileFromOwn, drawTest, qById, resultLevel, setBank, getBank } from './analytics.js?v=46';

const $ = s => document.querySelector(s);
const app = $('#app');
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const stageName = s => STAGES[s]?.name || '';
const fmtPct = v => v === null || v === undefined ? '—' : v + '%';

const S = { role: null, user: null, tab: null, students: [], results: [], nominations: [], settings: {}, profiles: [], quiz: null, form: {} };
let timerId = null;

// ---------------- أدوات عامة ----------------
function toast(msg) {
  document.querySelectorAll('.toast').forEach(x => x.remove());
  const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; document.body.appendChild(t);
  setTimeout(() => t.remove(), 2600);
}
function modal(html) {
  closeModal();
  const m = document.createElement('div'); m.className = 'modal'; m.id = 'modal';
  m.innerHTML = `<div class="box"><button class="x" data-act="closeModal">×</button>${html}</div>`;
  m.addEventListener('click', e => { if (e.target === m) closeModal(); });
  document.body.appendChild(m);
}
function closeModal() { $('#modal')?.remove(); }
function session(save) {
  try {
    if (save === null) sessionStorage.removeItem('kashaf_s');
    else if (save) sessionStorage.setItem('kashaf_s', JSON.stringify(save));
    else return JSON.parse(sessionStorage.getItem('kashaf_s') || 'null');
  } catch (e) { return null; }
}
function download(name, text, type = 'text/plain') {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click();
}
const shuffle = arr => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

async function loadQuestions() {
  try {
    if (S.role === 'coordinator' || S.role === 'teacher') {
      // الطاقم يقرأ البنك الكامل بالمفاتيح (لا يقرؤه الطلاب)
      // نسخة محفوظة في المتصفح تُستعمل ما دام البنك لم يتغير (رقم الإصدار في qbundle/meta) لتوفير القراءات
      let cache = null; try { cache = JSON.parse(localStorage.getItem('kashaf_qcache') || 'null'); } catch (e) { /* */ }
      const meta = await db.getBundle('meta').catch(() => null);
      if (meta?.ver && cache?.ver === meta.ver && cache.list?.length) S.questions = cache.list;
      else {
        try { S.questions = await db.listQuestions(true); }
        catch (e) { if (cache?.list?.length) { S.questions = cache.list; S.qbStale = true; } else throw e; }
        if (meta?.ver && S.questions.length) cacheQuestions(meta.ver);
      }
      S.qbError = null;
      if (!S.questions.length && S.role === 'coordinator' && db.mode === 'local') { await qb.migrate(); S.questions = await db.listQuestions(true); } // التجربة المحلية فقط
      if (S.role === 'coordinator' && S.questions.length && S.settings.pubSync !== 3) {
        await qb.syncAll();
        S.settings = { ...S.settings, pubSync: 3 }; await db.saveSettings(S.settings);
      }
      setBank(S.questions.filter(q => q.status === 'active' && (q.pool || 'both') !== 'practice'), S.questions);
    }
    else if (S.role) {
      // الطالب وولي الأمر: أسئلة الاختبار بلا إجابات، وأسئلة التدريب منفصلة
      S.questions = null;
      // حزم الأسئلة: قراءة واحدة لكل مستوى، وتُحفظ في المتصفح حتى يتغير البنك
      const meta = await db.getBundle('meta').catch(() => null);
      if (meta?.ver) {
        let c = null; try { c = JSON.parse(localStorage.getItem('kashaf_qbundle') || 'null'); } catch (e) { /* */ }
        if (c?.ver !== meta.ver) {
          const B = await Promise.all(Object.keys(LEVELS).map(l => db.getBundle(l).catch(() => null)));
          c = { ver: meta.ver, test: B.flatMap(b => b?.test || []), practice: B.flatMap(b => b?.practice || []) };
          try { localStorage.setItem('kashaf_qbundle', JSON.stringify(c)); } catch (e) { /* */ }
        }
        S.testPub = c.test; S.practicePub = c.practice;
      } else [S.testPub, S.practicePub] = await Promise.all([db.listPub('qpublic'), db.listPub('qpractice')]);
      if (!S.testPub.length && BANK.L1.length) { // تجربة محلية فقط
        const all = Object.entries(BANK).flatMap(([level, l]) => l.map(q => ({ ...q, level })));
        qb.assignPools(all.map(q => ({ ...q }))).forEach((q, i) => { all[i].pool = q.pool; });
        S.testPub = all.filter(q => q.pool === 'test').map(q => ({ ...q, opts: q.o, o: undefined }));
        S.practicePub = all.filter(q => q.pool === 'practice');
      }
      setBank(S.testPub, [...S.testPub, ...S.practicePub]);
    }
  } catch (e) {
    console.warn('questions', e); setBank(null);
    if (S.role === 'coordinator' || S.role === 'teacher') S.qbError = (e.code || '') + ' ' + (e.message || e);
  }
}
function cacheQuestions(ver) { try { localStorage.setItem('kashaf_qcache', JSON.stringify({ ver, list: S.questions || [] })); } catch (e) { /* المساحة لا تكفي */ } }
// العام الدراسي: النتائج والترشيحات تُحسب للعام الحالي فقط، والأعوام السابقة تظهر سجلًا في ملف الطالب
function hijriYear() { try { return parseInt(new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { year: 'numeric' }).format(new Date()), 10) || 1448; } catch (e) { return 1448; } }
const curYear = () => String(S.settings?.currentYear || hijriYear());
const yearOf = x => String(x.year || S.settings?.legacyYear || curYear());
function historyOf(sid, allResults) {
  const by = {};
  allResults.filter(r => r.studentId === sid && yearOf(r) !== curYear()).forEach(r => { const y = yearOf(r); if (!by[y] || (r.date || '') > (by[y].date || '')) by[y] = r; });
  return Object.entries(by).sort((a, b) => b[0].localeCompare(a[0])).map(([y, r]) => ({ year: y, total: r.total, level: r.level, scores: r.scores, date: r.date }));
}
async function loadAll() {
  S.settings = await db.getSettings();
  await loadQuestions();
  try { S.sessions = S.role ? await db.listSessions() : []; } catch (e) { console.warn('sessions', e); S.sessions = []; }
  const isCur = x => yearOf(x) === curYear();
  if (S.role === 'parent' || S.role === 'student') {
    const d = await db.loadStudent(S.user.id);
    S.allResults = d ? d.results : [];
    const curAll = S.allResults.filter(r => isCur(r) && r.kind !== 'home');
    S.students = d ? [d.student] : []; S.results = curAll.filter(r => r.status !== 'pending'); S.nominations = d ? d.nominations.filter(isCur) : [];
    S.achievements = d ? (d.achievements || []) : [];
    S.compNoms = d ? (d.comps || []) : [];
    S.profiles = d ? [{ ...profileFromOwn(d.student, S.results, S.nominations), history: historyOf(d.student.id, S.allResults.filter(r => r.status !== 'pending' && r.kind !== 'home')), achievements: S.achievements, testedCount: curAll.filter(r => r.kind !== 'mock').length, pending: curAll.some(r => r.status === 'pending'), eligible: isEligible(d.student) }] : [];
    if (d) await mk.loadMine(S.profiles[0]);
    return;
  }
  if (!S.role) { S.students = S.results = S.nominations = S.profiles = []; return; }
  // تثبيت العام الدراسي في الإعدادات حتى لا يتغير تلقائيًا مع رأس السنة الهجرية
  if (S.role === 'coordinator' && !S.settings.currentYear) { S.settings = { ...S.settings, currentYear: String(hijriYear()) }; try { await db.saveSettings(S.settings); } catch (e) { console.warn(e); } }
  ({ students: S.students, results: S.allResults, nominations: S.allNominations } = await db.loadAll());
  // المنصة للفئة المستهدفة فقط؛ من خرج منها (كالصف الثاني الثانوي) يبقى محفوظًا لكنه لا يظهر
  try { S.compNoms = await db.listCompNoms(); } catch (e) { console.warn('compnoms', e); S.compNoms = []; }
  S.allStudentsRaw = S.students; S.outOfScope = S.students.filter(x => !isEligible(x)).length;
  S.students = S.students.filter(isEligible);
  await gradePending();
  S.pendingAll = S.allResults.filter(r => r.status === 'pending');
  S.results = S.allResults.filter(r => isCur(r) && r.status !== 'pending' && r.kind !== 'home'); S.nominations = S.allNominations.filter(isCur);
  try { S.achievements = await db.listAchievements(); } catch (e) { console.warn('achievements', e); S.achievements = []; }
  S.profiles = buildProfiles(S.students, S.results, S.nominations).map(p => ({ ...p, history: historyOf(p.id, S.allResults), achievements: S.achievements.filter(a => a.studentId === p.id) }));
  if (S.role === 'coordinator') {
    await publishReports();
    try { S.programs = await db.listPrograms(); } catch (e) { console.warn('programs', e); S.programs = []; }
    try { [S.challenges, S.answers, S.honor] = await Promise.all([db.listChallenges(), db.listAnswers(), db.getSetting('honor')]); } catch (e) { console.warn('challenges', e); S.challenges = S.challenges || []; S.answers = S.answers || []; }
  }
}
// المصحّح: يعمل في متصفح أي منسق أو معلم عند دخوله، لأن مفاتيح الإجابات لا تصل إلى الطلاب
async function gradePending() {
  const pend = (S.allResults || []).filter(r => r.status === 'pending');
  for (const r of pend) {
    const ids = r.qids || Object.keys(r.picks || {});
    if (!ids.length || ids.some(id => !qById(id)?.o)) continue; // سؤال غير متاح للمصحّح
    const answers = {}, review = {};
    ids.forEach(id => { const q = qById(id), pick = r.picks?.[id] || ''; answers[id] = pick === q.o[0]; if (!answers[id]) review[id] = { q: q.q, c: q.o[0], why: q.why || '', pick, ...(q.img ? { img: q.img } : {}) }; });
    const { scores, total } = scoreTest(r.level, answers);
    const fields = { status: 'graded', answers, scores, total, review, gradedAt: new Date().toISOString().slice(0, 10) };
    try { await db.updateResult(r, fields); Object.assign(r, fields); } catch (e) { console.warn('grade', e); }
  }
}
// المنسق ينشر التقرير المحسوب داخل سجل كل طالب ليراه ولي الأمر (لا يرى ولي الأمر بيانات الأقران)
async function publishReports() {
  const changed = {};
  S.profiles.forEach(p => { const rep = reportOf(p, levelAvg); if (JSON.stringify(rep) !== JSON.stringify(p.report || null)) { changed[p.id] = rep; p.report = rep; } });
  if (Object.keys(changed).length) { try { await db.saveReports(changed); } catch (e) { console.error(e); } }
}
const prof = id => S.profiles.find(p => p.id === id);
const domName = n => { const d = TALENT_DOMAINS[n.domain || 'cognitive']; return d.ic + ' ' + d.name; };

// ---------------- الرسوم ----------------
function radar(scores, size = 260, compare = null) {
  const c = size / 2, R = size / 2 - 64, n = AB_KEYS.length;
  const pt = (i, v) => { const ang = -Math.PI / 2 + i * 2 * Math.PI / n; return [c + Math.cos(ang) * R * v / 100, c + Math.sin(ang) * R * v / 100]; };
  let g = '';
  [25, 50, 75, 100].forEach(l => { g += `<polygon points="${AB_KEYS.map((_, i) => pt(i, l).join(',')).join(' ')}" fill="none" stroke="#e2e8e4"/>`; });
  AB_KEYS.forEach((a, i) => {
    const [x, y] = pt(i, 100), [lx, ly] = pt(i, 128);
    g += `<line x1="${c}" y1="${c}" x2="${x}" y2="${y}" stroke="#e2e8e4"/>`;
    g += `<text x="${lx}" y="${ly}" text-anchor="middle" dominant-baseline="middle" font-size="12" font-weight="700" fill="${ABILITIES[a].color}">${ABILITIES[a].short}</text>`;
  });
  if (compare) g += `<polygon points="${AB_KEYS.map((a, i) => pt(i, compare[a] || 0).join(',')).join(' ')}" fill="rgba(95,111,103,.08)" stroke="#9aa8a1" stroke-dasharray="4 3"/>`;
  g += `<polygon points="${AB_KEYS.map((a, i) => pt(i, scores[a] || 0).join(',')).join(' ')}" fill="rgba(31,122,77,.18)" stroke="#1f7a4d" stroke-width="2"/>`;
  AB_KEYS.forEach((a, i) => { const [x, y] = pt(i, scores[a] || 0); g += `<circle cx="${x}" cy="${y}" r="4" fill="#1f7a4d"/>`; });
  return `<svg viewBox="0 0 ${size} ${size}" width="100%" style="max-width:${size + 40}px;display:block;margin:auto" role="img" aria-label="ملف القدرات">${g}</svg>`;
}
const bar = (v, color = 'var(--g)') => `<div class="bar"><i style="width:${Math.max(0, Math.min(100, v || 0))}%;background:${color}"></i></div>`;
function abilityBars(scores, label = '') {
  return AB_KEYS.map(a => `<div style="margin-bottom:10px"><div class="row"><span>${ABILITIES[a].name}</span><span class="sp"></span><b>${fmtPct(scores?.[a])}</b></div>${bar(scores?.[a], ABILITIES[a].color)}</div>`).join('') + (label ? `<p class="muted" style="font-size:12.5px">${label}</p>` : '');
}
function histogram(values) {
  const bins = [0, 0, 0, 0, 0]; values.forEach(v => bins[Math.min(4, Math.floor(v / 20))]++);
  const mx = Math.max(1, ...bins), labels = ['0–19', '20–39', '40–59', '60–79', '80–100'];
  return `<div style="display:flex;align-items:flex-end;gap:10px;height:170px;padding-top:10px">${bins.map((b, i) => `
    <div style="flex:1;text-align:center"><div style="font-weight:800;font-size:13px">${b}</div>
    <div style="height:${b / mx * 120}px;background:${i === 4 ? 'var(--g)' : i === 3 ? '#5fa882' : '#b9d8c7'};border-radius:8px 8px 0 0"></div>
    <div class="muted" style="font-size:12px">${labels[i]}%</div></div>`).join('')}</div>`;
}

// ---------------- الترويسة ----------------
function header() {
  $('#pName').textContent = SITE.platformName; $('#sName').textContent = SITE.schoolName;
  if (!$('#logoBox').dataset.done && false) {
  $('#logoBox').dataset.done = '1';
  const img = new Image(); img.className = 'logo'; img.alt = 'الشعار'; img.src = SITE.logo;
  img.onerror = () => { $('#logoBox').innerHTML = '<div class="logo-fb">ك</div>'; };
  img.onload = () => { $('#logoBox').innerHTML = ''; $('#logoBox').appendChild(img); };
  }
  const roleT = { coordinator: 'منسق الموهوبين', teacher: 'معلم', parent: 'ولي أمر', student: 'طالب' }[S.role];
  const name = S.role === 'teacher' ? S.user.name : (S.role === 'parent' || S.role === 'student') ? prof(S.user.id)?.name : '';
  $('#who').innerHTML = S.role ? `${roleT}${name ? ' — ' + esc(name) : ''}<span class="mode ${db.mode === 'firebase' ? 'live' : ''}">${db.mode === 'firebase' ? 'متصل' : 'وضع تجريبي'} · إصدار ${APP_VERSION}</span>` : `<span class="mode ${db.mode === 'firebase' ? 'live' : ''}">${db.mode === 'firebase' ? 'متصل' : 'وضع تجريبي'}</span>`;
  $('#logout').classList.toggle('hidden', !S.role);
}
function pageHero() {
  const p = (S.role === 'parent' || S.role === 'student') ? prof(S.user.id) : null;
  const first = n => esc(String(n || '').split(' ')[0]);
  const hr = new Date().getHours(), greet = hr < 12 ? 'صباح الخير' : 'مساء الخير';
  let title = '', sub = '', chips = [];
  if (S.role === 'coordinator') {
    const P = S.profiles;
    title = `${greet}، منسق الموهوبين`; sub = 'لوحة اكتشاف ورعاية الموهوبين في المجمع';
    chips = [['👥', P.length, 'طالب'], ['🧠', P.filter(x => x.result).length, 'أدّوا الاختبار'], ['⭐', P.filter(x => x.category === 'strong').length, 'مرشح قوي'], ['🗂️', (S.questions || []).filter(q => q.status === 'active').length || Object.values(getBank()).reduce((x, l) => x + l.length, 0), 'سؤال معتمد']];
  } else if (S.role === 'teacher') {
    title = `${greet}، أ. ${first(S.user.name)}`; sub = 'ملاحظتك في الفصل تكشف مواهب قد لا يكشفها الاختبار';
    chips = [['📋', S.nominations.filter(n => n.by === 'teacher' && n.byName === 'أ. ' + S.user.name).length, 'ترشيحاتي'], ['🔍', S.profiles.filter(x => x.flags.some(f => f.k === 'unnoticed')).length, 'يستحقون نظرة'], ...(S.user.canReview ? [['🗂️', 'مراجع', 'أسئلة']] : [])];
  } else if (S.role === 'student' && p) {
    title = `أهلًا يا ${first(p.name)} 👋`; sub = 'اكتشف قدراتك، وتدرّب، واستعد لمقياس موهبة';
    chips = [['🎓', stageName(p.stage), 'الصف ' + esc(p.grade)], ['🧭', LEVELS[levelOf(p.stage, p.grade)].name.replace('المستوى ', ''), 'المستوى'], ...(p.result ? [['📊', p.result.total + '%', 'نتيجتي']] : [])];
  } else if (S.role === 'parent' && p) {
    const nm = p.name.split(' ').filter(w => w && w !== 'بن'); title = `ولي أمر الطالب ${esc(nm.length > 1 ? nm[0] + ' ' + nm[nm.length - 1] : p.name)}`; sub = 'تابع قدرات ابنك، وتعرّف على طريق التسجيل في موهبة';
    chips = [['🎓', stageName(p.stage), 'الصف ' + esc(p.grade)], ...(p.index !== null && p.index !== undefined ? [['⭐', p.index, 'مؤشر الموهبة']] : []), ['📝', p.result ? 'أدّى' : 'لم يؤدِّ', 'الاختبار']];
  }
  return `<section class="phero no-print"><div class="pb b1"></div><div class="pb b2"></div>
    <div class="phero-in"><div class="phero-t"><h1>${title}</h1><p>${sub}</p></div>
    <div class="phero-chips">${chips.map(([ic, v, l]) => `<div class="pchip"><span class="pci">${ic}</span><div><b>${v}</b><small>${l}</small></div></div>`).join('')}</div></div></section>`;
}
function tabs(list) {
  if (!list.find(t => t[0] === S.tab)) S.tab = list[0][0];
  return pageHero() + `<nav class="tabs no-print">${list.map(([k, t]) => `<button class="tab ${S.tab === k ? 'on' : ''}" data-act="tab" data-v="${k}">${t}</button>`).join('')}</nav>`;
}

// ---------------- الدخول ----------------
const ROLES = {
  parent: { ic: '👨‍👩‍👦', t: 'ولي الأمر', d: 'تابع تقرير ابنك وقدراته، وتعرّف على طريقة التسجيل في موهبة.', g: 'linear-gradient(135deg,#f08a24,#f5c13b)' },
  student: { ic: '🚀', t: 'الطالب', d: 'اكتشف قدراتك في اختبار تجريبي ممتع على محاور مقياس موهبة.', g: 'linear-gradient(135deg,#2b9fd8,#5fd0c5)' },
  teacher: { ic: '🧭', t: 'المعلم', d: 'رشّح طلابك المتميزين بقائمة سمات علمية، وتابع التنبيهات.', g: 'linear-gradient(135deg,#6cb33f,#1f7a4d)' },
  coordinator: { ic: '⭐', t: 'منسق الموهوبين', d: 'لوحة التحكم والتحليل وإدارة الطلاب والترشيحات.', g: 'linear-gradient(135deg,#c8372d,#e0a526)' },
};
function loginModal(r) {
  S.form.loginRole = r;
  let form = '';
  if (r === 'parent' || r === 'student') form = `
    <div class="field"><label>رمز الطالب</label><input id="lCode" placeholder="مثال: M1234" autocomplete="off" style="direction:ltr;text-align:right"></div>
    <div class="field"><label>الرقم السري</label><input id="lPin" type="password" inputmode="numeric" placeholder="6 أرقام" style="direction:ltr;text-align:right"></div>
    <p class="muted" style="font-size:12.5px;margin:-4px 0 12px">تجد الرمز والرقم السري في بطاقة الدخول التي تسلّمها المدرسة.</p>`;
  else if (db.mode === 'firebase') form = `<p class="muted center" style="margin-top:0">${r === 'teacher' ? 'ادخل بحساب Google الذي أضافه منسق الموهوبين.' : 'ادخل بحساب Google الخاص بالمنسق.'}</p>`;
  else if (r === 'teacher') form = `
    <div class="field"><label>اسم المعلم</label><input id="lName" placeholder="الاسم كما سيظهر في الترشيح"></div>
    <div class="field"><label>كلمة مرور المعلمين</label><input id="lPass" type="password"></div>`;
  else form = `<div class="field"><label>كلمة مرور المنسق</label><input id="lPass" type="password"></div>`;
  const demo = db.mode === 'local' ? `<div class="hint">الوضع التجريبي: المنسق <b>${DEMO_PASSWORDS.coordinator}</b> · المعلمون <b>${DEMO_PASSWORDS.teacher}</b> · الرقم السري للطلاب التجريبيين <b>123456</b>.</div>` : '';
  const R = ROLES[r];
  modal(`<div class="lm"><div class="lm-ic" style="background:${R.g}">${R.ic}</div><h2>دخول ${R.t}</h2>
    <form id="loginForm">${form}<button class="btn big" style="width:100%">${db.mode === 'firebase' && (r === 'teacher' || r === 'coordinator') ? '<span class="g-ic">G</span> الدخول بحساب Google' : 'دخول'}</button><div class="err" id="lErr"></div></form>${demo}</div>`);
  setTimeout(() => $('#loginForm input')?.focus(), 50);
}
function viewLogin() {
  const steps = [
    ['🔎', 'الترشيح', 'يرشّح المعلم أو ولي الأمر الطالب بقائمة سمات سلوكية.'],
    ['🧠', 'الفرز الشامل', 'اختبار قدرات تجريبي لكل الطلاب، لا للمرشحين فقط.'],
    ['📊', 'التحليل الذكي', 'ترتيب مئيني بين الأقران، وكشف الموهوب الخفي تلقائيًا.'],
    ['🏅', 'مؤشر الموهبة', 'مؤشر مركّب من الاختبار وملاحظة المعلم وولي الأمر.'],
    ['🌱', 'الرعاية والمتابعة', 'توصيات رعاية، وترشيح لموهبة، ومتابعة عبر السنوات.'],
  ];
  const AB = Object.values(ABILITIES), ABIC = ['📖', '📐', '🔬', '🧩'];
  // أسطرلاب ذهبي: حلقات متدرجة تدور ببطء، والقدرات الأربع كواكب على مداراتها
  const ticks = Array.from({ length: 72 }, (_, i) => { const a = i * 5 * Math.PI / 180, r1 = 232, r2 = i % 6 ? 224 : 214; return `<line x1="${250 + r1 * Math.cos(a)}" y1="${250 + r1 * Math.sin(a)}" x2="${250 + r2 * Math.cos(a)}" y2="${250 + r2 * Math.sin(a)}"/>`; }).join('');
  const nums = ['١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩', '١٠', '١١', '١٢'].map((n, i) => { const a = (i * 30 - 90) * Math.PI / 180; return `<text x="${250 + 200 * Math.cos(a)}" y="${250 + 200 * Math.sin(a) + 5}">${n}</text>`; }).join('');
  const star = (cx, cy, r) => { const p = []; for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, rr = i % 2 ? r * 0.62 : r; p.push(`${(cx + rr * Math.cos(a)).toFixed(1)},${(cy + rr * Math.sin(a)).toFixed(1)}`); } return `<polygon points="${p.join(' ')}"/>`; };
  const astro = `<svg class="lx-astro" viewBox="0 0 500 500" aria-hidden="true">
    <defs><linearGradient id="lxg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f6dc93"/><stop offset=".5" stop-color="#d4a64a"/><stop offset="1" stop-color="#8f6a22"/></linearGradient>
      <radialGradient id="lxc" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#1b6b4f"/><stop offset="1" stop-color="#062019"/></radialGradient></defs>
    <circle cx="250" cy="250" r="246" fill="url(#lxc)" opacity=".55"/>
    <g class="lx-rot1" stroke="url(#lxg)" fill="none"><circle cx="250" cy="250" r="236" stroke-width="1.5"/><circle cx="250" cy="250" r="210" stroke-width=".8" opacity=".6"/><g stroke-width="1.2">${ticks}</g></g>
    <g class="lx-rot2" fill="#e9c877" font-size="15" font-family="Cairo" text-anchor="middle" opacity=".85">${nums}</g>
    <g class="lx-rot3" stroke="url(#lxg)" fill="none" stroke-width="1"><circle cx="250" cy="250" r="160" stroke-dasharray="2 7"/><ellipse cx="250" cy="250" rx="160" ry="62" opacity=".55"/><ellipse cx="250" cy="250" rx="62" ry="160" opacity=".55"/>${star(250, 250, 120).replace('<polygon', '<polygon opacity=".35"')}</g>
    <circle cx="250" cy="250" r="92" fill="#fbf7ec" stroke="url(#lxg)" stroke-width="4"/><circle cx="250" cy="250" r="100" fill="none" stroke="url(#lxg)" stroke-width="1" opacity=".7"/>
  </svg>`;
  return `
  <section class="lx-hero">
    <div class="lx-pattern" aria-hidden="true"></div><div class="lx-glow g1"></div><div class="lx-glow g2"></div>
    <div class="lx-stars" aria-hidden="true">${Array.from({ length: 26 }, (_, i) => `<i style="--x:${(i * 37) % 100}%;--y:${(i * 53) % 100}%;--d:${(i % 7) * 0.6}s;--s:${1 + (i % 3)}px"></i>`).join('')}</div>
    <nav class="lx-nav">
      <div class="lx-brand"><span class="lx-logo"><img src="assets/logo.png" alt="شعار مجمع مدارس مشكاة الشعلة الأهلية"></span><span class="lx-logo"><img src="assets/gifted.png" alt="شعار وحدة رعاية الموهوبين"></span>
        <div><b>${SITE.schoolName}</b><small>وحدة رعاية الموهوبين</small></div></div>
      <span class="lx-mode ${db.mode === 'firebase' ? 'live' : ''}">${db.mode === 'firebase' ? '● متصل' : 'وضع تجريبي'}</span>
    </nav>
    <div class="lx-in">
      <div class="lx-txt">
        <div class="lx-eyebrow"><i></i>منصة اكتشاف ورعاية الموهوبين<i></i></div>
        <h1 class="lx-h1">كشّاف<br><span>الموهوبين</span></h1>
        <p class="lx-lead">نكتشف الموهبة الكامنة في أبنائنا ${SCOPE_TEXT}، بمنهجية تجمع الاختبار والملاحظة والتحليل، ونرافقهم حتى يصلوا إلى «موهبة».</p>
        <div class="lx-cta">
          <a href="#roles" class="lx-btn gold" data-act="scrollRoles"><span>ابدأ الآن</span><b>←</b></a>
          <button class="lx-btn line" data-act="publicGuide"><span>📘 دليل موهبة</span></button>
          <button class="lx-btn line" data-act="publicComps"><span>🏆 دليل المسابقات</span></button>
        </div>
        ${isStandalone() ? '' : '<button class="lx-install" data-act="installApp">📱 ثبّت المنصة كتطبيق على جوالك</button>'}
      </div>
      <div class="lx-art">
        ${astro}
        <img class="lx-core" src="assets/gifted.png" alt="">
        <div class="lx-orbit">${AB.map((a, i) => `<div class="lx-planet p${i}" style="--c:${a.color}"><span>${ABIC[i]}</span><b>${a.short}</b></div>`).join('')}</div>
      </div>
    </div>
    <div class="lx-stats">${[['8', 'صفوف دراسية', 'من الثالث الابتدائي حتى الأول الثانوي'], ['4', 'قدرات عقلية', 'محاور مقياس موهبة'], ['3', 'مصادر للكشف', 'اختبار، معلم، ولي أمر'], ['13', 'مسابقة', 'في دليل المسابقات']].map(([n, t, d]) => `<div><b>${n}</b><span>${t}</span><small>${d}</small></div>`).join('')}</div>
  </section>

  <div class="lx-page">
  <section class="lx-sec" id="roles">
    <div class="lx-head"><span class="lx-kick">بوابات الدخول</span><h2>من أنت؟</h2><p>اختر بوابتك للدخول إلى المنصة</p></div>
    <div class="lx-roles">${Object.entries(ROLES).map(([k, R], i) => `
      <button class="lx-role" data-act="pickRole" data-v="${k}" style="--i:${i}">
        <span class="lx-medal">${R.ic}</span><h3>${R.t}</h3><p>${R.d}</p><span class="lx-go">دخول <b>←</b></span>
      </button>`).join('')}</div>
  </section>

  <section class="lx-sec">
    <div class="lx-head"><span class="lx-kick">ماذا تقدم المنصة؟</span><h2>كل ما يحتاجه الموهوب في مكان واحد</h2><p>من اكتشاف الموهبة إلى رعايتها والمنافسة بها</p></div>
    <div class="lx-bento">${[
      ['🧠', 'اختبار قدرات تجريبي', 'على محاور مقياس موهبة الأربعة، بنتيجة مئينية وخريطة قدرات لكل طالب.', 'big'],
      ['🏫', 'اختبار محاكٍ في المدرسة', 'حجز المقعد، وتذكرة بالقاعة، وأقسام موقوتة كالمقياس الحقيقي.', ''],
      ['🎯', 'تدريب حر', 'مئات الأسئلة من حقائب الوحدة، بالأشكال ونصوص القراءة.', ''],
      ['📊', 'تقرير لولي الأمر', 'المئين والقدرات والتوصيات، ومتابعة موعد اختبار موهبة ونتيجته.', ''],
      ['🏆', 'المسابقات والتحديات', 'ترشيح بموافقة ولي الأمر، وتحدٍّ أسبوعي ولوحة شرف.', ''],
      ['🤖', 'المساعد الذكي «نبيه»', 'يجيب عن أسئلتك عن المنصة وموهبة في أي وقت، بلغة بسيطة.', 'wide'],
    ].map(([ic, t, d, cls], i) => `<div class="lx-card ${cls}" style="--i:${i}"><span class="lx-medal sm">${ic}</span><h3>${t}</h3><p>${d}</p></div>`).join('')}</div>
  </section>

  <section class="lx-sec">
    <div class="lx-head"><span class="lx-kick">منهجية الكشف</span><h2>كيف نكتشف الموهوب؟</h2><p>خمس مراحل متكاملة، لأن الموهبة لا يكشفها اختبار واحد</p></div>
    <div class="lx-path">${steps.map((st, i) => `<div class="lx-step" style="--i:${i}"><div class="lx-dia"><span>${i + 1}</span></div><div class="lx-sic">${st[0]}</div><h3>${st[1]}</h3><p>${st[2]}</p></div>`).join('')}</div>
  </section>

  <section class="lx-sec">
    <div class="lx-head"><span class="lx-kick">ماذا نقيس؟</span><h2>القدرات الأربع</h2><p>نفس محاور مقياس موهبة للقدرات العقلية المتعددة</p></div>
    <div class="lx-abil">${AB.map((a, i) => `<div class="lx-ab" style="--c:${a.color}"><span class="lx-abic">${ABIC[i]}</span><h3>${a.name}</h3><p>${['المفردات والتناظر وفهم المقروء', 'الأنماط العددية والتصور المكاني', 'الظواهر العلمية والآلات والقوى', 'التفكير المرن وحل المشكلات'][i]}</p></div>`).join('')}</div>
  </section>

  <section class="lx-sec lx-comp">
    <div class="lx-head"><span class="lx-kick">ما بعد الاكتشاف</span><h2>مسابقات نرشّح لها الموهوبين</h2><p>لمن تناسب كل مسابقة، وما المهارات التي تحتاجها، ومتى يفتح التسجيل</p></div>
    <div class="lx-marquee"><div>${[0, 1].map(() => ['نسمو', 'كانجارو موهبة', 'كاوست للرياضيات', 'موهوب', 'بيبراس', 'أولمبياد الروبوت WRO', 'FIRST', 'إبداع', 'SRSI', 'ELO', 'Spelling Bee'].map(n => `<span>✦ ${n}</span>`).join('')).join('')}</div></div>
    <div style="text-align:center;margin-top:26px"><button class="lx-btn gold" data-act="publicComps"><span>🏆 افتح دليل المسابقات</span><b>←</b></button></div>
  </section>

  <section class="lx-band">
    <div><h2>هل ابنك مؤهل للتسجيل في موهبة؟</h2><p>اعرف الصفوف المستهدفة، وخطوات التسجيل خطوة بخطوة، وموعد فتح التسجيل.</p></div>
    <button class="lx-btn dark" data-act="publicGuide"><span>افتح دليل موهبة</span><b>←</b></button>
  </section>
  </div>

  <footer class="lx-foot">
    <div class="lx-brand"><span class="lx-logo"><img src="assets/logo.png" alt=""></span><span class="lx-logo"><img src="assets/gifted.png" alt=""></span></div>
    <b>${SITE.schoolName}</b><span>وحدة رعاية الموهوبين — ${SITE.platformName} — الإصدار ${APP_VERSION}</span>
  </footer>`;
}
async function doLogin(e) {
  e.preventDefault();
  const r = S.form.loginRole, err = $('#lErr'), btn = e.target.querySelector('button');
  btn.disabled = true; err.textContent = '';
  try {
    if (r === 'parent' || r === 'student') {
      const key = await db.studentLogin($('#lCode').value.trim(), $('#lPin').value.trim());
      if (!key) throw new Error('رمز الطالب أو الرقم السري غير صحيح.');
      S.user = { id: key };
    } else {
      const u = await db.staffLogin(r, { name: $('#lName')?.value.trim(), pass: $('#lPass')?.value });
      if (!u) throw new Error(r === 'teacher' && !$('#lName')?.value.trim() ? 'اكتب اسمك.' : 'كلمة المرور غير صحيحة.');
      if (u.role !== r) throw new Error('هذا الحساب ليس حساب ' + (r === 'teacher' ? 'معلم.' : 'المنسق.'));
      S.user = u;
    }
    S.role = r; S.tab = null; session({ role: S.role, user: S.user }); closeModal(); window.scrollTo(0, 0);
    app.innerHTML = '<div class="empty">جارٍ تحميل البيانات…</div>';
    await loadAll(); render();
  } catch (x) { err.innerHTML = isQuota(x) ? `🎟️ انتهت المقاعد المتاحة اليوم، وستُتاح مرة أخرى <b>${quotaWhen()}</b> بتوقيت السعودية.` : esc(x.code === 'auth/popup-closed-by-user' ? 'أُغلقت نافذة الدخول.' : (x.message || 'تعذر الدخول')); btn.disabled = false; }
}

// ---------------- دليل موهبة ----------------
function countdown() {
  const o = S.settings.regOpen, c = S.settings.regClose;
  if (!o || !c) return `<p class="muted center">لم يُعلن موعد التسجيل لهذا العام بعد. تابع موقع موهبة، وسيحدّث المنسق المواعيد هنا فور إعلانها.</p>`;
  const now = new Date(), open = new Date(o + 'T00:00:00'), close = new Date(c + 'T23:59:59');
  let target, label;
  if (now < open) { target = open; label = 'يُفتح التسجيل بعد'; }
  else if (now <= close) { target = close; label = 'التسجيل مفتوح الآن! يُغلق بعد'; }
  else return `<p class="center"><b>أُغلق التسجيل لهذا العام</b> (${esc(o)} — ${esc(c)}).</p>`;
  const ms = target - now, d = Math.floor(ms / 864e5), h = Math.floor(ms % 864e5 / 36e5), m = Math.floor(ms % 36e5 / 6e4);
  return `<p class="center" style="margin:0"><b>${label}</b></p><div class="count"><div><b>${d}</b><small>يوم</small></div><div><b>${h}</b><small>ساعة</small></div><div><b>${m}</b><small>دقيقة</small></div></div>
    <p class="center muted" style="font-size:13px;margin:0">فترة التسجيل: من ${esc(o)} إلى ${esc(c)}</p>`;
}
function eligibilityResult(stage, grade) {
  if (!stage || !grade) return '';
  const e = MAWHIBA.eligibility.find(x => x.stage === stage && x.grade === grade);
  const internal = stage === 'primary' && grade === 'الثالث';
  const sup = !internal && MAWHIBA.supportedGrades.some(x => x.stage === stage && x.grade === grade);
  if (!e) return `<div class="elig no">الصف ${esc(grade)} ${stageName(stage)} ليس ضمن الصفوف المستهدفة في المقياس هذا العام. الصفوف المستهدفة من الثالث الابتدائي إلى الأول الثانوي. يمكنه المشاركة في برامج موهبة التي لا تتطلب المقياس (انظر أسفل الصفحة).</div>`;
  return `<div class="elig ok">✅ مؤهل للتسجيل — <b>${e.level}</b>، والعمر المستهدف لهذا الصف ${e.age} سنة.${sup ? '<br>⭐ صفه من صفوف <b>الترشيح المدعوم</b>: قد يحصل على مقعد مجاني بترشيح المدرسة، فتواصل مع منسق الموهوبين.' : ''}${internal ? '<br>🏫 <b>تنويه:</b> ' + INTERNAL_NOTE + ' ويمكن لولي الأمر تسجيله في المقياس بنفسه إن رغب.' : ''}<br>تذكّر: يؤدي الطالب المقياس مرة واحدة فقط في كل مستوى.</div>`;
}
function viewMawhiba(child) {
  const st = S.form.eStage || child?.stage || '', gr = S.form.eGrade || child?.grade || '';
  return `
  <div class="card" style="background:linear-gradient(135deg,#1f7a4d,#16603c);color:#fff;border:0">
    <h2 style="color:#fff">دليل التسجيل في موهبة</h2>
    <p style="margin:0;opacity:.95">${MAWHIBA.about}</p>
  </div>
  <div class="grid g2">
    <div class="card"><h3>⏳ موعد التسجيل</h3>${countdown()}</div>
    <div class="card"><h3>🔎 هل ابني مؤهل؟</h3>
      <div class="row"><select id="eStage" style="flex:1"><option value="">المرحلة</option>${Object.entries(STAGES).map(([k, v]) => `<option value="${k}" ${st === k ? 'selected' : ''}>${v.name}</option>`).join('')}</select>
      <select id="eGrade" style="flex:1"><option value="">الصف</option>${st ? STAGES[st].grades.map(g => `<option ${gr === g ? 'selected' : ''}>${g}</option>`).join('') : ''}</select></div>
      <div id="eRes">${eligibilityResult(st, gr)}</div>
    </div>
  </div>
  <div class="card"><h3>📝 خطوات التسجيل في مقياس موهبة</h3>
    <p style="margin-top:0">${MAWHIBA.intro}${S.settings.regClose ? ` <b style="color:var(--r)">آخر موعد للتسجيل: ${new Date(S.settings.regClose + 'T12:00:00').toLocaleDateString('ar-SA-u-ca-gregory-nu-arab', { day: 'numeric', month: 'long', year: 'numeric' })}.</b>` : ''}</p>
    <ol class="steps">${MAWHIBA.steps.map(s => `<li><b>${s.t}</b><p>${s.d}</p></li>`).join('')}</ol>
    <div class="row">${MAWHIBA.links.map(l => `<a class="btn sec sm" href="${l.u}" target="_blank" rel="noopener">${l.t} ↗</a>`).join('')}</div></div>
  <div class="card"><h3>🎬 شرح التسجيل بالفيديو</h3>
    <p class="muted" style="margin-top:0">${MAWHIBA.video.title} — قناة ${MAWHIBA.video.channel}</p>
    <div class="vid"><iframe src="https://www.youtube-nocookie.com/embed/${MAWHIBA.video.id}?rel=0" title="${MAWHIBA.video.title}" loading="lazy" allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div>
    <div class="row" style="margin-top:10px"><a class="btn sec sm" href="https://www.youtube.com/watch?v=${MAWHIBA.video.id}" target="_blank" rel="noopener">إذا لم يعمل الفيديو، شاهده على يوتيوب ↗</a></div></div>
  <div class="grid g2">
    <div class="card"><h3>📊 ماذا يقيس المقياس؟</h3>${MAWHIBA.axes.map((a, i) => `<div class="note"><span style="color:${Object.values(ABILITIES)[i].color};font-weight:800">●</span><span>${a}</span></div>`).join('')}
      <p class="muted" style="font-size:13px">الاختبار التجريبي في هذه المنصة يقيس نفس المحاور الأربعة، فيعرف ولي الأمر أين يحتاج ابنه إلى تدريب قبل المقياس الرسمي.</p></div>
    <div class="card"><h3>⚠️ تنبيهات مهمة</h3>${MAWHIBA.notes.map(n => `<div class="note"><span>•</span><span>${n}</span></div>`).join('')}</div>
  </div>
  <div class="card"><h3>🏅 برامج من موهبة لا تتطلب المقياس</h3><div class="row">${MAWHIBA.noTestPrograms.map(p => `<span class="badge b-reg" style="font-size:14px;padding:6px 14px">${p}</span>`).join('')}</div></div>
  <p class="center" style="font-weight:800;color:var(--em2);margin:6px 0">${MAWHIBA.signature}</p>
  <p class="muted center" style="font-size:12.5px">التفاصيل قد تتغير سنويًا، والمرجع النهائي هو موقع موهبة ومنصة سديد.</p>`;
}

// ---------------- ملف الطالب (تقرير) ----------------
const RECS = {
  lang: 'المناظرات والإلقاء، والكتابة الإبداعية، والقراءة المتقدمة ومناقشتها.',
  math: 'كانجارو موهبة، وأولمبياد الرياضيات، والألغاز الهندسية، والبرمجة.',
  sci: 'الأولمبياد الوطني للإبداع العلمي «إبداع»، والمشاريع العلمية، والروبوت.',
  flex: 'بيبراس موهبة (التفكير الحاسوبي)، وألعاب الاستراتيجية، وبرامج التفكير مثل كورت.',
};
function stageAvg(stage) {
  const rs = S.profiles.filter(p => p.stage === stage && p.result).map(p => p.result);
  if (!rs.length) return null;
  return Object.fromEntries(AB_KEYS.map(a => [a, Math.round(rs.reduce((x, r) => x + r.scores[a], 0) / rs.length)]));
}
function levelAvg(level) {
  const rs = S.profiles.filter(p => p.result && p.level === level).map(p => p.result);
  if (!rs.length) return null;
  return Object.fromEntries(AB_KEYS.map(a => [a, Math.round(rs.reduce((x, r) => x + r.scores[a], 0) / rs.length)]));
}
function profileHTML(p, coord) {
  const cat = CATEGORY[p.category], r = p.result;
  const top = r ? [...AB_KEYS].sort((a, b) => r.scores[b] - r.scores[a]).slice(0, 2) : [];
  return `
  <div class="row"><div><h2 style="margin:0">${esc(p.name)}</h2><div class="muted">${stageName(p.stage)} — الصف ${esc(p.grade)} ${p.section ? '/ ' + esc(p.section) : ''} ${coord ? `— الرمز <b>${esc(p.code)}</b>` : ''}</div>${isInternalOnly(p) ? '<span class="badge b-internal" title="' + INTERNAL_NOTE + '">🏫 ترشيح داخلي فقط</span>' : ''}</div>
  <span class="sp"></span><span class="badge ${cat.cls}" style="font-size:15px;padding:5px 16px">${cat.t}</span></div>
  <div class="grid g4" style="margin:16px 0">
    <div class="kpi g"><div class="v">${p.index ?? '—'}</div><div class="l">مؤشر الموهبة (من 100)</div></div>
    <div class="kpi b"><div class="v">${fmtPct(p.pct)}</div><div class="l">ترتيبه المئيني بين أقرانه</div></div>
    <div class="kpi y"><div class="v">${p.teacherScore ?? '—'}</div><div class="l">تقدير المعلمين</div></div>
    <div class="kpi r"><div class="v">${p.parentScore ?? '—'}</div><div class="l">تقدير ولي الأمر</div></div>
  </div>
  ${p.category === 'review' ? `<div class="hint" style="margin:0 0 12px">أدّى الطالب الاختبار حديثًا. سيظهر ترتيبه بين أقرانه ومؤشر الموهبة بعد أن يراجع منسق الموهوبين النتائج.</div>` : ''}
  ${p.flags.length ? `<div style="margin-bottom:12px">${p.flags.map(f => `<span class="flag ${f.k}">${f.t}</span>`).join('')}</div>` : ''}
  ${r ? `<div class="grid g2">
    <div class="card"><h3>ملف القدرات</h3>${radar(r.scores, 260, p.stageAvg || levelAvg(p.level))}<div class="chart-legend center" style="justify-content:center"><span><i style="background:#1f7a4d"></i>الطالب</span><span><i style="background:#9aa8a1"></i>متوسط ${LEVELS[p.level]?.name || 'المستوى'}</span></div></div>
    <div class="card"><h3>الدرجات حسب المحور</h3>${abilityBars(r.scores)}
      <p style="margin:6px 0 0">الدرجة الكلية: <b>${r.total}%</b> — ${LEVELS[p.level]?.name || ''} — تاريخ الاختبار: ${esc(r.date)}</p>
      ${p.abPct ? `<p class="muted" style="font-size:13px;margin:4px 0 0">ترتيبه المئيني في كل محور: ${AB_KEYS.map(a => `${ABILITIES[a].short} ${p.abPct[a]}%`).join(' · ')}</p>` : ''}</div>
  </div>
  <div class="card"><h3>💡 توصيات الرعاية</h3>
    <p>أبرز نقاط القوة: <b>${top.map(a => ABILITIES[a].name).join('، ')}</b>.</p>
    ${top.map(a => `<div class="note"><span style="color:${ABILITIES[a].color}">●</span><span><b>${ABILITIES[a].short}:</b> ${RECS[a]}</span></div>`).join('')}
  </div>` : `<div class="card empty">لم يؤدِّ الطالب الاختبار التجريبي بعد.</div>`}
  ${(p.history || []).length ? `<div class="card"><h3>📅 سجل الأعوام السابقة</h3><div class="tbl"><table><tr><th>العام</th><th>المستوى</th><th>الدرجة الكلية</th>${AB_KEYS.map(a => `<th>${ABILITIES[a].short}</th>`).join('')}</tr>
    ${(r ? [{ year: curYear() + ' (الحالي)', total: r.total, level: p.level, scores: r.scores }] : []).concat(p.history).map(hh => `<tr><td><b>${esc(hh.year)}</b></td><td>${LEVELS[hh.level]?.name || '—'}</td><td>${hh.total}%</td>${AB_KEYS.map(a => `<td>${hh.scores?.[a] ?? '—'}%</td>`).join('')}</tr>`).join('')}</table></div></div>` : ''}
  <div class="card"><h3>الترشيحات (${p.nominations.length})</h3>
    ${p.nominations.length ? p.nominations.map(n => `<div class="note"><span>${n.by === 'teacher' ? '📋' : '👨‍👦'}</span><span><b>${esc(n.byName)}</b>${n.by === 'teacher' ? ` <span class="muted">(${domName(n)})</span>` : ''} — تقدير ${n.score}/100 — ${esc(n.date)}${n.note ? `<br><span class="muted">${esc(n.note)}</span>` : ''}</span></div>`).join('') : '<p class="muted">لا توجد ترشيحات.</p>'}
  </div>
  ${p.challenge?.answered ? `<div class="card"><h3>🧩 التحديات الأسبوعية</h3><p style="margin:0">شارك في <b>${p.challenge.answered}</b> تحديًا، وحصل على <b style="color:var(--gold)">★ ${p.challenge.stars}</b> نجمة${p.challenge.stars >= 5 ? ' — <span class="flag talent">متميز في التحديات ⭐</span>' : ''}.</p></div>` : ''}
  ${studentProgramsHTML(p, esc)}
  ${ach.listHTML(p.id, p.achievements, { canAdd: coord || S.role === 'parent' || S.role === 'student' })}
  <div class="card"><h3>موهبة</h3><p style="margin:0">${p.mawhiba?.registered ? '✅ مسجّل في المقياس' : '⬜ لم يُسجَّل بعد'}${p.mawhiba?.score ? ` — الدرجة: <b>${esc(p.mawhiba.score)}</b>` : ''}</p></div>
  <div class="row no-print"><button class="btn sec" data-act="print">🖨️ طباعة التقرير</button>
    ${coord ? `<button class="btn sec" data-act="waOne" data-id="${p.id}">💬 واتساب لولي الأمر</button><span class="sp"></span><button class="btn ghost sm" data-act="editStudent" data-id="${p.id}">تعديل البيانات</button>
    ${p.testedCount ? `<button class="btn ghost sm" data-act="resetTest" data-id="${p.id}">السماح بإعادة الاختبار</button>` : ''}
    <button class="btn red sm" data-act="delStudent" data-id="${p.id}">حذف الطالب</button>` : ''}</div>`;
}

// ---------------- المنسق ----------------
function viewCoordinator() {
  const t = tabs([['dash', 'لوحة المؤشرات'], ['students', 'الطلاب'], ['analysis', 'تحليل الاختبارات'], ['bank', 'بنك الأسئلة'], ['programs', 'برامج الرعاية'], ['mock', 'الاختبار المدرسي'], ['challenges', 'التحديات'], ['wa', 'رسائل واتساب'], ['noms', 'الترشيحات'], ['mwt', 'متابعة موهبة'], ['mwc', 'فصول موهبة'], ['comps', 'المسابقات'], ['guide', 'دليل موهبة'], ['settings', 'الإعدادات']]);
  if (S.tab === 'comps') return t + cp.view('coordinator');
  if (S.tab === 'mwt') return t + mt.coordView();
  if (S.tab === 'mwc') return t + mt.classesView();
  const body = { dash: coordDash, students: coordStudents, analysis: coordAnalysis, bank: qb.view, programs: pr.view, mock: mk.coordView, challenges: ch.coordView, wa: wa.view, noms: coordNoms, guide: () => viewMawhiba(), settings: coordSettings }[S.tab]();
  return t + body;
}
function coordDash() {
  const P = S.profiles, tested = P.filter(p => p.result);
  const strong = P.filter(p => p.category === 'strong'), hidden = P.filter(p => p.flags.some(f => f.k === 'hidden' || f.k === 'unnoticed'));
  const sup = P.filter(p => p.flags.some(f => f.k === 'supported'));
  const top = [...P].filter(p => p.index !== null).sort((a, b) => b.index - a.index).slice(0, 10);
  const stageRows = Object.keys(STAGES).map(s => {
    const ps = P.filter(p => p.stage === s), avg = stageAvg(s);
    return `<div class="card"><div class="row"><h3 style="margin:0">المرحلة ${STAGES[s].name}</h3><span class="sp"></span><span class="muted">${ps.filter(p => p.result).length} / ${ps.length} أدّوا الاختبار</span></div>
      <div style="margin-top:10px">${avg ? abilityBars(avg, 'متوسط درجات المرحلة') : '<p class="muted">لا توجد نتائج بعد.</p>'}</div>
      <p style="margin:0">مرشحون أقوياء: <b>${ps.filter(p => p.category === 'strong').length}</b> · واعدون: <b>${ps.filter(p => p.category === 'promising').length}</b></p></div>`;
  }).join('');
  return `
  <div class="row"><div><h1>لوحة المؤشرات</h1><p class="sub">صورة شاملة لاكتشاف الموهوبين ${SCOPE_TEXT}.${S.outOfScope ? ` <small>(${S.outOfScope} طالبًا من صفوف أخرى محفوظون ومخفيون)</small>` : ''}</p></div><span class="sp"></span><button class="btn gold" data-act="openReport">📄 تقرير الإدارة</button></div>
  <div class="grid g4" style="margin-bottom:16px">
    <div class="kpi"><div class="v">${P.length}</div><div class="l">طالب في المنصة</div></div>
    <div class="kpi b"><div class="v">${tested.length}</div><div class="l">أدّوا الاختبار التجريبي (${P.length ? Math.round(tested.length / P.length * 100) : 0}%)</div></div>
    <div class="kpi g"><div class="v">${strong.length}</div><div class="l">مرشح قوي</div></div>
    <div class="kpi r"><div class="v">${hidden.length}</div><div class="l">موهوب خفي / لم يُلحظ</div></div>
    <div class="kpi y"><div class="v">${P.filter(p => p.mawhiba?.registered).length}</div><div class="l">مسجّلون في موهبة</div></div>
  </div>
  <div class="grid g2">
    <div class="card"><h3>🏆 أعلى 10 في مؤشر الموهبة</h3><div class="tbl"><table><tr><th>#</th><th>الطالب</th><th>المرحلة</th><th>المؤشر</th><th>التصنيف</th></tr>
      ${top.map((p, i) => `<tr><td>${i + 1}</td><td><a href="#" data-act="openStudent" data-id="${p.id}">${esc(p.name)}</a></td><td>${stageName(p.stage)} ${esc(p.grade)}</td><td><b>${p.index}</b></td><td><span class="badge ${CATEGORY[p.category].cls}">${CATEGORY[p.category].t}</span></td></tr>`).join('') || '<tr><td colspan="5" class="empty">لا توجد بيانات</td></tr>'}
    </table></div></div>
    <div class="card"><h3>🔔 تنبيهات الكشف</h3>
      ${hidden.length ? hidden.slice(0, 8).map(p => `<div class="note"><span>🔍</span><span><a href="#" data-act="openStudent" data-id="${p.id}">${esc(p.name)}</a> <span class="muted">(${stageName(p.stage)} ${esc(p.grade)})</span><br>${p.flags.filter(f => f.k === 'hidden' || f.k === 'unnoticed').map(f => `<span class="flag">${f.t}</span>`).join('')}</span></div>`).join('') : '<p class="muted">لا توجد تنبيهات حاليًا.</p>'}
      <h3 style="margin-top:14px">⭐ مقترحون للترشيح المدعوم في موهبة (${sup.length})</h3>
      ${sup.length ? sup.map(p => `<span class="flag supported"><a href="#" data-act="openStudent" data-id="${p.id}" style="color:inherit">${esc(p.name)}</a> — ${stageName(p.stage)} ${esc(p.grade)}</span>`).join('') : '<p class="muted">لا يوجد حاليًا.</p>'}
    </div>
  </div>
  <div class="grid g3">${stageRows}</div>
  ${talentCard()}`;
}
function talentCard() {
  const doms = Object.entries(TALENT_DOMAINS).filter(([k]) => k !== 'cognitive');
  const any = S.profiles.some(p => (p.talents || []).length);
  return `<div class="card"><h3>🌈 مواهب غير أكاديمية رشّحها المعلمون</h3>
    ${any ? `<div class="grid g3">${doms.map(([k, d]) => { const L = S.profiles.filter(p => (p.talents || []).some(t => t.domain === k)).sort((a, b) => b.talents.find(t => t.domain === k).score - a.talents.find(t => t.domain === k).score);
      return `<div><b>${d.ic} ${d.name} (${L.length})</b><div style="margin-top:6px">${L.slice(0, 8).map(p => `<span class="flag talent"><a href="#" data-act="openStudent" data-id="${p.id}" style="color:inherit">${esc(p.name.split(' ')[0])} ${esc(p.name.split(' ').slice(-1)[0])}</a> ${p.talents.find(t => t.domain === k).score}</span>`).join('') || '<span class="muted">—</span>'}</div></div>`; }).join('')}</div>`
      : '<p class="muted">لم يرشّح المعلمون مواهب فنية أو قيادية أو رياضية أو تقنية أو إبداعية بعد. يختار المعلم «نوع الموهبة» عند الترشيح.</p>'}</div>`;
}
function coordStudents() {
  const f = S.form;
  let P = S.profiles;
  if (f.fStage) P = P.filter(p => p.stage === f.fStage);
  if (f.fCat) P = P.filter(p => p.category === f.fCat);
  if (f.fQ) P = P.filter(p => p.name.includes(f.fQ) || p.code.includes(f.fQ.toUpperCase()));
  const sortKey = f.fSort || 'index';
  P = [...P].sort((a, b) => sortKey === 'name' ? a.name.localeCompare(b.name, 'ar') : (b[sortKey] ?? -1) - (a[sortKey] ?? -1));
  return `
  <div class="row"><div><h1>الطلاب</h1><p class="sub">${S.profiles.length} طالبًا — اضغط على الاسم لفتح الملف الكامل.</p></div><span class="sp"></span>
    <button class="btn gold" data-act="noorUpload">📥 رفع ملف الطلاب (نور)</button><button class="btn sec" data-act="addStudent">+ إضافة طالب</button><button class="btn ghost" data-act="importCsv">لصق من Excel</button>
    <input type="file" id="noorFile" accept=".xls,.xlsx" class="hidden">
    <button class="btn ghost" data-act="exportCsv">تصدير</button><button class="btn ghost" data-act="cards">بطاقات الدخول</button></div>
  <div class="card row">
    <input id="fQ" placeholder="بحث بالاسم أو الرمز" value="${esc(f.fQ || '')}" style="flex:2;min-width:180px">
    <select id="fStage" style="flex:1"><option value="">كل المراحل</option>${Object.entries(STAGES).map(([k, v]) => `<option value="${k}" ${f.fStage === k ? 'selected' : ''}>${v.name}</option>`).join('')}</select>
    <select id="fCat" style="flex:1"><option value="">كل التصنيفات</option>${Object.entries(CATEGORY).map(([k, v]) => `<option value="${k}" ${f.fCat === k ? 'selected' : ''}>${v.t}</option>`).join('')}</select>
    <select id="fSort" style="flex:1">${[['index', 'ترتيب: مؤشر الموهبة'], ['pct', 'ترتيب: المئين'], ['academicAvg', 'ترتيب: المعدل'], ['name', 'ترتيب: الاسم']].map(([k, t]) => `<option value="${k}" ${sortKey === k ? 'selected' : ''}>${t}</option>`).join('')}</select>
  </div>
  <div class="tbl"><table><tr><th>الطالب</th><th>المرحلة / الصف</th><th>الرمز</th><th>الاختبار</th><th>المئين</th><th>المعلم</th><th>المعدل</th><th>المؤشر</th><th>التصنيف</th><th>تنبيهات</th></tr>
  ${P.map(p => `<tr><td><a href="#" data-act="openStudent" data-id="${p.id}"><b>${esc(p.name)}</b></a></td><td>${stageName(p.stage)} — ${esc(p.grade)}${p.section ? '/' + esc(p.section) : ''}</td><td>${esc(p.code)}</td>
    <td>${p.result ? p.result.total + '%' : '<span class="muted">—</span>'}</td><td>${fmtPct(p.pct)}</td><td>${p.teacherScore ?? '—'}</td><td>${p.academicAvg ?? '—'}</td>
    <td><b>${p.index ?? '—'}</b></td><td><span class="badge ${CATEGORY[p.category].cls}">${CATEGORY[p.category].t}</span>${isInternalOnly(p) ? '<br><span class="badge b-internal" title="' + INTERNAL_NOTE + '">ترشيح داخلي</span>' : ''}</td>
    <td>${p.flags.filter(x => x.k !== 'ability').map(x => `<span class="flag ${x.k}" title="${x.t}">${x.k === 'hidden' ? 'خفي' : x.k === 'unnoticed' ? 'لم يُلحظ' : 'مدعوم'}</span>`).join('')}</td></tr>`).join('') || '<tr><td colspan="10" class="empty">لا يوجد طلاب مطابقون</td></tr>'}
  </table></div>`;
}
function coordAnalysis() {
  const level = S.form.aLevel || 'L1';
  const rs = S.profiles.filter(p => p.result && p.level === level).map(p => p.result);
  const ia = itemAnalysis(level, rs);
  const avg = levelAvg(level);
  return `
  <h1>تحليل الاختبارات التجريبية</h1><p class="sub">يعتمد التحليل على آخر محاولة لكل طالب.</p>
  <div class="card row"><label style="margin:0">المستوى:</label>${Object.entries(LEVELS).map(([k, v]) => `<button class="btn ${level === k ? '' : 'sec'} sm" data-act="aLevel" data-v="${k}" title="${v.desc}">${v.name}</button>`).join('')}<span class="muted" style="font-size:13px">${LEVELS[level].desc} — بنك ${getBank()[level].length} سؤالًا</span></div>
  <div class="grid g4" style="margin-bottom:16px">
    <div class="kpi b"><div class="v">${rs.length}</div><div class="l">طالبًا أدّوا الاختبار</div></div>
    <div class="kpi g"><div class="v">${rs.length ? Math.round(rs.reduce((x, r) => x + r.total, 0) / rs.length) : '—'}%</div><div class="l">متوسط الدرجة الكلية</div></div>
    <div class="kpi y"><div class="v">${rs.filter(r => r.total >= 80).length}</div><div class="l">حصلوا على 80% فأكثر</div></div>
    <div class="kpi r"><div class="v">${rs.length ? Math.round(rs.reduce((x, r) => x + r.durationSec, 0) / rs.length / 60) : '—'}</div><div class="l">متوسط زمن الإجابة (دقيقة)</div></div>
  </div>
  <div class="grid g2">
    <div class="card"><h3>متوسط المحاور</h3>${avg ? abilityBars(avg) + radar(avg, 220) : '<p class="muted">لا توجد نتائج.</p>'}</div>
    <div class="card"><h3>توزيع الدرجات الكلية</h3>${rs.length ? histogram(rs.map(r => r.total)) : '<p class="muted">لا توجد نتائج.</p>'}
      <p class="muted" style="font-size:13px">الطلاب في العمود الأخير (80–100%) هم المرشحون للتقييم المعمّق.</p></div>
  </div>
  <div class="card"><h3>تحليل الأسئلة</h3>
    <p class="muted" style="font-size:13px;margin-top:0"><b>معامل الصعوبة</b> = نسبة من أجابوا صحيحًا. <b>معامل التمييز</b> = الفرق بين نسبة الإجابة الصحيحة في أعلى 27% وأدنى 27% من الطلاب؛ كلما ارتفع كان السؤال أقدر على تمييز الموهوب (0.4 فأكثر ممتاز، وأقل من 0.2 يحتاج مراجعة).</p>
    ${ia.items.length ? `<div class="tbl"><table><tr><th>#</th><th>السؤال</th><th>المحور</th><th>المستوى</th><th>ظهر لـ</th><th>الصعوبة</th><th>التمييز</th><th>الحكم</th></tr>
    ${ia.items.map((q, i) => `<tr><td>${i + 1}</td><td style="max-width:400px">${esc(q.q)}</td><td>${ABILITIES[q.a].short}</td><td>${['', 'سهل', 'متوسط', 'صعب'][q.d]}</td><td>${q.n}</td>
      <td style="min-width:110px">${q.diff === null ? '—' : q.diff + '% ' + bar(q.diff, '#9aa8a1')}</td><td><b>${q.disc ?? '—'}</b></td>
      <td><span class="badge ${q.note.startsWith('ممتاز') ? 'b-strong' : q.note === 'جيد' ? 'b-reg' : q.note.startsWith('بيانات') ? 'b-none' : 'b-prom'}">${q.note}</span></td></tr>`).join('')}</table></div>
    <p class="muted" style="font-size:12.5px">كل طالب يظهر له 20 سؤالًا مختارة عشوائيًا من البنك بتوازن بين القدرات ومستويات الصعوبة، لذلك يُحسب كل سؤال على من ظهر لهم فقط، ويحتاج 3 إجابات على الأقل.</p>`
      : `<p class="muted">يحتاج تحليل الأسئلة إلى 4 نتائج على الأقل في هذا المستوى (المتوفر: ${ia.n}).</p>`}
  </div>
  ${accuracyHTML()}`;
}
// دقة الكشف: مقارنة مؤشر الموهبة بدرجات مقياس موهبة الرسمي التي يُدخلها أولياء الأمور أو المنسق
function pearson(xs, ys) {
  const n = xs.length; if (n < 3) return null;
  const mx = xs.reduce((a, b) => a + b, 0) / n, my = ys.reduce((a, b) => a + b, 0) / n;
  let sxy = 0, sx = 0, sy = 0; for (let i = 0; i < n; i++) { const dx = xs[i] - mx, dy = ys[i] - my; sxy += dx * dy; sx += dx * dx; sy += dy * dy; }
  return sx && sy ? sxy / Math.sqrt(sx * sy) : null;
}
function accuracyHTML() {
  const D = S.profiles.filter(p => p.index !== null && Number(p.mawhiba?.score) >= 1000);
  const withScore = S.profiles.filter(p => Number(p.mawhiba?.score) >= 1000).length;
  if (D.length < 5) return `<div class="card"><h3>🎯 دقة الكشف مقارنة بمقياس موهبة</h3><p class="muted">تظهر هنا مقارنة بين مؤشر الموهبة في المنصة ودرجات مقياس موهبة الرسمي، بعد إدخال درجات 5 طلاب على الأقل أدّوا الاختبار التجريبي (المتوفر: ${D.length}${withScore > D.length ? `، ومعهم ${withScore - D.length} بدرجة دون اختبار تجريبي` : ''}). يُدخل ولي الأمر الدرجة من «تقرير ابني»، أو تُدخلها أنت من «تعديل البيانات» في ملف الطالب.</p></div>`;
  const xs = D.map(p => p.index), ys = D.map(p => Number(p.mawhiba.score));
  const r = pearson(xs, ys), r2 = pearson(D.map(p => p.pct), ys);
  const sorted = [...ys].sort((a, b) => b - a), cut = sorted[Math.max(0, Math.ceil(sorted.length * 0.25) - 1)];
  const top = D.filter(p => Number(p.mawhiba.score) >= cut), flagged = D.filter(p => p.category === 'strong' || p.category === 'promising');
  const hit = top.filter(p => flagged.includes(p)).length, prec = flagged.filter(p => Number(p.mawhiba.score) >= cut).length;
  const strength = v => v === null ? '—' : v >= 0.5 ? 'قوي' : v >= 0.3 ? 'متوسط' : v >= 0.1 ? 'ضعيف' : 'شبه منعدم';
  const W = 520, H = 260, pad = 36, X = v => pad + v / 100 * (W - pad * 2), Y = v => H - pad - (v - 1000) / 1000 * (H - pad * 2);
  const svg = `<svg viewBox="0 0 ${W} ${H}" width="100%" style="max-width:${W}px" role="img" aria-label="انتشار المؤشر مقابل درجة موهبة">
    <rect x="${pad}" y="${pad}" width="${W - pad * 2}" height="${H - pad * 2}" fill="#fafcfb" stroke="#e2e8e4"/>
    <rect x="${X(70)}" y="${pad}" width="${X(100) - X(70)}" height="${Y(cut) - pad}" fill="rgba(31,122,77,.08)"/>
    <line x1="${pad}" x2="${W - pad}" y1="${Y(cut)}" y2="${Y(cut)}" stroke="#e0a526" stroke-dasharray="4 3"/>
    ${[0, 25, 50, 75, 100].map(v => `<text x="${X(v)}" y="${H - 14}" font-size="10" text-anchor="middle" fill="#5f6f67">${v}</text>`).join('')}
    ${[1000, 1250, 1500, 1750, 2000].map(v => `<text x="${pad - 6}" y="${Y(v) + 3}" font-size="10" text-anchor="end" fill="#5f6f67">${v}</text>`).join('')}
    <text x="${W / 2}" y="${H - 2}" font-size="11" text-anchor="middle" fill="#1d2a24">مؤشر الموهبة في المنصة</text>
    ${D.map(p => `<circle cx="${X(p.index)}" cy="${Y(Number(p.mawhiba.score))}" r="5" fill="${p.category === 'strong' ? '#1f7a4d' : p.category === 'promising' ? '#e0a526' : '#9aa8a1'}" fill-opacity=".85"><title>${esc(p.name)}: ${p.index} / ${p.mawhiba.score}</title></circle>`).join('')}
  </svg>`;
  return `<div class="card"><h3>🎯 دقة الكشف مقارنة بمقياس موهبة (${D.length} طالبًا)</h3>
    <div class="grid g4" style="margin-bottom:12px">
      <div class="kpi g"><div class="v">${r === null ? '—' : r.toFixed(2)}</div><div class="l">ارتباط المؤشر بدرجة موهبة (${strength(r)})</div></div>
      <div class="kpi b"><div class="v">${r2 === null ? '—' : r2.toFixed(2)}</div><div class="l">ارتباط الاختبار التجريبي وحده (${strength(r2)})</div></div>
      <div class="kpi y"><div class="v">${top.length ? Math.round(hit / top.length * 100) : 0}%</div><div class="l">من المتفوقين في موهبة سبق أن رشّحتهم المنصة</div></div>
      <div class="kpi r"><div class="v">${flagged.length ? Math.round(prec / flagged.length * 100) : 0}%</div><div class="l">من مرشحي المنصة تفوقوا فعلًا في موهبة</div></div>
    </div>
    ${svg}
    <p class="muted" style="font-size:12.5px">«المتفوقون في موهبة» هنا: أعلى 25% من الدرجات المُدخلة (${cut} فأكثر، الخط الذهبي). النقاط الخضراء مرشحون أقوياء، والذهبية واعدون. كلما اقترب الارتباط من 1 كانت المنصة أدق في التنبؤ. ${r !== null && r2 !== null && r2 > r + 0.1 ? '<b>ملاحظة:</b> الاختبار التجريبي وحده يتنبأ أفضل من المؤشر المركب في بياناتكم، فقد يفيد رفع وزنه.' : ''}</p>
  </div>`;
}
function coordNoms() {
  const N = [...S.nominations].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  return `<h1>الترشيحات</h1><p class="sub">ترشيحات المعلمين وأولياء الأمور بناءً على قوائم السمات السلوكية.</p>
  <div class="tbl"><table><tr><th>التاريخ</th><th>الطالب</th><th>المرحلة</th><th>المرشِّح</th><th>النوع</th><th>مجال الموهبة</th><th>التقدير</th><th>ملاحظة</th><th></th></tr>
  ${N.map(n => { const p = prof(n.studentId); return p ? `<tr><td>${esc(n.date)}</td><td><a href="#" data-act="openStudent" data-id="${p.id}">${esc(p.name)}</a></td><td>${stageName(p.stage)} ${esc(p.grade)}</td><td>${esc(n.byName)}</td>
    <td>${n.by === 'teacher' ? 'معلم' : 'ولي أمر'}</td><td>${n.by === 'teacher' ? domName(n) : '—'}</td><td style="min-width:110px"><b>${n.score}</b> ${bar(n.score)}</td><td class="muted">${esc(n.note || '')}</td><td><button class="btn ghost sm" data-act="delNom" data-id="${n.id}" data-sid="${n.studentId}">حذف</button></td></tr>` : ''; }).join('') || '<tr><td colspan="9" class="empty">لا توجد ترشيحات بعد.</td></tr>'}
  </table></div>`;
}
function coordSettings() {
  const s = S.settings, cy = curYear(), oldCount = (S.allResults || []).filter(r => yearOf(r) !== cy).length;
  return `<h1>الإعدادات</h1>
  <div class="card row"><div><h3 style="margin:0">📅 العام الدراسي الحالي: ${esc(cy)} هـ</h3>
    <p class="muted" style="margin:4px 0 0;font-size:13px">النتائج والترشيحات ومؤشر الموهبة تُحسب للعام الحالي فقط. ${oldCount ? `في الأرشيف ${oldCount} نتيجة من أعوام سابقة تظهر في «سجل الأعوام السابقة» بملف كل طالب.` : ''}</p></div><span class="sp"></span>
    <button class="btn sec" data-act="newYear">بدء العام الدراسي ${Number(cy) + 1} هـ</button></div>
  <div class="grid g2">
    <div class="card"><h3>مواعيد التسجيل في موهبة</h3><p class="muted" style="margin-top:0;font-size:13px">تظهر لأولياء الأمور كعدّاد تنازلي. حدّثها كل عام من موقع موهبة الرسمي.</p>
      <div class="field"><label>بداية التسجيل</label><input type="date" id="sOpen" value="${esc(s.regOpen || '')}"></div>
      <div class="field"><label>نهاية التسجيل</label><input type="date" id="sClose" value="${esc(s.regClose || '')}"></div>
      <div class="field"><label>إعلان يظهر للطلاب وأولياء الأمور (اختياري)</label><textarea id="sAnn" rows="2">${esc(s.announcement || '')}</textarea></div>
      <button class="btn" data-act="saveSettings">حفظ</button></div>
    <div class="card"><h3>البيانات</h3>
      <p>وضع التشغيل: <b>${db.mode === 'firebase' ? 'متصل بقاعدة بيانات Firebase' : 'تجريبي (البيانات محفوظة في هذا المتصفح فقط)'}</b></p>
      <div class="row" style="margin-bottom:10px"><button class="btn sec" data-act="backup">تنزيل نسخة احتياطية</button><button class="btn sec" data-act="restore">استعادة نسخة</button></div>
      <div class="row"><button class="btn ghost" data-act="loadDemo">تحميل بيانات تجريبية</button><button class="btn red" data-act="clearAll">حذف كل البيانات</button></div>
      <input type="file" id="restoreFile" accept=".json" class="hidden"></div>
  </div>
  <div class="card"><h3>المعلمون المسموح لهم بالدخول</h3>
    <p class="muted" style="margin-top:0;font-size:13px">${db.mode === 'firebase' ? 'أضف بريد Gmail لكل معلم، فيدخل المعلم بزر «الدخول بحساب Google».' : 'في الوضع التجريبي يدخل المعلم بكلمة المرور. هذه القائمة تُستخدم بعد ربط Firebase.'} فعّل «مراجع أسئلة» لمن تريد أن يضيف الأسئلة ويراجعها في «بنك الأسئلة».</p>
    <div class="row" style="margin-bottom:12px"><input id="stfName" placeholder="اسم المعلم" style="flex:1"><input id="stfEmail" type="email" placeholder="example@gmail.com" style="flex:1;direction:ltr"><button class="btn" data-act="addStaff">إضافة</button></div>
    <div id="staffList" class="muted">جارٍ التحميل…</div></div>`;
}

// ---------------- نماذج الطالب ----------------
function studentForm(p = {}) {
  const st = p.stage || 'primary';
  modal(`<h2>${p.id ? 'تعديل بيانات الطالب' : 'إضافة طالب'}</h2><form id="stForm" data-id="${p.id || ''}">
    <div class="field"><label>الاسم الكامل</label><input name="name" required value="${esc(p.name || '')}"></div>
    <div class="grid g3"><div class="field"><label>المرحلة</label><select name="stage" id="stStage">${Object.entries(STAGES).map(([k, v]) => `<option value="${k}" ${st === k ? 'selected' : ''}>${v.name}</option>`).join('')}</select></div>
    <div class="field"><label>الصف</label><select name="grade" id="stGrade">${STAGES[st].grades.map(g => `<option ${p.grade === g ? 'selected' : ''}>${g}</option>`).join('')}</select></div>
    <div class="field"><label>الشعبة</label><input name="section" value="${esc(p.section || '')}"></div></div>
    <div class="grid g3"><div class="field"><label>المعدل الدراسي</label><input name="academicAvg" type="number" min="0" max="100" value="${esc(p.academicAvg ?? '')}"></div>
    <div class="field"><label>الرقم السري للدخول</label><input name="pin" value="${esc(p.pin || makePin())}"></div>
    <div class="field"><label>جوال ولي الأمر</label><input name="phone" style="direction:ltr;text-align:right" value="${esc(p.phone || '')}"></div>
    <div class="field"><label>درجة مقياس موهبة</label><input name="mscore" type="number" min="1000" max="2000" value="${esc(p.mawhiba?.score ?? '')}"></div></div>
    <label style="display:flex;gap:8px;align-items:center;font-weight:400"><input type="checkbox" name="mreg" style="width:auto" ${p.mawhiba?.registered ? 'checked' : ''}> مسجّل في مقياس موهبة</label>
    <div class="row" style="margin-top:14px"><button class="btn">حفظ</button><button type="button" class="btn ghost" data-act="closeModal">إلغاء</button></div></form>`);
}
async function saveStudent(e) {
  e.preventDefault();
  const f = new FormData(e.target), id = e.target.dataset.id;
  const old = S.students.find(s => s.id === id) || {};
  const obj = { ...old, id: id || undefined, name: f.get('name').trim(), stage: f.get('stage'), grade: f.get('grade'), section: f.get('section').trim(),
    phone: (f.get('phone') || '').replace(/\D/g, ''), academicAvg: f.get('academicAvg') ? Number(f.get('academicAvg')) : null, pin: f.get('pin').trim() || makePin(),
    mawhiba: { ...(old.mawhiba || {}), registered: !!f.get('mreg'), score: f.get('mscore') ? Number(f.get('mscore')) : null } };
  if (!/^\d{6}$/.test(obj.pin)) return toast('الرقم السري يجب أن يكون 6 أرقام');
  if (!obj.code) obj.code = makeCode(new Set(S.students.map(s => s.code)));
  if (!obj.id) delete obj.id;
  await db.putStudents([obj]); closeModal(); await loadAll(); render(); toast('تم الحفظ');
}
let noorPending = null;
async function noorPreview(file) {
  toast('جارٍ قراءة الملف…');
  let r;
  try { r = await parseNoorFile(file); } catch (e) { console.error(e); return toast('تعذرت قراءة الملف: ' + (e.message || e)); }
  if (!r.students.length) return toast('لم أجد طلابًا في الملف. تأكد أنه ملف الطلاب المصدَّر من نور.');
  const byRef = {}; (S.allStudentsRaw || S.students).forEach(s => { if (s.ref) byRef[s.ref] = s; });
  const skipped = r.students.filter(s => !isEligible(s) && !(s.ref && byRef[s.ref]));
  const fresh = r.students.filter(s => isEligible(s) && (!s.ref || !byRef[s.ref]));
  const existing = r.students.filter(s => s.ref && byRef[s.ref]);
  const changed = existing.filter(s => { const o = byRef[s.ref]; return o.stage !== s.stage || o.grade !== s.grade || String(o.section) !== String(s.section) || (s.phone && o.phone !== s.phone) || o.name !== s.name; });
  const fileStages = new Set(r.students.map(s => s.stage)), fileRefs = new Set(r.students.map(s => s.ref));
  const missing = S.students.filter(s => fileStages.has(s.stage) && s.ref && !fileRefs.has(s.ref));
  noorPending = { r, fresh, changed, byRef };
  modal(`<h2>📥 استيراد ملف الطلاب</h2>
    <p><b>${esc(r.schoolName || 'المدرسة')}</b> — ${r.total} طالبًا في الملف</p>
    <div class="tbl" style="margin-bottom:12px"><table><tr><th>المرحلة والصف</th><th>عدد الطلاب</th><th>الفصول</th></tr>
    ${noorSummary(r.students.filter(isEligible)).map(x => `<tr><td>${esc(x.k)}</td><td><b>${x.n}</b></td><td>${esc(x.sec)}</td></tr>`).join('')}</table></div>
    <div class="grid g3" style="margin-bottom:12px">
      <div class="kpi g"><div class="v">${fresh.length}</div><div class="l">طالب جديد (سيُنشأ له رمز ورقم سري)</div></div>
      <div class="kpi b"><div class="v">${changed.length}</div><div class="l">موجود تغيّرت بياناته (الصف/الفصل/الجوال)</div></div>
      <div class="kpi"><div class="v">${existing.length - changed.length}</div><div class="l">موجود دون تغيير</div></div>
    </div>
    ${skipped.length ? `<div class="hint">🎯 المنصة مخصصة ${SCOPE_TEXT}؛ لذلك لن يُستورد <b>${skipped.length}</b> طالبًا من الصفوف الأخرى في الملف.</div>` : ''}
    ${r.bad.length ? `<div class="elig no">${r.bad.length} صفًّا لم أتعرف على «رقم الصف» فيها، ولن تُستورد: ${r.bad.slice(0, 5).map(b => esc(b.name + ' (' + b.gradeCode + ')')).join('، ')}</div>` : ''}
    ${missing.length ? `<div class="hint">${missing.length} طالبًا في المنصة من هذه المرحلة غير موجودين في الملف (ربما انتقلوا). لن يُحذف أحد تلقائيًا؛ يمكنك حذفهم يدويًا من ملف كل طالب.</div>` : ''}
    <p class="muted" style="font-size:12.5px">🔒 لا يُحفظ رقم هوية الطالب في المنصة؛ تُحفظ بصمة مشفّرة منه فقط لمطابقة الطالب عند رفع الملف مرة أخرى، فيحتفظ برمزه ورقمه السري.</p>
    <div class="row"><button class="btn big" data-act="noorImport" ${fresh.length + changed.length ? '' : 'disabled'}>استيراد ${fresh.length} جديد${changed.length ? ` وتحديث ${changed.length}` : ''}</button><button class="btn ghost" data-act="closeModal">إلغاء</button></div>`);
}
async function noorImport(el) {
  const P = noorPending; if (!P) return;
  el.disabled = true; el.textContent = 'جارٍ الاستيراد…';
  const codes = new Set(S.students.map(s => s.code));
  const out = P.fresh.map(s => ({ name: s.name, stage: s.stage, grade: s.grade, section: s.section, phone: s.phone, ref: s.ref, academicAvg: null, code: makeCode(codes), pin: makePin(), mawhiba: { registered: false, score: null } }));
  P.changed.forEach(s => { const o = P.byRef[s.ref]; out.push({ ...o, name: s.name, stage: s.stage, grade: s.grade, section: s.section, phone: s.phone || o.phone || '' }); });
  try { await db.putStudents(out); } catch (e) { console.error(e); el.disabled = false; el.textContent = 'إعادة المحاولة'; return toast('تعذر الحفظ: ' + (e.message || e)); }
  noorPending = null; closeModal(); await loadAll(); render();
  toast(`تم: ${P.fresh.length} طالبًا جديدًا${P.changed.length ? ` وتحديث ${P.changed.length}` : ''}. اطبع «بطاقات الدخول» لهم.`);
}
function importDialog() {
  modal(`<h2>استيراد الطلاب</h2>
  <p>انسخ الأعمدة من Excel والصقها هنا، بهذا الترتيب: <b>الاسم، المرحلة، الصف، الشعبة، المعدل</b> (الشعبة والمعدل اختياريان).</p>
  <p class="muted" style="font-size:13px">المرحلة تُكتب: ابتدائي أو متوسط أو ثانوي. الصف: الأول، الثاني، ... مثال:<br><code>محمد أحمد الشهري	متوسط	الأول	1	92</code></p>
  <textarea id="csvIn" rows="9" placeholder="الصق هنا…"></textarea>
  <div class="row" style="margin-top:12px"><button class="btn" data-act="doImport">استيراد</button><span class="muted" style="font-size:13px">سيُنشأ لكل طالب رمز ورقم سري تلقائيًا.</span></div>`);
}
async function doImport() {
  const map = { 'ابتدائي': 'primary', 'الابتدائية': 'primary', 'ابتدائية': 'primary', 'متوسط': 'middle', 'المتوسطة': 'middle', 'متوسطة': 'middle', 'ثانوي': 'secondary', 'الثانوية': 'secondary', 'ثانوية': 'secondary' };
  const codes = new Set(S.students.map(s => s.code)), out = [], bad = [];
  $('#csvIn').value.split('\n').map(l => l.trim()).filter(Boolean).forEach((line, i) => {
    const c = line.split(/\t|,|،/).map(x => x.trim());
    const stage = map[c[1]]; let grade = c[2] || '';
    if (grade && !grade.startsWith('ال')) grade = 'ال' + grade;
    if (!c[0] || !stage || !STAGES[stage].grades.includes(grade)) return bad.push(i + 1);
    out.push({ name: c[0], stage, grade, section: c[3] || '', academicAvg: c[4] ? Number(c[4]) : null, code: makeCode(codes), pin: makePin(), mawhiba: { registered: false, score: null } });
  });
  if (out.length) await db.putStudents(out);
  closeModal(); await loadAll(); render();
  toast(`تم استيراد ${out.length} طالبًا${bad.length ? ` — أسطر لم تُقرأ: ${bad.join('، ')}` : ''}`);
}
function exportCsv() {
  const rows = [['الاسم', 'المرحلة', 'الصف', 'الشعبة', 'الرمز', 'الرقم السري', 'المعدل', 'درجة الاختبار', 'المئين', 'تقدير المعلم', 'تقدير ولي الأمر', 'مؤشر الموهبة', 'التصنيف', 'مسجل في موهبة']];
  S.profiles.forEach(p => rows.push([p.name, stageName(p.stage), p.grade, p.section, p.code, p.pin, p.academicAvg ?? '', p.result?.total ?? '', p.pct ?? '', p.teacherScore ?? '', p.parentScore ?? '', p.index ?? '', CATEGORY[p.category].t, p.mawhiba?.registered ? 'نعم' : 'لا']));
  download('طلاب-كشاف-الموهوبين.csv', '﻿' + rows.map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n'), 'text/csv');
}
let qrLib = null;
function loadQR() {
  if (window.qrcode) return Promise.resolve(window.qrcode);
  return qrLib || (qrLib = new Promise(res => { const sc = document.createElement('script'); sc.src = 'https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js'; sc.onload = () => res(window.qrcode); sc.onerror = () => res(null); document.head.appendChild(sc); }));
}
const siteURL = () => location.origin + location.pathname;
function qrSVG(lib, text) {
  if (!lib) return '';
  const q = lib(0, 'M'); q.addData(text); q.make();
  return q.createSvgTag({ cellSize: 2, margin: 0, scalable: true });
}
const chunk = (a, n) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));
async function loginCards() {
  const P = (S.form.fStage ? S.profiles.filter(p => p.stage === S.form.fStage) : S.profiles).slice().sort((a, b) => (a.stage + a.grade + a.section + a.name).localeCompare(b.stage + b.grade + b.section + b.name, 'ar'));
  modal('<div class="empty">جارٍ تجهيز البطاقات…</div>');
  const lib = await loadQR();
  modal(`<div class="row no-print"><h2 style="margin:0">🪪 بطاقات الدخول (${P.length})</h2><span class="sp"></span><button class="btn" data-act="print">🖨️ طباعة</button></div>
  <p class="muted no-print" style="font-size:13.5px">ثماني بطاقات في كل صفحة A4. لطباعة مرحلة واحدة اخترها من فلتر المرحلة في صفحة الطلاب أولًا. يفتح رمز QR المنصة ويكتب رمز الطالب تلقائيًا، فيبقى على ولي الأمر إدخال الرقم السري فقط.</p>
  <div class="idpages">${chunk(P, 8).map(pg => `<div class="idpage">${pg.map(p => `
    <div class="idc">
      <div class="idc-top">
        <img src="assets/logo.png" alt="" class="idc-logo"><div class="idc-t"><b>بطاقة دخول · ${SITE.platformName}</b><span>${SITE.schoolName}</span></div><img src="assets/gifted.png" alt="" class="idc-logo">
      </div>
      <div class="idc-body">
        <div class="idc-info">
          <div class="idc-name">${esc(p.name)}</div>
          <div class="idc-chips"><span>${stageName(p.stage)}</span><span>الصف ${esc(p.grade)}</span>${p.section ? `<span>فصل ${esc(p.section)}</span>` : ''}</div>
          <div class="idc-creds"><div><small>رمز الطالب</small><b>${esc(p.code)}</b></div><div><small>الرقم السري</small><b>${esc(p.pin)}</b></div></div>
        </div>
        <div class="idc-qr">${qrSVG(lib, siteURL() + '?c=' + encodeURIComponent(p.code))}<small>امسح للدخول</small></div>
      </div>
      <div class="idc-foot"><span dir="ltr">${esc(siteURL().replace(/^https?:\/\//, ''))}</span> — لا تشارك الرقم السري مع أحد</div>
    </div>`).join('')}</div>`).join('')}</div>`);
  document.querySelector('#modal .box').classList.add('wide');
}

// ---------------- قائمة السمات (ترشيح) ----------------
function traitsForm(traits, key) {
  const vals = S.form[key] || {};
  return traits.map((t, i) => `<div class="trait"><span>${i + 1}. ${t}</span><div class="scale">${TRAIT_SCALE.map((s, j) => `<button type="button" class="${vals[i] === j + 1 ? 'on' : ''}" data-act="rate" data-k="${key}" data-i="${i}" data-v="${j + 1}">${s}</button>`).join('')}</div></div>`).join('');
}
async function submitNomination(by, studentId, traits, key, byName, domain) {
  const vals = S.form[key] || {};
  if (!studentId) return toast('اختر الطالب أولًا');
  if (Object.keys(vals).length < traits.length) return toast(`أكمل تقدير جميع العبارات (${Object.keys(vals).length} من ${traits.length})`);
  const ratings = traits.map((_, i) => vals[i]);
  const note = $('#nomNote')?.value.trim() || '';
  const id = by === 'parent' ? (db.mode === 'firebase' ? 'parent' : 'parent_' + studentId) : undefined; // ترشيح واحد لولي الأمر يُحدَّث
  await db.putNomination({ id, studentId, by, byName, ratings, score: traitScore(ratings), note, date: new Date().toISOString().slice(0, 10), year: curYear(), ...(domain ? { domain } : {}) });
  S.form[key] = {}; await loadAll(); render(); toast('تم إرسال الترشيح، شكرًا لك');
}

// ---------------- المعلم ----------------
function viewTeacher() {
  const t = tabs([['nominate', 'ترشيح طالب'], ['mine', 'ترشيحاتي'], ['alerts', 'طلاب يستحقون نظرة'], ['comps', 'المسابقات'], ...(S.user.canReview ? [['bank', 'بنك الأسئلة']] : [])]);
  if (S.tab === 'bank') return t + qb.view();
  if (S.tab === 'comps') return t + cp.view('teacher');
  const sel = S.form.tStudent || '';
  if (S.tab === 'nominate') {
    const stage = S.form.tStage || '', dom = S.form.tDomain || 'cognitive';
    const list = S.profiles.filter(p => !stage || p.stage === stage).sort((a, b) => a.name.localeCompare(b.name, 'ar'));
    return t + `<h1>ترشيح طالب</h1><p class="sub">قيّم سلوك الطالب كما تلاحظه في الفصل. لا توجد إجابات صحيحة أو خاطئة، والمهم دقة الملاحظة.</p>
    <div class="card"><div class="row"><select id="tStage" style="flex:1"><option value="">كل المراحل</option>${Object.entries(STAGES).map(([k, v]) => `<option value="${k}" ${stage === k ? 'selected' : ''}>${v.name}</option>`).join('')}</select>
      <select id="tStudent" style="flex:2"><option value="">اختر الطالب…</option>${list.map(p => `<option value="${p.id}" ${sel === p.id ? 'selected' : ''}>${esc(p.name)} — ${stageName(p.stage)} ${esc(p.grade)}</option>`).join('')}</select></div></div>
    <div class="card"><label>نوع الموهبة التي تلاحظها</label>
      <div class="domains">${Object.entries(TALENT_DOMAINS).map(([k, d]) => `<button type="button" class="dom ${dom === k ? 'on' : ''}" data-act="tDomain" data-v="${k}"><span>${d.ic}</span>${d.name}</button>`).join('')}</div>
      ${dom !== 'cognitive' ? '<p class="muted" style="font-size:13px;margin:8px 0 0">المواهب غير العقلية تظهر في ملف الطالب «مواهب أخرى» ولا تدخل في مؤشر الموهبة العقلية.</p>' : ''}</div>
    <div class="card">${traitsForm(TALENT_DOMAINS[dom].traits, 'tTraits_' + dom)}
      <div class="field" style="margin-top:12px"><label>ملاحظة أو موقف يدل على تميّزه (اختياري)</label><textarea id="nomNote" rows="2"></textarea></div>
      <button class="btn" data-act="submitTeacherNom">إرسال الترشيح</button></div>`;
  }
  if (S.tab === 'mine') {
    const mine = S.nominations.filter(n => n.by === 'teacher' && n.byName === S.user.name);
    return t + `<h1>ترشيحاتي</h1><div class="tbl"><table><tr><th>التاريخ</th><th>الطالب</th><th>نوع الموهبة</th><th>التقدير</th><th>حالته الآن</th></tr>
      ${mine.map(n => { const p = prof(n.studentId); return p ? `<tr><td>${esc(n.date)}</td><td>${esc(p.name)}</td><td>${domName(n)}</td><td>${n.score}</td><td><span class="badge ${CATEGORY[p.category].cls}">${CATEGORY[p.category].t}</span></td></tr>` : ''; }).join('') || '<tr><td colspan="5" class="empty">لم ترشّح أي طالب بعد.</td></tr>'}</table></div>`;
  }
  const al = S.profiles.filter(p => p.flags.some(f => f.k === 'unnoticed'));
  return t + `<h1>طلاب يستحقون نظرة</h1><p class="sub">هؤلاء أداؤهم في الاختبار التجريبي مرتفع جدًا ولم يرشحهم أي معلم بعد. هل لاحظت عليهم سمات تميّز؟</p>
    ${al.length ? `<div class="grid g3">${al.map(p => `<div class="card"><b>${esc(p.name)}</b><div class="muted">${stageName(p.stage)} — ${esc(p.grade)}</div><p style="margin:6px 0">${p.flags.filter(f => f.k === 'ability').map(f => f.t).join('') || ''}</p><button class="btn sec sm" data-act="nominateThis" data-id="${p.id}">ترشيحه الآن</button></div>`).join('')}</div>` : '<div class="card empty">لا يوجد طلاب في هذه القائمة حاليًا.</div>'}`;
}

// ---------------- الطالب ----------------
// نص القراءة وصورة السؤال (إن وُجدا) فوق نص السؤال
function qMedia(q, withPassage = true) {
  return (withPassage && q.p ? `<details class="passage" open><summary>📖 ${esc(q.pt ? 'نص القراءة: ' + q.pt : 'نص القراءة')}</summary><p>${esc(q.p)}</p></details>` : '');
}
const qImg = q => q.img ? `<img class="qimg" src="${esc(q.img)}" alt="شكل السؤال" loading="lazy">` : '';
function reviewHTML(r) {
  if (!r.picks) return '';
  const wrong = r.review ? Object.entries(r.review).map(([id, x]) => ({ id, q: x.q, o: [x.c], why: x.why, img: x.img })) : Object.keys(r.answers || {}).filter(id => !r.answers[id]).map(qById).filter(q => q && q.o);
  if (!wrong.length) return `<div class="card"><h3>🏆 مراجعة إجاباتك</h3><p>أجبت عن جميع الأسئلة إجابة صحيحة. ممتاز!</p></div>`;
  return `<div class="card"><h3>📝 راجع أخطاءك وتعلّم منها (${wrong.length})</h3>
    ${wrong.map(q => `<details><summary>${esc(q.q)}</summary>
      <p style="margin:8px 0 4px">إجابتك: <span style="color:var(--r)">${esc(r.picks[q.id] || 'لم تُجب')}</span> — الصحيحة: <b style="color:var(--g)">${esc(q.o[0])}</b></p>
      ${qImg(q)}${q.why ? `<p class="muted" style="margin:0">💡 ${esc(q.why)}</p>` : ''}</details>`).join('')}</div>`;
}
function viewPractice(p) {
  const P = S.practice, level = p.level;
  if (!P) return `<div class="card center" style="max-width:680px;margin:auto"><div style="font-size:44px">🎯</div><h1>التدريب الحر</h1>
    <p>تدرّب على أسئلة ${LEVELS[level].name} بلا وقت وبلا درجات تُسجَّل. بعد كل سؤال تظهر الإجابة الصحيحة وشرحها.</p>
    <p class="muted" style="font-size:13.5px">نصيحة: ابدأ بالسهل، ولا تنتقل للأصعب حتى تتقنه. واشرح لنفسك أو لوالديك كيف وصلت إلى الإجابة.</p>
    <div class="row" style="justify-content:center;margin-top:10px">${[[1, 'سهل', '🌱'], [2, 'متوسط', '🌿'], [3, 'صعب', '🌳'], [0, 'منوّع', '🎲']].map(([d, t, ic]) => `<button class="btn ${d === 0 ? 'gold' : 'sec'} big" data-act="startPractice" data-v="${d}">${ic} ${t}</button>`).join('')}</div></div>`;
  if (P.idx >= P.qs.length) return `<div class="card center" style="max-width:600px;margin:auto"><div style="font-size:50px">${P.score >= P.qs.length * 0.8 ? '🏆' : P.score >= P.qs.length / 2 ? '👏' : '💪'}</div>
    <h1>${P.score} من ${P.qs.length}</h1><p>${P.score >= P.qs.length * 0.8 ? 'أداء رائع! جرّب مستوى أصعب.' : P.score >= P.qs.length / 2 ? 'جيد جدًا، واصل التدريب.' : 'لا بأس، التدريب يصنع الفرق. راجع الشرح وحاول مرة أخرى.'}</p>
    <div class="row" style="justify-content:center"><button class="btn" data-act="startPractice" data-v="${P.d}">تدريب جديد</button><button class="btn ghost" data-act="endPractice">العودة</button></div></div>`;
  const q = P.qs[P.idx], picked = P.picked;
  return `<div class="quiz"><div class="card">
    <div class="qhead"><span>تدريب — السؤال ${P.idx + 1} من ${P.qs.length} · ${ABILITIES[q.a].short} · ${['', 'سهل', 'متوسط', 'صعب'][q.d]}</span><span>✅ ${P.score}</span></div>
    ${bar(P.idx / P.qs.length * 100, 'var(--gold)')}
    ${qMedia(q)}<div class="qtext">${esc(q.q)}</div>${qImg(q)}
    ${q.opts.map(o => { const cls = picked ? (o === q.o[0] ? 'ok' : o === picked ? 'bad' : 'dim') : ''; return `<button class="opt ${cls}" data-act="practiceAnswer" data-v="${esc(o)}" ${picked ? 'disabled' : ''}>${esc(o)}</button>`; }).join('')}
    ${picked ? `<div class="elig ${picked === q.o[0] ? 'ok' : 'no'}">${picked === q.o[0] ? '✅ إجابة صحيحة!' : '❌ الإجابة الصحيحة: <b>' + esc(q.o[0]) + '</b>'}${q.why ? '<br>💡 ' + esc(q.why) : ''}</div>
      <div class="row" style="margin-top:12px"><span class="sp"></span><button class="btn" data-act="practiceNext">${P.idx < P.qs.length - 1 ? 'السؤال التالي' : 'النتيجة'}</button></div>` : `<div class="row" style="margin-top:6px"><button class="btn ghost sm" data-act="endPractice">إنهاء التدريب</button></div>`}
  </div></div>`;
}
function viewStudent() {
  const p = prof(S.user.id);
  if (S.quiz) return viewQuiz();
  if (!p.eligible) return outOfScope(p);
  const tIn = isInternalOnly(p) && S.tab !== 'mawhiba' ? internalNote('student', true) : '';
  const t0 = tabs([['test', 'الاختبار التجريبي'], ['home', 'اختبار محاكي منزلي'], ['booking', 'الاختبار المدرسي'], ['result', 'نتيجتي'], ['practice', 'تدريب حر'], ['challenge', 'التحدي الأسبوعي'], ['achieve', 'ملف إنجازي'], ['mawhiba', 'اختبار موهبة'], ['comps', 'المسابقات'], ['guide', 'دليل موهبة']]);
  const t = t0 + tIn;
  if (S.tab === 'mawhiba') return t + (isInternalOnly(p) ? internalNote('student') : mt.card(p, 'student')) + cp.myNoms(p, 'student');
  if (S.tab === 'booking') return t + mk.studentView(p, 'student');
  if (S.tab === 'home') return t + viewHome(p);
  if (S.tab === 'comps') return t + cp.view('student', p);
  if (S.tab === 'achieve') return t + ach.listHTML(p.id, p.achievements, { canAdd: true }) + studentProgramsHTML(p, esc);
  if (S.tab === 'challenge') return t + ch.studentView(p);
  const ann = S.settings.announcement ? `<div class="hint" style="margin:0 0 14px">📢 ${esc(S.settings.announcement)}</div>` : '';
  const L = levelOf(p.stage, p.grade), n = AB_KEYS.length * PER_AXIS;
  if (S.tab === 'test') {
    return t + ann + `<div class="card center" style="max-width:640px;margin:auto">
      <div style="font-size:46px">🧠</div><h1>أهلًا ${esc(p.name.split(' ')[0])}!</h1>
      <p>اختبار القدرات التجريبي — <b>${LEVELS[L].name}</b> (${LEVELS[L].desc}): <b>${n} سؤالًا</b> في <b>${TEST_MINUTES[L]} دقيقة</b>، ويقيس أربع قدرات: ${AB_KEYS.map(a => ABILITIES[a].short).join('، ')}.</p>
      <p class="muted">ركّز واقرأ كل سؤال جيدًا. يمكنك التنقل بين الأسئلة وتغيير إجابتك قبل التسليم. وإن أردت الاستعداد أولًا فجرّب «التدريب الحر».</p>
      ${p.pending && !p.result ? `<p class="elig ok">⏳ تم تسليم اختبارك بنجاح. تظهر النتيجة بعد التصحيح في تبويب «نتيجتي».</p>` : p.testedCount ? `<p class="elig ok">أدّيت الاختبار بتاريخ ${esc(p.result?.date || '')}. شاهد نتيجتك في تبويب «نتيجتي». لإعادته، اطلب ذلك من منسق الموهوبين.</p>` : `<button class="btn big" data-act="startQuiz">ابدأ الاختبار</button>`}
    </div>`;
  }
  if (S.tab === 'result') {
    if (!p.result) return t + (p.pending ? `<div class="card center"><h2>⏳ تم استلام إجاباتك</h2><p>يُصحَّح الاختبار تلقائيًا عند دخول منسق الموهوبين أو أحد المعلمين، ثم تظهر نتيجتك وتحليل قدراتك هنا.</p></div>` : `<div class="card empty">لم تؤدِّ الاختبار بعد.</div>`);
    const r = p.result, top = [...AB_KEYS].sort((a, b) => r.scores[b] - r.scores[a]);
    return t + `<div class="grid g2"><div class="card center"><h2>نتيجتك: ${r.total}%</h2>${radar(r.scores, 260)}</div>
      <div class="card"><h3>قدراتك</h3>${abilityBars(r.scores)}
      <div class="elig ok">🌟 أقوى قدراتك: <b>${ABILITIES[top[0]].name}</b>. ننصحك بـ: ${RECS[top[0]]}</div>
      <p class="muted" style="font-size:13px">وتحتاج إلى تدريب أكثر في: ${ABILITIES[top[3]].name}.</p></div></div>` + reviewHTML(r);
  }
  if (S.tab === 'practice') return t + viewPractice(p);
  return t + viewMawhiba(p);
}
function startPractice(d) {
  const p = prof(S.user.id), level = p.level || levelOf(p.stage, p.grade);
  const pool = (S.practicePub || []).filter(q => q.level === level && (!d || q.d === d));
  if (!pool.length) return toast('لا توجد أسئلة تدريب لهذا الاختيار بعد.');
  S.practice = { d, qs: shuffle(pool).slice(0, 10).map(q => ({ ...q, opts: shuffle(q.o) })), idx: 0, score: 0, picked: null };
  render();
}
function startQuiz() {
  const p = prof(S.user.id), level = levelOf(p.stage, p.grade);
  const qs = drawTest(level).map(q => ({ ...q, opts: shuffle(q.opts || q.o) }));
  if (qs.length < AB_KEYS.length * PER_AXIS) return toast('أسئلة الاختبار غير متاحة الآن. أبلغ منسق الموهوبين.');
  S.quiz = { level, stage: p.stage, qs, idx: 0, ans: {}, end: Date.now() + TEST_MINUTES[level] * 60000, start: Date.now() };
  render(); tick();
}
// ---------------- الاختبار المحاكي المنزلي ----------------
// يتكرر بلا حد، وكل مرة اختبار مختلف من أسئلة التدريب (التي تصل للطالب بإجاباتها فيُصحَّح فورًا)،
// بنفس شكل مقياس موهبة: 4 أقسام بالترتيب، لكل قسم وقته، ولا رجوع لقسم سابق. وبين كل محاولتين ساعتان.
// لا تدخل نتائجه في الترشيح أو التصنيف، فهي للتطوير الذاتي.
const HOME_GAP_MS = 2 * 60 * 60 * 1000;
const homeAttempts = p => (S.allResults || []).filter(r => r.kind === 'home' && r.studentId === p.id).sort((a, b) => (a.at || '').localeCompare(b.at || ''));
const homeNext = p => { const L = homeAttempts(p), last = L[L.length - 1]; return last?.at ? new Date(last.at).getTime() + HOME_GAP_MS : 0; };
function homeGrade(r) {
  const ids = r.qids || [], P = S.practicePub || [], M = {}; P.forEach(q => { M[q.id] = q; });
  const by = {}, wrong = []; let ok = 0, n = 0;
  ids.forEach(id => { const q = M[id] || qById(id); if (!q?.o) return; n++; const good = r.picks?.[id] === q.o[0]; if (good) ok++; else wrong.push(q);
    by[q.a] = by[q.a] || [0, 0]; by[q.a][1]++; if (good) by[q.a][0]++; });
  const scores = {}; AB_KEYS.forEach(a => { scores[a] = by[a] ? Math.round(by[a][0] / by[a][1] * 100) : 0; });
  return { total: n ? Math.round(ok / n * 100) : (r.total ?? 0), scores, wrong, ok, n };
}
function drawHome(p, level) {
  const seen = new Map(); homeAttempts(p).forEach((r, i) => (r.qids || []).forEach(id => seen.set(id, i + 1)));
  const pool = (S.practicePub || []).filter(q => q.level === level && q.o);
  const out = [];
  AB_KEYS.forEach(a => {
    const A = pool.filter(q => q.a === a), per = MOCK.perAxis;
    const easy = Math.max(1, Math.round(per / 4)), med = Math.ceil((per - easy) / 2);
    // الأفضلية للأسئلة التي لم تظهر للطالب، ثم الأقدم ظهورًا
    const rank = list => shuffle(list).sort((x, y) => (seen.get(x.id) || 0) - (seen.get(y.id) || 0));
    const picked = [];
    [[1, easy], [2, med], [3, per - easy - med]].forEach(([d, k]) => rank(A.filter(q => q.d === d)).slice(0, k).forEach(q => picked.push(q)));
    rank(A.filter(q => !picked.includes(q))).slice(0, per - picked.length).forEach(q => picked.push(q));
    out.push(...picked.slice(0, per).sort((x, y) => x.d - y.d));
  });
  return out;
}
function startHome() {
  const p = prof(S.user.id), level = levelOf(p.stage, p.grade);
  const key = 'kashaf_home_' + p.id; let saved = null;
  try { saved = JSON.parse(localStorage.getItem(key) || 'null'); } catch (e) { /* */ }
  const M = {}; (S.practicePub || []).forEach(q => { M[q.id] = q; });
  let qs;
  if (saved?.qids?.every(id => M[id])) qs = saved.qids.map((id, i) => ({ ...M[id], opts: saved.opts[i] }));
  else {
    if (Date.now() < homeNext(p)) return toast('لم يحن موعد المحاولة التالية بعد.');
    qs = drawHome(p, level).map(q => ({ ...q, opts: shuffle(q.o) }));
  }
  if (qs.length < AB_KEYS.length * 3) return toast('أسئلة التدريب غير كافية لهذا المستوى الآن. أبلغ منسق الموهوبين.');
  const secs = AB_KEYS.map(a => qs.map((q, i) => q.a === a ? i : -1).filter(i => i >= 0)).filter(x => x.length);
  const sec = saved?.sec || 0;
  S.quiz = { mock: true, home: true, key, level, stage: p.stage, qs, secs, sec, idx: secs[sec][0], ans: saved?.ans || {}, end: saved?.end || Date.now() + MOCK.sectionMinutes * 60000, start: saved?.start || Date.now() };
  saveMock(); render(); tick();
}
function homeSummary(p) {
  const G = homeAttempts(p).map(r => homeGrade(r)); if (!G.length) return '';
  const best = Math.max(...G.map(g => g.total)), last = G[G.length - 1], d = last.total - G[0].total;
  return `<div class="card hm-par"><span style="font-size:30px">🏠</span><div><b>الاختبار المحاكي المنزلي</b><small>أدّى ابنك ${G.length} محاولة · أفضل نتيجة ${best}% · آخر نتيجة ${last.total}%${G.length > 1 ? ` · التطوّر ${d >= 0 ? '+' : ''}${d}%` : ''}</small></div></div>`;
}
function viewHome(p) {
  const L = homeAttempts(p), G = L.map(r => ({ r, g: homeGrade(r) })), next = homeNext(p), wait = next - Date.now();
  let resume = null; try { resume = JSON.parse(localStorage.getItem('kashaf_home_' + p.id) || 'null'); } catch (e) { /* */ }
  const best = G.length ? Math.max(...G.map(x => x.g.total)) : null, last = G[G.length - 1], first = G[0];
  const hh = ms => { const m = Math.ceil(ms / 60000), H = Math.floor(m / 60), r = m % 60, hs = H === 1 ? 'ساعة' : H === 2 ? 'ساعتين' : H + ' ساعات';
    return H ? hs + (r ? ' و' + r + ' دقيقة' : '') : m + ' دقيقة'; };
  const action = resume ? `<button class="btn big gold" data-act="startHome">▶ أكمل اختبارك الحالي</button>`
    : wait > 0 ? `<div class="hm-wait"><div class="hm-clock">⏳</div><div><b>المحاولة التالية بعد ${hh(wait)}</b><small>الساعة ${new Date(next).toLocaleTimeString('ar-SA', { hour: 'numeric', minute: '2-digit' })} — راجع أخطاءك في الانتظار لتتحسن نتيجتك القادمة.</small></div></div>`
    : `<button class="btn big gold" data-act="startHome">🚀 ابدأ ${G.length ? 'اختبارًا جديدًا' : 'أول اختبار'}</button>`;
  const trend = G.length > 1 ? `<div class="hm-trend">${G.slice(-12).map(({ r, g }, i, A) => `<div title="${esc(r.date || '')}"><span style="height:${Math.max(6, g.total)}%" class="${i === A.length - 1 ? 'last' : ''}"></span><b>${g.total}%</b><small>${G.length - A.length + i + 1}</small></div>`).join('')}</div>` : '';
  return `<div class="card hm-hero" style="max-width:900px;margin:0 auto 16px">
      <div class="row" style="align-items:flex-start;gap:16px;flex-wrap:wrap"><div style="font-size:50px">🏠</div><div style="flex:1;min-width:240px">
      <h1 style="margin:0 0 6px">الاختبار المحاكي المنزلي</h1>
      <p style="margin:0 0 8px">اختبار يحاكي <b>مقياس موهبة</b> تمامًا: <b>${mockTotal()} سؤالًا</b> في <b>4 أقسام</b> (${AB_KEYS.map(a => ABILITIES[a].short).join('، ')})، لكل قسم <b>${MOCK.sectionMinutes} دقائق</b>، ولا رجوع إلى قسم سابق.</p>
      <ul class="hm-rules"><li>🔁 تختبر في البيت <b>أكثر من مرة</b> لتطوّر نفسك، و<b>كل مرة اختبار مختلف</b>.</li><li>⏱ بين كل اختبار والذي بعده <b>ساعتان</b>.</li><li>📊 تظهر نتيجتك فورًا مع مراجعة أخطائك، ولا تدخل في الترشيح الرسمي.</li></ul>
      ${action}</div></div></div>
    ${G.length ? `<div class="grid g4" style="max-width:900px;margin:0 auto 16px">
      <div class="kpi"><div class="v">${G.length}</div><div class="l">محاولة</div></div>
      <div class="kpi g"><div class="v">${best}%</div><div class="l">أفضل نتيجة</div></div>
      <div class="kpi b"><div class="v">${last.g.total}%</div><div class="l">آخر نتيجة</div></div>
      <div class="kpi y"><div class="v">${G.length > 1 ? (last.g.total - first.g.total >= 0 ? '+' : '') + (last.g.total - first.g.total) + '%' : '—'}</div><div class="l">تطوّرك منذ أول محاولة</div></div></div>
    <div class="grid g2" style="max-width:900px;margin:0 auto 16px">
      <div class="card"><h3 style="margin-top:0">📈 مسار تطوّرك</h3>${trend || '<p class="muted">بعد المحاولة الثانية يظهر هنا مسار تطوّرك.</p>'}</div>
      <div class="card"><h3 style="margin-top:0">آخر محاولة — ${esc(last.r.date || '')}</h3>${abilityBars(last.g.scores, `${last.g.ok} إجابة صحيحة من ${last.g.n}`)}</div></div>
    <div style="max-width:900px;margin:0 auto">${last.g.wrong.length ? `<div class="card"><h3>📝 راجع أخطاء آخر محاولة (${last.g.wrong.length})</h3>
      ${last.g.wrong.map(q => `<details><summary>${esc(q.q)}</summary><p style="margin:8px 0 4px">إجابتك: <span style="color:var(--r)">${esc(last.r.picks?.[q.id] || 'لم تُجب')}</span> — الصحيحة: <b style="color:var(--g)">${esc(q.o[0])}</b></p>${qImg(q)}${q.why ? `<p class="muted" style="margin:0">💡 ${esc(q.why)}</p>` : ''}</details>`).join('')}</div>` : '<div class="card"><h3>🏆 أجبت عن كل أسئلة آخر محاولة إجابة صحيحة!</h3></div>'}</div>` : ''}`;
}
// الاختبار المحاكي: أقسام بالترتيب، لكل قسم وقته، ولا رجوع لقسم سابق. يُحفظ التقدم محليًا تحسبًا لانقطاع الصفحة
function startMock(sid) {
  const p = prof(S.user.id), s = (S.sessions || []).find(x => x.id === sid), level = levelOf(p.stage, p.grade);
  if (!s || !s.open) return toast('الاختبار غير متاح الآن. انتظر إتاحته من المنسق.');
  const key = 'kashaf_mock_' + sid + '_' + p.id; let saved = null;
  try { saved = JSON.parse(localStorage.getItem(key) || 'null'); } catch (e) { /* */ }
  let qs;
  if (saved?.qids?.every(id => qById(id))) qs = saved.qids.map((id, i) => ({ ...qById(id), opts: saved.opts[i] }));
  else qs = drawTest(level, MOCK.perAxis, true).map(q => ({ ...q, opts: shuffle(q.opts || q.o) }));
  if (qs.length < AB_KEYS.length * 3) return toast('أسئلة الاختبار غير متاحة الآن. أبلغ منسق الموهوبين.');
  const secs = AB_KEYS.map(a => qs.map((q, i) => q.a === a ? i : -1).filter(i => i >= 0)).filter(x => x.length);
  const sec = saved?.sec || 0;
  S.quiz = { mock: true, sid, key, level, stage: p.stage, qs, secs, sec, idx: secs[sec][0], ans: saved?.ans || {}, end: saved?.end || Date.now() + MOCK.sectionMinutes * 60000, start: saved?.start || Date.now() };
  saveMock(); render(); tick();
}
function saveMock() {
  const Q = S.quiz; if (!Q?.mock) return;
  try { localStorage.setItem(Q.key, JSON.stringify({ qids: Q.qs.map(q => q.id), opts: Q.qs.map(q => q.opts), sec: Q.sec, ans: Q.ans, end: Q.end, start: Q.start })); } catch (e) { /* */ }
}
function nextSection(auto) {
  const Q = S.quiz; if (!Q?.mock) return;
  const cur = Q.secs[Q.sec], left = cur.filter(i => !Q.ans[Q.qs[i].id]).length;
  if (!auto && left && !confirmInline(left)) return;
  Q.confirmed = false;
  if (Q.sec >= Q.secs.length - 1) return finishQuiz(true, auto ? 'انتهى وقت القسم الأخير وتم تسليم الاختبار' : null);
  Q.sec++; Q.idx = Q.secs[Q.sec][0]; Q.end = Date.now() + MOCK.sectionMinutes * 60000;
  saveMock(); render(); toast(auto ? 'انتهى وقت القسم، انتقلت إلى القسم التالي' : 'بدأ القسم التالي');
}
function tick() {
  clearInterval(timerId);
  timerId = setInterval(() => {
    if (!S.quiz) return clearInterval(timerId);
    const left = Math.max(0, S.quiz.end - Date.now()), el = $('#timer');
    if (el) { el.textContent = `${Math.floor(left / 60000)}:${String(Math.floor(left % 60000 / 1000)).padStart(2, '0')}`; el.classList.toggle('low', left < 120000); }
    if (!left) { if (S.quiz.mock) nextSection(true); else { clearInterval(timerId); finishQuiz(true); } }
  }, 500);
}
function viewQuiz() {
  if (S.quiz.mock) return viewMock();
  const Q = S.quiz, q = Q.qs[Q.idx], answered = Object.keys(Q.ans).length;
  const left = Math.max(0, Q.end - Date.now()), tTxt = `${Math.floor(left / 60000)}:${String(Math.floor(left % 60000 / 1000)).padStart(2, '0')}`;
  return `<div class="quiz"><div class="card">
    <div class="qhead"><span>السؤال ${Q.idx + 1} من ${Q.qs.length} · ${ABILITIES[q.a].short}</span><span>⏱ <span class="timer ${left < 120000 ? 'low' : ''}" id="timer">${tTxt}</span></span></div>
    ${bar(answered / Q.qs.length * 100)}
    ${qMedia(q)}<div class="qtext">${esc(q.q)}</div>${qImg(q)}
    ${q.opts.map(o => `<button class="opt ${Q.ans[q.id] === o ? 'sel' : ''}" data-act="answer" data-v="${esc(o)}">${esc(o)}</button>`).join('')}
    <div class="dots">${Q.qs.map((x, i) => `<button class="dot ${Q.ans[x.id] ? 'done' : ''} ${i === Q.idx ? 'cur' : ''}" data-act="goto" data-v="${i}">${i + 1}</button>`).join('')}</div>
    <div class="row"><button class="btn ghost" data-act="prevQ" ${Q.idx === 0 ? 'disabled' : ''}>السابق</button><span class="sp"></span>
      ${Q.idx < Q.qs.length - 1 ? `<button class="btn" data-act="nextQ">التالي</button>` : ''}
      <button class="btn ${answered === Q.qs.length ? '' : 'sec'}" data-act="finishQuiz">تسليم (${answered}/${Q.qs.length})</button></div>
  </div></div>`;
}
function viewMock() {
  const Q = S.quiz, q = Q.qs[Q.idx], cur = Q.secs[Q.sec], a = Q.qs[cur[0]].a;
  const answered = cur.filter(i => Q.ans[Q.qs[i].id]).length, pos = cur.indexOf(Q.idx), last = Q.sec === Q.secs.length - 1;
  const left = Math.max(0, Q.end - Date.now()), tTxt = `${Math.floor(left / 60000)}:${String(Math.floor(left % 60000 / 1000)).padStart(2, '0')}`;
  return `<div class="quiz mock"><div class="secbar">${Q.secs.map((x, i) => `<span class="${i < Q.sec ? 'done' : i === Q.sec ? 'cur' : ''}">${i + 1}. ${ABILITIES[Q.qs[x[0]].a].short}</span>`).join('')}</div>
    <div class="card">
    <div class="qhead"><span>${Q.home ? '🏠 الاختبار المحاكي المنزلي' : '🏫 الاختبار المحاكي'} · القسم ${Q.sec + 1} من ${Q.secs.length}: <b>${ABILITIES[a].name}</b> · السؤال ${pos + 1} من ${cur.length}</span><span>⏱ <span class="timer ${left < 60000 ? 'low' : ''}" id="timer">${tTxt}</span></span></div>
    ${bar(answered / cur.length * 100)}
    ${qMedia(q)}<div class="qtext">${esc(q.q)}</div>${qImg(q)}
    ${q.opts.map(o => `<button class="opt ${Q.ans[q.id] === o ? 'sel' : ''}" data-act="answer" data-v="${esc(o)}">${esc(o)}</button>`).join('')}
    <div class="dots">${cur.map((i, n) => `<button class="dot ${Q.ans[Q.qs[i].id] ? 'done' : ''} ${i === Q.idx ? 'cur' : ''}" data-act="goto" data-v="${i}">${n + 1}</button>`).join('')}</div>
    <div class="row"><button class="btn ghost" data-act="prevQ" ${pos === 0 ? 'disabled' : ''}>السابق</button><span class="sp"></span>
      ${pos < cur.length - 1 ? `<button class="btn" data-act="nextQ">التالي</button>` : ''}
      <button class="btn ${answered === cur.length ? 'gold' : ''}" style="white-space:nowrap" data-act="nextSection">${last ? `تسليم الاختبار ${answered}/${cur.length}` : `إنهاء القسم ${answered}/${cur.length}`}</button></div>
    <p class="muted" style="font-size:12.5px;margin:8px 0 0">⚠️ بعد إنهاء القسم لا يمكن الرجوع إليه. عند انتهاء الوقت ينتقل الاختبار للقسم التالي تلقائيًا.</p>
  </div></div>`;
}
async function finishQuiz(auto, msg) {
  const Q = S.quiz; if (!Q) return;
  const left = Q.qs.length - Object.keys(Q.ans).length;
  if (!auto && left && !confirmInline(left)) return;
  clearInterval(timerId);
  // يُرسل اختيارات الطالب فقط، ويُصحَّح الاختبار لاحقًا في متصفح الطاقم
  const picks = {}; Q.qs.forEach(q => { if (Q.ans[q.id]) picks[q.id] = Q.ans[q.id]; });
  const rec = { studentId: S.user.id, stage: Q.stage, level: Q.level, year: curYear(), status: 'pending', qids: Q.qs.map(q => q.id), picks, date: new Date().toISOString().slice(0, 10), durationSec: Math.round((Date.now() - Q.start) / 1000) };
  if (Q.home) Object.assign(rec, { id: 'home_' + Date.now(), kind: 'home', at: new Date().toISOString() });
  else if (Q.mock) Object.assign(rec, { id: 'mock_' + Q.sid, kind: 'mock', sessionId: Q.sid });
  try { await db.addResult(rec); }
  catch (e) { console.error(e); if (Q.mock) Q.sec = Q.secs.length - 1; return toast('تعذر التسليم، تحقق من الاتصال ثم اضغط «تسليم» مرة أخرى'); }
  if (Q.mock) { try { localStorage.removeItem(Q.key); } catch (e) { /* */ } }
  S.quiz = null; S.tab = Q.home ? 'home' : Q.mock ? 'booking' : 'result'; await loadAll(); render();
  if (Q.home) { const g = homeGrade(rec); toast(`${msg ? msg + ' — ' : ''}نتيجتك ${g.total}% ✓ المحاولة التالية بعد ساعتين`); return; }
  toast(msg || (auto ? 'انتهى الوقت وتم تسليم الاختبار' : 'تم تسليم الاختبار ✓'));
}
// تأكيد دون نوافذ المتصفح المنبثقة
function confirmInline(left) {
  if (S.quiz.confirmed) return true;
  S.quiz.confirmed = true; toast(`بقي ${left} سؤالًا دون إجابة. اضغط «تسليم» مرة أخرى للتأكيد.`); return false;
}

// ---------------- ولي الأمر ----------------
function outOfScope(p) {
  return `<div class="card center" style="max-width:640px;margin:30px auto"><div style="font-size:44px">🎓</div><h2>منصة كشّاف الموهوبين مخصصة ${SCOPE_TEXT}</h2>
    <p>${esc(p.name)} مسجّل في ${esc((STAGES[p.stage]?.name || '') + ' — الصف ' + p.grade)}، وهو خارج الفئة التي تستهدفها المنصة حاليًا.</p>
    <p class="muted">يمكنك الاطلاع على دليل التسجيل في موهبة من الصفحة الرئيسية، وللاستفسار تواصل مع منسق الموهوبين.</p></div>` + viewMawhiba(p);
}
// تنويه الصف الثالث الابتدائي: ترشيح داخلي فقط
function internalNote(role, slim) {
  return slim ? `<div class="internal-note slim">🏫 <b>ترشيح داخلي فقط:</b> نتائجك في المنصة لاكتشاف موهبتك ورعايتها في برامج المدرسة، وليست ترشيحًا للبرنامج الوطني (موهبة).</div>`
    : `<div class="card internal-note"><div style="font-size:40px">🏫</div><h3>ترشيح داخلي فقط</h3><p>${INTERNAL_NOTE}</p>
      <p class="muted">${role === 'parent' ? 'نتائج ابنك في المنصة تساعدنا على اكتشاف موهبته مبكرًا ورعايته في برامج المدرسة، تمهيدًا لترشيحه في الصفوف التالية.' : 'نتائجك في المنصة تساعدنا على اكتشاف موهبتك مبكرًا ورعايتها في برامج المدرسة، تمهيدًا لترشيحك في الصفوف التالية.'}</p></div>`;
}
function viewParent() {
  const p = prof(S.user.id);
  if (!p.eligible) return outOfScope(p);
  const t0 = tabs([['report', 'تقرير ابني'], ['booking', 'موعد الاختبار المدرسي'], ['nominate', 'ملاحظاتي عن ابني'], ['practice', 'تدريب ابني'], ['comps', 'المسابقات'], ['guide', 'دليل موهبة'], ['help', 'دليل ولي الأمر']]);
  const t = t0 + (isInternalOnly(p) ? internalNote('parent', true).replace('نتائجك', 'نتائج ابنك').replace('موهبتك', 'موهبته') : '');
  if (S.tab === 'booking') return t + mk.studentView(p, 'parent');
  if (S.tab === 'comps') return t + cp.view('parent', p);
  if (S.tab === 'practice') return t + `<div class="hint" style="margin:0 0 14px">👨‍👦 جلسة تدريب يحلّها ابنك بجوارك: اطلب منه أن يشرح لك طريقة تفكيره قبل أن تظهر الإجابة. نتائج التدريب لا تُسجَّل ولا تؤثر في تقريره.</div>` + viewPractice(p);
  const ann = S.settings.announcement ? `<div class="hint" style="margin:0 0 14px">📢 ${esc(S.settings.announcement)}</div>` : '';
  if (S.tab === 'report') return t + ann + homeSummary(p) + cp.myNoms(p, 'parent') + `<div class="card">${profileHTML(p, false)}</div>
    ${isInternalOnly(p) ? internalNote('parent') : mt.card(p, 'parent')}`;
  if (S.tab === 'nominate') {
    const mine = p.nominations.find(n => n.by === 'parent');
    if (mine && !S.form.pTraits) S.form.pTraits = Object.fromEntries(mine.ratings.map((v, i) => [i, v]));
    return t + `<h1>ملاحظاتي عن ابني</h1><p class="sub">أنت أكثر من يعرف ابنك. قيّم سلوكه في البيت، فملاحظتك جزء من مؤشر الموهبة.</p>
      <div class="card">${traitsForm(PARENT_TRAITS, 'pTraits')}
      <div class="field" style="margin-top:12px"><label>اهتمامات ابنك أو مواقف لافتة (اختياري)</label><textarea id="nomNote" rows="2">${esc(mine?.note || '')}</textarea></div>
      <button class="btn" data-act="submitParentNom">${mine ? 'تحديث ملاحظاتي' : 'إرسال'}</button></div>`;
  }
  if (S.tab === 'guide') return t + viewMawhiba(p);
  return t + `<h1>دليل ولي الأمر</h1>${PARENT_GUIDE.map((g, i) => `<details ${i === 0 ? 'open' : ''}><summary>${g.t}</summary><p>${g.d}</p></details>`).join('')}`;
}

// ---------------- العرض الرئيسي ----------------
function render() {
  header();
  document.body.classList.remove('landing');
  if (S.form.publicGuide && !S.role) { app.innerHTML = `<button class="btn ghost sm no-print" data-act="backHome" style="margin-bottom:12px">→ رجوع</button>` + viewMawhiba(); return; }
  if (S.form.publicComps && !S.role) { app.innerHTML = `<button class="btn ghost sm no-print" data-act="backHome" style="margin-bottom:12px">→ رجوع</button>` + cp.view('public'); return; }
  document.body.classList.toggle('landing', !S.role && !S.form.publicGuide && !S.form.publicComps);
  if (!S.role) { app.innerHTML = viewLogin(); return; }
  if ((S.role === 'parent' || S.role === 'student') && !prof(S.user.id)) { logout(); return; }
  app.innerHTML = { coordinator: viewCoordinator, teacher: viewTeacher, student: viewStudent, parent: viewParent }[S.role]();
  if ($('#staffList')) db.listStaff().then(list => {
    const box = $('#staffList'); if (!box) return;
    box.innerHTML = list.length ? `<div class="tbl"><table><tr><th>الاسم</th><th>البريد</th><th>مراجع أسئلة</th><th></th></tr>${list.map(t => `<tr><td>${esc(t.name)}</td><td style="direction:ltr;text-align:right">${esc(t.email)}</td>
      <td><label style="display:flex;gap:6px;align-items:center;font-weight:400;margin:0;cursor:pointer"><input type="checkbox" style="width:auto" data-act="toggleReview" data-id="${esc(t.email)}" ${t.canReview ? 'checked' : ''}> ${t.canReview ? 'نعم' : 'لا'}</label></td>
      <td><button class="btn ghost sm" data-act="removeStaff" data-id="${esc(t.email)}">حذف</button></td></tr>`).join('')}</table></div>` : 'لم يُضف أي معلم بعد.';
  }).catch(() => { const b = $('#staffList'); if (b) b.textContent = 'تعذر تحميل القائمة.'; });
}
function logout() { db.signOut().catch(() => {}); S.chStudent = null; S.role = null; S.user = null; S.quiz = null; S.form = {}; clearInterval(timerId); session(null); render(); }

// ---------------- الأحداث ----------------
const A = {
  closeModal, print: () => window.print(),
  openReport: () => {
    modal(`<div class="row no-print" style="margin-left:40px;margin-bottom:12px"><h2 style="margin:0">📄 تقرير الإدارة</h2><span class="sp"></span><button class="btn" data-act="print">🖨️ طباعة / حفظ PDF</button></div>
      <p class="muted no-print" style="font-size:13px;margin-top:0">لحفظه ملف PDF: اضغط «طباعة» ثم اختر «حفظ بتنسيق PDF» من قائمة الطابعة، وفعّل «رسومات الخلفية».</p>` + buildReport(S, { esc, CATEGORY, stageName }));
    document.querySelector('#modal .box').classList.add('wide');
  },
  tab: el => { S.tab = el.dataset.v; S.practice = null; render(); },
  pickRole: el => { S.form.loginRole = el.dataset.v; loginModal(el.dataset.v); },
  scrollRoles: () => $('#roles')?.scrollIntoView({ behavior: 'smooth' }),
  publicGuide: () => { S.form.publicGuide = true; render(); window.scrollTo(0, 0); },
  publicComps: () => { S.form.publicComps = true; render(); window.scrollTo(0, 0); },
  backHome: () => { S.form.publicGuide = false; S.form.publicComps = false; render(); window.scrollTo(0, 0); },
  openStudent: el => modal(profileHTML(prof(el.dataset.id), S.role === 'coordinator')),
  addStudent: () => studentForm(),
  editStudent: el => studentForm(S.students.find(s => s.id === el.dataset.id)),
  delStudent: async el => {
    if (el.dataset.sure !== '1') { el.dataset.sure = '1'; el.textContent = 'اضغط مرة أخرى للتأكيد'; return; }
    await db.deleteStudent(S.students.find(s => s.id === el.dataset.id));
    closeModal(); await loadAll(); render(); toast('تم حذف الطالب');
  },
  resetTest: async el => {
    await db.deleteResults(el.dataset.id);
    closeModal(); await loadAll(); render(); toast('يمكن للطالب الآن إعادة الاختبار');
  },
  importCsv: importDialog, doImport, exportCsv, cards: loginCards,
  noorUpload: () => $('#noorFile').click(), noorImport,
  aLevel: el => { S.form.aLevel = el.dataset.v; render(); },
  delNom: async el => { await db.deleteNomination({ id: el.dataset.id, studentId: el.dataset.sid }); await loadAll(); render(); },
  saveSettings: async () => {
    S.settings = { ...S.settings, regOpen: $('#sOpen').value, regClose: $('#sClose').value, announcement: $('#sAnn').value.trim() };
    await db.saveSettings(S.settings); toast('تم حفظ الإعدادات');
  },
  newYear: async el => {
    const cy = curYear(), ny = String(Number(cy) + 1);
    if (el.dataset.sure !== '1') { el.dataset.sure = '1'; el.textContent = `تأكيد: أرشفة ${cy} وبدء ${ny}`; toast('سيُتاح للطلاب أداء الاختبار من جديد، وتبدأ الترشيحات من الصفر، وتبقى نتائج هذا العام في سجل الطالب.'); return; }
    S.settings = { ...S.settings, currentYear: ny, legacyYear: S.settings.legacyYear || cy };
    await db.saveSettings(S.settings); await loadAll(); render(); toast(`بدأ العام الدراسي ${ny} هـ. لا تنسَ رفع ملف نور الجديد لتحديث الصفوف.`);
  },
  addStaff: async () => {
    const name = $('#stfName').value.trim(), email = $('#stfEmail').value.trim().toLowerCase();
    if (!name || !/^\S+@\S+\.\S+$/.test(email)) return toast('اكتب الاسم والبريد بشكل صحيح');
    await db.addStaff(email, name); toast('تمت إضافة المعلم'); render();
  },
  toggleReview: async el => { await db.setStaffReview(el.dataset.id, el.checked); toast(el.checked ? 'أصبح مراجعًا للأسئلة (يسري عند دخوله التالي)' : 'أُلغيت صلاحية المراجعة'); render(); },
  removeStaff: async el => { await db.removeStaff(el.dataset.id); toast('تم الحذف'); render(); },
  backup: async () => download('نسخة-احتياطية-كشاف.json', JSON.stringify({ ...(await db.loadAll()), settings: S.settings }, null, 1), 'application/json'),
  restore: () => $('#restoreFile').click(),
  loadDemo: async () => { toast('جارٍ التحميل…'); await importData(demoData()); await loadAll(); render(); toast('تم تحميل البيانات التجريبية'); },
  clearAll: async el => {
    if (el.dataset.sure !== '1') { el.dataset.sure = '1'; el.textContent = 'متأكد؟ اضغط مرة أخرى'; return; }
    await db.clearAll(); await loadAll(); render(); toast('تم حذف كل البيانات');
  },
  rate: el => { const k = el.dataset.k; S.form[k] = S.form[k] || {}; S.form[k][el.dataset.i] = Number(el.dataset.v); el.parentElement.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === el)); },
  submitTeacherNom: () => { const d = S.form.tDomain || 'cognitive'; submitNomination('teacher', S.form.tStudent, TALENT_DOMAINS[d].traits, 'tTraits_' + d, 'أ. ' + S.user.name, d); },
  tDomain: el => { S.form.tDomain = el.dataset.v; render(); },
  submitParentNom: () => submitNomination('parent', S.user.id, PARENT_TRAITS, 'pTraits', 'ولي الأمر'),
  nominateThis: el => { S.form.tStudent = el.dataset.id; S.form.tStage = ''; S.tab = 'nominate'; render(); },
  saveMawhibaStatus: async () => {
    const st = S.students.find(s => s.id === S.user.id);
    st.mawhiba = { registered: $('#pReg').checked, score: $('#pScore').value ? Number($('#pScore').value) : null };
    await db.updateStudentFields(st.id, { mawhiba: st.mawhiba }); await loadAll(); toast('تم الحفظ');
  },
  startQuiz, startHome,
  startPractice: el => startPractice(Number(el.dataset.v)),
  endPractice: () => { S.practice = null; render(); },
  practiceAnswer: el => { const P = S.practice, q = P.qs[P.idx]; if (P.picked) return; P.picked = el.dataset.v; if (P.picked === q.o[0]) P.score++; render(); },
  practiceNext: () => { S.practice.idx++; S.practice.picked = null; render(); window.scrollTo(0, 0); },
  answer: el => { const Q = S.quiz, q = Q.qs[Q.idx]; Q.ans[q.id] = el.dataset.v; Q.confirmed = false;
    if (Q.mock) { const cur = Q.secs[Q.sec], pos = cur.indexOf(Q.idx); if (pos < cur.length - 1) Q.idx = cur[pos + 1]; saveMock(); }
    else if (Q.idx < Q.qs.length - 1) Q.idx++;
    render(); },
  nextSection: () => nextSection(false),
  goto: el => { S.quiz.idx = Number(el.dataset.v); render(); },
  nextQ: () => { const Q = S.quiz; if (Q.mock) { const c = Q.secs[Q.sec]; Q.idx = c[Math.min(c.length - 1, c.indexOf(Q.idx) + 1)]; } else Q.idx++; render(); },
  prevQ: () => { const Q = S.quiz; if (Q.mock) { const c = Q.secs[Q.sec]; Q.idx = c[Math.max(0, c.indexOf(Q.idx) - 1)]; } else Q.idx--; render(); },
  finishQuiz: () => finishQuiz(false),
};
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]'); if (!el) return;
  if (el.tagName === 'A') e.preventDefault();
  A[el.dataset.act]?.(el);
});
document.addEventListener('submit', e => { if (e.target.id === 'mwBandsForm') { e.preventDefault(); mt.saveBands(new FormData(e.target)); } if (e.target.id === 'mtForm') { e.preventDefault(); mt.save(new FormData(e.target), S.user.id); } if (e.target.id === 'mtFormC') { e.preventDefault(); mt.save(new FormData(e.target), e.target.dataset.id, true); } if (e.target.id === 'mkForm') { e.preventDefault(); mk.save(new FormData(e.target)); } if (e.target.id === 'mkHallForm') { e.preventDefault(); mk.saveHallDate(e.target); } if (e.target.id === 'chForm') ch.save(e); if (e.target.id === 'acForm') ach.submit(e); if (e.target.id === 'prForm') pr.submit(e); if (e.target.id === 'qbForm') qb.save(e); if (e.target.id === 'stForm') saveStudent(e); if (e.target.id === 'loginForm') doLogin(e); });
document.addEventListener('input', e => {
  const id = e.target.id;
  if (id === 'fQ' || id === 'qbQ') { S.form[id] = e.target.value; const pos = e.target.selectionStart; render(); const n = $('#' + id); n.focus(); n.setSelectionRange(pos, pos); }
});
document.addEventListener('change', async e => {
  const id = e.target.id, v = e.target.value;
  if (pr.onChange(e)) return;
  if (ch.onChange(e)) return;
  if (id === 'waStage') { S.form.waStage = v; S.form.waGrade = ''; S.form.waSection = ''; render(); return; }
  if (id === 'waGrade') { S.form.waGrade = v; S.form.waSection = ''; render(); return; }
  if (id === 'waSection') { S.form.waSection = v; render(); return; }
  if (id === 'waHideSent') { S.form.waHideSent = e.target.checked; render(); return; }
  if (id === 'waText') { S.form.waText = v; render(); return; }
  if (['fStage', 'fCat', 'fSort', 'tStage', 'tStudent', 'qbLevel', 'qbAxis', 'qbD', 'qbStatus'].includes(id)) { S.form[id] = v; render(); }
  if (id === 'eStage') { S.form.eStage = v; S.form.eGrade = ''; render(); }
  if (id === 'eGrade') { S.form.eGrade = v; $('#eRes').innerHTML = eligibilityResult(S.form.eStage || prof(S.user?.id)?.stage, v); }
  if (id === 'stStage') $('#stGrade').innerHTML = STAGES[v].grades.map(g => `<option>${g}</option>`).join('');
  if (id === 'qbFile' && e.target.files[0]) { const f = e.target.files[0]; e.target.value = ''; qb.importPreview(f); }
  if (id === 'noorFile' && e.target.files[0]) { const f = e.target.files[0]; e.target.value = ''; noorPreview(f); }
  if (id === 'restoreFile' && e.target.files[0]) {
    try { const d = JSON.parse(await e.target.files[0].text()); await importData(d); if (d.settings) await db.saveSettings(d.settings); await loadAll(); render(); toast('تمت الاستعادة'); } catch (err) { console.error(err); toast('الملف غير صالح'); }
  }
});
$('#logout').addEventListener('click', logout);

// ---------------- التشغيل ----------------
async function importData(d) {
  const arr = x => Array.isArray(x) ? x : Object.values(x || {});
  await db.putStudents(arr(d.students));
  for (const r of arr(d.results)) await db.addResult(r);
  for (const n of arr(d.nominations)) await db.putNomination(n);
}
let assistant = null;
const qb = createQBank({ ver: APP_VERSION, S, get db() { return db; }, esc, modal, closeModal, toast, render: () => render(), reload: async () => { await loadAll(); render(); }, uid, cacheQuestions: v => cacheQuestions(v) });
Object.assign(A, qb.actions);
const wa = createWhatsApp({ S, get db() { return db; }, esc, modal, closeModal, toast, render: () => render(), siteURL: () => location.origin + location.pathname });
Object.assign(A, wa.actions);
const pr = createPrograms({ S, get db() { return db; }, esc, modal, closeModal, toast, render: () => render(), reload: async () => { await loadAll(); render(); }, CATEGORY });
Object.assign(A, pr.actions);
const ach = createAchievements({ S, get db() { return db; }, esc, modal, closeModal, toast, reload: async () => { await loadAll(); render(); }, reopen: sid => { if (S.role === 'coordinator' && prof(sid)) modal(profileHTML(prof(sid), true)); } });
Object.assign(A, ach.actions);
const ch = createChallenges({ S, get db() { return db; }, esc, modal, closeModal, toast, render: () => render(), reload: async () => { await loadAll(); render(); }, curYear: () => curYear() });
Object.assign(A, ch.actions);
const mk = createMock({ S, get db() { return db; }, esc, modal, closeModal, toast, render: () => render(), reload: async () => { await loadAll(); render(); }, curYear: () => curYear(), prof: id => prof(id), startMock: sid => startMock(sid) });
Object.assign(A, mk.actions);
const cp = createCompetitions({ S, esc, get db() { return db; }, modal, closeModal, toast, reload: async () => { await loadAll(); render(); }, curYear: () => curYear() });
Object.assign(A, cp.actions);
const mt = createMawhibaTrack({ S, esc, get db() { return db; }, modal, closeModal, toast, render: () => render(), reload: async () => { await loadAll(); render(); } });
Object.assign(A, mt.actions);
const screenName = () => S.form.publicComps && !S.role ? 'دليل المسابقات' : S.form.publicGuide && !S.role ? 'دليل موهبة' : !S.role ? 'الصفحة الرئيسية' : (document.querySelector('.tab.on')?.textContent || 'الرئيسية');
// ---------------- التطبيق على الجوال (PWA) ----------------
let installEvt = null;
const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent);
// فحص دوري للإصدار: إن نُشر إصدار أحدث والصفحة مفتوحة، يظهر شريط «تحديث جديد» (أو تُحدَّث تلقائيًا عند العودة للصفحة)
async function checkVersion(auto) {
  try {
    const t = await fetch('js/config.js?x=' + Date.now(), { cache: 'no-store' }).then(r => r.text());
    const v = (t.match(/APP_VERSION = '(\d+)'/) || [])[1];
    if (!v || Number(v) <= Number(APP_VERSION)) return;
    if (document.getElementById('updBar')) return;
    const b = document.createElement('div'); b.id = 'updBar'; b.className = 'upd-bar no-print';
    b.innerHTML = `<span>✨ نُشر تحديث جديد للمنصة (إصدار ${v})</span><button>تحديث الآن</button>`;
    b.querySelector('button').onclick = () => location.reload(); document.body.appendChild(b);
  } catch (e) { /* بدون اتصال */ }
}
setInterval(() => checkVersion(false), 5 * 60000);
// تنبيه تجاوز حد الاستخدام اليومي المجاني في قاعدة البيانات
window.addEventListener('kashaf-quota', () => {
  S.quota = true;
  if (document.getElementById('quotaBar')) return;
  const b = document.createElement('div'); b.id = 'quotaBar'; b.className = 'quota-bar no-print';
  b.innerHTML = S.role === 'coordinator' || S.role === 'teacher'
    ? `⚠️ تجاوزت المنصة حدّ القراءة اليومي في خطة Firebase المجانية، فلا تصل البيانات الآن. يتجدد الحد ${quotaWhen()} بتوقيت السعودية. <b>لا تنقل البنك ولا تستورد شيئًا الآن.</b>`
    : `🎟️ انتهت المقاعد المتاحة اليوم، وستُتاح المقاعد مرة أخرى <b>${quotaWhen()}</b> بتوقيت السعودية.`;
  document.body.appendChild(b);
});
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checkVersion(true); });
setTimeout(() => checkVersion(true), 4000);
// يتحقق المتصفح من نسخة جديدة في كل فتح (دون الاعتماد على ذاكرة المتصفح)، وتُحدَّث الصفحة مرة واحدة عند وصول نسخة جديدة
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  const hadSW = !!navigator.serviceWorker.controller; let reloaded = false;
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => r.update()).catch(e => console.warn('sw', e));
}
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; document.body.classList.add('can-install'); });
window.addEventListener('appinstalled', () => { installEvt = null; document.body.classList.remove('can-install'); toast('تم تثبيت التطبيق ✓'); });
A.installApp = async () => {
  if (installEvt) { installEvt.prompt(); await installEvt.userChoice.catch(() => null); installEvt = null; document.body.classList.remove('can-install'); return; }
  modal(`<div class="center"><div style="font-size:46px">📱</div><h2>ثبّت «كشّاف الموهوبين» على جوالك</h2></div>
    ${isIOS() ? `<ol class="steps" style="margin-top:10px"><li><b>اضغط زر المشاركة</b><p>الزر المربع الذي يخرج منه سهم للأعلى، أسفل متصفح سفاري.</p></li><li><b>اختر «إضافة إلى الشاشة الرئيسية»</b><p>مرّر القائمة للأسفل حتى تجده.</p></li><li><b>اضغط «إضافة»</b><p>تظهر أيقونة المدرسة على شاشتك، وتفتح المنصة كتطبيق مستقل.</p></li></ol>`
      : `<ol class="steps" style="margin-top:10px"><li><b>افتح قائمة المتصفح</b><p>النقاط الثلاث (⋮) أعلى متصفح كروم.</p></li><li><b>اختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية»</b><p>تظهر أيقونة المدرسة على شاشتك.</p></li></ol>`}`);
};
(async function boot() {
  await initDB();
  assistant = createAssistant({ db, getContext: () => ({ role: S.role || 'guest', screen: screenName() }) });
  if (db.mode === 'local') {
    const all = await db.loadAll();
    if (!all.students.length) { await importData(demoData()); S.role = 'coordinator'; await loadAll(); S.role = null; } // نشر تقارير البيانات التجريبية
  }
  const s = session();
  if (s) {
    if (s.role === 'coordinator' || s.role === 'teacher') { const u = await db.restoreStaff(s.user); if (u && u.role === s.role) { S.role = s.role; S.user = u; } }
    else { S.role = s.role; S.user = s.user; }
  }
  try { await loadAll(); } catch (e) { console.error(e); S.role = null; session(null); await loadAll(); }
  render();
  // رمز QR في بطاقة الدخول: يفتح نافذة الدخول ويكتب رمز الطالب تلقائيًا
  const pc = new URLSearchParams(location.search).get('c');
  if (pc) {
    history.replaceState(null, '', location.pathname);
    if (!S.role) { loginModal('parent'); setTimeout(() => { const i = $('#lCode'); if (i) { i.value = pc; $('#lPin')?.focus(); } }, 120); }
  }
})();
