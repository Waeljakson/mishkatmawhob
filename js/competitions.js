// ===================== دليل المسابقات =====================
// المحتوى من ملف «المسابقات» الذي أعدّته وحدة رعاية الموهوبين.
// الصف يُحوَّل إلى رقم من 1 إلى 12 (الأول الابتدائي = 1 … الثالث الثانوي = 12) لمعرفة المسابقات المناسبة لكل طالب.
import { STAGES, ABILITIES, isEligible } from './data.js?v=33';
import { SITE } from './config.js?v=33';
import { normPhone } from './whatsapp.js?v=33';

export const gradeNo = (stage, grade) => {
  const i = (STAGES[stage]?.grades || []).indexOf(grade);
  if (i < 0) return 0;
  return i + 1 + (stage === 'middle' ? 6 : stage === 'secondary' ? 9 : 0);
};

export const COMP_CATS = [
  { id: 'sci', ic: '🧮', t: 'المسابقات العلمية والرياضية', c: '#2f6fed' },
  { id: 'code', ic: '🤖', t: 'البرمجة والمعلوماتية والذكاء الاصطناعي', c: '#7b4de0' },
  { id: 'research', ic: '🔬', t: 'البحث العلمي والابتكار', c: '#13a36e' },
  { id: 'english', ic: '🗣️', t: 'مسابقات اللغة الإنجليزية', c: '#e2851b' },
];

