// ===================== بنك الأسئلة: الإدارة والمراجعة =====================
// المنسق: صلاحيات كاملة. المعلم «مراجع الأسئلة»: يضيف ويقترح تعديلات ويعتمد أو يعيد للتعديل.
// لا يدخل الاختبارات إلا السؤال «المعتمد».
import { ABILITIES, LEVELS, BANK } from './data.js?v=45';

export const QSTATUS = {
  active: { t: 'معتمد', cls: 'b-strong' },
  pending: { t: 'بانتظار المراجعة', cls: 'b-prom' },
  returned: { t: 'مُعاد للتعديل', cls: 'b-ret' },
  archived: { t: 'مؤرشف', cls: 'b-none' },
};
const DIFF = ['', 'سهل', 'متوسط', 'صعب'];
export const POOLS = { test: { t: 'اختبار فقط', cls: 'b-strong' }, practice: { t: 'تدريب فقط', cls: 'b-prom' }, both: { t: 'اختبار وتدريب', cls: 'b-reg' } };
const shuf = a => { const x = [...a]; for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; } return x; };
// النسخ التي يراها الطلاب: أسئلة الاختبار بلا إجابة صحيحة، وأسئلة التدريب بإجابتها وشرحها
// صورة السؤال ونص القراءة المرتبط به (إن وُجدا)
const media = q => ({ ...(q.img ? { img: q.img } : {}), ...(q.p ? { p: q.p, pt: q.pt || '' } : {}) });
export function pubOps(q, remove) {
  const live = !remove && q.status === 'active', pool = q.pool || 'both';
  return [
    ['qpublic', q.id, live && pool !== 'practice' ? { id: q.id, level: q.level, a: q.a, d: q.d, q: q.q, opts: shuf(q.o), ...media(q) } : null],
    ['qpractice', q.id, live && pool !== 'test' ? { id: q.id, level: q.level, a: q.a, d: q.d, q: q.q, o: q.o, why: q.why || '', ...media(q) } : null],
  ];
}
// توزيع أولي: نصف كل مجموعة (المستوى × القدرة × الصعوبة) للاختبار والنصف للتدريب
export function assignPools(list) {
  const groups = {}, changed = [];
  list.filter(q => !q.pool).forEach(q => { (groups[q.level + q.a + q.d] = groups[q.level + q.a + q.d] || []).push(q); });
  Object.values(groups).forEach(g => g.sort((a, b) => a.id.localeCompare(b.id, 'en', { numeric: true })).forEach((q, i) => { q.pool = i % 2 === 0 ? 'test' : 'practice'; changed.push(q); }));
  return changed;
}
const now = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16).replace('T', ' ');

