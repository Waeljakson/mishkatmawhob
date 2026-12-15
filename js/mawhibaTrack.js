// ===================== متابعة مقياس موهبة (البرنامج الوطني للكشف عن الموهوبين) =====================
// الطالب أو ولي أمره يسجّل: هل سجّل، وموعد اختباره ومقره، ثم درجته ونتيجته.
// المنسق يرى الجميع في جدول واحد مع رحلة الطالب: الاختبار التجريبي ← المحاكي المدرسي ← مقياس موهبة.
import { STAGES, isInternalOnly } from './data.js?v=43';
import { normPhone } from './whatsapp.js?v=43';

// تصنيف الطالب حسب درجته في مقياس موهبة (يعدّله المنسق من «فصول موهبة» ← «تعديل التصنيف»)
export const DEFAULT_BANDS = [
  { min: 1700, t: 'موهوب متميز', d: 'درجة عالية جدًا: يُرشَّح لأعلى البرامج وفصول موهبة', c: '#b88a32' },
  { min: 1500, t: 'موهوب', d: 'ضمن نطاق التأهيل لفصول موهبة والبرامج المتقدمة غالبًا', c: '#1f7a4d' },
  { min: 1300, t: 'موهوب واعد', d: 'ضمن نطاق البرامج الإثرائية غالبًا، ويحتاج رعاية لرفع درجته', c: '#2b6cb0' },
  { min: 1000, t: 'يحتاج إلى تنمية', d: 'دون نطاق برامج موهبة: تنمية القدرات والاستعداد للمحاولة في المستوى التالي', c: '#7a8a83' },
];
// فصول موهبة: فصل لكل صف من الثالث الابتدائي حتى الأول الثانوي
export const MW_CLASSES = [
  ['primary', 'الثالث', 'فصل ثالث موهبة'], ['primary', 'الرابع', 'فصل رابع موهبة'], ['primary', 'الخامس', 'فصل خامس موهبة'], ['primary', 'السادس', 'فصل سادس موهبة'],
  ['middle', 'الأول', 'فصل أول متوسط موهبة'], ['middle', 'الثاني', 'فصل ثاني متوسط موهبة'], ['middle', 'الثالث', 'فصل ثالث متوسط موهبة'], ['secondary', 'الأول', 'فصل أول ثانوي موهبة'],
];
export const OUTCOMES = {
  '': { t: '— لم تظهر بعد —', cls: 'b-none' },
  enrichment: { t: 'رُشّح لبرامج موهبة الإثرائية', cls: 'b-strong' },
  schools: { t: 'قُبل في فصول/مدارس موهبة', cls: 'b-strong' },
  both: { t: 'رُشّح للبرامج وفصول موهبة', cls: 'b-strong' },
  not: { t: 'لم يتأهل هذه المرة', cls: 'b-review' },
};
const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const days = d => Math.round((new Date(d + 'T12:00:00') - new Date(today() + 'T12:00:00')) / 86400000);
const fmt = d => { try { return new Date(d + 'T12:00:00').toLocaleDateString('ar-SA-u-ca-gregory', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }); } catch (e) { return d; } };
const fmtT = t => { if (!t) return ''; const [h, m] = t.split(':').map(Number); return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'صباحًا' : 'مساءً'}`; };

export function createMawhibaTrack(h) {
  // h: { S, esc, db, modal, closeModal, toast, reload }
  const { S, esc } = h;
  const bands = () => (S.settings?.mwBands?.length ? S.settings.mwBands : DEFAULT_BANDS).slice().sort((a, b) => b.min - a.min);
  const bandOf = score => { const n = Number(score); if (!(n >= 1000)) return null; return bands().find(b => n >= b.min) || bands()[bands().length - 1]; };
  // حالة الطالب مع مقياس موهبة: له درجة / اختبر وينتظر الدرجة / مسجّل وينتظر الاختبار
  const mwState = p => { const m = p.mawhiba || {};
    if (Number(m.score) >= 1000) return 'scored';
    if (m.registered || m.testDate) return m.testDate && days(m.testDate) < 0 ? 'awaitScore' : 'awaitTest';
    return ''; };
  const inClass = p => MW_CLASSES.some(c => c[0] === p.stage && c[1] === p.grade);
  const className = p => (MW_CLASSES.find(c => c[0] === p.stage && c[1] === p.grade) || [, , '—'])[2];
  const bandTag = score => { const b = bandOf(score); return b ? `<span class="mw-band" style="--bc:${b.c}">${esc(b.t)}</span>` : ''; };

  function countdown(m) {
    if (!m?.testDate) return '';
    const n = days(m.testDate);
    if (n > 1) return `<div class="mt-count"><b>${n}</b><span>يومًا على اختبار موهبة</span></div>`;
    if (n === 1) return `<div class="mt-count soon"><b>غدًا</b><span>اختبار موهبة</span></div>`;
    if (n === 0) return `<div class="mt-count soon"><b>اليوم</b><span>بالتوفيق في اختبار موهبة!</span></div>`;
    return m.score ? '' : `<div class="mt-count past"><b>✓</b><span>انتهى الاختبار — أضف الدرجة عند ظهورها</span></div>`;
  }

  // بطاقة الطالب/ولي الأمر
  function card(p, role) {
    const m = p.mawhiba || {}, who = role === 'parent' ? 'ابنك' : '';
    const soon = m.testDate && days(m.testDate) >= 0 && days(m.testDate) <= 7;
    return `<div class="card mt-card no-print">
      <div class="mt-head"><div><h3 style="margin:0">📅 اختبار مقياس موهبة</h3><p class="muted" style="margin:2px 0 0;font-size:13px">البرنامج الوطني للكشف عن الموهوبين — سجّل موعد ${who ? 'اختبار ' + who : 'اختبارك'} ليصلك التذكير ويتابع معك منسق الموهوبين.</p></div>${countdown(m)}</div>
      <form id="mtForm" class="mt-form">
        <label class="chk mt-reg"><input type="checkbox" name="registered" ${m.registered ? 'checked' : ''}> ${role === 'parent' ? 'سجّل ابني في مقياس موهبة' : 'سجّلت في مقياس موهبة'}</label>
        <div class="grid g3">
          <div class="field"><label>تاريخ الاختبار</label><input type="date" name="testDate" value="${esc(m.testDate || '')}"></div>
          <div class="field"><label>وقت الاختبار</label><input type="time" name="testTime" value="${esc(m.testTime || '')}"></div>
          <div class="field"><label>مقر الاختبار</label><input name="center" value="${esc(m.center || '')}" placeholder="المدينة أو اسم المركز"></div>
        </div>
        <details ${m.score || m.outcome || (m.testDate && days(m.testDate) < 0) ? 'open' : ''}><summary>بعد ظهور النتيجة</summary>
          <div class="grid g2" style="margin-top:8px">
            <div class="field"><label>الدرجة في المقياس</label><input type="number" name="score" min="1000" max="2000" value="${esc(m.score ?? '')}" placeholder="مثال: 1650"></div>
            <div class="field"><label>النتيجة</label><select name="outcome">${Object.entries(OUTCOMES).map(([k, x]) => `<option value="${k}" ${(m.outcome || '') === k ? 'selected' : ''}>${x.t}</option>`).join('')}</select></div>
          </div></details>
        ${m.score ? `<div class="mw-mine" style="--bc:${bandOf(m.score)?.c || '#1f7a4d'}"><b>${m.score}</b><div>${bandTag(m.score)}<small>${esc(bandOf(m.score)?.d || '')}</small></div></div>` : ''}
        <div class="row"><button class="btn">حفظ</button>${m.updatedAt ? `<span class="muted" style="font-size:12px">آخر تحديث: ${esc(m.updatedAt)}</span>` : ''}</div>
      </form>
      ${soon ? `<div class="hint" style="margin-top:12px">💡 قبل الاختبار: نم مبكرًا، واحضر قبل الموعد بنصف ساعة ومعك الهوية، وراجع التدريب الحر في المنصة على القدرات الأربع.</div>` : ''}
    </div>`;
  }

  async function save(fd, id, close) {
    const st = (S.allStudentsRaw || S.students).find(s => s.id === id) || S.students.find(s => s.id === id);
    const old = st?.mawhiba || {};
    const score = fd.get('score') ? Number(fd.get('score')) : null;
    if (score !== null && (score < 1000 || score > 2000)) return h.toast('درجة المقياس بين 1000 و2000');
    const m = { ...old, registered: !!fd.get('registered') || !!fd.get('testDate'), testDate: fd.get('testDate') || null, testTime: fd.get('testTime') || null,
      center: (fd.get('center') || '').trim() || null, score, outcome: fd.get('outcome') || null, updatedAt: today() };
    try { await h.db.updateStudentFields(id, { mawhiba: m }); if (st) st.mawhiba = m; if (close) h.closeModal(); await h.reload(); h.toast('تم الحفظ ✓'); }
    catch (e) { console.error(e); h.toast('تعذر الحفظ، حاول مرة أخرى'); }
  }

  // ---------- المنسق ----------
  const trialOf = id => (S.allResults || []).filter(r => r.studentId === id && r.kind !== 'mock' && r.status !== 'pending' && r.total != null).sort((a, b) => (b.date || '').localeCompare(a.date || ''))[0];
  const mockOf = id => (S.allResults || []).filter(r => r.studentId === id && r.kind === 'mock' && r.status !== 'pending' && r.total != null).sort((a, b) => (b.date || '').localeCompare(a.date || ''))[0];
  const remind = (p, m) => `السلام عليكم ولي أمر الطالب ${p.name}،\nنذكّركم بموعد اختبار مقياس موهبة يوم ${fmt(m.testDate)}${m.testTime ? ' الساعة ' + fmtT(m.testTime) : ''}${m.center ? ' في ' + m.center : ''}.\nنتمنى لابنكم التوفيق، والحضور قبل الموعد بنصف ساعة ومعه الهوية.\nمنسق الموهوبين`;

  function coordView() {
    const P = (S.profiles || []).slice(), f = S.form.mtFilter || 'all';
    const M = p => p.mawhiba || {};
    const reg = P.filter(p => M(p).registered), dated = P.filter(p => M(p).testDate), up = P.filter(p => M(p).testDate && days(M(p).testDate) >= 0 && days(M(p).testDate) <= 7);
    const scored = P.filter(p => Number(M(p).score) >= 1000), qual = P.filter(p => ['enrichment', 'schools', 'both'].includes(M(p).outcome));
    const avg = scored.length ? Math.round(scored.reduce((s, p) => s + Number(M(p).score), 0) / scored.length) : '—';
    const flt = { all: P, reg, notreg: P.filter(p => !isInternalOnly(p) && !M(p).registered && (p.category === 'strong' || p.category === 'promising')), up, scored, awaitTest: P.filter(p => mwState(p) === 'awaitTest'), awaitScore: P.filter(p => mwState(p) === 'awaitScore') }[f] || P;
    const rows = flt.slice().sort((a, b) => (M(a).testDate || '9999').localeCompare(M(b).testDate || '9999') || a.name.localeCompare(b.name, 'ar'));
    return `<div class="row"><div><h1>متابعة مقياس موهبة</h1><p class="sub">من سجّل، ومتى يختبر، وماذا حقق — مع رحلة كل طالب من اختبار المنصة إلى نتيجة موهبة.</p></div><span class="sp"></span><button class="btn ghost sm" data-act="print">🖨️ طباعة</button></div>
    <div class="grid g4 mt-kpis">
      <div class="kpi"><div class="v">${reg.length}</div><div class="l">مسجّل في موهبة</div></div>
      <div class="kpi b"><div class="v">${up.length}</div><div class="l">يختبرون خلال 7 أيام</div></div>
      <div class="kpi y"><div class="v">${scored.length}</div><div class="l">أدخلوا درجتهم · المتوسط ${avg}</div></div>
      <div class="kpi g"><div class="v">${qual.length}</div><div class="l">رُشّحوا أو قُبلوا في موهبة</div></div>
    </div>
    <div class="row no-print" style="gap:6px;flex-wrap:wrap;margin:10px 0">${[['all', 'الكل'], ['reg', 'المسجّلون'], ['up', 'موعدهم قريب'], ['awaitTest', 'بانتظار الاختبار'], ['awaitScore', 'اختبروا وبانتظار الدرجة'], ['scored', 'لهم درجة'], ['notreg', 'موهوبون لم يسجّلوا']].map(([k, t]) => `<button class="chip ${f === k ? 'on' : ''}" data-act="mtFilter" data-v="${k}">${t}</button>`).join('')}</div>
    ${f === 'notreg' ? '<div class="hint" style="margin-bottom:10px">هؤلاء صنّفتهم المنصة «واعد بقوة» أو «واعد» ولم يُسجَّلوا في موهبة بعد: تواصل مع أسرهم من «رسائل واتساب».</div>' : ''}
    <div class="tbl"><table><tr><th>الطالب</th><th>المرحلة والصف</th><th>التسجيل</th><th>موعد الاختبار</th><th>رحلة الطالب</th><th>النتيجة</th><th class="no-print"></th></tr>
    ${rows.map(p => { const m = M(p), t = trialOf(p.id), k = mockOf(p.id), d = m.testDate ? days(m.testDate) : null, ph = normPhone(p.phone);
      return `<tr><td><b>${esc(p.name)}</b>${isInternalOnly(p) ? '<br><span class="badge b-internal">ترشيح داخلي فقط</span>' : ''}</td><td>${esc((STAGES[p.stage]?.name || '') + ' — ' + p.grade)}</td>
      <td>${m.registered ? '✅' : '—'}</td>
      <td>${m.testDate ? `${esc(fmt(m.testDate))}${m.testTime ? '<br><small>' + esc(fmtT(m.testTime)) + '</small>' : ''}${m.center ? '<br><small class="muted">📍 ' + esc(m.center) + '</small>' : ''}${d !== null && d >= 0 && d <= 7 ? `<br><span class="badge b-review">${d === 0 ? 'اليوم' : d === 1 ? 'غدًا' : 'بعد ' + d + ' أيام'}</span>` : ''}` : '<span class="muted">—</span>'}</td>
      <td class="mt-journey"><span title="الاختبار التجريبي">${t ? t.total + '٪' : '—'}</span><i>←</i><span title="الاختبار المحاكي المدرسي">${k ? k.total + '٪' : '—'}</span><i>←</i><span title="درجة مقياس موهبة" class="${m.score ? 'mw' : ''}">${m.score || '—'}</span>${m.score ? '<br>' + bandTag(m.score) : ''}</td>
      <td>${m.outcome ? `<span class="badge ${OUTCOMES[m.outcome].cls}">${OUTCOMES[m.outcome].t}</span>` : '<span class="muted">—</span>'}</td>
      <td class="no-print" style="white-space:nowrap">${ph && m.testDate && d >= 0 ? `<a class="btn ghost sm" target="_blank" rel="noopener" title="تذكير ولي الأمر بالموعد" href="https://wa.me/${ph}?text=${encodeURIComponent(remind(p, m))}">💬</a>` : ''}<button class="btn ghost sm" data-act="mtEdit" data-id="${p.id}">✏️</button></td></tr>`; }).join('') || '<tr><td colspan="7" class="empty">لا يوجد طلاب في هذا التصنيف.</td></tr>'}</table></div>
    <p class="muted" style="font-size:12.5px">رحلة الطالب: درجته في الاختبار التجريبي ← في الاختبار المحاكي المدرسي ← درجته في مقياس موهبة. تحليل دقة المنصة في التنبؤ موجود في «تحليل الاختبارات».</p>`;
  }

  // ---------- فصول موهبة وقائمة الدرجات ----------
  function classesView() {
    const P = (S.profiles || []).filter(p => Number(p.mawhiba?.score) >= 1000);
    const WS = (S.profiles || []).filter(p => inClass(p) && mwState(p) === 'awaitScore').sort((a, b) => (a.mawhiba.testDate).localeCompare(b.mawhiba.testDate));
    const WT = (S.profiles || []).filter(p => inClass(p) && mwState(p) === 'awaitTest').sort((a, b) => (a.mawhiba.testDate || '9999').localeCompare(b.mawhiba.testDate || '9999') || a.name.localeCompare(b.name, 'ar'));
    const whenTxt = m => { if (!m.testDate) return '<span class="badge b-draft">لم يُحدَّد موعد</span>'; const d = days(m.testDate);
      return d < 0 ? `<span class="muted">اختبر منذ ${-d === 1 ? 'يوم' : -d === 2 ? 'يومين' : -d + ' يومًا'}</span>` : `<span class="badge ${d <= 7 ? 'b-review' : 'b-ok'}">${d === 0 ? 'اليوم' : d === 1 ? 'غدًا' : 'بعد ' + d + ' يومًا'}</span>`; };
    const waitTable = (list, kind) => `<table class="mw-roster"><tr><th>#</th><th>الطالب</th><th>الفصل</th><th>موعد الاختبار</th><th>الحالة</th><th class="no-print"></th></tr>
      ${list.map((p, i) => { const m = p.mawhiba || {}; return `<tr><td>${i + 1}</td><td><a href="#" data-act="openStudent" data-id="${p.id}">${esc(p.name)}</a>${p.section ? ` <small class="muted">${esc(p.section)}</small>` : ''}</td><td>${esc(className(p))}</td>
        <td>${m.testDate ? esc(fmt(m.testDate)) + (m.testTime ? '<br><small>' + esc(fmtT(m.testTime)) + '</small>' : '') + (m.center ? '<br><small class="muted">📍 ' + esc(m.center) + '</small>' : '') : '<span class="muted">—</span>'}</td>
        <td>${whenTxt(m)}</td><td class="no-print"><button class="btn ghost sm" data-act="mtEdit" data-id="${p.id}">${kind === 'score' ? '➕ أدخل الدرجة' : '✏️'}</button></td></tr>`; }).join('')}</table>`;
    const B = bands(), mode = S.form.mwcMode || 'classes';
    const dist = list => B.map(b => ({ b, n: list.filter(p => bandOf(p.mawhiba.score) === b).length }));
    const avg = list => list.length ? Math.round(list.reduce((s, p) => s + Number(p.mawhiba.score), 0) / list.length) : '—';
    const top = P.slice().sort((a, b) => b.mawhiba.score - a.mawhiba.score);
    const roster = (list, withClass) => `<table class="mw-roster"><tr><th>#</th><th>الطالب</th>${withClass ? '<th>الفصل</th>' : ''}<th>الدرجة</th><th>التصنيف</th><th>نتيجة موهبة</th></tr>
      ${list.map((p, i) => `<tr><td>${i + 1}</td><td><a href="#" data-act="openStudent" data-id="${p.id}">${esc(p.name)}</a>${p.section ? ` <small class="muted">${esc(p.section)}</small>` : ''}</td>${withClass ? `<td>${esc((MW_CLASSES.find(c => c[0] === p.stage && c[1] === p.grade) || [, , '—'])[2])}</td>` : ''}
        <td><b class="mw-score">${p.mawhiba.score}</b></td><td>${bandTag(p.mawhiba.score)}</td><td>${p.mawhiba.outcome ? `<span class="badge ${OUTCOMES[p.mawhiba.outcome].cls}">${OUTCOMES[p.mawhiba.outcome].t}</span>` : '<span class="muted">—</span>'}</td></tr>`).join('')}</table>`;
    const legend = `<div class="mw-legend">${B.map(b => `<div style="--bc:${b.c}"><b>${b.min}${b === B[0] ? ' فأكثر' : ' – ' + (B[B.indexOf(b) - 1].min - 1)}</b><span>${esc(b.t)}</span><small>${esc(b.d || '')}</small></div>`).join('')}</div>`;
    return `<div class="row"><div><h1>فصول موهبة</h1><p class="sub">كل طالب أُدخلت درجته في مقياس موهبة يُضاف تلقائيًا إلى فصل صفّه، مع تصنيفه حسب درجته.</p></div><span class="sp"></span>
      <button class="btn ghost sm no-print" data-act="mwBands">⚙️ تعديل التصنيف</button><button class="btn ghost sm no-print" data-act="print">🖨️ طباعة</button></div>
    <div class="grid g4" style="margin-bottom:12px">
      <div class="kpi"><div class="v">${P.length}</div><div class="l">طالب لديه درجة في المقياس</div></div>
      <div class="kpi y"><div class="v">${avg(P)}</div><div class="l">متوسط الدرجات</div></div>
      <div class="kpi g"><div class="v">${top[0]?.mawhiba.score || '—'}</div><div class="l">أعلى درجة${top[0] ? ' — ' + esc(top[0].name.split(' ')[0]) : ''}</div></div>
      <div class="kpi b"><div class="v">${MW_CLASSES.filter(c => P.some(p => p.stage === c[0] && p.grade === c[1])).length}</div><div class="l">فصل فيه طلاب</div></div>
    </div>
    <div class="grid g2" style="margin-bottom:12px">
      <a href="#" class="mw-wait w1" data-act="mwcMode" data-v="awaitScore"><span>⏳</span><div><b>${WS.length}</b><small>اختبروا وبانتظار درجاتهم</small></div></a>
      <a href="#" class="mw-wait w2" data-act="mwcMode" data-v="awaitTest"><span>📅</span><div><b>${WT.length}</b><small>مسجّلون وبانتظار الاختبار${WT.filter(p => !p.mawhiba?.testDate).length ? ` · ${WT.filter(p => !p.mawhiba?.testDate).length} بدون موعد` : ''}</small></div></a>
    </div>
    ${legend}
    <div class="row no-print" style="gap:6px;margin:14px 0"><button class="chip ${mode === 'classes' ? 'on' : ''}" data-act="mwcMode" data-v="classes">🏫 الفصول</button><button class="chip ${mode === 'list' ? 'on' : ''}" data-act="mwcMode" data-v="list">📋 قائمة كل الدرجات</button><button class="chip ${mode === 'awaitScore' ? 'on' : ''}" data-act="mwcMode" data-v="awaitScore">⏳ بانتظار الدرجة (${WS.length})</button><button class="chip ${mode === 'awaitTest' ? 'on' : ''}" data-act="mwcMode" data-v="awaitTest">📅 بانتظار الاختبار (${WT.length})</button></div>
    ${mode === 'awaitScore' ? `<div class="card"><h3 style="margin-top:0">⏳ اختبروا وبانتظار درجاتهم</h3><p class="muted" style="margin-top:0;font-size:13px">مسجّلون في موهبة، ومرّ موعد اختبارهم (من نموذج التسجيل الذي عبّأه الطالب أو ولي الأمر أو المنسق)، ولم تُدخل درجتهم بعد. عند إدخال الدرجة ينتقل الطالب تلقائيًا إلى فصل صفّه.</p>${WS.length ? waitTable(WS, 'score') : '<div class="empty">لا يوجد طلاب بانتظار الدرجة.</div>'}</div>`
      : mode === 'awaitTest' ? `<div class="card"><h3 style="margin-top:0">📅 مسجّلون وبانتظار الاختبار</h3><p class="muted" style="margin-top:0;font-size:13px">عليهم علامة «مسجّل في موهبة» وليس لهم درجة، وموعد اختبارهم لم يأتِ بعد أو لم يُحدَّد. الموعد يُؤخذ من نموذج التسجيل الذي يعبّئه ولي الأمر أو الطالب.</p>${WT.length ? waitTable(WT, 'test') : '<div class="empty">لا يوجد طلاب بانتظار الاختبار.</div>'}</div>`
      : !P.length && !WS.length && !WT.length ? '<div class="card empty">لا توجد درجات بعد. تُضاف الدرجة من «متابعة موهبة» أو يدخلها الطالب وولي الأمر بعد ظهور النتيجة، فيظهر الطالب هنا تلقائيًا.</div>'
      : mode === 'list' ? `<div class="card">${roster(top, true)}</div>`
      : `<div class="mw-classes">${MW_CLASSES.map(([st, gr, name]) => {
        const L = P.filter(p => p.stage === st && p.grade === gr).sort((a, b) => b.mawhiba.score - a.mawhiba.score);
        const ws = WS.filter(p => p.stage === st && p.grade === gr), wt = WT.filter(p => p.stage === st && p.grade === gr);
        const pend = ws.length || wt.length ? `<div class="mw-pend">${ws.length ? `<div><b>⏳ بانتظار الدرجة (${ws.length}):</b> ${ws.map(p => `<a href="#" data-act="mtEdit" data-id="${p.id}">${esc(p.name.split(' ').slice(0, 2).join(' '))}</a>`).join('، ')}</div>` : ''}${wt.length ? `<div><b>📅 بانتظار الاختبار (${wt.length}):</b> ${wt.map(p => `<a href="#" data-act="mtEdit" data-id="${p.id}">${esc(p.name.split(' ').slice(0, 2).join(' '))}</a>`).join('، ')}</div>` : ''}</div>` : '';
        return `<div class="mw-class ${L.length || pend ? '' : 'empty'}">
          <div class="mw-chead"><div class="mw-door">🏫</div><div><h3>${name}</h3><small>${STAGES[st].name} — الصف ${gr}${st === 'primary' && gr === 'الثالث' ? ' · ترشيح داخلي' : ''}</small></div><span class="sp"></span><div class="mw-count"><b>${L.length}</b><small>طالب</small></div></div>
          ${L.length ? `<div class="mw-dist">${dist(L).filter(x => x.n).map(x => `<span style="--bc:${x.b.c};flex:${x.n}" title="${esc(x.b.t)}: ${x.n}">${x.n}</span>`).join('')}</div>
            <p class="muted" style="font-size:12.5px;margin:6px 0">المتوسط <b>${avg(L)}</b> · ${dist(L).filter(x => x.n).map(x => `${esc(x.b.t)} ${x.n}`).join(' · ')}</p>${roster(L)}` : '<p class="muted" style="margin:10px 0 0">لا يوجد طلاب بدرجات في هذا الصف بعد.</p>'}${pend}
        </div>`; }).join('')}</div>`}`;
  }

  function bandsModal() {
    const B = bands();
    h.modal(`<h2>⚙️ تصنيف الدرجات</h2><p class="muted" style="margin-top:0;font-size:13px">حدّد بداية كل فئة واسمها. الطالب يأخذ أعلى فئة بلغت درجته بدايتها. (درجات المقياس من 1000 إلى 2000، ودرجات التأهيل الرسمية تختلف حسب البرنامج والمستوى وتتغير كل عام.)</p>
      <form id="mwBandsForm">${B.map((b, i) => `<div class="grid g3" style="align-items:end"><div class="field"><label>من درجة</label><input type="number" name="min${i}" min="1000" max="2000" value="${b.min}" required></div>
        <div class="field"><label>اسم الفئة</label><input name="t${i}" value="${esc(b.t)}" required></div><div class="field"><label>الوصف</label><input name="d${i}" value="${esc(b.d || '')}"></div><input type="hidden" name="c${i}" value="${b.c}"></div>`).join('')}
      <div class="row"><button class="btn">حفظ</button><button type="button" class="btn ghost" data-act="mwBandsReset">استعادة الافتراضي</button><button type="button" class="btn ghost" data-act="closeModal">إلغاء</button></div></form>`);
  }
  async function saveBands(fd) {
    const B = bands().map((b, i) => ({ min: Number(fd.get('min' + i)), t: fd.get('t' + i).trim(), d: fd.get('d' + i).trim(), c: fd.get('c' + i) }));
    if (new Set(B.map(b => b.min)).size !== B.length) return h.toast('لا تكرّر بداية الفئة');
    S.settings = { ...S.settings, mwBands: B.sort((a, b) => b.min - a.min) }; await h.db.saveSettings(S.settings); h.closeModal(); h.render(); h.toast('تم حفظ التصنيف');
  }

  function editModal(id) {
    const p = (S.profiles || []).find(x => x.id === id); if (!p) return;
    h.modal(`<h2>✏️ موهبة — ${esc(p.name)}</h2>${card(p, 'coordinator').replace('id="mtForm"', 'id="mtFormC" data-id="' + p.id + '"').replace('class="card mt-card no-print"', 'class="mt-card"').replace('<details ', '<details open ')}`);
  }

  const actions = {
    mtFilter: el => { S.form.mtFilter = el.dataset.v; h.render(); },
    mtEdit: el => editModal(el.dataset.id),
    mwcMode: el => { S.form.mwcMode = el.dataset.v; h.render(); },
    mwBands: () => bandsModal(),
    mwBandsReset: async () => { S.settings = { ...S.settings, mwBands: null }; await h.db.saveSettings(S.settings); h.closeModal(); h.render(); h.toast('عاد التصنيف الافتراضي'); },
  };
  return { card, save, coordView, classesView, saveBands, bandOf, actions };
}