// from/to: نطاق الصفوف (1–12). axes: القدرات الأقرب للمسابقة لاقتراح المرشحين. reg: مواعيد تُعرض حالتها تلقائيًا
export const COMPETITIONS = [
  { id: 'nasmo', cat: 'sci', name: 'أولمبياد نسمو', field: 'الرياضيات والعلوم والفيزياء والكيمياء والأحياء والمعلوماتية', target: 'أول متوسط – أول ثانوي', from: 7, to: 10,
    skills: 'التفكير التحليلي، الاستنتاج، حل المسائل المتقدمة', axes: ['math', 'sci'],
    note: 'مسابقة وطنية بالشراكة بين موهبة ووزارة التعليم، وتشمل ستة تخصصات، وتتم المشاركة من خلال ترشيح المدرسة.' },
  { id: 'kangaroo', cat: 'sci', name: 'كانجارو موهبة', field: 'الرياضيات', target: 'ثالث ابتدائي – ثالث ثانوي', from: 3, to: 12,
    skills: 'التفكير المنطقي، سرعة الحل، اكتشاف الأنماط', axes: ['math', 'flex'],
    note: 'مسابقة دولية تعتمد على أسئلة الاختيار من متعدد، وتناسب الطلاب الذين يتميزون بالتفكير الرياضي.' },
  { id: 'kaust', cat: 'sci', name: 'مسابقة كاوست للرياضيات', field: 'الرياضيات', target: 'سادس ابتدائي – ثاني ثانوي', from: 6, to: 11,
    skills: 'التفكير الرياضي العميق، البرهان، حل المشكلات', axes: ['math'],
    note: 'المشاركة متاحة للسعوديين والمقيمين، ورسوم التسجيل 100 ريال.', reg: { close: '2026-12-12', test: '2027-01-23' } },
  { id: 'mawhoob', cat: 'sci', name: 'مسابقة موهوب', field: 'العلوم والرياضيات والفيزياء والكيمياء والأحياء', target: 'أول متوسط – أول ثانوي وفق المسارات', from: 7, to: 10,
    skills: 'التفوق الأكاديمي والاستعداد للاختبارات العلمية', axes: ['sci', 'math'],
    note: 'لها مسارات وتخصصات وفئات صفية محددة، ويجب مراجعة إعلان النسخة الجديدة قبل الترشيح.' },
  { id: 'bebras', cat: 'code', name: 'بيبراس موهبة', field: 'المعلوماتية والتفكير الحاسوبي', target: 'ثالث ابتدائي – ثالث ثانوي', from: 3, to: 12,
    skills: 'التفكير المنطقي، تحليل المشكلات، الأنماط، الخوارزميات', axes: ['flex', 'math'],
    note: 'اختبار إلكتروني عن بُعد من 10 مسائل تفاعلية، لكل مسألة أربعة مستويات من الصعوبة. رسوم نسخة 2026 كانت 60 ريالًا، وأُغلق تسجيلها في نوفمبر.' },
  { id: 'wro', cat: 'code', name: 'الأولمبياد العالمي للروبوت WRO', field: 'الروبوت والهندسة', target: '8–22 سنة بحسب الفئة', from: 3, to: 12,
    skills: 'البرمجة، التصميم، الهندسة، العمل الجماعي', axes: ['sci', 'flex'],
    note: 'يضم فئات لمهام الروبوت والمشاريع الابتكارية ومهندسي المستقبل وغيرها. غالبًا يتكون الفريق من طالبين ومدرب وفق الفئة.' },
  { id: 'first', cat: 'code', name: 'دوري فيرست للروبوت FIRST', field: 'الروبوت والابتكار', target: '6–18 سنة بحسب المسار', from: 1, to: 12,
    skills: 'بناء الروبوت، البرمجة، الابتكار، التعاون', axes: ['sci', 'flex'],
    note: 'تتضمن المنافسات بناء الروبوت وبرمجته وتصميمه وتقديم مشروع ابتكاري.' },
  { id: 'ai', cat: 'code', name: 'مسابقات الذكاء الاصطناعي والابتكار التقني', field: 'الذكاء الاصطناعي والتقنية', target: 'بحسب المسابقة', from: 1, to: 12,
    skills: 'البرمجة، استخدام أدوات الذكاء الاصطناعي، التفكير التصميمي', axes: ['flex', 'math'] },
  { id: 'ibdaa', cat: 'research', name: 'أولمبياد الموهبة الوطني – إبداع', field: 'البحث العلمي والابتكار', target: 'متوسط وثانوي، 11–20 سنة وفق شروط النسخة', from: 7, to: 12,
    skills: 'البحث العلمي، التجربة، الابتكار، تحليل البيانات', axes: ['sci', 'flex'],
    note: 'لا يكفي أن يكون الطالب متفوقًا في العلوم؛ بل يجب أن يمتلك فكرة بحثية قابلة للدراسة، ويستطيع إعداد خطة وملخص علمي وتوثيق خطوات العمل. والمشاركة بالمشروع فردية، مع ضرورة وجود مشرف مستوفٍ للشروط.' },
  { id: 'srsi', cat: 'research', name: 'Saudi Research Science Institute (SRSI)', field: 'البحث العلمي المتخصص', target: 'طلاب المرحلة الثانوية وفق شروط البرنامج', from: 10, to: 12,
    skills: 'البحث المتخصص، المنهجية العلمية، الاستقلالية', axes: ['sci'] },
  { id: 'entre', cat: 'research', name: 'مسابقات الابتكار وريادة الأعمال الطلابية', field: 'الابتكار وريادة الأعمال', target: 'بحسب الجهة المنظمة', from: 1, to: 12,
    skills: 'اكتشاف المشكلات، تصميم الحلول، العرض والإقناع', axes: ['flex', 'lang'] },
  { id: 'elo', cat: 'english', name: 'English Language Olympia (ELO)', field: 'اللغة الإنجليزية', target: 'بحسب فئات المسابقة', from: 1, to: 12,
    skills: 'الطلاقة، البحث، العمل الجماعي، العرض المسرحي', axes: ['lang'] },
  { id: 'spelling', cat: 'english', name: 'مسابقات Spelling Bee', field: 'التهجئة', target: 'بحسب فئات المسابقة', from: 1, to: 12,
    skills: 'دقة كتابة الكلمات، النطق، التركيز', axes: ['lang'] },
];