export function createQBank(h) {
  // h: { S, db, esc, modal, closeModal, toast, render, reload, uid }
  const { S, esc } = h;
  const isCoord = () => S.role === 'coordinator';
  const canUse = () => isCoord() || (S.role === 'teacher' && S.user.canReview);
  const who = () => isCoord() ? 'المنسق' : 'أ. ' + S.user.name;
  const staticCount = () => Object.values(BANK).reduce((x, l) => x + l.length, 0);

  function stateOf(q) {
    if (q.draft && q.draft.state === 'pending') return { t: 'تعديل مقترح', cls: 'b-prom' };
    if (q.draft && q.draft.state === 'returned') return { t: 'تعديل مُعاد', cls: 'b-ret' };
    return QSTATUS[q.status] || QSTATUS.active;
  }
  const needsReview = q => q.status === 'pending' || (q.draft && q.draft.state === 'pending');

  function view() {
    if (!canUse()) return '<div class="card empty">ليست لديك صلاحية مراجعة الأسئلة.</div>';
    const Q = S.questions || [];
    if (!Q.length) return `<h1>بنك الأسئلة</h1>${S.qbError ? `<div class="elig no" style="margin-bottom:14px">تعذّر الوصول إلى بنك الأسئلة في قاعدة البيانات. أرسل هذه الرسالة للدعم الفني:<br><code style="direction:ltr;display:block;text-align:left">${esc(S.qbError)}</code></div>` : ''}
      <div class="card center" style="max-width:640px;margin:auto"><div style="font-size:44px">🗂️</div>
      <p class="muted" style="font-size:12px;direction:ltr">mode: ${h.db.mode} · v${h.ver || ''}</p>
      <p>لم تصل أسئلة البنك من قاعدة البيانات.</p>
      ${isCoord() ? `<p class="muted">إذا كان البنك فارغًا فعلًا، استورد حقائب الأسئلة (ملفات JSON) أو أضف الأسئلة يدويًا.</p>
        <div class="row" style="justify-content:center;gap:8px"><button class="btn big" data-act="qbImport">📥 استيراد حقيبة</button><button class="btn ghost" data-act="qbNew">+ إضافة سؤال</button><input type="file" id="qbFile" accept=".json,application/json" hidden></div>` : '<p class="muted">لا توجد أسئلة بعد.</p>'}</div>`;
    const f = S.form;
    let list = Q;
    if (f.qbLevel) list = list.filter(q => q.level === f.qbLevel);
    if (f.qbAxis) list = list.filter(q => q.a === f.qbAxis);
    if (f.qbD) list = list.filter(q => String(q.d) === f.qbD);
    if (f.qbStatus === 'review') list = list.filter(needsReview);
    else if (f.qbStatus === 'returned') list = list.filter(q => q.status === 'returned' || q.draft?.state === 'returned');
    else if (f.qbStatus) list = list.filter(q => q.status === f.qbStatus && !q.draft);
    if (f.qbQ) list = list.filter(q => (q.q + q.o.join(' ')).includes(f.qbQ));
    const order = { L1: 1, L2: 2, L3: 3 };
    list = [...list].sort((a, b) => (needsReview(b) - needsReview(a)) || (order[a.level] - order[b.level]) || (a.updatedAt || '').localeCompare(b.updatedAt || ''));
    const cnt = l => Q.filter(q => q.level === l && q.status === 'active').length;
    const shown = list.slice(0, f.qbMore ? 1000 : 80);
    return `
    <div class="row"><div><h1>بنك الأسئلة</h1><p class="sub">${isCoord() ? 'إدارة الأسئلة ومراجعتها. الاختبارات تستخدم الأسئلة «المعتمدة» فقط.' : 'أنت مراجع أسئلة: أضف أسئلة، واقترح تعديلات، وراجع ما ينتظر المراجعة.'}</p></div>
      <span class="sp"></span>${isCoord() ? '<button class="btn ghost sm" data-act="qbResync" title="إعادة إنشاء نسخ الطلاب من البنك">🔄 إعادة النشر للطلاب</button>' : ''}${isCoord() ? '<button class="btn ghost sm" data-act="qbImport" title="استيراد ملف حقيبة أسئلة (JSON)">📥 استيراد حقيبة</button><input type="file" id="qbFile" accept=".json,application/json" hidden>' : ''}<button class="btn" data-act="qbNew">+ إضافة سؤال</button></div>
    <div class="grid g4" style="margin-bottom:16px">
      ${Object.keys(LEVELS).map((l, i) => `<div class="kpi ${['g', 'b', 'y'][i]}"><div class="v">${cnt(l)}</div><div class="l">معتمد — ${LEVELS[l].name}<br><small>${Q.filter(q => q.level === l && q.status === 'active' && (q.pool || 'both') !== 'practice').length} للاختبار · ${Q.filter(q => q.level === l && q.status === 'active' && (q.pool || 'both') !== 'test').length} للتدريب</small></div></div>`).join('')}
      <div class="kpi r" style="cursor:pointer" data-act="qbFilterReview"><div class="v">${Q.filter(needsReview).length}</div><div class="l">بانتظار المراجعة ← عرض</div></div>
    </div>
    <div class="card row">
      <input id="qbQ" placeholder="بحث في نص السؤال أو الخيارات" value="${esc(f.qbQ || '')}" style="flex:2;min-width:180px">
      <select id="qbLevel" style="flex:1"><option value="">كل المستويات</option>${Object.entries(LEVELS).map(([k, v]) => `<option value="${k}" ${f.qbLevel === k ? 'selected' : ''}>${v.name}</option>`).join('')}</select>
      <select id="qbAxis" style="flex:1"><option value="">كل القدرات</option>${Object.entries(ABILITIES).map(([k, v]) => `<option value="${k}" ${f.qbAxis === k ? 'selected' : ''}>${v.short}</option>`).join('')}</select>
      <select id="qbD" style="flex:1"><option value="">كل الصعوبات</option>${[1, 2, 3].map(d => `<option value="${d}" ${f.qbD === String(d) ? 'selected' : ''}>${DIFF[d]}</option>`).join('')}</select>
      <select id="qbStatus" style="flex:1"><option value="">كل الحالات</option><option value="review" ${f.qbStatus === 'review' ? 'selected' : ''}>بانتظار المراجعة</option><option value="returned" ${f.qbStatus === 'returned' ? 'selected' : ''}>مُعاد للتعديل</option><option value="active" ${f.qbStatus === 'active' ? 'selected' : ''}>معتمد</option><option value="archived" ${f.qbStatus === 'archived' ? 'selected' : ''}>مؤرشف</option></select>
    </div>
    <p class="muted" style="font-size:13px;margin:-6px 0 8px">${list.length} سؤالًا مطابقًا</p>
    <div class="tbl"><table><tr><th>المستوى</th><th>السؤال</th><th>الإجابة الصحيحة</th><th>القدرة</th><th>الصعوبة</th><th>الاستخدام</th><th>الحالة</th><th>آخر تحديث</th><th></th></tr>
    ${shown.map(q => { const st = stateOf(q); return `<tr><td>${LEVELS[q.level]?.name.replace('المستوى ', '') || ''}</td><td style="max-width:380px">${q.img ? '🖼️ ' : ''}${q.p ? '📖 ' : ''}${esc(q.q.length > 110 ? q.q.slice(0, 110) + '…' : q.q)}</td>
      <td>${esc(q.o[0])}</td><td>${ABILITIES[q.a]?.short || ''}</td><td>${DIFF[q.d]}</td><td><span class="badge ${POOLS[q.pool || 'both'].cls}">${POOLS[q.pool || 'both'].t}</span></td><td><span class="badge ${st.cls}">${st.t}</span></td>
      <td class="muted" style="font-size:12.5px;white-space:nowrap">${esc(q.updatedAt || '')}<br>${esc(q.updatedBy || '')}</td><td><button class="btn sec sm" data-act="qbOpen" data-id="${esc(q.id)}">${needsReview(q) ? 'مراجعة' : 'فتح'}</button></td></tr>`; }).join('') || '<tr><td colspan="9" class="empty">لا توجد أسئلة مطابقة</td></tr>'}
    </table></div>
    ${list.length > shown.length ? `<div class="center" style="margin-top:12px"><button class="btn ghost" data-act="qbMore">عرض كل الأسئلة (${list.length})</button></div>` : ''}`;
  }

  function form(q, src) {
    const v = src || q || { level: S.form.qbLevel || 'L1', a: S.form.qbAxis || 'lang', d: 2, q: '', o: ['', '', '', ''], why: '' };
    return `<form id="qbForm" data-id="${esc(q?.id || '')}">
      <div class="grid g3"><div class="field"><label>المستوى</label><select name="level">${Object.entries(LEVELS).map(([k, x]) => `<option value="${k}" ${v.level === k ? 'selected' : ''}>${x.name}</option>`).join('')}</select></div>
      <div class="field"><label>القدرة</label><select name="a">${Object.entries(ABILITIES).map(([k, x]) => `<option value="${k}" ${v.a === k ? 'selected' : ''}>${x.name}</option>`).join('')}</select></div>
      <div class="field"><label>الصعوبة</label><select name="d">${[1, 2, 3].map(d => `<option value="${d}" ${Number(v.d) === d ? 'selected' : ''}>${DIFF[d]}</option>`).join('')}</select></div></div>
      <div class="field"><label>الاستخدام</label><select name="pool">${Object.entries(POOLS).map(([k, x]) => `<option value="${k}" ${(v.pool || 'test') === k ? 'selected' : ''}>${x.t}</option>`).join('')}</select>
        <p class="muted" style="font-size:12px;margin:4px 0 0">«اختبار فقط» لا تظهر إجابته للطلاب أبدًا. «تدريب» تظهر إجابته وشرحه في التدريب الحر، فلا يصلح لكشف حقيقي.</p></div>
      ${v.p ? `<div class="field"><label>📖 نص القراءة${v.pt ? ' «' + esc(v.pt) + '»' : ''} (مشترك بين أسئلة النص)</label><textarea name="p" rows="4">${esc(v.p)}</textarea><input type="hidden" name="pt" value="${esc(v.pt || '')}"></div>` : ''}
      <div class="field"><label>نص السؤال</label><textarea name="q" rows="3" required>${esc(v.q)}</textarea></div>
      ${v.img ? `<div class="field"><label>🖼️ صورة السؤال</label><img src="${esc(v.img)}" alt="" class="qimg"><label class="chk"><input type="checkbox" name="noimg"> إزالة الصورة من السؤال</label><input type="hidden" name="img" value="${esc(v.img)}"></div>` : ''}
      <div class="field"><label>✅ الإجابة الصحيحة</label><input name="o0" required value="${esc(v.o[0])}" style="border-color:#9fd0b4;background:#f4fbf7"></div>
      <div class="grid g3">${[1, 2, 3].map(i => `<div class="field"><label>خيار خاطئ ${i}</label><input name="o${i}" required value="${esc(v.o[i] || '')}"></div>`).join('')}</div>
      <div class="field"><label>💡 شرح الإجابة (يظهر للطالب بعد الحل)</label><textarea name="why" rows="2">${esc(v.why || '')}</textarea></div>
      <p class="muted" style="font-size:12.5px;margin-top:-4px">تُخلط الخيارات تلقائيًا عند عرضها على الطالب.</p>
      <div class="field"><label>ملاحظة للمراجعة (اختياري)</label><input name="note" placeholder="مثال: عدّلت الخيار الثالث لأنه كان قريبًا من الصحيح"></div>
      <div class="row">${isCoord() ? `<button class="btn" name="mode" value="publish">حفظ ونشر مباشرة</button><button class="btn sec" name="mode" value="review">حفظ وإرسال للمراجعة</button>` : `<button class="btn" name="mode" value="review">إرسال للمراجعة</button>`}
      <button type="button" class="btn ghost" data-act="closeModal">إلغاء</button></div></form>`;
  }

  function preview(v, label) {
    return `<div class="card" style="margin-bottom:12px"><div class="row"><b>${label}</b><span class="sp"></span><span class="muted" style="font-size:13px">${LEVELS[v.level]?.name || ''} · ${ABILITIES[v.a]?.short || ''} · ${DIFF[v.d]}</span></div>
      ${v.p ? `<div class="passage"><b>📖 ${esc(v.pt || 'نص القراءة')}</b>${esc(v.p)}</div>` : ''}
      <p style="font-weight:700;margin:8px 0">${esc(v.q)}</p>${v.img ? `<img src="${esc(v.img)}" alt="" class="qimg">` : ''}
      ${v.o.map((o, i) => `<div style="padding:5px 10px;border-radius:8px;margin-bottom:4px;${i === 0 ? 'background:var(--gl);font-weight:700' : 'background:#f6f7f6'}">${i === 0 ? '✅ ' : ''}${esc(o)}</div>`).join('')}
      ${v.why ? `<p class="muted" style="margin:6px 0 0">💡 ${esc(v.why)}</p>` : ''}</div>`;
  }

  function open(id) {
    const q = (S.questions || []).find(x => x.id === id);
    if (!q) return;
    const st = stateOf(q), review = needsReview(q);
    const hist = (q.history || []).slice().reverse();
    h.modal(`<div class="row"><h2 style="margin:0">سؤال ${esc(q.id)}</h2><span class="badge ${st.cls}">${st.t}</span></div>
      ${q.draft ? `<div class="grid g2" style="margin-top:12px">${preview(q, 'النسخة المعتمدة الحالية')}${preview({ ...q, ...q.draft }, 'التعديل المقترح من ' + esc(q.draft.by || ''))}</div>` : `<div style="margin-top:12px">${preview(q, 'السؤال')}</div>`}
      ${review ? `<div class="card" style="background:#fffaf0;border-color:#f1dfb5"><h3>المراجعة</h3>
        <div class="field"><label>ملاحظة المراجع</label><textarea id="qbNote" rows="2" placeholder="اكتب سبب الإعادة أو ملاحظتك"></textarea></div>
        <div class="row"><button class="btn" data-act="qbApprove" data-id="${esc(q.id)}">✅ اعتماد</button><button class="btn red" data-act="qbReturn" data-id="${esc(q.id)}">↩️ إعادة للتعديل</button></div></div>` : ''}
      <div class="row" style="margin:6px 0 14px">
        <button class="btn sec sm" data-act="qbEdit" data-id="${esc(q.id)}">✏️ ${q.draft ? 'تعديل المقترح' : q.status === 'active' && !isCoord() ? 'اقتراح تعديل' : 'تعديل'}</button>
        ${isCoord() ? (q.status === 'archived' ? `<button class="btn ghost sm" data-act="qbArchive" data-id="${esc(q.id)}" data-v="active">استعادة</button>` : `<button class="btn ghost sm" data-act="qbArchive" data-id="${esc(q.id)}" data-v="archived">أرشفة (إيقاف من الاختبارات)</button>`) : ''}
        ${isCoord() ? `<span class="sp"></span><button class="btn red sm" data-act="qbDelete" data-id="${esc(q.id)}">حذف نهائي</button>` : ''}
      </div>
      <div id="qbEditBox"></div>
      <h3>سجل السؤال</h3>${hist.length ? hist.map(x => `<div class="note"><span>•</span><span><b>${esc(x.action)}</b> — ${esc(x.by)} <span class="muted">(${esc(x.at)})</span>${x.note ? `<br><span class="muted">${esc(x.note)}</span>` : ''}</span></div>`).join('') : '<p class="muted">لا يوجد سجل.</p>'}`);
  }

  async function save(e) {
    e.preventDefault();
    const fd = new FormData(e.target), id = e.target.dataset.id, mode = e.submitter?.value || 'review';
    const v = { level: fd.get('level'), a: fd.get('a'), d: Number(fd.get('d')), pool: fd.get('pool') || 'test', q: fd.get('q').trim(), o: [0, 1, 2, 3].map(i => fd.get('o' + i).trim()), why: fd.get('why').trim() };
    if (fd.get('img') && !fd.get('noimg')) v.img = fd.get('img'); else v.img = null;
    if (fd.get('p') !== null) { v.p = (fd.get('p') || '').trim() || null; v.pt = fd.get('pt') || null; }
    const note = fd.get('note').trim();
    if (new Set(v.o).size < 4) return h.toast('يجب أن تكون الخيارات الأربعة مختلفة');
    const old = (S.questions || []).find(x => x.id === id);
    let q;
    if (!old) {
      q = { id: `${v.level}-q${h.uid(6)}`, ...v, src: 'staff', createdBy: who(), status: mode === 'publish' ? 'active' : 'pending', history: [] };
      q.history.push({ by: who(), at: now(), action: mode === 'publish' ? 'إضافة ونشر' : 'إضافة وإرسال للمراجعة', note });
    } else if (mode === 'publish') {
      q = { ...old, ...v, status: old.status === 'archived' ? 'archived' : 'active' }; delete q.draft;
      q.history = [...(old.history || []), { by: who(), at: now(), action: 'تعديل ونشر', note }];
    } else if (old.status === 'active' || old.status === 'archived') {
      q = { ...old, draft: { ...v, by: who(), at: now(), state: 'pending' } };
      q.history = [...(old.history || []), { by: who(), at: now(), action: 'اقتراح تعديل', note }];
    } else {
      q = { ...old, ...v, status: 'pending' };
      q.history = [...(old.history || []), { by: who(), at: now(), action: 'تعديل وإعادة إرسال للمراجعة', note }];
    }
    q.updatedAt = now(); q.updatedBy = who();
    await h.db.putQuestion(q); touch(q); await publish([q.level]); h.closeModal(); await h.reload(); h.toast(mode === 'publish' ? 'تم الحفظ والنشر' : 'أُرسل السؤال للمراجعة');
  }

  async function decide(id, approve) {
    const q = { ...(S.questions || []).find(x => x.id === id) };
    const note = document.querySelector('#qbNote')?.value.trim() || '';
    if (!approve && !note) return h.toast('اكتب سبب الإعادة في خانة الملاحظة');
    if (q.draft) {
      if (approve) { const { by, at, state, ...vals } = q.draft; Object.assign(q, vals); delete q.draft; }
      else q.draft = { ...q.draft, state: 'returned', note };
    } else q.status = approve ? 'active' : 'returned';
    q.history = [...(q.history || []), { by: who(), at: now(), action: approve ? 'اعتماد' : 'إعادة للتعديل', note }];
    q.updatedAt = now(); q.updatedBy = who();
    await h.db.putQuestion(q); touch(q); await publish([q.level]); h.closeModal(); await h.reload(); h.toast(approve ? 'تم اعتماد السؤال' : 'أُعيد السؤال للتعديل');
  }

  // استيراد حقيبة أسئلة: ملف JSON (format: kashaf-bank) يُعدّه المنسق. يتجاهل المكرر، ويوزع الأسئلة نصفين بين الاختبار والتدريب
  const normT = t => String(t || '').normalize('NFKC').replace(/[\s\u064B-\u0652«»".,،؟?:()\-–ـ]+/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي');
  const sig = q => normT(q.q) + '|' + [...q.o].map(normT).sort().join('|');
  let pendingImport = null;
  async function importPreview(file) {
    let data;
    try { data = JSON.parse(await file.text()); } catch (e) { return h.toast('الملف ليس ملف حقيبة صالحًا'); }
    const list = (data.questions || []).filter(q => q && q.id && q.level && LEVELS[q.level] && ABILITIES[q.a] && q.q && Array.isArray(q.o) && q.o.length === 4);
    if (!list.length) return h.toast('لم أجد أسئلة صالحة في الملف');
    const have = new Set((S.questions || []).map(q => q.id)), sigs = new Set((S.questions || []).map(sig));
    const fresh = list.filter(q => !have.has(q.id) && !sigs.has(sig(q)));
    pendingImport = { title: data.title || file.name, fresh };
    const by = (k, arr) => Object.entries(arr.reduce((m, q) => (m[q[k]] = (m[q[k]] || 0) + 1, m), {}));
    h.modal(`<h2>📥 استيراد «${esc(pendingImport.title)}»</h2>
      <div class="grid g3" style="margin-bottom:12px"><div class="kpi g"><div class="v">${fresh.length}</div><div class="l">سؤال جديد سيُضاف</div></div>
        <div class="kpi"><div class="v">${list.length - fresh.length}</div><div class="l">موجود مسبقًا (سيُتجاهل)</div></div>
        <div class="kpi b"><div class="v">${fresh.filter(q => q.img).length}</div><div class="l">سؤالًا بصورة</div></div></div>
      <div class="tbl" style="margin-bottom:12px"><table><tr><th>المستوى</th><th>القدرة</th><th>العدد</th></tr>
        ${by('level', fresh).flatMap(([l]) => by('a', fresh.filter(q => q.level === l)).map(([a, n]) => `<tr><td>${LEVELS[l].name}</td><td>${ABILITIES[a].name}</td><td><b>${n}</b></td></tr>`)).join('')}</table></div>
      <p class="muted" style="font-size:13px">تُضاف الأسئلة معتمدة، ويُوزَّع نصف كل مجموعة (القدرة × الصعوبة) للاختبار والنصف الآخر للتدريب الحر، ويمكنك تغيير ذلك لأي سؤال لاحقًا.</p>
      <div class="row"><button class="btn big" data-act="qbImportGo" ${fresh.length ? '' : 'disabled'}>استيراد ${fresh.length} سؤالًا</button><button class="btn ghost" data-act="closeModal">إلغاء</button></div>`);
  }
  async function importGo(el) {
    if (!pendingImport) return;
    el.disabled = true; el.textContent = 'جارٍ الاستيراد…';
    const at = now(), arr = pendingImport.fresh.map(q => ({ ...q, why: q.why || '', status: 'active', createdBy: pendingImport.title, updatedAt: at, updatedBy: who(), history: [{ by: who(), at, action: 'استيراد من ' + pendingImport.title }] }));
    assignPools(arr);
    try {
      for (let i = 0; i < arr.length; i += 150) await h.db.putQuestions(arr.slice(i, i + 150));
      arr.forEach(q => touch(q)); await publish([...new Set(arr.map(q => q.level))]);
      pendingImport = null; h.closeModal(); await h.reload(); h.toast(`تم استيراد ${arr.length} سؤالًا ✓`);
    } catch (e) { console.error(e); el.disabled = false; el.textContent = 'إعادة المحاولة'; h.toast('تعذر الاستيراد: ' + (e.message || e)); }
  }
  async function migrate() {
    const at = now(), arr = [];
    Object.entries(BANK).forEach(([level, list]) => list.forEach(q => arr.push({ ...q, level, status: 'active', createdBy: 'البنك الأساسي', updatedAt: at, updatedBy: 'النظام', history: [{ by: 'النظام', at, action: 'استيراد من البنك الأساسي' }] })));
    await h.db.putQuestions(arr);
  }

  const actions = {
    qbMigrate: async el => {
      el.disabled = true; el.textContent = 'جارٍ النقل…';
      try { await migrate(); S.qbError = null; await h.reload(); h.toast('تم نقل البنك، وكل أسئلته معتمدة'); }
      catch (e) { console.error(e); S.qbError = (e.code || '') + ' ' + (e.message || e); h.render(); }
    },
    qbImport: () => document.getElementById('qbFile')?.click(),
    qbImportGo: el => importGo(el),
    qbNew: () => h.modal(`<h2>إضافة سؤال جديد</h2>${form(null)}`),
    qbOpen: el => open(el.dataset.id),
    qbEdit: el => { const q = S.questions.find(x => x.id === el.dataset.id); document.querySelector('#qbEditBox').innerHTML = `<div class="card"><h3>تعديل</h3>${form(q, q.draft ? { ...q, ...q.draft } : q)}</div>`; document.querySelector('#qbEditBox').scrollIntoView({ behavior: 'smooth' }); },
    qbApprove: el => decide(el.dataset.id, true),
    qbReturn: el => decide(el.dataset.id, false),
    qbArchive: async el => {
      const q = { ...S.questions.find(x => x.id === el.dataset.id), status: el.dataset.v, updatedAt: now(), updatedBy: who() };
      q.history = [...(q.history || []), { by: who(), at: now(), action: el.dataset.v === 'archived' ? 'أرشفة' : 'استعادة' }];
      await h.db.putQuestion(q); touch(q); await publish([q.level]); h.closeModal(); await h.reload(); h.toast('تم');
    },
    qbDelete: async el => {
      if (el.dataset.sure !== '1') { el.dataset.sure = '1'; el.textContent = 'اضغط مرة أخرى للتأكيد'; return; }
      const dq = (S.questions || []).find(x => x.id === el.dataset.id); await h.db.deleteQuestion(el.dataset.id); if (dq) { touch(dq, true); await publish([dq.level]); } h.closeModal(); await h.reload(); h.toast('تم حذف السؤال');
    },
    qbResync: async el => { el.disabled = true; el.textContent = 'جارٍ النشر…'; await syncAll(); el.disabled = false; el.textContent = '🔄 إعادة النشر للطلاب'; h.toast('أُعيد نشر الأسئلة للطلاب'); },
    qbFilterReview: () => { S.form.qbStatus = 'review'; h.render(); },
    qbMore: () => { S.form.qbMore = true; h.render(); },
  };
  // مزامنة كاملة: توزيع الاستخدام للأسئلة التي ليس لها توزيع، ثم إعادة بناء نسخ الطلاب وحذف الزائد
  // النشر للطلاب: حزمة لكل مستوى (أسئلة الاختبار بلا إجابات + أسئلة التدريب) في مستند واحد، ورقم إصدار للتخزين المؤقت
  function bundleOf(level, Q) {
    const L = Q.filter(q => q.level === level);
    return { level, test: L.map(q => pubOps(q)[0][2]).filter(Boolean), practice: L.map(q => pubOps(q)[1][2]).filter(Boolean) };
  }
  async function publish(levels) {
    const Q = S.questions || [], ver = Date.now();
    for (const lv of levels) await h.db.putBundle(lv, { ...bundleOf(lv, Q), ver });
    await h.db.putBundle('meta', { ver });
    h.cacheQuestions?.(ver);
  }
  function touch(q, remove) {
    S.questions = S.questions || [];
    const i = S.questions.findIndex(x => x.id === q.id);
    if (remove) { if (i >= 0) S.questions.splice(i, 1); } else if (i >= 0) S.questions[i] = q; else S.questions.push(q);
  }
  async function syncAll() {
    const Q = S.questions || [];
    const changed = assignPools(Q);
    if (changed.length) await h.db.putQuestions(changed);
    await publish(Object.keys(LEVELS));
  }
  return { view, save, actions, canUse, migrate, syncAll, importPreview, filterIds: ['qbLevel', 'qbAxis', 'qbD', 'qbStatus'] };
}
