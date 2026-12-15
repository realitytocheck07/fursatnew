// enquiry-card.js: lazy, loaded only when a Catering / Banquet done screen opens.
// A 1080x1920 PNG ("ENQUIRY SENT") and an all-day .ics. NO name, phone or email goes into either file.
const PHOTO = { catering: '/assets/dishes/new/chicken-tikka-angara.webp', banquet: '/assets/venue/banquet/banquet-hall-04.webp' };
const GOLD = '#c99a43', GOLD_L = '#e6c27a', CREAM = '#f8eee2', GREEN = '#2a5019';
const loadImg = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
const pad = (n) => (n < 10 ? '0' : '') + n;
/* "2026-11-28" -> "Sat 28 Nov" (the year is added only when it is not the current one) */
const dayText = (iso) => {
  const d = new Date(iso + 'T12:00:00Z');
  const s = d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).replace(',', '');
  return d.getUTCFullYear() === new Date().getFullYear() ? s : s + ' ' + d.getUTCFullYear();
};
const guestsText = (g) => g + (Number(g) === 1 ? ' guest' : ' guests');

export async function card(info) {
  try { await Promise.all([document.fonts.load('700 80px "Playfair Display"'), document.fonts.load('500 44px Poppins'), document.fonts.load('600 40px Poppins')]); } catch (e) {}
  const [ph, logo] = await Promise.all([loadImg(PHOTO[info.kind] || PHOTO.catering), loadImg('/assets/c86f49db5a.webp')]);
  const W = 1080, H = 1920, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const c = cv.getContext('2d');
  const k = Math.max(W / ph.width, H / ph.height);
  c.drawImage(ph, (W - ph.width * k) / 2, (H - ph.height * k) / 2, ph.width * k, ph.height * k);
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, 'rgba(5,12,0,.5)'); g.addColorStop(.3, 'rgba(5,12,0,.05)'); g.addColorStop(.55, 'rgba(5,12,0,.3)'); g.addColorStop(1, 'rgba(5,12,0,.94)');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  /* cream plate with the logo so the wordmark reads */
  const pw = 440, ph2 = 340, px = (W - pw) / 2, py = 150;
  c.beginPath(); c.roundRect(px, py, pw, ph2, 36); c.fillStyle = CREAM; c.fill(); c.lineWidth = 5; c.strokeStyle = GOLD; c.stroke();
  const lk = Math.min((pw - 70) / logo.width, (ph2 - 60) / logo.height);
  c.drawImage(logo, px + (pw - logo.width * lk) / 2, py + (ph2 - logo.height * lk) / 2, logo.width * lk, logo.height * lk);
  c.textAlign = 'center'; c.textBaseline = 'alphabetic';
  /* ENQUIRY SENT pill */
  const lab = 'ENQUIRY SENT'; c.font = '600 44px Poppins, system-ui, sans-serif'; if ('letterSpacing' in c) c.letterSpacing = '8px';
  const lw = c.measureText(lab).width + 96, lx = (W - lw) / 2, ly = 1290;
  c.beginPath(); c.roundRect(lx, ly, lw, 96, 48); c.fillStyle = GREEN; c.fill(); c.lineWidth = 4; c.strokeStyle = GOLD; c.stroke();
  c.fillStyle = CREAM; c.fillText(lab, W / 2 + 4, ly + 63);
  if ('letterSpacing' in c) c.letterSpacing = '0px';
  /* cuisine or occasion, wrapped to at most two lines */
  let y = 1520;
  if (info.what) {
    let fs = 84, lines;
    const wrap = () => { const w = info.what.split(/\s+/), out = ['']; w.forEach((x) => { const t = (out[out.length - 1] + ' ' + x).trim(); if (c.measureText(t).width > 920 && out[out.length - 1]) out.push(x); else out[out.length - 1] = t; }); return out; };
    do { c.font = '700 ' + fs + 'px "Playfair Display", Georgia, serif'; lines = wrap(); fs -= 4; } while (lines.length > 2 && fs > 52);
    c.fillStyle = '#fff2d4'; c.shadowColor = 'rgba(0,0,0,.55)'; c.shadowBlur = 24;
    lines.forEach((t, i) => c.fillText(t, W / 2, y + i * (fs + 4 + 16))); c.shadowBlur = 0;
    y += (lines.length - 1) * (fs + 20) + 90;
  }
  c.fillStyle = GOLD; c.fillRect(W / 2 - 70, y - 40, 140, 4);
  c.font = '500 52px Poppins, system-ui, sans-serif'; c.fillStyle = GOLD_L;
  c.fillText(dayText(info.date) + '  ·  ' + guestsText(info.guests), W / 2, y + 40);
  return await new Promise((ok) => cv.toBlob(ok, 'image/png'));
}

/* all-day event on the chosen date; nothing is promised */
export function ics(info) {
  const [y, m, d] = info.date.split('-').map(Number);
  const nx = new Date(Date.UTC(y, m - 1, d + 1));
  const ymd = (a, b, e) => a + pad(b) + pad(e);
  const now = new Date();
  const stamp = ymd(now.getUTCFullYear(), now.getUTCMonth() + 1, now.getUTCDate()) + 'T' + pad(now.getUTCHours()) + pad(now.getUTCMinutes()) + pad(now.getUTCSeconds()) + 'Z';
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Fursat Kitchen | Bar//Enquiry//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'BEGIN:VEVENT',
    'UID:fursat-enquiry-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8) + '@fursatind.in', 'DTSTAMP:' + stamp,
    'DTSTART;VALUE=DATE:' + ymd(y, m, d), 'DTEND;VALUE=DATE:' + ymd(nx.getUTCFullYear(), nx.getUTCMonth() + 1, nx.getUTCDate()),
    'SUMMARY:Fursat ' + info.kind + ' enquiry', 'DESCRIPTION:Not confirmed until Fursat replies on WhatsApp.', 'END:VEVENT', 'END:VCALENDAR'];
  return new Blob([lines.join('\r\n') + '\r\n'], { type: 'text/calendar;charset=utf-8' });
}

export function save(blob, name) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
