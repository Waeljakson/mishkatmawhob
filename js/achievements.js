// ===================== ملف إنجاز الطالب =====================
// يضيف ولي الأمر أو الطالب أو المنسق الإنجازات، ويوثّقها المنسق. الرفع برابط (مثل Google Drive) لأن رفع الملفات يحتاج خطة Firebase مدفوعة.
export const AKINDS = ['شهادة تقدير', 'مسابقة', 'أولمبياد', 'جائزة', 'مشروع', 'دورة', 'مشاركة تطوعية', 'أخرى'];
export const ALEVELS = ['المدرسة', 'مكتب / إدارة التعليم', 'المنطقة', 'المملكة', 'دولي'];
const safeURL = u => /^https:\/\/[^\s"'<>]+$/i.test(u || '') ? u : '';
const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);

export function createAchievements(h) {
  // h: { S, db, esc, modal, closeModal, toast, reload, uid }
  const { S, esc } = h;
  const isCoord = () => S.role === 'coordinator';
  const who = () => isCoord() ? 'المنسق' : S.role === 'parent' ? 'ولي الأمر' : 'الطالب';

  function listHTML(sid, items, opts = {}) {
    const L = (items || []).slice().sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    return `<div class="card"><div class="row"><h3 style="margin:0">🏆 ملف الإنجاز (${L.length})</h3><span class="sp"></span>${opts.canAdd ? `<button class="btn sm" data-act="acNew" data-sid="${sid}">+ إضافة إنجاز</button>` : ''}</div>
      ${L.length ? `<div class="achs">${L.map(a => `<div class="ach ${a.verified ? 'ok' : ''}">
        <div class="ach-ic">${a.kind === 'أولمبياد' || a.kind === 'جائزة' ? '🥇' : a.kind === 'مسابقة' ? '🏅' : a.kind === 'مشروع' ? '🔬' : '📜'}</div>
        <div class="ach-b"><b>${esc(a.title)}</b><div class="muted" style="font-size:12.5px">${esc(a.kind)} · ${esc(a.level || '')}${a.rank ? ' · ' + esc(a.rank) : ''}${a.date ? ' · ' + esc(a.date) : ''}</div>
          ${a.note ? `<div style="font-size:13px">${esc(a.note)}</div>` : ''}
          <div class="row" style="gap:6px;margin-top:4px">${a.verified ? '<span class="badge b-strong">✓ موثّق من المدرسة</span>' : '<span class="badge b-none">غير موثّق بعد</span>'}
            ${safeURL(a.link) ? `<a class="btn ghost sm" href="${esc(safeURL(a.link))}" target="_blank" rel="noopener noreferrer">📎 المرفق</a>` : ''}
            ${isCoord() ? `<button class="btn sec sm" data-act="acVerify" data-id="${a.id}" data-sid="${sid}">${a.verified ? 'إلغاء التوثيق' : 'توثيق'}</button>` : ''}
            ${(isCoord() || (!a.verified && opts.canAdd)) ? `<button class="btn ghost sm" data-act="acDel" data-id="${a.id}" data-sid="${sid}">حذف</button>` : ''}</div></div></div>`).join('')}</div>`
        : `<p class="muted">${opts.canAdd ? 'أضف شهادات ابنك ومشاركاته وجوائزه، فتتراكم في ملفه عامًا بعد عام وتفيد عند الترشيح لبرامج موهبة.' : 'لا توجد إنجازات مسجلة.'}</p>`}</div>`;
  }

  function form(sid) {
    return `<h2>إضافة إنجاز</h2><form id="acForm" data-sid="${esc(sid)}">
      <div class="field"><label>عنوان الإنجاز</label><input name="title" required placeholder="مثال: المركز الثاني في أولمبياد الرياضيات"></div>
      <div class="grid g3"><div class="field"><label>النوع</label><select name="kind">${AKINDS.map(k => `<option>${k}</option>`).join('')}</select></div>
      <div class="field"><label>المستوى</label><select name="level">${ALEVELS.map(k => `<option>${k}</option>`).join('')}</select></div>
      <div class="field"><label>التاريخ</label><input type="date" name="date" value="${today()}"></div></div>
      <div class="grid g2"><div class="field"><label>المركز أو النتيجة (اختياري)</label><input name="rank" placeholder="مثال: المركز الأول / ميدالية برونزية"></div>
      <div class="field"><label>رابط الشهادة أو الصورة (اختياري)</label><input name="link" type="url" placeholder="https://drive.google.com/..." style="direction:ltr;text-align:right"></div></div>
      <div class="field"><label>نبذة (اختياري)</label><textarea name="note" rows="2"></textarea></div>
      <p class="muted" style="font-size:12.5px">لإرفاق الشهادة: ارفع صورتها على Google Drive واجعل الرابط «لأي شخص لديه الرابط»، ثم الصقه هنا. ${isCoord() ? '' : 'سيوثّق المنسق الإنجاز بعد مراجعته.'}</p>
      <div class="row"><button class="btn">حفظ</button><button type="button" class="btn ghost" data-act="closeModal">إلغاء</button></div></form>`;
  }

  async function submit(e) {
    e.preventDefault();
    const fd = new FormData(e.target), sid = e.target.dataset.sid;
    const link = fd.get('link').trim();
    if (link && !safeURL(link)) return h.toast('الرابط يجب أن يبدأ بـ https://');
    const a = { studentId: sid, title: fd.get('title').trim(), kind: fd.get('kind'), level: fd.get('level'), date: fd.get('date'), rank: fd.get('rank').trim(), link, note: fd.get('note').trim(), addedBy: who(), verified: isCoord(), createdAt: today() };
    await h.db.putAchievement(a); h.closeModal(); await h.reload(); h.toast('أُضيف الإنجاز');
    if (isCoord()) h.reopen?.(sid);
  }

  const actions = {
    acNew: el => h.modal(form(el.dataset.sid)),
    acVerify: async el => {
      const a = (S.achievements || []).find(x => x.id === el.dataset.id && x.studentId === el.dataset.sid); if (!a) return;
      await h.db.putAchievement({ ...a, verified: !a.verified, verifiedAt: today() }); await h.reload(); h.reopen?.(a.studentId); h.toast(a.verified ? 'أُلغي التوثيق' : 'تم التوثيق');
    },
    acDel: async el => {
      if (el.dataset.sure !== '1') { el.dataset.sure = '1'; el.textContent = 'تأكيد الحذف'; return; }
      const a = (S.achievements || []).find(x => x.id === el.dataset.id && x.studentId === el.dataset.sid); if (!a) return;
      await h.db.deleteAchievement(a); await h.reload(); if (isCoord()) h.reopen?.(a.studentId); h.toast('حُذف');
    },
  };
  return { listHTML, submit, actions };
}
