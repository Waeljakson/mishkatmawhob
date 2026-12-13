// ===================== دليل المسابقات =====================
// المحتوى من ملف «المسابقات» الذي أعدّته وحدة رعاية الموهوبين.
// الصف يُحوَّل إلى رقم من 1 إلى 12 (الأول الابتدائي = 1 … الثالث الثانوي = 12) لمعرفة المسابقات المناسبة لكل طالب.
import { STAGES, ABILITIES, isEligible } from './data.js?v=28';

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

export function createCompetitions(h) {
  // h: { S, esc }
  const { S, esc } = h;
  const fits = (c, g) => g && g >= c.from && g <= c.to;

  // المرشحون المقترحون: الطلاب الذين يناسبهم صفهم، مرتبون بمتوسط قدراتهم الأقرب للمسابقة
  function candidates(c) {
    return (S.profiles || []).filter(p => isEligible(p) && fits(c, gradeNo(p.stage, p.grade)) && p.abPct)
      .map(p => ({ p, v: Math.round(c.axes.reduce((s, a) => s + (p.abPct[a] || 0), 0) / c.axes.length) }))
      .filter(x => x.v >= 70).sort((a, b) => b.v - a.v).slice(0, 6);
  }

  function card(c, g, coord) {
    const ok = fits(c, g), cand = coord ? candidates(c) : [];
    return `<div class="cp-card ${g ? (ok ? 'fit' : 'nofit') : ''}">
      <div class="cp-top"><h3>${esc(c.name)}</h3>${g ? `<span class="cp-fit">${ok ? '✓ مناسبة لصفّك' : 'خارج صفّك الحالي'}</span>` : ''}</div>
      <div class="cp-meta"><span>📚 ${esc(c.field)}</span><span>🎓 ${esc(c.target)}</span></div>
      <p class="cp-skills"><b>المهارات المطلوبة:</b> ${esc(c.skills)}</p>
      ${c.note ? `<p class="cp-note">${esc(c.note)}</p>` : ''}
      ${regBadge(c)}
      <div class="cp-axes">${c.axes.map(a => `<span style="--c:${ABILITIES[a].color}">${ABILITIES[a].short}</span>`).join('')}</div>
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
      ${g ? `<div class="card cp-mine"><h3 style="margin:0 0 6px">🎯 ${mine.length} مسابقة مناسبة ${who} في ${esc((STAGES[p.stage]?.name || '') + ' — الصف ' + p.grade)}</h3>
        <div class="row" style="flex-wrap:wrap;gap:6px">${mine.map(c => `<a class="chip" href="#cp-${c.id}">${esc(c.name)}</a>`).join('')}</div>
        <p class="muted" style="margin:8px 0 0;font-size:13px">الترشيح لأغلب المسابقات يتم عن طريق المدرسة. إن رغب ${role === 'parent' ? 'ابنك' : 'أنت'} في المشاركة فأبلغ منسق الموهوبين.</p></div>` : ''}
      ${coord ? `<div class="hint" style="margin-bottom:14px">💡 تحت كل مسابقة مرشحون مقترحون: الطلاب المناسبون صفيًا الذين بلغ متوسطهم 70٪ فأكثر في القدرات الأقرب لها. استخدم «البرامج الإثرائية» لتسجيل المشاركين ومتابعتهم.</div>` : ''}
      ${COMP_CATS.map(cat => `<section class="cp-sec" style="--cc:${cat.c}"><h2><span>${cat.ic}</span>${esc(cat.t)}</h2>
        ${cat.id === 'english' ? '<p class="muted" style="margin:-4px 0 12px">مجال مهم ينبغي ألا نغفله، ويمكن أن نخصص له برنامجًا مستقلًا.</p>' : ''}
        <div class="cp-grid">${COMPETITIONS.filter(c => c.cat === cat.id).map(c => `<div id="cp-${c.id}">${card(c, g, coord)}</div>`).join('')}</div></section>`).join('')}
      <p class="muted" style="font-size:12.5px;text-align:center;margin-top:18px">المواعيد والشروط والرسوم تتغير من نسخة لأخرى؛ راجع إعلان الجهة المنظمة قبل الترشيح.</p>`;
  }
  return { view };
}
