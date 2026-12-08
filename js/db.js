// ===================== طبقة البيانات =====================
// واجهة موحدة: الوضع التجريبي (التخزين المحلي في المتصفح) أو Firebase عند توفر الإعدادات.
import { FIREBASE_CONFIG } from './config.js';

const KEY = 'kashaf_db_v1';
const COLS = ['students', 'results', 'nominations'];
let mem = null;

function loadLocal() {
  if (mem) return mem;
  try { mem = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { mem = null; }
  if (!mem) mem = { students: {}, results: {}, nominations: {}, settings: {} };
  return mem;
}
function saveLocal() {
  try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch (e) { /* التخزين غير متاح: تبقى البيانات في الذاكرة */ }
}

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

const local = {
  mode: 'local',
  async list(col) { return Object.values(loadLocal()[col] || {}); },
  async put(col, obj) { if (!obj.id) obj.id = uid(); loadLocal()[col][obj.id] = obj; saveLocal(); return obj; },
  async putMany(col, arr) { const d = loadLocal(); arr.forEach(o => { if (!o.id) o.id = uid(); d[col][o.id] = o; }); saveLocal(); },
  async del(col, id) { delete loadLocal()[col][id]; saveLocal(); },
  async getSettings() { return loadLocal().settings || {}; },
  async saveSettings(s) { loadLocal().settings = s; saveLocal(); },
  async isEmpty() { return Object.keys(loadLocal().students).length === 0; },
  async clearAll() { mem = { students: {}, results: {}, nominations: {}, settings: loadLocal().settings || {} }; saveLocal(); },
  async exportAll() { return JSON.parse(JSON.stringify(loadLocal())); },
  async importAll(data) { mem = { students: {}, results: {}, nominations: {}, settings: {}, ...data }; saveLocal(); },
};

// محوّل Firebase (Firestore) — يُفعّل فقط إذا كانت الإعدادات موجودة
async function makeFirebase() {
  const v = '10.12.2';
  const { initializeApp } = await import(`https://www.gstatic.com/firebasejs/${v}/firebase-app.js`);
  const fs = await import(`https://www.gstatic.com/firebasejs/${v}/firebase-firestore.js`);
  const app = initializeApp(FIREBASE_CONFIG);
  const store = fs.getFirestore(app);
  return {
    mode: 'firebase', app,
    async list(col) { const s = await fs.getDocs(fs.collection(store, col)); return s.docs.map(d => ({ id: d.id, ...d.data() })); },
    async put(col, obj) { if (!obj.id) obj.id = uid(); await fs.setDoc(fs.doc(store, col, obj.id), obj); return obj; },
    async putMany(col, arr) {
      for (let i = 0; i < arr.length; i += 400) {
        const b = fs.writeBatch(store);
        arr.slice(i, i + 400).forEach(o => { if (!o.id) o.id = uid(); b.set(fs.doc(store, col, o.id), o); });
        await b.commit();
      }
    },
    async del(col, id) { await fs.deleteDoc(fs.doc(store, col, id)); },
    async getSettings() { const d = await fs.getDoc(fs.doc(store, 'settings', 'main')); return d.exists() ? d.data() : {}; },
    async saveSettings(s) { await fs.setDoc(fs.doc(store, 'settings', 'main'), s); },
    async isEmpty() { const s = await fs.getDocs(fs.query(fs.collection(store, 'students'), fs.limit(1))); return s.empty; },
    async clearAll() { for (const c of COLS) { const all = await this.list(c); for (const o of all) await this.del(c, o.id); } },
    async exportAll() { const out = { settings: await this.getSettings() }; for (const c of COLS) { out[c] = {}; (await this.list(c)).forEach(o => out[c][o.id] = o); } return out; },
    async importAll(data) { for (const c of COLS) await this.putMany(c, Object.values(data[c] || {})); if (data.settings) await this.saveSettings(data.settings); },
  };
}

export let db = local;
export async function initDB() {
  if (FIREBASE_CONFIG.apiKey && FIREBASE_CONFIG.projectId) {
    try { db = await makeFirebase(); } catch (e) { console.error('تعذر الاتصال بـ Firebase، سيتم استخدام الوضع التجريبي', e); db = local; }
  }
  return db;
}
