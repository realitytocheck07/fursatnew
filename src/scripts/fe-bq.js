// fe-bq.js: Banquet only. Loaded lazily on the first touch of the form (see banquet.astro).
// 1) the ticket photo re-dresses to the chosen occasion  2) one quiet weekday line under the day strip.
const ARRIVE = 'cubic-bezier(0.16, 1, 0.3, 1)';
const CAP = 1.35; // never upscale a photo more than this (no blur ever: that occasion keeps the default hall photo)
const CSS = '.fe-ph{display:none}@media (min-width:1100px){.fe-tk.has-ph::after{content:none}' +
  '.fe-tk>.fe-ph{display:block;position:absolute;top:0;right:0;bottom:0;width:38%;border-radius:0 26px 26px 0;overflow:hidden;pointer-events:none;-webkit-mask-image:linear-gradient(90deg,transparent,#000 38%);mask-image:linear-gradient(90deg,transparent,#000 38%)}' +
  '.fe-sec .fe-card .fe-tk>.fe-ph{width:40%}.fe-ph>i{position:absolute;inset:0;background:center/cover no-repeat}}';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function bq(form) {
  const s = document.createElement('style'); s.textContent = CSS; document.head.appendChild(s);
  const card = form.closest('.fe-card'), wide = matchMedia('(min-width: 1100px)');
  const dflt = getComputedStyle(card).getPropertyValue('--fe-tk-photo').trim(); // url(...) of the default hall photo
  const imgs = new Map();
  const warm = (u) => { if (!u) return null; let i = imgs.get(u); if (!i) { i = new Image(); i.src = u; imgs.set(u, i); } return i; };

  /* ---- 1 · the hall re-dresses to the occasion ---- */
  let token = 0;
  const layer = (tk, bg) => {
    let box = tk.querySelector(':scope > .fe-ph');
    if (!box) { // first use: the default photo moves into a layer (same photo, same mask), the ::after steps aside
      box = document.createElement('i'); box.className = 'fe-ph'; box.setAttribute('aria-hidden', 'true');
      const base = document.createElement('i'); base.style.backgroundImage = dflt; box.appendChild(base);
      tk.appendChild(box); tk.classList.add('has-ph');
    }
    const n = document.createElement('i'); n.style.backgroundImage = bg; box.appendChild(n);
    return { box, n };
  };
  const show = (bg, kind) => {
    card.querySelectorAll('.fe-tk').forEach((tk) => {
      const { box, n } = layer(tk, bg);
      const sweep = () => { if (box.lastElementChild === n) [...box.children].forEach((c) => { if (c !== n) c.remove(); }); }; // the newest layer clears everything under it
      if (kind === 'instant') return sweep();
      const dress = kind === 'dress';
      const fade = n.animate({ opacity: [0, 1] }, { duration: dress ? 450 : 300, easing: dress ? ARRIVE : 'ease', fill: 'backwards' });
      if (dress) n.animate({ transform: ['scale(1.06)', 'scale(1)'] }, { duration: 700, easing: ARRIVE, fill: 'backwards' });
      fade.finished.then(sweep, () => {});
    });
  };
  const sharp = (img) => card.clientWidth * 0.4 * Math.max(devicePixelRatio || 1, 1) / img.naturalWidth <= CAP;
  const dressTo = async (u) => {
    if (!wide.matches) return; // the strip only exists from 1100 px up
    const my = ++token;
    if (!u) return show(dflt, 'plain'); // Skip: back to the default hall
    const img = warm(u), ready = img.decode().then(() => true, () => false);
    const r = await Promise.race([ready, sleep(400).then(() => 'late')]);
    if (my !== token || r === false) return;
    if (r === 'late' && !(await ready)) return;
    if (my !== token) return;
    if (!sharp(img)) return show(dflt, 'plain'); // would be soft: keep the default hall photo
    show('url(' + u + ')', r === true ? 'dress' : 'instant');
  };
  const tile = (e) => e.target.closest && e.target.closest('.fe-tile');
  const pre = (e) => { const t = tile(e); if (t && wide.matches) warm(t.querySelector('input').dataset.ph); };
  ['pointerover', 'focusin', 'pointerdown'].forEach((t) => form.addEventListener(t, pre, { passive: true }));
  const hot = form.querySelector('.fe-tile:hover input, .fe-tile input:focus'); if (hot && wide.matches) warm(hot.dataset.ph);
  form.addEventListener('change', (e) => { if (e.target.name === 'fe-occ') dressTo(e.target.dataset.ph); });
  form.addEventListener('click', (e) => { if (e.target.closest('[data-skip]')) dressTo(''); });
  const picked = form.querySelector('input[name="fe-occ"]:checked'); if (picked) dressTo(picked.dataset.ph); // a first tap that beat this lazy load

  /* ---- 2 · date note: "<Weekday> · Fursat is open until <close>" from site.json hours ---- */
  const note = form.querySelector('#fe-dn'), dateEl = form.querySelector('#eq-date');
  let hours = {}; try { hours = JSON.parse(note.dataset.hours || '{}'); } catch (e) {}
  const day = new Intl.DateTimeFormat('en-US', { weekday: 'long' });
  let cur = null, shown = '';
  const line = () => {
    if (!dateEl.value) return '';
    const d = day.format(new Date(dateEl.value + 'T00:00')), c = hours[d];
    return c ? d + ' · Fursat is open until ' + c : '';
  };
  const paint = () => {
    const t = line(); if (t === shown) return; shown = t;
    const old = cur, o = { duration: 200, easing: 'ease' };
    if (old) old.animate({ opacity: [1, 0] }, { ...o, fill: 'forwards' }).finished.then(() => old.remove(), () => {});
    cur = null;
    if (t) { const n = document.createElement('span'); n.textContent = t; note.appendChild(n); n.animate({ opacity: [0, 1] }, { ...o, fill: 'backwards' }); cur = n; }
  };
  let raf = 0; const sched = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(paint); };
  ['click', 'input', 'change'].forEach((t) => form.addEventListener(t, sched));
  paint();
}
