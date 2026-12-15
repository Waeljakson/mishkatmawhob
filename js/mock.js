// ===================== الاختبار المحاكي المدرسي وحجز المواعيد =====================
// المنسق ينشئ جلسات (تاريخ ووقت وعدد قاعات)، والطالب أو ولي أمره يحجز مقعدًا.
// كل قاعة 20 مقعدًا: يأخذ كل حاجز المقعد التالي، فإذا امتلأت القاعة انتقل الحاجز التالي إلى قاعة جديدة تلقائيًا.
// لا يبدأ الاختبار المحاكي إلا عندما «يتيح» المنسق الجلسة، ولمن حجز فيها فقط، ومرة واحدة.
import { SITE } from './config.js?v=46';
import { STAGES, LEVELS, levelOf, MOCK, ABILITIES } from './data.js?v=46';
import { SEATS } from './db.js?v=46';
import { isQuota, quotaWhen } from './quota.js?v=46';

const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const fmtDate = d => { try { return new Date(d + 'T12:00:00').toLocaleDateString('ar-SA-u-ca-gregory', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }); } catch (e) { return d; } };
const fmtTime = t => { if (!t) return ''; const [h, m] = t.split(':').map(Number); return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'صباحًا' : 'مساءً'}`; };
export const mockTotal = () => Object.keys(ABILITIES).length * MOCK.perAxis;
export const mockMinutes = () => Object.keys(ABILITIES).length * MOCK.sectionMinutes;

export function createMock(h) {
  // h: { S, db, esc, modal, closeModal, toast, render, reload, curYear, prof, startMock }
  const { S, esc } = h;
  const cap = s => (s.maxHalls || 1) * SEATS;
  const hallsUsed = s => Math.ceil((s.booked || 0) / SEATS);
  const levelsOf = s => (s.levels && s.levels.length ? s.levels : Object.keys(LEVELS));
  const sorted = () => (S.sessions || []).slice().sort((a, b) => ((a.date || '9999') + (a.time || '') + (a.created || '')).localeCompare((b.date || '9999') + (b.time || '') + (b.created || '')));
  // موعد كل قاعة يحدده المنسق بعد اكتمالها (hallDates)، وإن حدّد موعدًا عامًا للجلسة يُستعمل لكل القاعات
  const hallWhen = (s, n) => { const x = (s.hallDates || {})[n]; return x?.date ? x : s.date ? { date: s.date, time: s.time, place: s.place } : null; };
  const hallCount = (s, n) => Math.max(0, Math.min(SEATS, (s.booked || 0) - (n - 1) * SEATS));
  const whenTxt = w => w ? `📅 ${esc(fmtDate(w.date))}${w.time ? ' · ⏰ ' + esc(fmtTime(w.time)) : ''}${w.place ? ' · 📍 ' + esc(w.place) : ''}` : '📅 يُحدَّد الموعد بعد اكتمال القاعة';
  const mockDone = (p, sid) => (S.allResults || []).some(r => r.studentId === p.id && r.id === 'mock_' + sid);

  // ---------- المنسق ----------
  // ---------- بيان القاعات: كل قاعة باسمها وعدد المحجوزين فيها وأسماؤهم ----------
  async function loadAllBookings() {
    const out = {};
    await Promise.all((S.sessions || []).map(async s => { try { out[s.id] = await h.db.listBookings(s.id); } catch (e) { out[s.id] = []; } }));
    S.mkAll = out; h.render();
  }
  function hallsReport() {
    const L = sorted();
    if (!S.mkAll) { loadAllBookings(); return '<div class="card empty">جارٍ تحميل بيان القاعات…</div>'; }
    const multi = L.length > 1;
    const rows = []; L.forEach(s => { const B = (S.mkAll[s.id] || []).slice().sort((a, b) => a.seat - b.seat);
      for (let n = 1; n <= (s.maxHalls || 1); n++) { const list = B.filter(b => b.hall === n); if (!list.length && n > hallsUsed(s) + 0) continue; rows.push({ s, n, list }); } });
    const tot = rows.reduce((a, r) => a + r.list.length, 0), full = rows.filter(r => r.list.length >= SEATS).length;
    const header = `<div class="rhead"><img src="assets/logo.png" alt=""><div><b>${esc(SITE.schoolName)}</b><span>وحدة رعاية الموهوبين — بيان قاعات الاختبار المحاكي</span></div><img src="assets/gifted.png" alt=""></div>`;
    return `<div class="row no-print" style="margin-bottom:10px"><button class="btn ghost sm" data-act="mkReload">🔄 تحديث</button><button class="btn sm" data-act="print">🖨️ طباعة البيان</button><span class="sp"></span><span class="muted" style="font-size:13px">${rows.length} قاعة · ${tot} طالبًا محجوزًا · ${full} قاعة مكتملة</span></div>
    <div class="rep"><div class="rpage">${header}<div class="rtitle"><h1>بيان القاعات</h1><p>${rows.length} قاعة · ${tot} طالبًا · ${SEATS} مقعدًا لكل قاعة</p></div>
      ${rows.length ? `<table class="rt mk-sum"><tr><th>القاعة</th>${multi ? '<th>الحجز</th>' : ''}<th>المحجوز</th><th>المتبقي</th><th>الحالة</th><th>الموعد</th></tr>
      ${rows.map(({ s, n, list }) => { const w = hallWhen(s, n), c = list.length; return `<tr><td><b>قاعة ${n}</b></td>${multi ? `<td>${esc(s.title || '')}</td>` : ''}<td><b>${c}</b> / ${SEATS}</td><td>${SEATS - c}</td>
        <td>${c >= SEATS ? '<span class="badge b-strong">مكتملة</span>' : c ? '<span class="badge b-prom">جارٍ الحجز</span>' : '<span class="badge b-none">فارغة</span>'}</td>
        <td>${w ? esc(fmtDate(w.date)) + (w.time ? ' · ' + esc(fmtTime(w.time)) : '') + (w.place ? '<br><small>📍 ' + esc(w.place) + '</small>' : '') : `<span class="muted">لم يُحدَّد</span>${c ? ` <a href="#" class="no-print" data-act="mkHallDate" data-id="${s.id}" data-h="${n}">تحديد</a>` : ''}`}</td></tr>`; }).join('')}</table>` : '<div class="empty">لا توجد قاعات بعد.</div>'}</div>
      ${rows.filter(r => r.list.length).map(({ s, n, list }) => { const w = hallWhen(s, n); return `<div class="rpage mk-hallblock">${header}
        <div class="rtitle"><h1>قاعة ${n}</h1><p>${multi ? esc(s.title || '') + ' · ' : ''}${list.length} من ${SEATS} مقعدًا · ${w ? esc(fmtDate(w.date)) + (w.time ? ' · ' + esc(fmtTime(w.time)) : '') + (w.place ? ' · ' + esc(w.place) : '') : 'الموعد: يُحدَّد بعد اكتمال القاعة'}</p></div>
        <table class="rt"><tr><th style="width:56px">المقعد</th><th>اسم الطالب</th><th>المرحلة والصف</th><th>رمز الدخول</th><th style="width:70px">الحضور</th></tr>
        ${list.map(b => `<tr><td><b>${b.seatNo}</b></td><td>${esc(b.name)}</td><td>${esc((STAGES[b.stage]?.name || '') + ' — ' + (b.grade || ''))}</td><td style="direction:ltr;text-align:right">${esc(b.code || '')}</td><td></td></tr>`).join('')}</table></div>`; }).join('')}
    </div>`;
  }

  function coordView() {
    const L = sorted();
    const mode = S.form.mkMode || 'sessions';
    const modeBar = `<div class="row no-print" style="gap:6px;margin:0 0 14px"><button class="chip ${mode === 'sessions' ? 'on' : ''}" data-act="mkMode" data-v="sessions">🎟️ الحجوزات</button><button class="chip ${mode === 'halls' ? 'on' : ''}" data-act="mkMode" data-v="halls">🏫 بيان القاعات</button></div>`;
    if (mode === 'halls') return `<div class="row"><div><h1>بيان القاعات</h1><p class="sub">كل قاعة باسمها (قاعة 1، قاعة 2…) وعدد المحجوزين فيها وحالتها وموعدها، ثم كشف أسماء طلاب كل قاعة.</p></div></div>${modeBar}${hallsReport()}`;
    const totalBooked = L.reduce((n, s) => n + (s.booked || 0), 0);
    const done = (S.allResults || []).filter(r => r.kind === 'mock').length;
    return `
    <div class="row"><div><h1>الاختبار المحاكي المدرسي</h1><p class="sub">افتح الحجز، فيحجز الطالب أو ولي أمره مقعدًا ويُوزَّع تلقائيًا على القاعات (${SEATS} مقعدًا لكل قاعة). عندما تكتمل القاعة حدّد موعدها، فيظهر في تذكرة كل طالب فيها. وعند حضور الطلاب اضغط «إتاحة الاختبار» فيبدأ المحجوزون فقط.</p></div><span class="sp"></span>
      <button class="btn" data-act="mkNew">+ حجز جديد</button></div>
    <div class="grid g4" style="margin-bottom:16px">
      <div class="kpi"><div class="v">${L.length}</div><div class="l">موعد</div></div>
      <div class="kpi b"><div class="v">${totalBooked}</div><div class="l">مقعد محجوز</div></div>
      <div class="kpi g"><div class="v">${L.filter(s => s.open).length}</div><div class="l">اختبار متاح الآن</div></div>
      <div class="kpi y"><div class="v">${done}</div><div class="l">سلّموا الاختبار المحاكي</div></div>
    </div>
    <div class="hint" style="margin-bottom:14px">📝 الاختبار المحاكي: <b>${mockTotal()} سؤالًا</b> في <b>4 أقسام</b> (قسم لكل قدرة)، لكل قسم <b>${MOCK.sectionMinutes} دقائق</b>، ولا يمكن الرجوع إلى قسم سابق، كما في مقياس موهبة. يُصحَّح تلقائيًا كالاختبار التجريبي.</div>
    ${modeBar}
    ${L.length ? `<div class="grid g2">${L.map(s => {
      const used = hallsUsed(s), full = (s.booked || 0) >= cap(s);
      return `<div class="card mk-card ${s.open ? 'on' : ''}">
        <div class="row"><span class="badge ${s.open ? 'b-strong' : 'b-none'}">${s.open ? '🟢 الاختبار متاح الآن' : 'الاختبار مغلق'}</span>
          <span class="badge ${s.bookingOpen && !full ? 'b-prom' : 'b-review'}">${full ? 'مكتمل' : s.bookingOpen ? 'الحجز مفتوح' : 'الحجز مغلق'}</span><span class="sp"></span>
          <span class="muted" style="font-size:12px">${levelsOf(s).map(l => LEVELS[l].name).join('، ')}</span></div>
        <h3 style="margin:10px 0 2px">${esc(s.title || 'الاختبار المحاكي')}</h3>
        <p class="muted" style="margin:0 0 10px">${s.date ? whenTxt({ date: s.date, time: s.time, place: s.place }) : '📅 موعد كل قاعة يُحدَّد بعد اكتمالها' + (s.place ? ' · 📍 ' + esc(s.place) : '')}</p>
        ${bar((s.booked || 0) / cap(s) * 100)}
        <p style="margin:6px 0 10px;font-size:14px"><b>${s.booked || 0}</b> من ${cap(s)} مقعدًا · ${used || 0} من ${s.maxHalls} قاعات مستخدمة</p>
        <div class="halls">${Array.from({ length: s.maxHalls }, (_, i) => { const k = i + 1, n = hallCount(s, k), w = (s.hallDates || {})[k];
          return `<span class="hall ${n >= SEATS ? 'full' : n ? 'part' : ''}" title="قاعة ${k}">قاعة ${k}<b>${n}/${SEATS}</b>${n ? `<a href="#" class="hall-date ${w?.date ? 'set' : n >= SEATS ? 'need' : ''}" data-act="mkHallDate" data-id="${s.id}" data-h="${k}">${w?.date ? '📅 ' + esc(w.date.slice(5).split('-').reverse().join('/')) : n >= SEATS ? '⚠️ حدّد الموعد' : '📅 موعد'}</a>` : ''}</span>`; }).join('')}</div>
        ${Array.from({ length: s.maxHalls }, (_, i) => i + 1).some(k => hallCount(s, k) >= SEATS && !(s.hallDates || {})[k]?.date && !s.date) ? '<p class="hall-alert">⚠️ توجد قاعة مكتملة لم يُحدَّد موعدها بعد. اضغط «حدّد الموعد» تحتها.</p>' : ''}
        <div class="row" style="margin-top:12px;flex-wrap:wrap;gap:6px">
          <button class="btn ${s.open ? 'sec' : 'gold'} sm" data-act="mkToggleOpen" data-id="${s.id}">${s.open ? '⏹ إيقاف الاختبار' : '▶ إتاحة الاختبار'}</button>
          <button class="btn ghost sm" data-act="mkToggleBook" data-id="${s.id}">${s.bookingOpen ? 'إغلاق الحجز' : 'فتح الحجز'}</button>
          <button class="btn ghost sm" data-act="mkHalls" data-id="${s.id}">📋 كشوف القاعات</button>
          <button class="btn ghost sm" data-act="mkEdit" data-id="${s.id}">✏️ تعديل</button>
        </div></div>`;
    }).join('')}</div>` : '<div class="card empty">لا توجد مواعيد بعد. اضغط «+ موعد جديد» لإنشاء أول موعد للاختبار المحاكي.</div>'}`;
  }
  const bar = v => `<div class="bar"><i style="width:${Math.min(100, v || 0)}%"></i></div>`;

  function editor(s) {
    const v = s || { title: 'الاختبار المحاكي المدرسي', date: '', time: '', place: '', maxHalls: 3, bookingOpen: true, open: false, levels: Object.keys(LEVELS) };
    h.modal(`<h2>${s ? 'تعديل الحجز' : 'فتح حجز للاختبار المحاكي'}</h2>
      <form id="mkForm">
        <div class="field"><label>العنوان</label><input name="title" value="${esc(v.title || '')}" required></div>
        <div class="hint" style="margin-bottom:10px">📌 اترك التاريخ والوقت فارغين: يحجز الطلاب مقاعدهم أولًا، وعندما تكتمل القاعة (${SEATS} طالبًا) تحدّد موعدها من بطاقة الحجز. املأهما فقط إذا أردت موعدًا واحدًا لكل القاعات.</div>
        <div class="grid g3"><div class="field"><label>التاريخ (اختياري)</label><input type="date" name="date" value="${esc(v.date || '')}"></div>
          <div class="field"><label>الوقت (اختياري)</label><input type="time" name="time" value="${esc(v.time || '')}"></div>
          <div class="field"><label>عدد القاعات (${SEATS} مقعدًا لكل قاعة)</label><input type="number" name="maxHalls" min="1" max="30" value="${v.maxHalls || 1}" required></div></div>
        <div class="field"><label>المكان (اختياري)</label><input name="place" value="${esc(v.place || '')}" placeholder="مثال: مبنى المتوسطة — الدور الأول"></div>
        <div class="field"><label>المستويات المسموح لها بالحجز</label><div class="row" style="gap:14px;flex-wrap:wrap">${Object.entries(LEVELS).map(([k, l]) => `<label class="chk"><input type="checkbox" name="levels" value="${k}" ${levelsOf(v).includes(k) ? 'checked' : ''}> ${l.name} <small class="muted">(${l.desc})</small></label>`).join('')}</div></div>
        ${s && s.booked ? `<p class="muted" style="font-size:12.5px">محجوز حاليًا ${s.booked} مقعدًا، فلا يمكن أن يقل عدد القاعات عن ${hallsUsed(s)}.</p>` : ''}
        <div class="row"><button class="btn">حفظ</button><button type="button" class="btn ghost" data-act="closeModal">إلغاء</button><span class="sp"></span>
          ${s ? `<button type="button" class="btn ghost danger sm" data-act="mkDelete" data-id="${s.id}">حذف الموعد وحجوزاته</button>` : ''}</div>
      </form>`);
    h.S.form.mkEditing = s ? s.id : null;
  }

  async function save(fd) {
    const id = S.form.mkEditing, old = id ? S.sessions.find(x => x.id === id) : null;
    const levels = fd.getAll('levels');
    if (!levels.length) return h.toast('اختر مستوى واحدًا على الأقل');
    let maxHalls = Math.max(1, Math.min(30, Number(fd.get('maxHalls')) || 1));
    if (old && maxHalls < hallsUsed(old)) maxHalls = hallsUsed(old);
    const x = { id: id || undefined, title: fd.get('title').trim(), date: fd.get('date') || null, time: fd.get('date') ? (fd.get('time') || null) : null, place: fd.get('place').trim(), maxHalls, levels, year: h.curYear() };
    if (!old) Object.assign(x, { booked: 0, bookingOpen: true, open: false, created: today() });
    await h.db.putSession(x); h.closeModal(); await h.reload(); h.toast('تم حفظ الموعد');
  }

  function hallDateModal(sid, n) {
    const s = S.sessions.find(x => x.id === sid); if (!s) return;
    const w = (s.hallDates || {})[n] || {}, cnt = hallCount(s, n);
    h.modal(`<h2>📅 موعد قاعة ${n}</h2>
      <p class="muted" style="margin-top:0">${esc(s.title || 'الاختبار المحاكي')} · في القاعة ${cnt} من ${SEATS} طالبًا${cnt < SEATS ? ' (لم تكتمل بعد)' : ' (مكتملة ✓)'}. يظهر الموعد فورًا في تذكرة كل طالب في هذه القاعة وعند ولي أمره.</p>
      <form id="mkHallForm" data-id="${sid}" data-h="${n}">
        <div class="grid g3"><div class="field"><label>التاريخ</label><input type="date" name="date" value="${esc(w.date || '')}" required></div>
          <div class="field"><label>الوقت</label><input type="time" name="time" value="${esc(w.time || '08:00')}" required></div>
          <div class="field"><label>المكان (اختياري)</label><input name="place" value="${esc(w.place || s.place || '')}" placeholder="مثال: معمل الحاسب 2"></div></div>
        <div class="row"><button class="btn">حفظ الموعد</button><button type="button" class="btn ghost" data-act="closeModal">إلغاء</button><span class="sp"></span>
          ${w.date ? `<button type="button" class="btn ghost danger sm" data-act="mkHallDateClear" data-id="${sid}" data-h="${n}">إلغاء الموعد</button>` : ''}</div>
      </form>`);
  }
  async function saveHallDate(form) {
    const s = S.sessions.find(x => x.id === form.dataset.id), n = form.dataset.h, fd = new FormData(form);
    const hd = { ...(s.hallDates || {}), [n]: { date: fd.get('date'), time: fd.get('time'), place: fd.get('place').trim() } };
    await h.db.putSession({ id: s.id, hallDates: hd }); h.closeModal(); await h.reload(); h.toast(`تم تحديد موعد قاعة ${n} ✓`);
  }

  async function hallsModal(sid) {
    const s = S.sessions.find(x => x.id === sid); if (!s) return;
    h.toast('جارٍ تحميل الحجوزات…');
    const B = (await h.db.listBookings(sid)).sort((a, b) => a.seat - b.seat);
    S.mkBookings = { sid, list: B };
    const done = new Set((S.allResults || []).filter(r => r.id === 'mock_' + sid).map(r => r.studentId));
    const halls = [...new Set(B.map(b => b.hall))].sort((a, b) => a - b);
    const header = `<div class="rhead"><img src="assets/logo.png" alt=""><div><b>${esc(SITE.schoolName)}</b><span>وحدة رعاية الموهوبين — ${esc(s.title || 'الاختبار المحاكي')}</span></div><img src="assets/gifted.png" alt=""></div>`;
    h.modal(`<div class="row no-print" style="margin-left:40px;margin-bottom:10px"><h2 style="margin:0">📋 كشوف القاعات</h2><span class="sp"></span><button class="btn" data-act="print">🖨️ طباعة الكشوف</button></div>
      <p class="muted no-print" style="margin-top:0;font-size:13px">كل قاعة في صفحة مستقلة لتعليقها على الباب أو للتحضير. ${B.length} طالبًا في ${halls.length} قاعات. «✓» = سلّم الاختبار المحاكي.</p>
      <div class="rep">${halls.length ? halls.map(n => { const rows = B.filter(b => b.hall === n); return `<div class="rpage">${header}
        <div class="rtitle"><h1>قاعة ${n}</h1><p>${(() => { const w = hallWhen(s, n); return w ? esc(fmtDate(w.date)) + (w.time ? ' · ' + esc(fmtTime(w.time)) : '') + (w.place ? ' · ' + esc(w.place) : '') : 'الموعد: يُحدَّد بعد اكتمال القاعة'; })()} · ${rows.length} من ${SEATS} مقعدًا</p></div>
        <table class="rt"><tr><th style="width:56px">المقعد</th><th>اسم الطالب</th><th>المرحلة والصف</th><th>رمز الدخول</th><th style="width:60px">الحضور</th><th class="no-print" style="width:60px"></th></tr>
        ${rows.map(b => `<tr><td><b>${b.seatNo}</b></td><td>${esc(b.name)}</td><td>${esc((STAGES[b.stage]?.name || '') + ' — ' + (b.grade || ''))}</td><td style="direction:ltr;text-align:right">${esc(b.code || '')}</td><td>${done.has(b.studentKey) ? '✓' : ''}</td><td class="no-print"><button class="btn ghost sm danger" data-act="mkUnbook" data-key="${esc(b.studentKey)}">إلغاء</button></td></tr>`).join('')}</table>
        <div class="rsign"><div><span>مراقب القاعة</span><i></i><small>الاسم والتوقيع</small></div><div><span>منسق الموهوبين</span><i></i><small>الاسم والتوقيع</small></div><div></div></div></div>`; }).join('') : '<div class="card empty">لا توجد حجوزات في هذا الموعد بعد.</div>'}</div>`);
    document.querySelector('#modal .box').classList.add('wide');
  }

  // ---------- الطالب وولي الأمر ----------
  // الحجوزات الخاصة بالطالب: تُقرأ بالمسار مباشرة (لكل موعد) لأن الطالب لا يرى حجوزات غيره
  async function loadMine(p) {
    const out = {};
    await Promise.all((S.sessions || []).map(async s => { try { const b = await h.db.getBooking(s.id, p.id); if (b) out[s.id] = b; } catch (e) { /* */ } }));
    S.myBookings = out;
  }

  function ticket(p, s, b) {
    return `<div class="ticket">
      <div class="tk-head"><img src="assets/logo.png" alt=""><div><b>تذكرة الاختبار المحاكي</b><span>${esc(SITE.schoolName)} · وحدة رعاية الموهوبين</span></div><img src="assets/gifted.png" alt=""></div>
      <div class="tk-body">
        <div class="tk-name">${esc(p.name)}<small>${esc((STAGES[p.stage]?.name || '') + ' — الصف ' + p.grade)} · رمز الدخول <span dir="ltr">${esc(p.code || '')}</span></small></div>
        ${(() => { const w = hallWhen(s, b.hall); return `<div class="tk-grid"><div><span>القاعة</span><b>${b.hall}</b></div><div><span>المقعد</span><b>${b.seatNo}</b></div>${w ? `<div><span>التاريخ</span><b class="sm">${esc(fmtDate(w.date))}</b></div><div><span>الوقت</span><b class="sm">${esc(fmtTime(w.time)) || '—'}</b></div>` : `<div class="tk-wait"><span>الموعد</span><b class="sm">⏳ يُحدَّد بعد اكتمال القاعة</b><small>في قاعتك الآن ${hallCount(s, b.hall)} من ${SEATS} طالبًا</small></div>`}</div>
        ${w?.place ? `<p class="tk-place">📍 ${esc(w.place)}</p>` : ''}`; })()}
        <div class="mk-trial">📌 <b>تنويه:</b> هذا حجز <b>تجريبي</b> لاختبار محاكٍ يؤديه الطالب <b>داخل المدرسة</b> للتدريب على مقياس موهبة، وليس حجزًا لاختبار مقياس موهبة الرسمي.</div>
        <p class="tk-note">${hallWhen(s, b.hall) ? '' : 'سيعلن منسق الموهوبين موعد قاعتك عند اكتمالها، ويظهر هنا تلقائيًا. '}احضر قبل الموعد بعشر دقائق ومعك رمز الدخول والرقم السري. يبدأ الاختبار عندما يتيحه المنسق في القاعة: ${mockTotal()} سؤالًا في 4 أقسام، لكل قسم ${MOCK.sectionMinutes} دقائق.</p>
      </div></div>`;
  }

  function studentView(p, role) {
    const L = sorted(), mine = S.myBookings || {}, myL = levelOf(p.stage, p.grade);
    const booked = L.filter(s => mine[s.id]);
    const upcoming = L.filter(s => !mine[s.id] && s.bookingOpen && (!s.date || s.date >= today()) && levelsOf(s).includes(myL));
    let html = '';
    booked.forEach(s => {
      const b = mine[s.id], done = mockDone(p, s.id);
      html += `<div class="card" style="max-width:720px;margin:0 auto 16px">${ticket(p, s, b)}
        <div class="row no-print" style="margin-top:14px;flex-wrap:wrap;gap:8px">
          ${done ? '<span class="elig ok" style="margin:0">✅ سلّمت الاختبار المحاكي. تظهر النتيجة في «نتيجتي» بعد التصحيح.</span>'
            : s.open && role === 'student' ? `<button class="btn big gold" data-act="mkStart" data-id="${s.id}">🚀 ابدأ الاختبار المحاكي الآن</button>`
            : s.open ? '<span class="elig ok" style="margin:0">🟢 الاختبار متاح الآن في المدرسة. يدخل ابنك من حسابه في القاعة.</span>'
            : '<span class="muted">⏳ يظهر زر بدء الاختبار هنا عندما يتيحه المنسق في القاعة.</span>'}
          <span class="sp"></span><button class="btn ghost sm" data-act="mkPrintTicket">🖨️ طباعة التذكرة</button></div></div>`;
    });
    if (!booked.length) {
      html += `<div class="card center" style="max-width:720px;margin:0 auto 16px"><div style="font-size:42px">🎟️</div><h2>احجز مقعدك في الاختبار المحاكي</h2>
        <p>اختبار في المدرسة يحاكي مقياس موهبة: <b>${mockTotal()} سؤالًا</b> في <b>4 أقسام</b> مدتها <b>${mockMinutes()} دقيقة</b>. احجز مقعدك فتُخصَّص لك قاعة ومقعد تلقائيًا، ويُحدَّد موعد الاختبار عندما تكتمل قاعتك (${SEATS} طالبًا).</p><div class="mk-trial">📌 <b>تنويه:</b> هذا حجز <b>تجريبي</b> لاختبار محاكٍ يؤديه الطالب <b>داخل المدرسة</b> للتدريب على مقياس موهبة، وليس حجزًا لاختبار مقياس موهبة الرسمي.</div></div>`;
      html += upcoming.length ? `<div class="grid g2" style="max-width:900px;margin:auto">${upcoming.map(s => {
        const left = cap(s) - (s.booked || 0);
        return `<div class="card"><h3 style="margin:0 0 4px">${esc(s.title || 'الاختبار المحاكي')}</h3>
          <p class="muted" style="margin:0 0 8px">${s.date ? `📅 ${esc(fmtDate(s.date))}${s.time ? '<br>⏰ ' + esc(fmtTime(s.time)) : ''}` : '📅 الموعد يُحدَّد بعد اكتمال القاعة'}${s.place ? '<br>📍 ' + esc(s.place) : ''}</p>
          ${bar((s.booked || 0) / cap(s) * 100)}<p style="font-size:13px;margin:6px 0 10px">${left > 0 ? `متبقٍّ <b>${left}</b> مقعدًا` : 'مكتمل'}</p>
          <button class="btn" data-act="mkBook" data-id="${s.id}" ${left > 0 ? '' : 'disabled'}>احجز مقعدي</button></div>`;
      }).join('')}</div>` : '<div class="card empty" style="max-width:720px;margin:auto">لا توجد مواعيد متاحة للحجز الآن. ترقّب إعلان منسق الموهوبين.</div>';
    }
    return html;
  }

  function seatsOver() {
    h.modal(`<div class="center"><div style="font-size:52px">🎟️</div><h2 style="margin:6px 0 10px">انتهت المقاعد المتاحة اليوم</h2>
      <p style="font-size:16px;line-height:2">ستُتاح المقاعد مرة أخرى<br><b class="mk-reopen">${quotaWhen()}</b><br><small class="muted">بتوقيت السعودية</small></p>
      <button class="btn" data-act="closeModal">حسنًا</button></div>`);
  }
  async function book(sid, p) {
    if (Object.keys(S.myBookings || {}).length) return h.toast('لديك حجز بالفعل. لتغييره تواصل مع منسق الموهوبين.');
    try {
      const b = await h.db.book(sid, { studentKey: p.id, name: p.name, code: p.code || '', stage: p.stage, grade: p.grade });
      S.myBookings = { ...(S.myBookings || {}), [sid]: b };
      await h.reload();
      h.toast(`تم الحجز ✓ قاعة ${b.hall} — مقعد ${b.seatNo}. يُحدَّد الموعد عند اكتمال القاعة`);
    } catch (e) {
      console.error(e);
      if (isQuota(e) || S.quota) return seatsOver();
      h.toast(e.message === 'full' ? 'اكتمل هذا الموعد. اختر موعدًا آخر.' : e.message === 'closed' ? 'أُغلق الحجز في هذا الموعد.' : 'تعذر الحجز، حاول مرة أخرى.');
      await h.reload();
    }
  }

  const actions = {
    mkNew: () => editor(null),
    mkEdit: el => editor(S.sessions.find(x => x.id === el.dataset.id)),
    mkToggleOpen: async el => { const s = S.sessions.find(x => x.id === el.dataset.id); await h.db.putSession({ id: s.id, open: !s.open }); await h.reload(); h.toast(s.open ? 'أُوقف الاختبار' : 'أصبح الاختبار متاحًا للمحجوزين في هذا الموعد'); },
    mkToggleBook: async el => { const s = S.sessions.find(x => x.id === el.dataset.id); await h.db.putSession({ id: s.id, bookingOpen: !s.bookingOpen }); await h.reload(); },
    mkDelete: async el => {
      if (S.form.mkDel !== el.dataset.id) { S.form.mkDel = el.dataset.id; return h.toast('اضغط «حذف» مرة أخرى للتأكيد. ستُحذف كل حجوزات هذا الموعد.'); }
      await h.db.deleteSession(el.dataset.id); S.form.mkDel = null; h.closeModal(); await h.reload(); h.toast('حُذف الموعد');
    },
    mkHalls: el => hallsModal(el.dataset.id),
    mkMode: el => { S.form.mkMode = el.dataset.v; if (el.dataset.v === 'halls') S.mkAll = null; h.render(); },
    mkReload: () => { S.mkAll = null; h.render(); },
    mkHallDate: el => hallDateModal(el.dataset.id, el.dataset.h),
    mkHallDateClear: async el => { const s = S.sessions.find(x => x.id === el.dataset.id), hd = { ...(s.hallDates || {}) }; delete hd[el.dataset.h]; await h.db.putSession({ id: s.id, hallDates: hd }); h.closeModal(); await h.reload(); h.toast('أُلغي موعد القاعة'); },
    mkUnbook: async el => {
      const key = el.dataset.key;
      if (S.form.mkUn !== key) { S.form.mkUn = key; return h.toast('اضغط «إلغاء» مرة أخرى لتأكيد إلغاء حجز الطالب'); }
      await h.db.deleteBooking(S.mkBookings.sid, key); S.form.mkUn = null; await hallsModal(S.mkBookings.sid); h.toast('أُلغي الحجز');
    },
    mkBook: el => {
      if (S.quota) return seatsOver();
      if (Object.keys(S.myBookings || {}).length) return h.toast('لديك حجز بالفعل. لتغييره تواصل مع منسق الموهوبين.');
      h.modal(`<div class="center"><div style="font-size:46px">🎟️</div><h2 style="margin:6px 0">تنويه قبل الحجز</h2></div>
        <div class="mk-trial" style="font-size:15px">هذا <b>حجز تجريبي</b> لـ<b>اختبار محاكٍ</b> يؤديه الطالب <b>داخل المدرسة</b> للتدريب على مقياس موهبة.<br>
        ⚠️ <b>ليس حجزًا لاختبار مقياس موهبة الرسمي</b>، ولا يُغني عن التسجيل في البرنامج الوطني للكشف عن الموهوبين على موقع موهبة.</div>
        <ul style="line-height:2;margin:10px 0 14px;padding-inline-start:20px;font-size:14px">
          <li>يُخصَّص لك رقم قاعة ومقعد تلقائيًا (${SEATS} طالبًا في كل قاعة).</li>
          <li>يُحدَّد موعد الاختبار عند اكتمال قاعتك، ويظهر في تذكرتك هنا.</li>
          <li>الاختبار ${mockTotal()} سؤالًا في 4 أقسام، لكل قسم ${MOCK.sectionMinutes} دقائق، ويُؤدَّى مرة واحدة.</li></ul>
        <div class="row"><button class="btn gold" data-act="mkBookGo" data-id="${el.dataset.id}">✅ فهمت، أكّد الحجز</button><button class="btn ghost" data-act="closeModal">إلغاء</button></div>`);
    },
    mkBookGo: el => { h.closeModal(); book(el.dataset.id, h.prof(S.user.id)); },
    mkStart: el => h.startMock(el.dataset.id),
    mkPrintTicket: () => window.print(),
  };
  return { coordView, studentView, editor, save, saveHallDate, loadMine, actions };
}
