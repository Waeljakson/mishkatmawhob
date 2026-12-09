// ===================== رسائل واتساب لأولياء الأمور =====================
// تفتح رسالة جاهزة في واتساب لكل ولي أمر (wa.me) دون أي تكلفة أو خدمة خارجية.
// يُسجَّل في سجل الطالب تاريخ إرسال كل نوع رسالة حتى لا تتكرر.
import { SITE } from './config.js?v=25';
import { STAGES, MAWHIBA } from './data.js?v=25';

export function normPhone(p) {
  let d = String(p || '').replace(/\D/g, '');
  if (d.startsWith('00')) d = d.slice(2);
  if (d.startsWith('05') && d.length === 10) d = '966' + d.slice(1);
  if (d.startsWith('5') && d.length === 9) d = '966' + d;
  return /^9665\d{8}$/.test(d) ? d : '';
}
const first = n => String(n || '').split(' ')[0];

export function createWhatsApp(h) {
  // h: { S, db, esc, modal, closeModal, toast, reload, siteURL }
  const { S, esc } = h;
  const fmtDate = d => d ? new Date(d + 'T12:00:00').toLocaleDateString('ar-SA-u-ca-gregory', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
  const eligible = p => MAWHIBA.eligibility.some(e => e.stage === p.stage && e.grade === p.grade);

  const T = {
    login: {
      t: '🔑 بيانات الدخول للمنصة', who: 'كل الطلاب',
      filter: () => true,
      text: `السلام عليكم ورحمة الله وبركاته
ولي أمر الطالب {الاسم} المحترم،

يسرّ وحدة رعاية الموهوبين في {المدرسة} دعوتكم إلى منصة «${SITE.platformName}» لاكتشاف قدرات ابنكم ورعايتها.

🔗 رابط الدخول: {الرابط}
👤 رمز الطالب: {الرمز}
🔒 الرقم السري: {الرقم_السري}

نأمل أن يؤدي ابنكم «الاختبار التجريبي»، وأن تتفضلوا بتعبئة «ملاحظاتي عن ابني»، وستجدون فيها أيضًا دليل التسجيل في مقياس موهبة.

وحدة رعاية الموهوبين`,
    },
    test: {
      t: '🧠 تذكير بأداء الاختبار التجريبي', who: 'من لم يؤدِّ الاختبار',
      filter: p => !p.result,
      text: `السلام عليكم ولي أمر الطالب {الاسم}،

نذكّركم بأن ابنكم لم يؤدِّ «الاختبار التجريبي» في منصة ${SITE.platformName} بعد. يستغرق الاختبار 25 دقيقة، ويكشف قدراته في أربعة مجالات، ويمكنه التدرّب قبله من «التدريب الحر».

🔗 {الرابط}
👤 رمز الطالب: {الرمز}

وحدة رعاية الموهوبين`,
    },
    mawhiba: {
      t: '📅 تذكير بالتسجيل في مقياس موهبة', who: 'الصفوف المستهدفة غير المسجّلين',
      filter: p => eligible(p) && !p.mawhiba?.registered,
      text: `السلام عليكم ولي أمر الطالب {الاسم}،

التسجيل في مقياس موهبة للقدرات العقلية المتعددة متاح حتى {آخر_موعد}، وابنكم من الصفوف المستهدفة.
تجدون خطوات التسجيل عبر منصة سديد خطوة بخطوة، مع فيديو شرح، في «دليل موهبة» على المنصة:
🔗 {الرابط}

وبعد التسجيل نرجو تحديد «سجّل في موهبة» في تقرير ابنكم.
وحدة رعاية الموهوبين`,
    },
    nominee: {
      t: '⭐ إشعار بتميّز الطالب', who: 'المرشحون الأقوياء والواعدون',
      filter: p => p.category === 'strong' || p.category === 'promising',
      text: `السلام عليكم ولي أمر الطالب {الاسم}،

يسعدنا إبلاغكم أن ابنكم أظهر مؤشرات تميّز في منصة ${SITE.platformName}، ونرى فيه موهبة تستحق الرعاية.
نأمل الاطلاع على تقريره في المنصة، ونسعد بتواصلكم مع منسق الموهوبين لمناقشة برامج الرعاية المناسبة له.

🔗 {الرابط}
وحدة رعاية الموهوبين`,
    },
    custom: { t: '✍️ رسالة مخصصة', who: 'حسب الفلتر', filter: () => true, text: `السلام عليكم ولي أمر الطالب {الاسم}،\n\n\n\nوحدة رعاية الموهوبين` },
  };

  function fill(text, p) {
    const map = {
      '{الاسم}': p.name,
      '{المدرسة}': SITE.schoolName, '{الرابط}': h.siteURL() + '?c=' + encodeURIComponent(p.code), '{الرمز}': p.code, '{الرقم_السري}': p.pin,
      '{آخر_موعد}': fmtDate(S.settings.regClose) || 'نهاية فترة التسجيل', '{الصف}': `${STAGES[p.stage]?.name} — الصف ${p.grade}`,
    };
    return Object.entries(map).reduce((t, [k, v]) => t.split(k).join(v), text);
  }

  function list() {
    const f = S.form, tpl = T[f.waT || 'login'];
    let P = S.profiles.filter(tpl.filter);
    if (f.waStage) P = P.filter(p => p.stage === f.waStage);
    if (f.waGrade) P = P.filter(p => p.grade === f.waGrade);
    if (f.waSection) P = P.filter(p => String(p.section) === f.waSection);
    if (f.waHideSent) P = P.filter(p => !p.wa?.[f.waT || 'login']);
    return P.sort((a, b) => (a.stage + a.grade + a.section + a.name).localeCompare(b.stage + b.grade + b.section + b.name, 'ar'));
  }

  function view() {
    const f = S.form, key = f.waT || 'login', tpl = T[key];
    if (f.waText === undefined || f.waTextFor !== key) { f.waText = tpl.text; f.waTextFor = key; }
    const P = list(), sample = P[0];
    const noPhone = P.filter(p => !normPhone(p.phone)).length;
    const sections = [...new Set(S.profiles.filter(p => (!f.waStage || p.stage === f.waStage) && (!f.waGrade || p.grade === f.waGrade)).map(p => String(p.section || '')).filter(Boolean))].sort();
    return `
    <div class="row"><div><h1>رسائل واتساب</h1><p class="sub">رسائل جاهزة لأولياء الأمور تُرسل من جوالك أو واتساب الويب، دون أي تكلفة.</p></div></div>
    <div class="watpl">${Object.entries(T).map(([k, v]) => `<button class="wat ${key === k ? 'on' : ''}" data-act="waTpl" data-v="${k}"><b>${v.t}</b><small>${v.who}</small></button>`).join('')}</div>
    <div class="grid g2">
      <div class="card"><h3>نص الرسالة</h3>
        <textarea id="waText" rows="13" style="line-height:1.8">${esc(f.waText)}</textarea>
        <p class="muted" style="font-size:12.5px;margin:6px 0 0">متغيرات تُستبدل تلقائيًا: {الاسم} {الرمز} {الرقم_السري} {الرابط} {آخر_موعد} {الصف} {المدرسة}</p>
        ${key === 'login' ? '<p class="hint" style="margin-top:8px">🔒 هذه الرسالة فيها الرقم السري، فتأكد من رقم الجوال قبل الإرسال.</p>' : ''}
      </div>
      <div class="card"><h3>معاينة</h3>${sample ? `<div class="wa-bubble">${esc(fill(f.waText, sample)).replace(/\n/g, '<br>')}</div><p class="muted" style="font-size:12.5px">مثال لولي أمر: ${esc(sample.name)}</p>` : '<p class="muted">لا يوجد طلاب مطابقون.</p>'}</div>
    </div>
    <div class="card row">
      <select id="waStage" style="flex:1"><option value="">كل المراحل</option>${Object.entries(STAGES).map(([k, v]) => `<option value="${k}" ${f.waStage === k ? 'selected' : ''}>${v.name}</option>`).join('')}</select>
      <select id="waGrade" style="flex:1"><option value="">كل الصفوف</option>${(f.waStage ? STAGES[f.waStage].grades : ['الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس']).map(g => `<option ${f.waGrade === g ? 'selected' : ''}>${g}</option>`).join('')}</select>
      <select id="waSection" style="flex:1"><option value="">كل الفصول</option>${sections.map(x => `<option value="${esc(x)}" ${f.waSection === x ? 'selected' : ''}>فصل ${esc(x)}</option>`).join('')}</select>
      <label style="display:flex;gap:6px;align-items:center;font-weight:400;margin:0;flex:1"><input type="checkbox" id="waHideSent" style="width:auto" ${f.waHideSent ? 'checked' : ''}> إخفاء من أُرسلت لهم هذه الرسالة</label>
    </div>
    <div class="row" style="margin-bottom:10px"><b>${P.length} ولي أمر</b>${noPhone ? `<span class="flag">${noPhone} بلا رقم جوال صحيح</span>` : ''}<span class="sp"></span>
      ${P.length ? `<button class="btn gold" data-act="waNext">إرسال للتالي ←</button>` : ''}</div>
    <div class="tbl"><table><tr><th>الطالب</th><th>الصف</th><th>الجوال</th><th>آخر إرسال لهذه الرسالة</th><th></th></tr>
    ${P.map(p => { const ph = normPhone(p.phone), sent = p.wa?.[key]; return `<tr id="wa-${p.id}"><td>${esc(p.name)}</td><td>${STAGES[p.stage]?.name} ${esc(p.grade)}${p.section ? '/' + esc(p.section) : ''}</td>
      <td style="direction:ltr;text-align:right">${ph ? '+' + ph : '<span class="flag">غير صحيح</span>'}</td><td>${sent ? `<span class="badge b-strong">✓ ${esc(sent)}</span>` : '<span class="muted">—</span>'}</td>
      <td>${ph ? `<button class="btn sm ${sent ? 'ghost' : ''}" data-act="waSend" data-id="${p.id}">💬 ${sent ? 'إعادة' : 'إرسال'}</button>` : `<button class="btn ghost sm" data-act="editStudent" data-id="${p.id}">إضافة رقم</button>`}</td></tr>`; }).join('') || '<tr><td colspan="5" class="empty">لا يوجد أولياء أمور مطابقون لهذه الرسالة.</td></tr>'}
    </table></div>`;
  }

  async function send(id) {
    const p = S.profiles.find(x => x.id === id); if (!p) return;
    const ph = normPhone(p.phone); if (!ph) return h.toast('رقم الجوال غير صحيح');
    const key = S.form.waT || 'login';
    window.open(`https://wa.me/${ph}?text=${encodeURIComponent(fill(S.form.waText, p))}`, '_blank', 'noopener');
    const today = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    const wa = { ...(p.wa || {}), [key]: today };
    p.wa = wa; const st = S.students.find(x => x.id === id); if (st) st.wa = wa;
    S.form.waLast = id;
    try { await h.db.updateMany({ [id]: { wa } }); } catch (e) { console.warn(e); }
    const row = document.getElementById('wa-' + id);
    if (row) { row.cells[3].innerHTML = `<span class="badge b-strong">✓ ${today}</span>`; row.style.background = '#f1f8f4'; }
  }

  const actions = {
    waTpl: el => { S.form.waT = el.dataset.v; h.render(); },
    waSend: el => send(el.dataset.id),
    waNext: () => {
      const key = S.form.waT || 'login';
      const P = list().filter(p => normPhone(p.phone));
      const next = P.find(p => !p.wa?.[key]) || null;
      if (!next) return h.toast('أُرسلت الرسالة لكل أولياء الأمور في هذه القائمة ✓');
      send(next.id);
      document.getElementById('wa-' + next.id)?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    },
    waOne: el => { // من ملف الطالب
      const p = S.profiles.find(x => x.id === el.dataset.id);
      h.modal(`<h2>💬 رسالة واتساب لولي أمر ${esc(p.name)}</h2>
        <div class="watpl">${Object.entries(T).filter(([k]) => k !== 'custom').map(([k, v]) => `<button class="wat" data-act="waOneSend" data-id="${p.id}" data-v="${k}"><b>${v.t}</b></button>`).join('')}</div>
        <p class="muted" style="font-size:13px">لتعديل النصوص أو الإرسال لمجموعة استخدم تبويب «رسائل واتساب».</p>`);
    },
    waOneSend: async el => { S.form.waT = el.dataset.v; S.form.waText = T[el.dataset.v].text; S.form.waTextFor = el.dataset.v; await send(el.dataset.id); h.closeModal(); h.toast('فُتح واتساب، وسُجّل الإرسال'); },
  };
  return { view, actions, filterIds: ['waStage', 'waGrade', 'waSection'] };
}
