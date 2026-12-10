// ===================== التحديات الأسبوعية ولوحة الشرف =====================
// المنسق ينشر تحديًا (سؤال مفتوح أو اختيار من متعدد) لمراحل محددة، والطلاب يجيبون،
// ثم يقيّم المنسق كل إجابة بالنجوم (0–3) مع تعليق. لوحة الشرف عامة وتعرض الاسم الأول والحرف الأول من العائلة فقط.
import { STAGES } from './data.js?v=27';

const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const shortName = n => { const w = String(n || '').split(' ').filter(x => x && x !== 'بن'); return w.length > 1 ? `${w[0]} ${w[w.length - 1].replace(/^ال/, '').charAt(0)}.` : (w[0] || ''); };
const stars = n => '★'.repeat(n || 0) + '☆'.repeat(3 - (n || 0));

export function createChallenges(h) {
  // h: { S, db, esc, modal, closeModal, toast, render, reload, curYear, uid }
  const { S, esc } = h;
  const isOpenNow = c => c.status === 'active' && (!c.end || c.end >= today());

  // ---------- المنسق ----------
  function coordView() {
    const C = (S.challenges || []).slice().sort((a, b) => (b.start || '').localeCompare(a.start || '')), A = S.answers || [];
    return `
    <div class="row"><div><h1>التحديات الأسبوعية</h1><p class="sub">لغز أو مسألة مفتوحة كل أسبوع تكشف من يفكر بطرق غير مألوفة. قيّم الإجابات بالنجوم فتُحدَّث لوحة الشرف تلقائيًا.</p></div><span class="sp"></span>
      <button class="btn" data-act="chNew">+ تحدٍّ جديد</button></div>
    <div class="grid g4" style="margin-bottom:16px">
      <div class="kpi g"><div class="v">${C.filter(isOpenNow).length}</div><div class="l">تحدٍّ مفتوح الآن</div></div>
      <div class="kpi b"><div class="v">${A.length}</div><div class="l">إجابة</div></div>
      <div class="kpi r"><div class="v">${A.filter(a => !a.reviewed).length}</div><div class="l">بانتظار التقييم</div></div>
      <div class="kpi y"><div class="v">${new Set(A.map(a => a.studentKey)).size}</div><div class="l">طالبًا مشاركًا</div></div>
    </div>
    ${C.length ? `<div class="grid g3">${C.map(c => { const an = A.filter(a => a.challengeId === c.id); return `
      <div class="card prc" data-act="chOpen" data-id="${c.id}">
        <div class="row"><span class="badge ${isOpenNow(c) ? 'b-strong' : 'b-none'}">${isOpenNow(c) ? 'مفتوح' : 'مغلق'}</span><span class="badge b-reg">${c.kind === 'mcq' ? 'اختيار من متعدد' : 'إجابة مفتوحة'}</span><span class="sp"></span><span class="muted" style="font-size:12px">${esc(c.start || '')}${c.end ? ' ← ' + esc(c.end) : ''}</span></div>
        <h3 style="margin:10px 0 4px">${esc(c.title)}</h3><p class="muted" style="margin:0 0 8px;font-size:13px">${(c.stages || []).map(s => STAGES[s]?.name).join('، ')}</p>
        <div class="row"><b>✍️ ${an.length}</b><span class="muted">إجابة</span>${an.filter(a => !a.reviewed).length ? `<span class="flag">${an.filter(a => !a.reviewed).length} بانتظار التقييم</span>` : ''}</div></div>`; }).join('')}</div>`
      : `<div class="card empty">لا توجد تحديات بعد. ابدأ بلغز بسيط، مثل: «اذكر أكبر عدد من الاستخدامات غير المألوفة لمشبك الورق».</div>`}
    ${honorHTML()}`;
  }

  function form(c) {
    const v = c || { stages: Object.keys(STAGES), kind: 'open', start: today(), end: '', options: ['', '', '', ''] };
    return `<form id="chForm" data-id="${esc(c?.id || '')}">
      <div class="field"><label>عنوان التحدي</label><input name="title" required value="${esc(v.title || '')}" placeholder="مثال: تحدي الأسبوع الأول — استخدامات غير مألوفة"></div>
      <div class="field"><label>نص التحدي</label><textarea name="text" rows="4" required>${esc(v.text || '')}</textarea></div>
      <div class="grid g3"><div class="field"><label>نوع الإجابة</label><select name="kind" id="chKind"><option value="open" ${v.kind === 'open' ? 'selected' : ''}>إجابة مفتوحة (تكشف الإبداع)</option><option value="mcq" ${v.kind === 'mcq' ? 'selected' : ''}>اختيار من متعدد</option></select></div>
      <div class="field"><label>يبدأ</label><input type="date" name="start" value="${esc(v.start || '')}"></div>
      <div class="field"><label>ينتهي</label><input type="date" name="end" value="${esc(v.end || '')}"></div></div>
      <div class="field"><label>المراحل</label><div class="row">${Object.entries(STAGES).map(([k, x]) => `<label style="display:flex;gap:6px;align-items:center;font-weight:400;margin:0"><input type="checkbox" name="stages" value="${k}" style="width:auto" ${(v.stages || []).includes(k) ? 'checked' : ''}> ${x.name}</label>`).join('')}</div></div>
      <div id="chOpts" class="${v.kind === 'mcq' ? '' : 'hidden'}"><div class="field"><label>✅ الإجابة الصحيحة</label><input name="o0" value="${esc(v.options?.[0] || '')}"></div>
        <div class="grid g3">${[1, 2, 3].map(i => `<div class="field"><label>خيار ${i}</label><input name="o${i}" value="${esc(v.options?.[i] || '')}"></div>`).join('')}</div></div>
      <div class="row"><button class="btn">حفظ ونشر</button><button type="button" class="btn ghost" data-act="closeModal">إلغاء</button></div></form>`;
  }

  function open(id) {
    const c = S.challenges.find(x => x.id === id); if (!c) return;
    const an = (S.answers || []).filter(a => a.challengeId === id).sort((a, b) => (a.reviewed - b.reviewed) || (b.stars - a.stars));
    h.modal(`<div class="row" style="margin-left:40px"><span class="badge ${isOpenNow(c) ? 'b-strong' : 'b-none'}">${isOpenNow(c) ? 'مفتوح' : 'مغلق'}</span><span class="sp"></span>
        <button class="btn ghost sm" data-act="chEdit" data-id="${c.id}">✏️ تعديل</button>
        <button class="btn sec sm" data-act="chToggle" data-id="${c.id}">${c.status === 'active' ? 'إغلاق التحدي' : 'إعادة فتحه'}</button>
        <button class="btn red sm" data-act="chDelete" data-id="${c.id}">حذف</button></div>
      <h2 style="margin:10px 0 4px">${esc(c.title)}</h2>
      <div class="card" style="background:#f7fbf9;white-space:pre-wrap">${esc(c.text)}${c.kind === 'mcq' ? `<div style="margin-top:8px">${(c.options || []).map((o, i) => `<div>${i === 0 ? '✅' : '•'} ${esc(o)}</div>`).join('')}</div>` : ''}</div>
      <h3>الإجابات (${an.length})</h3>
      ${an.length ? `<div class="tbl"><table><tr><th>الطالب</th><th>الصف</th><th>الإجابة</th><th>النجوم</th><th>تعليقك</th></tr>
      ${an.map(a => `<tr><td>${esc(a.name)}</td><td>${STAGES[a.stage]?.name || ''} ${esc(a.grade || '')}${a.section ? '/' + esc(a.section) : ''}</td>
        <td style="max-width:340px;white-space:pre-wrap">${c.kind === 'mcq' ? (a.answer === c.options?.[0] ? '✅ ' : '❌ ') : ''}${esc(a.answer)}</td>
        <td><select class="chStars" data-id="${esc(a.id)}" data-cid="${c.id}" style="min-width:110px">${[0, 1, 2, 3].map(n => `<option value="${n}" ${a.reviewed && a.stars === n ? 'selected' : ''}>${n ? stars(n) : (a.reviewed ? 'بلا نجوم' : '— قيّم —')}</option>`).join('')}</select></td>
        <td><input class="chFb" data-id="${esc(a.id)}" data-cid="${c.id}" value="${esc(a.feedback || '')}" placeholder="مثال: فكرة رائعة وغير متوقعة!"></td></tr>`).join('')}</table></div>
      <p class="muted" style="font-size:12.5px">نجمة: إجابة صحيحة أو مقبولة · نجمتان: إجابة جيدة ومتنوعة · ثلاث: إجابة مبتكرة وغير مألوفة. يُحفظ التقييم ويراه الطالب فورًا.</p>` : '<p class="muted">لا توجد إجابات بعد.</p>'}`);
    document.querySelector('#modal .box').classList.add('wide');
  }

  async function rebuildHonor() {
    const Y = h.curYear(), A = (S.answers || []).filter(a => String(a.year || Y) === Y && a.reviewed);
    const by = {};
    A.forEach(a => { const o = by[a.studentKey] = by[a.studentKey] || { stars: 0, count: 0, a }; o.stars += a.stars || 0; o.count++; });
    const list = Object.values(by).filter(o => o.stars > 0).sort((x, y) => y.stars - x.stars || y.count - x.count).slice(0, 15)
      .map(o => ({ n: shortName(o.a.name), cls: `${STAGES[o.a.stage]?.name || ''} ${o.a.grade || ''}`, stars: o.stars, count: o.count }));
    await h.db.putSetting('honor', { year: Y, list, updated: today() });
    S.honor = { year: Y, list };
    const sums = {};
    Object.entries(by).forEach(([k, o]) => { sums[k] = { challenge: { stars: o.stars, answered: o.count, year: Y } }; });
    const valid = Object.fromEntries(Object.entries(sums).filter(([k]) => S.students.some(s => s.id === k)));
    if (Object.keys(valid).length) await h.db.updateMany(valid);
  }

  async function review(id, cid, fields) {
    const a = S.answers.find(x => x.id === id && x.challengeId === cid); if (!a) return;
    Object.assign(a, fields, { reviewed: true });
    await h.db.putAnswer(a); await rebuildHonor(); h.toast('حُفظ التقييم');
  }

  // ---------- لوحة الشرف ----------
  function honorHTML() {
    const H = S.honor;
    return `<div class="card honor"><h3>🏆 لوحة الشرف — التحديات الأسبوعية${H?.year ? ` ${esc(H.year)} هـ` : ''}</h3>
      ${H?.list?.length ? `<div class="hlist">${H.list.map((x, i) => `<div class="hrow"><span class="hpos ${i < 3 ? 'p' + (i + 1) : ''}">${i < 3 ? ['🥇', '🥈', '🥉'][i] : i + 1}</span><b>${esc(x.n)}</b><span class="muted">${esc(x.cls)}</span><span class="sp"></span><span class="hst">★ ${x.stars}</span></div>`).join('')}</div>`
        : '<p class="muted">ستظهر هنا أسماء أكثر الطلاب نجومًا بعد تقييم أول تحدٍّ.</p>'}</div>`;
  }

  // ---------- الطالب ----------
  async function loadForStudent(p) {
    S.chStudent = { loading: true };
    try {
      const C = (await h.db.listChallenges()).filter(c => (c.stages || []).includes(p.stage) && (c.start || '') <= today());
      const answers = {};
      for (const c of C) { try { answers[c.id] = await h.db.getAnswer(c.id, p.id); } catch (e) { /* */ } }
      S.honor = await h.db.getSetting('honor').catch(() => null);
      S.chStudent = { C, answers };
    } catch (e) { console.warn(e); S.chStudent = { C: [], answers: {}, err: true }; }
    h.render();
  }
  function studentView(p) {
    if (!S.chStudent) { loadForStudent(p); return '<div class="card empty">جارٍ تحميل التحديات…</div>'; }
    if (S.chStudent.loading) return '<div class="card empty">جارٍ تحميل التحديات…</div>';
    const { C, answers } = S.chStudent;
    const openC = C.filter(isOpenNow), past = C.filter(c => !isOpenNow(c) && answers[c.id]);
    const card = c => { const a = answers[c.id], locked = !isOpenNow(c) || a?.reviewed; return `<div class="card chal">
      <div class="row"><span class="badge ${isOpenNow(c) ? 'b-strong' : 'b-none'}">${isOpenNow(c) ? 'مفتوح' : 'مغلق'}</span>${c.end ? `<span class="muted" style="font-size:12.5px">ينتهي ${esc(c.end)}</span>` : ''}<span class="sp"></span>${a?.reviewed ? `<span class="hst">${stars(a.stars)}</span>` : ''}</div>
      <h2 style="margin:8px 0">${esc(c.title)}</h2><p style="white-space:pre-wrap;font-size:16px">${esc(c.text)}</p>
      ${locked ? `${a ? `<div class="elig ok"><b>إجابتك:</b> ${esc(a.answer)}${a.reviewed ? `<br>${a.stars ? `حصلت على ${stars(a.stars)}` : 'لم تحصل على نجوم هذه المرة'}${a.feedback ? `<br>💬 ${esc(a.feedback)}` : ''}` : '<br><span class="muted">بانتظار تقييم المنسق</span>'}</div>` : ''}`
        : c.kind === 'mcq' ? `${(c.shuf = c.shuf || [...(c.options || [])].sort(() => Math.random() - .5)).map(o => `<button class="opt ${a?.answer === o ? 'sel' : ''}" data-act="chAnswerMcq" data-cid="${c.id}" data-v="${esc(o)}">${esc(o)}</button>`).join('')}${a ? '<p class="muted">يمكنك تغيير إجابتك حتى يُقيَّم التحدي.</p>' : ''}`
        : `<textarea id="chAns_${c.id}" rows="5" placeholder="اكتب أفكارك… كلما كانت أكثر وأغرب كان أفضل!">${esc(a?.answer || '')}</textarea>
           <div class="row" style="margin-top:8px"><button class="btn" data-act="chAnswerOpen" data-cid="${c.id}">${a ? 'تحديث إجابتي' : 'إرسال إجابتي'}</button>${a ? '<span class="muted" style="font-size:13px">أُرسلت إجابتك، ويمكنك تعديلها حتى تُقيَّم.</span>' : ''}</div>`}
    </div>`; };
    return `${openC.length ? openC.map(card).join('') : '<div class="card empty">🧩 لا يوجد تحدٍّ مفتوح الآن. ترقّب تحدي الأسبوع القادم!</div>'}
      ${past.length ? `<h3>تحدياتي السابقة</h3>${past.map(card).join('')}` : ''}
      ${honorHTML()}`;
  }
  async function submitAnswer(cid, answer) {
    const p = S.profiles[0]; if (!answer.trim()) return h.toast('اكتب إجابتك أولًا');
    const a = { challengeId: cid, studentKey: p.id, studentId: p.id, name: p.name, stage: p.stage, grade: p.grade, section: p.section || '', answer: answer.trim().slice(0, 2000), submittedAt: today(), stars: 0, feedback: '', reviewed: false, year: h.curYear() };
    try { await h.db.putAnswer(a); } catch (e) { console.warn(e); return h.toast('تعذر الإرسال: ربما أُغلق التحدي أو قُيّمت إجابتك'); }
    S.chStudent.answers[cid] = a; h.render(); h.toast('أُرسلت إجابتك 👏');
  }

  async function save(e) {
    e.preventDefault();
    const fd = new FormData(e.target), id = e.target.dataset.id, old = S.challenges.find(x => x.id === id);
    const c = { ...(old || { status: 'active', createdAt: today(), year: h.curYear() }), title: fd.get('title').trim(), text: fd.get('text').trim(), kind: fd.get('kind'), start: fd.get('start') || today(), end: fd.get('end'), stages: fd.getAll('stages') };
    if (!c.stages.length) return h.toast('اختر مرحلة واحدة على الأقل');
    if (c.kind === 'mcq') { c.options = [0, 1, 2, 3].map(i => fd.get('o' + i).trim()); if (c.options.some(o => !o) || new Set(c.options).size < 4) return h.toast('أكمل أربعة خيارات مختلفة'); } else delete c.options;
    if (old) c.id = old.id;
    await h.db.putChallenge(c); h.closeModal(); await h.reload(); h.toast('نُشر التحدي');
  }

  const actions = {
    chNew: () => h.modal(`<h2>تحدٍّ جديد</h2>${form(null)}`),
    chEdit: el => h.modal(`<h2>تعديل التحدي</h2>${form(S.challenges.find(x => x.id === el.dataset.id))}`),
    chOpen: el => open(el.dataset.id),
    chToggle: async el => { const c = S.challenges.find(x => x.id === el.dataset.id); c.status = c.status === 'active' ? 'closed' : 'active'; await h.db.putChallenge(c); await h.reload(); open(c.id); },
    chDelete: async el => { if (el.dataset.sure !== '1') { el.dataset.sure = '1'; el.textContent = 'تأكيد الحذف'; return; } await h.db.deleteChallenge(el.dataset.id); h.closeModal(); await h.reload(); await rebuildHonor(); h.toast('حُذف التحدي'); },
    chAnswerOpen: el => submitAnswer(el.dataset.cid, document.getElementById('chAns_' + el.dataset.cid).value),
    chAnswerMcq: el => submitAnswer(el.dataset.cid, el.dataset.v),
  };
  function onChange(e) {
    const t = e.target;
    if (t.id === 'chKind') { document.getElementById('chOpts').classList.toggle('hidden', t.value !== 'mcq'); return true; }
    if (t.classList.contains('chStars')) { review(t.dataset.id, t.dataset.cid, { stars: Number(t.value) }); return true; }
    if (t.classList.contains('chFb')) { review(t.dataset.id, t.dataset.cid, { feedback: t.value.trim() }); return true; }
    return false;
  }
  return { coordView, studentView, save, actions, onChange, honorHTML };
}
