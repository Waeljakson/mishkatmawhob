// موعد تجدد الحد اليومي المجاني في Firebase: منتصف الليل بتوقيت المحيط الهادئ، معروضًا بتوقيت السعودية
export const isQuota = e => e?.code === 'resource-exhausted' || /quota|resource.exhausted/i.test(e?.message || '');
export function quotaReset() {
  const now = new Date();
  const la = new Date(now.toLocaleString('en-US', { timeZone: 'America/Los_Angeles' }));
  const diff = now.getTime() - la.getTime();
  const next = new Date(la); next.setHours(24, 0, 0, 0);
  return new Date(next.getTime() + diff);
}
export function quotaWhen() {
  const t = quotaReset(), tz = 'Asia/Riyadh';
  const day = d => d.toLocaleDateString('en-CA', { timeZone: tz });
  const tomorrow = new Date(Date.now() + 864e5);
  const dname = t.toLocaleDateString('ar-SA-u-nu-latn', { timeZone: tz, weekday: 'long' });
  const rel = day(t) === day(new Date()) ? 'اليوم' : day(t) === day(tomorrow) ? 'غدًا' : '';
  const time = t.toLocaleTimeString('ar-SA-u-nu-latn', { timeZone: tz, hour: 'numeric', minute: '2-digit' });
  return `${rel} ${dname} الساعة ${time}`.trim();
}