const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const fmt = d => { try { return new Date(d + 'T12:00:00').toLocaleDateString('ar-SA-u-ca-gregory', { day: 'numeric', month: 'long', year: 'numeric' }); } catch (e) { return d; } };
function regBadge(c) {
  if (!c.reg) return '';
  const t = today();
  if (c.reg.close && t <= c.reg.close) return `<span class="cp-reg open">🟢 التسجيل مفتوح حتى ${fmt(c.reg.close)}</span>`;
  if (c.reg.test && t <= c.reg.test) return `<span class="cp-reg closed">أُغلق التسجيل في ${fmt(c.reg.close)} · الاختبار الأول ${fmt(c.reg.test)}</span>`;
  return `<span class="cp-reg closed">انتهت مواعيد هذه النسخة · تابع إعلان النسخة القادمة</span>`;
}

// مراحل الترشيح للمسابقة
export const CSTAT = {
  nominated: { t: 'مرشّح — بانتظار ولي الأمر', cls: 'b-review' },
  approved: { t: 'وافق ولي الأمر', cls: 'b-prom' },
  declined: { t: 'اعتذر ولي الأمر', cls: 'b-none' },
  registered: { t: 'سُجّل في المسابقة', cls: 'b-reg' },
  participated: { t: 'شارك', cls: 'b-reg' },
  qualified: { t: 'تأهل للمرحلة التالية', cls: 'b-strong' },
  won: { t: 'فاز 🏆', cls: 'b-strong' },
};
// الحالة المعروضة: قبل التسجيل تحدّدها موافقة ولي الأمر
export const cstat = n => n.status === 'nominated' ? (n.parentOk === true ? 'approved' : n.parentOk === false ? 'declined' : 'nominated') : n.status;

