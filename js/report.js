// ===================== تقرير الإدارة (A4 قابل للطباعة وحفظه PDF) =====================
import { SITE } from './config.js?v=25';
import { STAGES, ABILITIES, LEVELS, MAWHIBA } from './data.js?v=25';

const pct = (a, b) => b ? Math.round(a / b * 100) : 0;
const avg = arr => arr.length ? Math.round(arr.reduce((x, y) => x + y, 0) / arr.length) : null;
const AB = Object.keys(ABILITIES);

export function buildReport(S, h) {
  // h: { esc, CATEGORY, stageName }
  const { esc, CATEGORY } = h;
  const P = S.profiles, N = S.nominations || [], PR = S.programs || [];
  const now = new Date();
  const greg = now.toLocaleDateString('ar-SA-u-ca-gregory', { day: 'numeric', month: 'long', year: 'numeric' });
  let hijri = ''; try { hijri = now.toLocaleDateString('ar-SA-u-ca-islamic-umalqura', { day: 'numeric', month: 'long', year: 'numeric' }); } catch (e) { /* */ }
  const tested = P.filter(p => p.result), strong = P.filter(p => p.category === 'strong'), prom = P.filter(p => p.category === 'promising');
  const hidden = P.filter(p => p.flags.some(f => f.k === 'hidden' || f.k === 'unnoticed'));
  const eligible = P.filter(p => MAWHIBA.eligibility.some(e => e.stage === p.stage && e.grade === p.grade));
  const regd = eligible.filter(p => p.mawhiba?.registered);
  const supported = P.filter(p => p.flags.some(f => f.k === 'supported'));
  const enrolled = new Set(PR.flatMap(x => (x.participants || []).map(y => y.studentId)));
  const strongNoProg = strong.filter(p => !enrolled.has(p.id));
  const tN = N.filter(n => n.by === 'teacher'), pN = N.filter(n => n.by === 'parent');
  const stages = Object.keys(STAGES).filter(s => P.some(p => p.stage === s));

  const kpi = (v, l, c = '') => `<div class="rk ${c}"><b>${v}</b><span>${l}</span></div>`;
  const barRow = (label, v, color) => `<div class="rbar"><span>${label}</span><div><i style="width:${v || 0}%;background:${color}"></i></div><b>${v ?? '—'}%</b></div>`;
  const topAb = p => p.result ? AB.slice().sort((a, b) => p.result.scores[b] - p.result.scores[a]).slice(0, 2).map(a => ABILITIES[a].short).join('، ') : '—';
  const cls = p => `${STAGES[p.stage].name} ${esc(p.grade)}${p.section ? '/' + esc(p.section) : ''}`;

  // توصيات تلقائية مبنية على الأرقام
  const rec = [];
  if (P.length && pct(tested.length, P.length) < 70) rec.push(`رفع نسبة أداء الاختبار التجريبي (حاليًا ${pct(tested.length, P.length)}%) بإرسال تذكير لأولياء الأمور، وتخصيص حصة لأدائه في معمل الحاسب.`);
  if (strongNoProg.length) rec.push(`ضمّ ${strongNoProg.length} من المرشحين الأقوياء إلى برامج رعاية مناسبة لقدراتهم البارزة.`);
  if (hidden.length) rec.push(`دراسة حالة ${hidden.length} طالبًا ظهرت عليهم مؤشرات «موهوب خفي / لم يُلحظ»، بالتنسيق مع معلميهم والموجه الطلابي.`);
  if (eligible.length && pct(regd.length, eligible.length) < 50) rec.push(`حثّ أولياء أمور الصفوف المستهدفة على التسجيل في مقياس موهبة (المسجلون ${regd.length} من ${eligible.length}).`);
  if (supported.length) rec.push(`ترشيح ${supported.length} طالبًا للمقاعد المدعومة في مقياس موهبة عبر إدارة الموهوبين.`);
  if (tN.length < Math.max(5, P.length * 0.05)) rec.push('تفعيل مشاركة المعلمين في ترشيح الطلاب بقائمة السمات السلوكية في المنصة.');
  if (!rec.length) rec.push('الاستمرار في المتابعة الدورية وتحديث البيانات مع نهاية كل فترة.');

  const header = (title) => `<div class="rhead"><img src="assets/logo.png" alt=""><div><b>${SITE.schoolName}</b><span>وحدة رعاية الموهوبين — ${title}</span></div><img src="assets/gifted.png" alt=""></div>`;

  return `<div class="rep">
  <section class="rpage">
    ${header('تقرير الإدارة')}
    <div class="rtitle"><h1>تقرير اكتشاف ورعاية الموهوبين</h1><p>منصة «${SITE.platformName}» · ${hijri ? hijri + ' هـ · ' : ''}${greg}</p></div>

    <h2>أولًا: ملخص المؤشرات</h2>
    <div class="rkpis">
      ${kpi(P.length, 'طالبًا في المنصة')}
      ${kpi(tested.length + ' <small>(' + pct(tested.length, P.length) + '%)</small>', 'أدّوا الاختبار التجريبي', 'b')}
      ${kpi(strong.length, 'مرشحًا قويًا', 'g')}
      ${kpi(prom.length, 'طالبًا واعدًا', 'y')}
      ${kpi(hidden.length, 'موهوب خفي / لم يُلحظ', 'r')}
      ${kpi(tN.length + ' / ' + pN.length, 'ترشيح معلمين / أولياء أمور')}
      ${kpi(regd.length + ' / ' + eligible.length, 'مسجلون في موهبة من المستهدفين', 'g')}
      ${kpi(PR.length + ' / ' + enrolled.size, 'برنامج رعاية / طالب مشارك', 'b')}
    </div>

    <h2>ثانيًا: المؤشرات حسب المرحلة</h2>
    <table class="rt"><tr><th>المرحلة</th><th>الطلاب</th><th>أدّوا الاختبار</th><th>متوسط الدرجة</th><th>مرشح قوي</th><th>واعد</th><th>مسجلون في موهبة</th><th>في برامج رعاية</th></tr>
    ${stages.map(s => { const ps = P.filter(p => p.stage === s), t = ps.filter(p => p.result); return `<tr><td><b>${STAGES[s].name}</b></td><td>${ps.length}</td><td>${t.length} (${pct(t.length, ps.length)}%)</td><td>${avg(t.map(p => p.result.total)) ?? '—'}%</td><td>${ps.filter(p => p.category === 'strong').length}</td><td>${ps.filter(p => p.category === 'promising').length}</td><td>${ps.filter(p => p.mawhiba?.registered).length}</td><td>${ps.filter(p => enrolled.has(p.id)).length}</td></tr>`; }).join('')}
    <tr class="tot"><td>الإجمالي</td><td>${P.length}</td><td>${tested.length} (${pct(tested.length, P.length)}%)</td><td>${avg(tested.map(p => p.result.total)) ?? '—'}%</td><td>${strong.length}</td><td>${prom.length}</td><td>${P.filter(p => p.mawhiba?.registered).length}</td><td>${enrolled.size}</td></tr></table>

    <h2>ثالثًا: متوسط القدرات حسب مستويات مقياس موهبة</h2>
    <div class="rgrid">${Object.keys(LEVELS).map(L => { const rs = P.filter(p => p.result && p.level === L).map(p => p.result); return `<div class="rbox"><h3>${LEVELS[L].name} <small>(${rs.length} طالبًا)</small></h3>${rs.length ? AB.map(a => barRow(ABILITIES[a].short, avg(rs.map(r => r.scores[a])), ABILITIES[a].color)).join('') : '<p class="muted">لا توجد نتائج.</p>'}</div>`; }).join('')}</div>
  </section>

  <section class="rpage">
    ${header('تقرير الإدارة')}
    <h2>رابعًا: المرشحون الأقوياء (${strong.length})</h2>
    ${strong.length ? `<table class="rt"><tr><th>#</th><th>الطالب</th><th>الصف</th><th>مؤشر الموهبة</th><th>المئين</th><th>أبرز القدرات</th><th>برنامج رعاية</th></tr>
    ${strong.slice().sort((a, b) => b.index - a.index).map((p, i) => `<tr><td>${i + 1}</td><td>${esc(p.name)}</td><td>${cls(p)}</td><td><b>${p.index}</b></td><td>${p.pct ?? '—'}%</td><td>${topAb(p)}</td><td>${enrolled.has(p.id) ? '✓' : '—'}</td></tr>`).join('')}</table>` : '<p class="muted">لا يوجد مرشحون أقوياء حتى الآن.</p>'}

    ${hidden.length ? `<h2>خامسًا: مؤشرات تحتاج دراسة (${hidden.length})</h2>
    <table class="rt"><tr><th>الطالب</th><th>الصف</th><th>المئين</th><th>المعدل</th><th>المؤشر</th></tr>
    ${hidden.map(p => `<tr><td>${esc(p.name)}</td><td>${cls(p)}</td><td>${p.pct ?? '—'}%</td><td>${p.academicAvg ?? '—'}</td><td>${p.flags.filter(f => f.k === 'hidden' || f.k === 'unnoticed').map(f => f.t).join('، ')}</td></tr>`).join('')}</table>` : ''}

    ${supported.length ? `<h2>مقترحون للترشيح المدعوم في موهبة (${supported.length})</h2>
    <table class="rt"><tr><th>الطالب</th><th>الصف</th><th>المئين</th><th>مسجّل</th></tr>
    ${supported.map(p => `<tr><td>${esc(p.name)}</td><td>${cls(p)}</td><td>${p.pct ?? '—'}%</td><td>${p.mawhiba?.registered ? '✓' : '—'}</td></tr>`).join('')}</table>` : ''}

    <h2>برامج الرعاية والإثراء (${PR.length})</h2>
    ${PR.length ? `<table class="rt"><tr><th>البرنامج</th><th>النوع</th><th>الفترة</th><th>المقدّم</th><th>المشاركون</th><th>متميز</th></tr>
    ${PR.map(x => `<tr><td>${esc(x.name)}</td><td>${esc(x.type)}</td><td>${esc(x.start || '')}${x.end ? ' ← ' + esc(x.end) : ''}</td><td>${esc(x.presenter || '—')}</td><td>${(x.participants || []).length}</td><td>${(x.participants || []).filter(y => y.rating === 'متميز').length}</td></tr>`).join('')}</table>` : '<p class="muted">لم تُسجَّل برامج رعاية بعد.</p>'}

    <h2>التوصيات</h2>
    <ol class="rrec">${rec.map(r => `<li>${r}</li>`).join('')}</ol>

    <div class="rend"><div class="rsign"><div><span>منسق الموهوبين</span><i></i><small>الاسم والتوقيع</small></div><div><span>مدير المدرسة</span><i></i><small>الاسم والتوقيع</small></div><div><span>الختم</span><i class="seal"></i></div></div>
    <p class="rfoot">أُعدّ هذا التقرير آليًا من منصة «${SITE.platformName}». مؤشر الموهبة = الترتيب المئيني في الاختبار التجريبي 60% + تقدير المعلمين 25% + تقدير ولي الأمر 15%، وهو مؤشر للكشف المبدئي يُستكمل بمقياس موهبة الرسمي.</p></div>
  </section></div>`;
}
