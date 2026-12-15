export const SEATS = 20; // مقاعد كل قاعة
// ===================== طبقة البيانات =====================
// واجهة موحدة للوضعين: التجريبي (تخزين محلي في المتصفح) وFirebase.
// نموذج Firebase:
//   students/{key}                  ← key سرّي عشوائي (20 حرفًا) لا يعرفه إلا الطاقم وصاحب البطاقة
//   students/{key}/results/{id}     ← نتائج الطالب
//   students/{key}/nominations/{id} ← ترشيحات المعلمين، وترشيح ولي الأمر بالمعرّف parent
//   logins/{sha256(code:pin)}       ← { key } للدخول برمز الطالب والرقم السري (قراءة مباشرة فقط، دون استعراض)
//   staff/{email}                   ← المعلمون المسموح لهم (يضيفهم المنسق)
//   settings/main                   ← مواعيد موهبة والإعلان
import { FIREBASE_CONFIG, COORDINATOR_EMAILS, DEMO_PASSWORDS, FB_VERSION, RECAPTCHA_SITE_KEY } from './config.js?v=45';

export const uid = (n = 12) => { const a = new Uint8Array(n); crypto.getRandomValues(a); return Array.from(a, b => 'abcdefghijkmnpqrstuvwxyz23456789'[b % 32]).join(''); };
export async function loginHash(code, pin) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${code.toUpperCase()}:${pin}:mishkat-mawhob`));
  return Array.from(new Uint8Array(buf), b => b.toString(16).padStart(2, '0')).join('');
}
const today = () => new Date().toISOString().slice(0, 10);

// ---------------- الوضع التجريبي ----------------
const KEY = 'kashaf_db_v3';
let mem = null;
const L = () => {
  if (mem) { mem.questions = mem.questions || {}; mem.programs = mem.programs || {}; mem.achievements = mem.achievements || {}; mem.challenges = mem.challenges || {}; mem.answers = mem.answers || {}; mem.qpublic = mem.qpublic || {}; mem.qpractice = mem.qpractice || {}; mem.sessions = mem.sessions || {}; mem.bookings = mem.bookings || {}; mem.compnoms = mem.compnoms || {}; return mem; }
  try { mem = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { mem = null; }
  mem = mem || { students: {}, results: {}, nominations: {}, staff: {}, settings: {} }; mem.questions = mem.questions || {}; mem.programs = mem.programs || {}; mem.achievements = mem.achievements || {}; mem.challenges = mem.challenges || {}; mem.answers = mem.answers || {}; mem.qpublic = mem.qpublic || {}; mem.qpractice = mem.qpractice || {}; mem.sessions = mem.sessions || {}; mem.bookings = mem.bookings || {}; mem.compnoms = mem.compnoms || {}; return mem;
};
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch (e) { /* يبقى في الذاكرة */ } };

const local = {
  mode: 'local',
  // الطاقم
  async staffLogin(role, { name, pass }) {
    if (role === 'coordinator' && pass === DEMO_PASSWORDS.coordinator) return { role, name: 'منسق الموهوبين' };
    if (role === 'teacher' && pass === DEMO_PASSWORDS.teacher && name) return { role, name, canReview: true };
    return null;
  },
  async restoreStaff(s) { return s; },
  async signOut() {},
  // الطالب وولي الأمر
  async studentLogin(code, pin) { const s = Object.values(L().students).find(x => x.code === code.toUpperCase() && String(x.pin) === pin); return s ? s.id : null; },
  async loadStudent(key) {
    const d = L(); if (!d.students[key]) return null;
    return { student: d.students[key], results: Object.values(d.results).filter(r => r.studentId === key), nominations: Object.values(d.nominations).filter(n => n.studentId === key), achievements: Object.values(d.achievements).filter(a => a.studentId === key), comps: Object.values(d.compnoms).filter(c => c.studentId === key), answers: Object.values(d.answers).filter(a => a.studentKey === key) };
  },
  // قراءة شاملة للطاقم
  async loadAll() { const d = L(); return { students: Object.values(d.students), results: Object.values(d.results), nominations: Object.values(d.nominations) }; },
  async putStudents(arr) { arr.forEach(s => { if (!s.id) s.id = uid(20); L().students[s.id] = s; }); save(); },
  async updateStudentFields(id, fields) { Object.assign(L().students[id], fields); save(); },
  async deleteStudent(s) {
    const d = L(); delete d.students[s.id];
    Object.values(d.results).filter(r => r.studentId === s.id).forEach(r => delete d.results[r.id]);
    Object.values(d.nominations).filter(n => n.studentId === s.id).forEach(n => delete d.nominations[n.id]);
    save();
  },
  async addResult(r) { r.id = r.id || uid(); L().results[r.id] = r; save(); },
  async deleteResults(studentId) { const d = L(); Object.values(d.results).filter(r => r.studentId === studentId).forEach(r => delete d.results[r.id]); save(); },
  async putNomination(n) { n.id = n.id || uid(); L().nominations[n.id] = n; save(); },
  async deleteNomination(n) { delete L().nominations[n.id]; save(); },
  async saveReports(map) { Object.entries(map).forEach(([id, rep]) => { if (L().students[id]) L().students[id].report = rep; }); save(); },
  async updateMany(map) { Object.entries(map).forEach(([id, f]) => { if (L().students[id]) Object.assign(L().students[id], f); }); save(); },
  async listPrograms() { return Object.values(L().programs); },
  async putProgram(p) { p.id = p.id || uid(); L().programs[p.id] = p; save(); },
  async deleteProgram(id) { delete L().programs[id]; save(); },
  async listAchievements() { return Object.values(L().achievements); },
  async putAchievement(a) { a.id = a.id || uid(); L().achievements[a.id] = a; save(); },
  async deleteAchievement(a) { delete L().achievements[a.id]; save(); },
  async listChallenges() { return Object.values(L().challenges); },
  async putChallenge(c) { c.id = c.id || uid(); L().challenges[c.id] = c; save(); },
  async deleteChallenge(id) { delete L().challenges[id]; Object.values(L().answers).filter(a => a.challengeId === id).forEach(a => delete L().answers[a.id]); save(); },
  async listAnswers() { return Object.values(L().answers); },
  async putAnswer(a) { a.id = a.challengeId + '_' + a.studentKey; L().answers[a.id] = a; save(); },
  async getAnswer(cid, key) { return L().answers[cid + '_' + key] || null; },
  // نسخ الطلاب من البنك: qpublic بلا إجابات (للاختبار)، وqpractice بالإجابات والشرح (للتدريب)
  async listPub(kind) { return Object.values(L()[kind]); },
  async getBundle(id) { return (L().qbundle || {})[id] || null; },
  async putBundle(id, data) { L().qbundle = L().qbundle || {}; L().qbundle[id] = data; save(); },
  async syncPub(ops) { ops.forEach(([kind, id, data]) => { if (data === null) delete L()[kind][id]; else L()[kind][id] = data; }); save(); },
  async updateResult(r, fields) { Object.assign(L().results[r.id], fields); save(); },
  // جلسات الاختبار المدرسي وحجوزاتها
  async listSessions() { return Object.values(L().sessions); },
  async putSession(x) { x.id = x.id || uid(); L().sessions[x.id] = { ...(L().sessions[x.id] || {}), ...x }; save(); },
  async deleteSession(id) { delete L().sessions[id]; Object.keys(L().bookings).filter(k => k.startsWith(id + '_')).forEach(k => delete L().bookings[k]); save(); },
  async listBookings(sid) { return Object.values(L().bookings).filter(b => b.sessionId === sid); },
  async getBooking(sid, key) { return L().bookings[sid + '_' + key] || null; },
  async book(sid, b) {
    const ses = L().sessions[sid];
    if (!ses || !ses.bookingOpen) throw new Error('closed');
    if (L().bookings[sid + '_' + b.studentKey]) return L().bookings[sid + '_' + b.studentKey];
    const seat = (ses.booked || 0) + 1;
    if (seat > ses.maxHalls * SEATS) throw new Error('full');
    const hall = Math.floor((seat - 1) / SEATS) + 1;
    const rec = { ...b, sessionId: sid, seat, hall, seatNo: seat - (hall - 1) * SEATS, at: new Date().toISOString() };
    ses.booked = seat; L().bookings[sid + '_' + b.studentKey] = rec; save(); return rec;
  },
  async deleteBooking(sid, key) { delete L().bookings[sid + '_' + key]; save(); },
  // ترشيحات المسابقات: مستند لكل (طالب × مسابقة) داخل مسار الطالب
  async listCompNoms() { return Object.values(L().compnoms); },
  async putCompNom(c) { c.id = c.compId; L().compnoms[c.studentId + '_' + c.compId] = { ...(L().compnoms[c.studentId + '_' + c.compId] || {}), ...c }; save(); },
  async deleteCompNom(c) { delete L().compnoms[c.studentId + '_' + c.compId]; save(); },
  async getSetting(id) { return (L().settingsX || {})[id] || null; },
  async putSetting(id, data) { L().settingsX = L().settingsX || {}; L().settingsX[id] = data; save(); },
  // الإعدادات والمعلمون
  async getSettings() { return L().settings || {}; },
  async saveSettings(s) { L().settings = s; save(); },
  async listStaff() { return Object.values(L().staff); },
  async addStaff(email, name) { L().staff[email] = { email, name }; save(); },
  async removeStaff(email) { delete L().staff[email]; save(); },
  async setStaffReview(email, v) { if (L().staff[email]) L().staff[email].canReview = v; save(); },
  // بنك الأسئلة
  async listQuestions(all) { const q = Object.values(L().questions); return all ? q : q.filter(x => x.status === 'active'); },
  async putQuestion(q) { q.id = q.id || uid(); L().questions[q.id] = q; save(); },
  async putQuestions(arr) { arr.forEach(q => { L().questions[q.id] = q; }); save(); },
  async deleteQuestion(id) { delete L().questions[id]; save(); },
  async clearAll() { const s = L().settings; mem = { students: {}, results: {}, nominations: {}, staff: L().staff, settings: s }; save(); },
};

// ---------------- Firebase ----------------
async function makeFirebase() {
  const v = FB_VERSION, base = `https://www.gstatic.com/firebasejs/${v}`;
  const { initializeApp } = await import(`${base}/firebase-app.js`);
  const F = await import(`${base}/firebase-firestore.js`);
  const A = await import(`${base}/firebase-auth.js`);
  const app = initializeApp(FIREBASE_CONFIG);
  // App Check (reCAPTCHA Enterprise): يحمي المساعد الذكي من الاستخدام خارج موقعنا
  try {
    const AC = await import(`${base}/firebase-app-check.js`);
    AC.initializeAppCheck(app, { provider: new AC.ReCaptchaEnterpriseProvider(RECAPTCHA_SITE_KEY), isTokenAutoRefreshEnabled: true });
  } catch (e) { console.warn('App Check', e); }
  const fs = F.getFirestore(app), auth = A.getAuth(app);
  await new Promise(res => { const u = A.onAuthStateChanged(auth, () => { u(); res(); }); });
  const doc = (...p) => F.doc(fs, ...p);
  // تنبيه عند تجاوز حد الاستخدام اليومي في الخطة المجانية
  const flag = e => { if (e?.code === 'resource-exhausted' || /quota/i.test(e?.message || '')) window.dispatchEvent(new Event('kashaf-quota')); };
  const all = async q => { try { return (await F.getDocs(q)).docs.map(d => ({ ...d.data(), id: d.id })); } catch (e) { flag(e); throw e; } };
  const emailOf = () => (auth.currentUser?.email || '').toLowerCase();

  async function roleOf() {
    const em = emailOf(); if (!em) return null;
    if (COORDINATOR_EMAILS.map(e => e.toLowerCase()).includes(em)) return { role: 'coordinator', name: auth.currentUser.displayName || 'منسق الموهوبين', email: em };
    const s = await F.getDoc(doc('staff', em)).catch(() => null);
    if (s && s.exists()) return { role: 'teacher', name: s.data().name || auth.currentUser.displayName || em, email: em, canReview: s.data().canReview === true };
    return null;
  }

  async function batchWrite(ops) { // ops: [[ref, data|null]]
    for (let i = 0; i < ops.length; i += 450) {
      const b = F.writeBatch(fs);
      ops.slice(i, i + 450).forEach(([ref, data]) => data === null ? b.delete(ref) : b.set(ref, data));
      await b.commit();
    }
  }

  return {
    mode: 'firebase', app, fbBase: base,
    async staffLogin(role) {
      await A.signInWithPopup(auth, new A.GoogleAuthProvider());
      const r = await roleOf();
      if (!r) { await A.signOut(auth); throw new Error('هذا الحساب غير مسجّل في المنصة. اطلب من منسق الموهوبين إضافة بريدك.'); }
      if (role === 'coordinator' && r.role !== 'coordinator') { await A.signOut(auth); throw new Error('هذا الحساب ليس حساب المنسق.'); }
      return r;
    },
    async restoreStaff() { return roleOf(); },
    async signOut() { await A.signOut(auth); },

    async studentLogin(code, pin) {
      const d = await F.getDoc(doc('logins', await loginHash(code, pin)));
      return d.exists() ? d.data().key : null;
    },
    async loadStudent(key) {
      const s = await F.getDoc(doc('students', key));
      if (!s.exists()) return null;
      const [results, nominations, achievements, comps] = await Promise.all([all(F.collection(fs, 'students', key, 'results')), all(F.collection(fs, 'students', key, 'nominations')), all(F.collection(fs, 'students', key, 'achievements')).catch(() => []), all(F.collection(fs, 'students', key, 'comps')).catch(() => [])]);
      return { student: { ...s.data(), id: key }, results, nominations, achievements, comps };
    },

    async loadAll() {
      const [students, results, nominations] = await Promise.all([all(F.collection(fs, 'students')), all(F.collectionGroup(fs, 'results')), all(F.collectionGroup(fs, 'nominations'))]);
      return { students, results, nominations };
    },
    async putStudents(arr) {
      const ops = [];
      for (const s of arr) {
        if (!s.id) s.id = uid(20);
        const h = await loginHash(s.code, s.pin);
        if (s.loginId && s.loginId !== h) ops.push([doc('logins', s.loginId), null]);
        s.loginId = h;
        ops.push([doc('students', s.id), s], [doc('logins', h), { key: s.id }]);
      }
      await batchWrite(ops);
    },
    async updateStudentFields(id, fields) { await F.updateDoc(doc('students', id), fields); },
    async deleteStudent(s) {
      const [rs, ns] = await Promise.all([all(F.collection(fs, 'students', s.id, 'results')), all(F.collection(fs, 'students', s.id, 'nominations'))]);
      await batchWrite([...rs.map(r => [doc('students', s.id, 'results', r.id), null]), ...ns.map(n => [doc('students', s.id, 'nominations', n.id), null]),
        ...(s.loginId ? [[doc('logins', s.loginId), null]] : []), [doc('students', s.id), null]]);
    },
    async addResult(r) { r.id = r.id || uid(); await F.setDoc(doc('students', r.studentId, 'results', r.id), r); },
    async deleteResults(studentId) { const rs = await all(F.collection(fs, 'students', studentId, 'results')); await batchWrite(rs.map(r => [doc('students', studentId, 'results', r.id), null])); },
    async putNomination(n) { n.id = n.id || uid(); await F.setDoc(doc('students', n.studentId, 'nominations', n.id), n); },
    async deleteNomination(n) { await F.deleteDoc(doc('students', n.studentId, 'nominations', n.id)); },
    async saveReports(map) {
      const e = Object.entries(map);
      for (let i = 0; i < e.length; i += 450) { const b = F.writeBatch(fs); e.slice(i, i + 450).forEach(([id, rep]) => b.update(doc('students', id), { report: rep })); await b.commit(); }
    },

    async getSettings() { const d = await F.getDoc(doc('settings', 'main')).catch(e => { flag(e); return null; }); return d && d.exists() ? d.data() : {}; },
    async saveSettings(s) { await F.setDoc(doc('settings', 'main'), s); },
    async listStaff() { return all(F.collection(fs, 'staff')); },
    async updateMany(map) {
      const e = Object.entries(map);
      for (let i = 0; i < e.length; i += 450) { const b = F.writeBatch(fs); e.slice(i, i + 450).forEach(([id, f]) => b.update(doc('students', id), JSON.parse(JSON.stringify(f)))); await b.commit(); }
    },
    async listPrograms() { return all(F.collection(fs, 'programs')); },
    async putProgram(p) { p.id = p.id || uid(); await F.setDoc(doc('programs', p.id), JSON.parse(JSON.stringify(p))); },
    async deleteProgram(id) { await F.deleteDoc(doc('programs', id)); },
    async listAchievements() { return all(F.collectionGroup(fs, 'achievements')); },
    async putAchievement(a) { a.id = a.id || uid(); await F.setDoc(doc('students', a.studentId, 'achievements', a.id), JSON.parse(JSON.stringify(a))); },
    async deleteAchievement(a) { await F.deleteDoc(doc('students', a.studentId, 'achievements', a.id)); },
    async listChallenges() { return all(F.collection(fs, 'challenges')); },
    async putChallenge(c) { c.id = c.id || uid(); await F.setDoc(doc('challenges', c.id), JSON.parse(JSON.stringify(c))); },
    async deleteChallenge(id) { const an = await all(F.collection(fs, 'challenges', id, 'answers')).catch(() => []); await batchWrite([...an.map(a => [doc('challenges', id, 'answers', a.id), null]), [doc('challenges', id), null]]); },
    async listAnswers() { return all(F.collectionGroup(fs, 'answers')); },
    async listPub(kind) { return all(F.collection(fs, kind)); },
    // حزمة أسئلة كل مستوى في مستند واحد: قراءة واحدة بدل مئات القراءات
    async getBundle(id) { try { const d = await F.getDoc(doc('qbundle', id)); return d.exists() ? d.data() : null; } catch (e) { flag(e); throw e; } },
    async putBundle(id, data) { await F.setDoc(doc('qbundle', id), JSON.parse(JSON.stringify(data))); },
    async syncPub(ops) { await batchWrite(ops.map(([kind, id, data]) => [doc(kind, id), data === null ? null : JSON.parse(JSON.stringify(data))])); },
    async listSessions() { return all(F.collection(fs, 'sessions')); },
    async putSession(x) { x.id = x.id || uid(); await F.setDoc(doc('sessions', x.id), JSON.parse(JSON.stringify(x)), { merge: true }); },
    async deleteSession(id) { const bs = await all(F.collection(fs, 'sessions', id, 'bookings')).catch(() => []); await batchWrite([...bs.map(b => [doc('sessions', id, 'bookings', b.id), null]), [doc('sessions', id), null]]); },
    async listBookings(sid) { return all(F.collection(fs, 'sessions', sid, 'bookings')); },
    async getBooking(sid, key) { const d = await F.getDoc(doc('sessions', sid, 'bookings', key)); return d.exists() ? { ...d.data(), id: d.id } : null; },
    // الحجز في معاملة واحدة: يُقرأ عدد المحجوز ويُمنح الطالب المقعد التالي، فلا يحصل طالبان على المقعد نفسه
    async book(sid, b) {
      return F.runTransaction(fs, async tx => {
        const sref = doc('sessions', sid), bref = doc('sessions', sid, 'bookings', b.studentKey);
        const [ss, bs] = [await tx.get(sref), await tx.get(bref)];
        if (bs.exists()) return { ...bs.data(), id: bs.id };
        if (!ss.exists() || !ss.data().bookingOpen) throw new Error('closed');
        const seat = (ss.data().booked || 0) + 1;
        if (seat > ss.data().maxHalls * SEATS) throw new Error('full');
        const hall = Math.floor((seat - 1) / SEATS) + 1;
        const rec = { ...b, sessionId: sid, seat, hall, seatNo: seat - (hall - 1) * SEATS, at: new Date().toISOString() };
        tx.set(bref, rec); tx.update(sref, { booked: seat });
        return rec;
      });
    },
    async listCompNoms() { return all(F.collectionGroup(fs, 'comps')); },
    async putCompNom(c) { await F.setDoc(doc('students', c.studentId, 'comps', c.compId), JSON.parse(JSON.stringify({ ...c, id: c.compId })), { merge: true }); },
    async deleteCompNom(c) { await F.deleteDoc(doc('students', c.studentId, 'comps', c.compId)); },
    async deleteBooking(sid, key) { await F.deleteDoc(doc('sessions', sid, 'bookings', key)); },
    async updateResult(r, fields) { await F.updateDoc(doc('students', r.studentId, 'results', r.id), JSON.parse(JSON.stringify(fields))); },
    async getSetting(id) { const d = await F.getDoc(doc('settings', id)).catch(() => null); return d && d.exists() ? d.data() : null; },
    async putSetting(id, data) { await F.setDoc(doc('settings', id), JSON.parse(JSON.stringify(data))); },
    async getAnswer(cid, key) { const d = await F.getDoc(doc('challenges', cid, 'answers', key)); return d.exists() ? { ...d.data(), id: d.id } : null; },
    async putAnswer(a) { a.id = a.studentKey; await F.setDoc(doc('challenges', a.challengeId, 'answers', a.studentKey), JSON.parse(JSON.stringify(a))); },
    async addStaff(email, name) { await F.setDoc(doc('staff', email.toLowerCase()), { email: email.toLowerCase(), name, added: today() }); },
    async removeStaff(email) { await F.deleteDoc(doc('staff', email)); },
    async setStaffReview(email, v) { await F.updateDoc(doc('staff', email), { canReview: v }); },
    async listQuestions(allQ) {
      const col = F.collection(fs, 'questions');
      return all(allQ ? col : F.query(col, F.where('status', '==', 'active')));
    },
    async putQuestion(q) { q.id = q.id || uid(); await F.setDoc(doc('questions', q.id), JSON.parse(JSON.stringify(q))); },
    async putQuestions(arr) { await batchWrite(arr.map(q => [doc('questions', q.id), JSON.parse(JSON.stringify(q))])); },
    async deleteQuestion(id) { await F.deleteDoc(doc('questions', id)); },
    async clearAll() { const { students } = await this.loadAll(); for (const s of students) await this.deleteStudent(s); },
  };
}

export let db = local;
export async function initDB() {
  if (FIREBASE_CONFIG.apiKey && FIREBASE_CONFIG.projectId) {
    try { db = await makeFirebase(); } catch (e) { console.error('تعذر الاتصال بـ Firebase', e); db = local; db.failed = true; }
  }
  return db;
}