export function createCompetitions(h) {
  // h: { S, esc, db, modal, closeModal, toast, reload, curYear }
  const { S, esc } = h;
  const nomsOf = cid => (S.compNoms || []).filter(n => n.compId === cid);
  const compById = id => COMPETITIONS.find(c => c.id === id);
  const stamp = () => new Date().toISOString().slice(0, 10);
  const fits = (c, g) => g && g >= c.from && g <= c.to;

  // المرشحون المقترحون: الطلاب الذين يناسبهم صفهم، مرتبون بمتوسط قدراتهم الأقرب للمسابقة
  function candidates(c) {
    return (S.profiles || []).filter(p => isEligible(p) && fits(c, gradeNo(p.stage, p.grade)) && p.abPct)
      .map(p => ({ p, v: Math.round(c.axes.reduce((s, a) => s + (p.abPct[a] || 0), 0) / c.axes.length) }))
      .filter(x => x.v >= 70).sort((a, b) => b.v - a.v).slice(0, 6);
  }

  function card(c, g, coord, role) {
    const ok = fits(c, g), cand = coord ? candidates(c) : [];
    return `<div class="cp-card ${g ? (ok ? 'fit' : 'nofit') : ''}">
      <div class="cp-top"><h3>${esc(c.name)}</h3>${g ? `<span class="cp-fit">${ok ? '✓ مناسبة لصفّك' : 'خارج صفّك الحالي'}</span>` : ''}</div>
      <div class="cp-meta"><span>📚 ${esc(c.field)}</span><span>🎓 ${esc(c.target)}</span></div>
      <p class="cp-skills"><b>المهارات المطلوبة:</b> ${esc(c.skills)}</p>
      ${c.note ? `<p class="cp-note">${esc(c.note)}</p>` : ''}
      ${regBadge(c)}
      <div class="cp-axes">${c.axes.map(a => `<span style="--c:${ABILITIES[a].color}">${ABILITIES[a].short}</span>`).join('')}</div>
      ${coord ? (() => { const N = nomsOf(c.id); const by = k => N.filter(n => cstat(n) === k).length; const okN = by('approved') + by('registered') + by('participated') + by('qualified') + by('won'); return `<div class="cp-noms">
        <div class="cp-nstat">${N.length ? `<span><b>${N.length}</b> مرشّح</span>${okN ? `<span>✓ ${okN} بموافقة</span>` : ''}${by('nominated') ? `<span>⏳ ${by('nominated')} بانتظار ولي الأمر</span>` : ''}${by('qualified') + by('won') ? `<span>🏅 ${by('qualified') + by('won')} تأهل/فاز</span>` : ''}` : '<span class="muted">لا ترشيحات بعد</span>'}</div>
        <div class="row" style="gap:6px;flex-wrap:wrap">${role === 'coordinator' ? `<button class="btn sm" data-act="cpNominate" data-id="${c.id}">＋ رشّح طلابًا</button>` : ''}${N.length ? `<button class="btn ghost sm" data-act="cpList" data-id="${c.id}">📋 كشف المرشحين</button>` : ''}</div></div>`; })() : ''}
      ${coord ? `<div class="cp-cand"><b>مرشحون مقترحون من نتائج المنصة:</b> ${cand.length ? cand.map(x => `<button class="chip" data-act="openStudent" data-id="${x.p.id}">${esc(x.p.name)} <small>${x.v}٪</small></button>`).join('') : '<span class="muted">لا يوجد بعد طلاب بنتيجة 70٪ فأكثر في القدرات المرتبطة ضمن الصفوف المستهدفة.</span>'}</div>` : ''}
    </div>`;
  }

  // role: 'public' | 'student' | 'parent' | 'coordinator' | 'teacher'
  function view(role, p) {
    const g = p ? gradeNo(p.stage, p.grade) : 0, coord = role === 'coordinator' || role === 'teacher';
    const mine = g ? COMPETITIONS.filter(c => fits(c, g)) : [];
    const who = role === 'parent' ? 'لابنك' : 'لك';
    return `<div class="phero" style="--pc:#7b4de0;padding-bottom:30px;margin-bottom:18px"><div><span class="pill">🏆 دليل المسابقات</span><h1>المسابقات التي نرشّح لها طلابنا</h1>
        <p>المسابقات العلمية والرياضية، والبرمجة والذكاء الاصطناعي، والبحث العلمي والابتكار، واللغة الإنجليزية: لمن تناسب، وما المهارات التي تحتاجها.</p></div></div>
      ${p && (role === 'parent' || role === 'student') ? myNoms(p, role) : ''}
      ${g ? `<div class="card cp-mine"><h3 style="margin:0 0 6px">🎯 ${mine.length} مسابقة مناسبة ${who} في ${esc((STAGES[p.stage]?.name || '') + ' — الصف ' + p.grade)}</h3>
        <div class="row" style="flex-wrap:wrap;gap:6px">${mine.map(c => `<a class="chip" href="#cp-${c.id}">${esc(c.name)}</a>`).join('')}</div>
        <p class="muted" style="margin:8px 0 0;font-size:13px">الترشيح لأغلب المسابقات يتم عن طريق المدرسة. إن رغب ${role === 'parent' ? 'ابنك' : 'أنت'} في المشاركة فأبلغ منسق الموهوبين.</p></div>` : ''}
      ${coord ? `<div class="hint" style="margin-bottom:14px">💡 تحت كل مسابقة مرشحون مقترحون: الطلاب المناسبون صفيًا الذين بلغ متوسطهم 70٪ فأكثر في القدرات الأقرب لها. استخدم «البرامج الإثرائية» لتسجيل المشاركين ومتابعتهم.</div>` : ''}
      ${COMP_CATS.map(cat => `<section class="cp-sec" style="--cc:${cat.c}"><h2><span>${cat.ic}</span>${esc(cat.t)}</h2>
        ${cat.id === 'english' ? '<p class="muted" style="margin:-4px 0 12px">مجال مهم ينبغي ألا نغفله، ويمكن أن نخصص له برنامجًا مستقلًا.</p>' : ''}
        <div class="cp-grid">${COMPETITIONS.filter(c => c.cat === cat.id).map(c => `<div id="cp-${c.id}">${card(c, g, coord, role)}</div>`).join('')}</div></section>`).join('')}
      <p class="muted" style="font-size:12.5px;text-align:center;margin-top:18px">المواعيد والشروط والرسوم تتغير من نسخة لأخرى؛ راجع إعلان الجهة المنظمة قبل الترشيح.</p>`;
  }
  // ترشيحات الطالب كما يراها هو أو ولي أمره (مع أزرار الموافقة لولي الأمر)
  function myNoms(p, role) {
    const N = (S.compNoms || []).filter(n => n.studentId === p.id && compById(n.compId));
    if (!N.length) return '';
    return `<div class="card cp-my"><h3 style="margin:0 0 10px">🏅 ${role === 'parent' ? 'ترشيحات ابنك للمسابقات' : 'رُشّحتَ لهذه المسابقات'}</h3>
      ${N.map(n => { const c = compById(n.compId), st = cstat(n); return `<div class="cp-myrow">
        <div style="flex:1;min-width:200px"><b>${esc(c.name)}</b><br><span class="badge ${CSTAT[st].cls}">${CSTAT[st].t}</span>${n.result ? ` <span class="muted">— ${esc(n.result)}</span>` : ''}${n.note ? `<p class="muted" style="margin:4px 0 0;font-size:13px">📝 ${esc(n.note)}</p>` : ''}</div>
        ${role === 'parent' && n.status === 'nominated' ? `<div class="row" style="gap:6px">${n.parentOk === true ? '<span class="muted" style="font-size:13px">وافقت ✓</span>' : `<button class="btn sm" data-act="cpApprove" data-id="${c.id}">✓ أوافق على مشاركة ابني</button>`}${n.parentOk === false ? '<span class="muted" style="font-size:13px">اعتذرت</span>' : `<button class="btn ghost sm" data-act="cpDecline" data-id="${c.id}">اعتذار</button>`}</div>` : ''}
      </div>`; }).join('')}
      ${role === 'parent' && N.some(n => n.status === 'nominated' && n.parentOk == null) ? '<p class="muted" style="margin:8px 0 0;font-size:12.5px">موافقتك تصل لمنسق الموهوبين مباشرة ليكمل إجراءات التسجيل.</p>' : ''}</div>`;
  }

  // نافذة الترشيح: الطلاب المناسبون صفيًا، والمقترحون أولًا
  function nominateModal(cid) {
    const c = compById(cid), have = new Set(nomsOf(cid).map(n => n.studentId));
    const list = (S.profiles || []).filter(p => fits(c, gradeNo(p.stage, p.grade)) && !have.has(p.id))
      .map(p => ({ p, v: p.abPct ? Math.round(c.axes.reduce((s, a) => s + (p.abPct[a] || 0), 0) / c.axes.length) : null }))
      .sort((a, b) => (b.v ?? -1) - (a.v ?? -1));
    h.modal(`<h2>＋ ترشيح طلاب لـ«${esc(c.name)}»</h2>
      <p class="muted" style="margin-top:0;font-size:13px">يظهر الطلاب المناسبون صفيًا (${esc(c.target)})، مرتبين حسب متوسطهم في ${c.axes.map(a => ABILITIES[a].short).join(' و')}. بعد الترشيح يرى ولي الأمر طلب الموافقة في حساب ابنه، ويمكنك إرسال رسالة واتساب له من كشف المرشحين.</p>
      <div class="row" style="gap:8px;margin-bottom:8px"><input id="cpSearch" placeholder="بحث بالاسم…" style="max-width:260px"><span class="sp"></span><button class="btn ghost sm" data-act="cpPickTop">اختر المقترحين (70٪ فأكثر)</button></div>
      <div class="tbl" style="max-height:52vh;overflow:auto"><table id="cpTable"><tr><th style="width:36px"></th><th>الطالب</th><th>المرحلة والصف</th><th>متوسط القدرات المرتبطة</th></tr>
      ${list.map(x => `<tr data-name="${esc(x.p.name)}"><td><input type="checkbox" class="cpChk" value="${x.p.id}" data-v="${x.v ?? ''}" style="width:auto"></td><td>${x.v >= 70 ? '⭐ ' : ''}${esc(x.p.name)}</td><td>${esc((STAGES[x.p.stage]?.name || '') + ' — ' + x.p.grade)}</td><td>${x.v == null ? '<span class="muted">لم يختبر</span>' : x.v + '٪'}</td></tr>`).join('') || '<tr><td colspan="4" class="empty">كل الطلاب المناسبين مرشّحون بالفعل.</td></tr>'}</table></div>
      <div class="field" style="margin-top:10px"><label>ملاحظة تظهر لولي الأمر (اختياري)</label><input id="cpNote" placeholder="مثال: الاختبار الأول يوم 23 يناير، والرسوم 100 ريال"></div>
      <div class="row"><button class="btn" data-act="cpNominateGo" data-id="${cid}">ترشيح المحددين</button><button class="btn ghost" data-act="closeModal">إلغاء</button></div>`);
    document.querySelector('#modal .box').classList.add('wide');
    document.getElementById('cpSearch').oninput = e => { const q = e.target.value.trim(); document.querySelectorAll('#cpTable tr[data-name]').forEach(tr => { tr.style.display = !q || tr.dataset.name.includes(q) ? '' : 'none'; }); };
  }

  const waMsg = (n, c) => `السلام عليكم ولي أمر الطالب ${n.name}،\nيسعدنا ترشيح ابنكم للمشاركة في «${c.name}» ضمن برنامج رعاية الموهوبين في ${SITE.schoolName}.\nنرجو الدخول إلى منصة كشّاف الموهوبين ${location.origin + location.pathname} ببيانات ابنكم، ثم تبويب «المسابقات» للموافقة على المشاركة.\nمع التحية، منسق الموهوبين`;

  // كشف المرشحين لمسابقة: الحالة والنتيجة ورسالة ولي الأمر والطباعة
  function listModal(cid) {
    const c = compById(cid), N = nomsOf(cid).slice().sort((a, b) => (a.name || '').localeCompare(b.name || '', 'ar'));
    const prof = id => (S.profiles || []).find(p => p.id === id) || {};
    h.modal(`<div class="row no-print" style="margin-left:40px"><h2 style="margin:0">📋 مرشحو «${esc(c.name)}» (${N.length})</h2><span class="sp"></span><button class="btn sm" data-act="print">🖨️ طباعة</button></div>
      <div class="rep"><div class="rpage"><div class="rhead"><img src="assets/logo.png" alt=""><div><b>${esc(SITE.schoolName)}</b><span>وحدة رعاية الموهوبين — كشف المرشحين لمسابقة ${esc(c.name)}</span></div><img src="assets/gifted.png" alt=""></div>
      <table class="rt"><tr><th>#</th><th>الطالب</th><th>المرحلة والصف</th><th>الحالة</th><th>النتيجة</th><th class="no-print"></th></tr>
      ${N.map((n, i) => { const st = cstat(n), ph = normPhone(prof(n.studentId).phone); return `<tr><td>${i + 1}</td><td>${esc(n.name)}</td><td>${esc((STAGES[n.stage]?.name || '') + ' — ' + (n.grade || ''))}</td>
        <td><span class="print-only">${CSTAT[st].t}</span><select class="no-print cpStatus" data-sid="${n.studentId}" data-cid="${cid}">${Object.entries(CSTAT).filter(([k]) => !['approved', 'declined'].includes(k)).map(([k, x]) => `<option value="${k}" ${n.status === k ? 'selected' : ''}>${k === 'nominated' ? (st === 'approved' ? 'مرشّح — وافق ولي الأمر ✓' : st === 'declined' ? 'مرشّح — اعتذر ولي الأمر' : x.t) : x.t}</option>`).join('')}</select></td>
        <td><span class="print-only">${esc(n.result || '')}</span><input class="no-print cpResult" data-sid="${n.studentId}" data-cid="${cid}" value="${esc(n.result || '')}" placeholder="مثال: المركز الثاني" style="min-width:140px"></td>
        <td class="no-print" style="white-space:nowrap">${ph ? `<a class="btn ghost sm" target="_blank" rel="noopener" title="طلب موافقة ولي الأمر بواتساب" href="https://wa.me/${ph}?text=${encodeURIComponent(waMsg(n, c))}">💬</a>` : ''}<button class="btn ghost sm danger" data-act="cpRemove" data-sid="${n.studentId}" data-cid="${cid}" title="إلغاء الترشيح">✕</button></td></tr>`; }).join('')}</table>
      <div class="rsign"><div><span>منسق الموهوبين</span><i></i><small>الاسم والتوقيع</small></div><div><span>قائد المدرسة</span><i></i><small>الاسم والتوقيع</small></div><div></div></div></div></div>`);
    document.querySelector('#modal .box').classList.add('wide');
    const save = async (el, fields) => { const n = nomsOf(el.dataset.cid).find(x => x.studentId === el.dataset.sid); Object.assign(n, fields, { updatedAt: stamp() }); await h.db.putCompNom({ studentId: n.studentId, compId: n.compId, ...fields, updatedAt: n.updatedAt }); h.toast('تم الحفظ'); };
    document.querySelectorAll('.cpStatus').forEach(el => { el.onchange = () => save(el, { status: el.value }); });
    document.querySelectorAll('.cpResult').forEach(el => { el.onchange = () => save(el, { result: el.value.trim() }); });
  }

  async function parentDecision(cid, ok) {
    const n = (S.compNoms || []).find(x => x.compId === cid && x.studentId === S.user.id); if (!n) return;
    try { await h.db.putCompNom({ studentId: n.studentId, compId: cid, parentOk: ok, parentAt: stamp() }); n.parentOk = ok; await h.reload(); h.toast(ok ? 'شكرًا، وصلت موافقتك لمنسق الموهوبين ✓' : 'تم تسجيل اعتذارك'); }
    catch (e) { console.error(e); h.toast('تعذر الحفظ، حاول مرة أخرى'); }
  }

  const actions = {
    cpNominate: el => nominateModal(el.dataset.id),
    cpPickTop: () => document.querySelectorAll('.cpChk').forEach(x => { if (Number(x.dataset.v) >= 70) x.checked = true; }),
    cpNominateGo: async el => {
      const ids = [...document.querySelectorAll('.cpChk:checked')].map(x => x.value);
      if (!ids.length) return h.toast('اختر طالبًا واحدًا على الأقل');
      el.disabled = true; const note = document.getElementById('cpNote').value.trim();
      for (const id of ids) { const p = (S.profiles || []).find(x => x.id === id); await h.db.putCompNom({ studentId: id, compId: el.dataset.id, name: p.name, stage: p.stage, grade: p.grade, status: 'nominated', parentOk: null, note, year: h.curYear(), at: stamp() }); }
      h.closeModal(); await h.reload(); h.toast(`رُشّح ${ids.length} طالبًا ✓`);
    },
    cpList: el => listModal(el.dataset.id),
    cpRemove: async el => {
      const k = el.dataset.sid + el.dataset.cid;
      if (S.form.cpDel !== k) { S.form.cpDel = k; return h.toast('اضغط ✕ مرة أخرى لإلغاء ترشيح الطالب'); }
      await h.db.deleteCompNom({ studentId: el.dataset.sid, compId: el.dataset.cid }); S.form.cpDel = null; await h.reload(); listModal(el.dataset.cid);
    },
    cpApprove: el => parentDecision(el.dataset.id, true),
    cpDecline: el => parentDecision(el.dataset.id, false),
  };
  return { view, actions, myNoms };
}

