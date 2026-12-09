// ===================== برامج الرعاية والإثراء =====================
// المنسق ينشئ البرنامج (دورة، برنامج إثرائي، مسابقة...) ويضيف المشاركين ويقيّمهم.
// يُنسخ ملخص مشاركة كل طالب داخل سجله (students.programs) ليراه ولي الأمر دون رؤية بقية المشاركين.
import { STAGES } from './data.js?v=23';

export const PTYPES = ['دورة تدريبية', 'برنامج إثرائي', 'مسابقة', 'أولمبياد', 'مشروع بحثي', 'زيارة علمية', 'نادي', 'أخرى'];
export const RATINGS = ['متميز', 'جيد جدًا', 'جيد', 'يحتاج متابعة'];
const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);

export function createPrograms(h) {
  // h: { S, db, esc, modal, closeModal, toast, reload, render, CATEGORY }
  const { S, esc } = h;

  function view() {
    const L = S.programs || [];
    const enrolled = new Set(L.flatMap(p => (p.participants || []).map(x => x.studentId)));
    const strongNo = S.profiles.filter(p => p.category === 'strong' && !enrolled.has(p.id));
    return `
    <div class="row"><div><h1>برامج الرعاية والإثراء</h1><p class="sub">سجّل البرامج التي يشارك فيها الموهوبون وتقييمهم، فتظهر في ملف الطالب وتقرير ولي الأمر.</p></div><span class="sp"></span>
      <button class="btn" data-act="prNew">+ برنامج جديد</button></div>
    <div class="grid g4" style="margin-bottom:16px">
      <div class="kpi g"><div class="v">${L.length}</div><div class="l">برنامج</div></div>
      <div class="kpi b"><div class="v">${enrolled.size}</div><div class="l">طالب مشارك في برنامج على الأقل</div></div>
      <div class="kpi y"><div class="v">${L.reduce((x, p) => x + (p.participants || []).length, 0)}</div><div class="l">مشاركة</div></div>
      <div class="kpi r"><div class="v">${strongNo.length}</div><div class="l">مرشح قوي دون برنامج رعاية</div></div>
    </div>
    ${strongNo.length ? `<div class="card" style="border-color:#f3c9c4"><h3>🔔 مرشحون أقوياء لم يُضمّوا إلى أي برنامج</h3>${strongNo.map(p => `<span class="flag"><a href="#" data-act="openStudent" data-id="${p.id}" style="color:inherit">${esc(p.name)}</a> — ${STAGES[p.stage].name} ${esc(p.grade)}</span>`).join('')}</div>` : ''}
    ${L.length ? `<div class="grid g3">${L.slice().sort((a, b) => (b.start || '').localeCompare(a.start || '')).map(p => `
      <div class="card prc" data-act="prOpen" data-id="${p.id}">
        <div class="row"><span class="badge b-reg">${esc(p.type)}</span><span class="sp"></span><span class="muted" style="font-size:12.5px">${esc(p.start || '')}${p.end ? ' ← ' + esc(p.end) : ''}</span></div>
        <h3 style="margin:10px 0 4px">${esc(p.name)}</h3>
        <p class="muted" style="margin:0 0 10px;font-size:13.5px">${esc(p.presenter ? 'تقديم: ' + p.presenter : '')}${p.target ? ' · ' + esc(p.target) : ''}</p>
        <div class="row"><b>👥 ${(p.participants || []).length}</b><span class="muted">مشاركًا</span><span class="sp"></span>${RATINGS.slice(0, 2).map(r => { const n = (p.participants || []).filter(x => x.rating === r).length; return n ? `<span class="badge b-strong">${r}: ${n}</span>` : ''; }).join('')}</div>
      </div>`).join('')}</div>` : `<div class="card empty">لا توجد برامج بعد. أضف أول برنامج، مثل دورة كورت أو ورشة إثرائية.</div>`}`;
  }

  function form(p) {
    const v = p || { type: 'دورة تدريبية', start: today() };
    return `<form id="prForm" data-id="${esc(p?.id || '')}">
      <div class="field"><label>اسم البرنامج</label><input name="name" required value="${esc(v.name || '')}" placeholder="مثال: دورة كورت 1 — توسعة مجال الإدراك"></div>
      <div class="grid g3"><div class="field"><label>النوع</label><select name="type">${PTYPES.map(t => `<option ${v.type === t ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
      <div class="field"><label>تاريخ البداية</label><input type="date" name="start" value="${esc(v.start || '')}"></div>
      <div class="field"><label>تاريخ النهاية</label><input type="date" name="end" value="${esc(v.end || '')}"></div></div>
      <div class="grid g2"><div class="field"><label>المقدِّم</label><input name="presenter" value="${esc(v.presenter || '')}"></div>
      <div class="field"><label>الفئة المستهدفة</label><input name="target" value="${esc(v.target || '')}" placeholder="مثال: الأول المتوسط — موهوبون"></div></div>
      <div class="field"><label>وصف مختصر (يظهر لولي الأمر)</label><textarea name="desc" rows="2">${esc(v.desc || '')}</textarea></div>
      <div class="row"><button class="btn">حفظ</button><button type="button" class="btn ghost" data-act="${p ? 'prOpen' : 'closeModal'}" data-id="${esc(p?.id || '')}">إلغاء</button></div></form>`;
  }

  function open(id) {
    const p = S.programs.find(x => x.id === id); if (!p) return;
    const parts = (p.participants || []).map(x => ({ ...x, s: S.profiles.find(s => s.id === x.studentId) })).filter(x => x.s);
    h.modal(`<div class="row" style="margin-left:40px"><span class="badge b-reg">${esc(p.type)}</span><span class="sp"></span><button class="btn ghost sm" data-act="prEdit" data-id="${p.id}">✏️ تعديل البيانات</button><button class="btn red sm" data-act="prDelete" data-id="${p.id}">حذف</button></div>
      <h2 style="margin:10px 0 2px">${esc(p.name)}</h2><p class="muted" style="margin:0">${esc(p.start || '')}${p.end ? ' ← ' + esc(p.end) : ''}${p.presenter ? ' · تقديم: ' + esc(p.presenter) : ''}${p.target ? ' · ' + esc(p.target) : ''}</p>
      ${p.desc ? `<p>${esc(p.desc)}</p>` : ''}
      <div class="row" style="margin:14px 0 8px"><h3 style="margin:0">المشاركون (${parts.length})</h3><span class="sp"></span><button class="btn sm" data-act="prAdd" data-id="${p.id}">+ إضافة مشاركين</button></div>
      ${parts.length ? `<div class="tbl"><table><tr><th>الطالب</th><th>الصف</th><th>التقييم</th><th>ملاحظة / إنجاز</th><th></th></tr>
      ${parts.map(x => `<tr><td>${esc(x.s.name)}</td><td>${STAGES[x.s.stage].name} ${esc(x.s.grade)}${x.s.section ? '/' + esc(x.s.section) : ''}</td>
        <td><select class="prRate" data-pid="${p.id}" data-sid="${x.studentId}" style="min-width:120px"><option value="">—</option>${RATINGS.map(r => `<option ${x.rating === r ? 'selected' : ''}>${r}</option>`).join('')}</select></td>
        <td><input class="prNote" data-pid="${p.id}" data-sid="${x.studentId}" value="${esc(x.note || '')}" placeholder="مثال: قدّم فكرة مبتكرة في الجلسة الثالثة"></td>
        <td><button class="btn ghost sm" data-act="prRemove" data-pid="${p.id}" data-sid="${x.studentId}">إزالة</button></td></tr>`).join('')}</table></div>
      <p class="muted" style="font-size:12.5px">يُحفظ التقييم والملاحظة تلقائيًا عند تغييرهما، ويظهران في تقرير ولي الأمر.</p>` : '<p class="muted">لم يُضف مشاركون بعد.</p>'}`);
    document.querySelector('#modal .box').classList.add('wide');
  }

  function addDialog(id) {
    const p = S.programs.find(x => x.id === id), inP = new Set((p.participants || []).map(x => x.studentId));
    const f = S.form;
    let L = S.profiles.filter(s => !inP.has(s.id));
    if (f.prStage) L = L.filter(s => s.stage === f.prStage);
    if (f.prGrade) L = L.filter(s => s.grade === f.prGrade);
    if (f.prCat) L = L.filter(s => s.category === f.prCat);
    L.sort((a, b) => (b.index ?? -1) - (a.index ?? -1) || a.name.localeCompare(b.name, 'ar'));
    h.modal(`<h2>إضافة مشاركين — ${esc(p.name)}</h2>
      <div class="row" style="margin-bottom:10px">
        <select id="prStage" style="flex:1"><option value="">كل المراحل</option>${Object.entries(STAGES).map(([k, v]) => `<option value="${k}" ${f.prStage === k ? 'selected' : ''}>${v.name}</option>`).join('')}</select>
        <select id="prGrade" style="flex:1"><option value="">كل الصفوف</option>${(f.prStage ? STAGES[f.prStage].grades : ['الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس']).map(g => `<option ${f.prGrade === g ? 'selected' : ''}>${g}</option>`).join('')}</select>
        <select id="prCat" style="flex:1"><option value="">كل التصنيفات</option>${Object.entries(h.CATEGORY).map(([k, v]) => `<option value="${k}" ${f.prCat === k ? 'selected' : ''}>${v.t}</option>`).join('')}</select>
      </div>
      <div class="row" style="margin-bottom:8px"><label style="display:flex;gap:6px;align-items:center;margin:0;font-weight:600"><input type="checkbox" id="prAll" style="width:auto"> تحديد الكل (${L.length})</label></div>
      <div class="tbl" style="max-height:50vh"><table><tr><th></th><th>الطالب</th><th>الصف</th><th>المؤشر</th><th>التصنيف</th></tr>
      ${L.map(s => `<tr><td><input type="checkbox" class="prPick" value="${s.id}" style="width:auto"></td><td>${esc(s.name)}</td><td>${STAGES[s.stage].name} ${esc(s.grade)}${s.section ? '/' + esc(s.section) : ''}</td><td>${s.index ?? '—'}</td><td><span class="badge ${h.CATEGORY[s.category].cls}">${h.CATEGORY[s.category].t}</span></td></tr>`).join('') || '<tr><td colspan="5" class="empty">لا يوجد طلاب مطابقون</td></tr>'}</table></div>
      <div class="row" style="margin-top:12px"><button class="btn" data-act="prAddSave" data-id="${p.id}">إضافة المحددين</button><button class="btn ghost" data-act="prOpen" data-id="${p.id}">رجوع</button></div>`);
    S.form.prAddFor = id;
  }

  // ملخص مشاركات الطالب داخل سجله
  async function syncStudents(ids) {
    const map = {};
    [...new Set(ids)].forEach(sid => {
      map[sid] = { programs: (S.programs || []).filter(p => (p.participants || []).some(x => x.studentId === sid)).map(p => { const x = p.participants.find(y => y.studentId === sid); return { id: p.id, name: p.name, type: p.type, start: p.start || '', end: p.end || '', rating: x.rating || '', note: x.note || '' }; }) };
    });
    Object.entries(map).forEach(([sid, f]) => { [S.students, S.profiles].forEach(arr => { const o = arr.find(x => x.id === sid); if (o) o.programs = f.programs; }); });
    if (Object.keys(map).length) await h.db.updateMany(map);
  }
  async function saveProgram(p, touched) {
    await h.db.putProgram(p);
    const i = S.programs.findIndex(x => x.id === p.id); if (i >= 0) S.programs[i] = p; else S.programs.push(p);
    await syncStudents(touched);
  }

  async function submit(e) {
    e.preventDefault();
    const fd = new FormData(e.target), id = e.target.dataset.id, old = S.programs.find(x => x.id === id);
    const p = { ...(old || { participants: [] }), id: id || undefined, name: fd.get('name').trim(), type: fd.get('type'), start: fd.get('start'), end: fd.get('end'), presenter: fd.get('presenter').trim(), target: fd.get('target').trim(), desc: fd.get('desc').trim() };
    if (!p.id) delete p.id;
    await h.db.putProgram(p);
    if (!old) S.programs.push(p); else Object.assign(old, p);
    await syncStudents((p.participants || []).map(x => x.studentId));
    h.toast('تم الحفظ'); open(p.id); h.render(true);
  }

  async function updatePart(pid, sid, fields) {
    const p = S.programs.find(x => x.id === pid), x = p.participants.find(y => y.studentId === sid);
    Object.assign(x, fields); await saveProgram(p, [sid]); h.toast('حُفظ');
  }

  const actions = {
    prNew: () => h.modal(`<h2>برنامج جديد</h2>${form(null)}`),
    prOpen: el => open(el.dataset.id),
    prEdit: el => h.modal(`<h2>تعديل البرنامج</h2>${form(S.programs.find(x => x.id === el.dataset.id))}`),
    prDelete: async el => {
      if (el.dataset.sure !== '1') { el.dataset.sure = '1'; el.textContent = 'اضغط مرة أخرى للتأكيد'; return; }
      const p = S.programs.find(x => x.id === el.dataset.id), ids = (p.participants || []).map(x => x.studentId);
      await h.db.deleteProgram(p.id); S.programs = S.programs.filter(x => x.id !== p.id); await syncStudents(ids);
      h.closeModal(); await h.reload(); h.toast('حُذف البرنامج');
    },
    prAdd: el => addDialog(el.dataset.id),
    prAddSave: async el => {
      const ids = [...document.querySelectorAll('.prPick:checked')].map(c => c.value);
      if (!ids.length) return h.toast('حدّد طالبًا واحدًا على الأقل');
      const p = S.programs.find(x => x.id === el.dataset.id);
      p.participants = [...(p.participants || []), ...ids.map(studentId => ({ studentId, rating: '', note: '', added: today() }))];
      el.disabled = true; await saveProgram(p, ids); h.toast(`أُضيف ${ids.length} مشاركًا`); open(p.id); h.render(true);
    },
    prRemove: async el => {
      const p = S.programs.find(x => x.id === el.dataset.pid);
      p.participants = p.participants.filter(x => x.studentId !== el.dataset.sid);
      await saveProgram(p, [el.dataset.sid]); open(p.id); h.render(true);
    },
  };
  function onChange(e) {
    const t = e.target;
    if (t.classList.contains('prRate')) { updatePart(t.dataset.pid, t.dataset.sid, { rating: t.value }); return true; }
    if (t.classList.contains('prNote')) { updatePart(t.dataset.pid, t.dataset.sid, { note: t.value.trim() }); return true; }
    if (t.id === 'prAll') { document.querySelectorAll('.prPick').forEach(c => { c.checked = t.checked; }); return true; }
    if (['prStage', 'prGrade', 'prCat'].includes(t.id)) { S.form[t.id] = t.value; if (t.id === 'prStage') S.form.prGrade = ''; addDialog(S.form.prAddFor); return true; }
    return false;
  }
  return { view, submit, actions, onChange };
}

// قسم برامج الطالب (لملف الطالب وتقرير ولي الأمر)
export function studentProgramsHTML(p, esc) {
  const L = p.programs || [];
  return `<div class="card"><h3>🌱 برامج الرعاية والإثراء (${L.length})</h3>
    ${L.length ? L.map(x => `<div class="note"><span>${x.rating === 'متميز' ? '🏅' : '📘'}</span><span><b>${esc(x.name)}</b> <span class="muted">— ${esc(x.type)}${x.start ? ' · ' + esc(x.start) : ''}</span>
      ${x.rating ? `<br>التقييم: <span class="badge ${x.rating === 'متميز' || x.rating === 'جيد جدًا' ? 'b-strong' : x.rating === 'يحتاج متابعة' ? 'b-prom' : 'b-reg'}">${esc(x.rating)}</span>` : ''}${x.note ? `<br><span class="muted">${esc(x.note)}</span>` : ''}</span></div>`).join('') : '<p class="muted">لم يشارك في برامج رعاية بعد.</p>'}</div>`;
}
