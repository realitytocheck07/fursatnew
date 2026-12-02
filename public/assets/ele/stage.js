// Play stage: loaded only when the guest taps Play. Mario-style hops, an occasional "Catch me", funny pose swaps.
// Transform / opacity only; ONE requestAnimationFrame loop that stops when the elephant rests, the tab hides or the stage is off screen.
// Everything (listeners, timers, loop, audio, DOM, stylesheet) is torn down on close.
const B = '/assets/ele/';
const P = { idle: [140, 150, 'idle-240', 'idle-480'], reach: [140, 146, 'reach-200', 'reach-400'], eat: [190, 109, 'eat-200', 'eat-400'], sip: [140, 146, 'sip-200', 'sip-400'], win: [130, 160, 'win-200', 'win-400'] };
const FUN = ['reach', 'eat', 'sip', 'win'];
const done = {};
const warm = (n) => done[n] || (done[n] = new Promise((r) => { const i = new Image(); i.onload = i.onerror = r; i.srcset = `${B}${P[n][2]}.webp 1x, ${B}${P[n][3]}.webp 2x`; i.src = `${B}${P[n][2]}.webp`; }));
const rnd = (a, b) => a + Math.random() * (b - a);

export function open(opts) {
  const { au, back, done } = opts, ac = new AbortController(), sg = { signal: ac.signal };
  const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = B + 'stage.css'; document.head.appendChild(css);
  const root = document.createElement('div'); root.className = 'fkst'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', 'Play with Fursat');
  root.innerHTML = '<div class="fkst-top"><button type="button" class="fkst-x">Close</button><span class="fkst-n" aria-live="polite"></span></div>' +
    '<div class="fkst-w"><div class="fkst-g"></div><div class="fkst-e"><button type="button" class="fkst-ele" aria-label="Fursat the elephant. Tap to make him hop"><img alt="" draggable="false"></button><span class="fkst-say" aria-hidden="true"></span></div></div>';
  document.body.appendChild(root);
  const $ = (s) => root.querySelector(s), world = $('.fkst-w'), ele = $('.fkst-ele'), img = $('img'), say = $('.fkst-say'), cnt = $('.fkst-n'), xb = $('.fkst-x'), stack = $('.fkst-e');
  const sparks = []; for (let k = 0; k < 6; k++) { const s = document.createElement('i'); s.className = 'fkst-s'; stack.appendChild(s); sparks.push(s); }
  requestAnimationFrame(() => root.classList.add('on'));

  let pose = '', x = 0, y = 0, vy = 0, vx = 0, sx = 1, sy = 1, raf = 0, last = 0, caught = 0, chase = 0, closed = false, vis = true, T = {};
  const R = () => Math.max(60, world.clientWidth / 2 - 90), later = (k, f, ms) => { clearTimeout(T[k]); T[k] = setTimeout(f, ms); };
  const draw = () => { ele.style.transform = `translate3d(${x}px,${-y}px,0) scale(${sx},${sy})`; say.style.transform = `translate3d(${x}px,${-y}px,0)`; };
  const setPose = (n) => { if (n === pose) return; const q = P[n]; pose = n; warm(n).then(() => { if (closed || pose !== n) return; img.srcset = `${B}${q[2]}.webp 1x, ${B}${q[3]}.webp 2x`; img.src = `${B}${q[2]}.webp`; img.width = q[0]; img.height = q[1]; }); };
  const talk = (t, ms) => { say.textContent = t; say.classList.add('on'); later('say', () => say.classList.remove('on'), ms); };
  const spark = () => sparks.forEach((s, k) => s.animate([{ opacity: 1, transform: 'translate(0,-60px) scale(.4)' }, { opacity: 0, transform: `translate(${(k - 2.5) * 26}px,-${110 + (k % 3) * 22}px) scale(1.2) rotate(90deg)` }], { duration: 700, delay: k * 25, easing: 'cubic-bezier(.19,1,.22,1)' }));

  // ---- the one loop: gravity, a hop, a squash on landing; it stops the moment the elephant rests ----
  const tick = (t) => {
    raf = 0; if (closed || !vis) return;
    const dt = Math.min(.034, (t - last) / 1000 || .016); last = t;
    vy -= 2300 * dt; y += vy * dt; x += vx * dt; const r = R(); if (x > r) { x = r; vx = -Math.abs(vx); } else if (x < -r) { x = -r; vx = Math.abs(vx); }
    if (y > 4) { const s = Math.min(1, Math.abs(vy) / 900); sx = 1 - .05 * s; sy = 1 + .08 * s; }
    if (y <= 0 && vy < 0) { y = 0; vy = 0; vx = 0; sx = 1.08; sy = .9; draw(); settle(); return; }
    draw(); raf = requestAnimationFrame(tick);
  };
  const go = () => { if (!raf && !closed && vis) { last = performance.now(); raf = requestAnimationFrame(tick); } };
  const settle = () => { later('s', () => { if (!raf && !closed) { sx = sy = 1; draw(); } }, 110); if (chase > 0) { chase--; later('h', () => hop(rnd(-1, 1) * R() * .9 > x ? 1 : -1, 1.25), 110); } else later('h', () => { if (caught >= 0) hop(Math.random() < .5 ? -1 : 1, 1); }, rnd(1100, 2300)); };
  const hop = (dir, k) => { if (closed || !vis) return; vy = 760 * (k || 1); vx = dir * rnd(50, 110) * (k || 1); go(); };

  // ---- funny pose swaps, and an occasional "Catch me" ----
  const funny = () => { if (closed) return; setPose(FUN[Math.floor(Math.random() * FUN.length)]); later('p', () => { setPose('idle'); later('f', funny, rnd(3500, 6000)); }, rnd(1600, 2400)); };
  let ct = null;
  const catchMe = () => {
    if (closed) return; ct = { on: 1 }; chase = 3; talk('Catch me!', 4500); setPose('reach'); hop(x > 0 ? -1 : 1, 1.3);
    later('c', () => { if (ct && ct.on) { ct = null; setPose('idle'); } later('m', catchMe, rnd(8000, 13000)); }, 5200);
  };
  const tap = () => {
    if (ct && ct.on) { ct = null; chase = 0; caught++; cnt.textContent = 'Caught: ' + caught; setPose('win'); talk('You got me!', 1400); spark(); later('p', () => setPose('idle'), 1600); later('m', catchMe, rnd(8000, 13000)); }
    else if (y === 0) { hop(x > 0 ? -1 : 1, 1.05); if (Math.random() < .5) { setPose('win'); later('p', () => setPose('idle'), 900); } }
  };
  ele.addEventListener('click', tap, sg);
  world.addEventListener('pointerdown', (e) => { if (!ele.contains(e.target) && y === 0) hop(Math.random() < .5 ? -1 : 1, .95); }, sg);

  // ---- music: the audio element was created by the Play tap itself; here only the control ----
  if (au) {   // the control exists ONLY when a track was given
    const snd = document.createElement('button'); snd.type = 'button'; snd.className = 'fkst-snd'; xb.after(snd);
    const sync = () => { const on = !au.paused; snd.setAttribute('aria-pressed', String(on)); snd.textContent = on ? 'Music: on' : 'Music: off'; }; sync();
    snd.addEventListener('click', () => { if (au.paused) au.play().catch(() => {}); else au.pause(); }, sg);
    au.addEventListener('play', sync, sg); au.addEventListener('pause', sync, sg); au.addEventListener('error', () => snd.remove(), sg);
  }

  // ---- stops: close button, Escape (focus returns), tab hidden (loop + music pause), scrolled out of view (loop pauses) ----
  const close = () => {
    if (closed) return; closed = true; ac.abort(); cancelAnimationFrame(raf); Object.values(T).forEach(clearTimeout);
    if (au) { au.pause(); au.removeAttribute('src'); au.load(); }
    io.disconnect(); root.remove(); css.remove(); if (done) done();
    try { back && back.focus(); } catch (e) {}
  };
  xb.addEventListener('click', close, sg);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.preventDefault(); close(); return; }
    if (e.key !== 'Tab') return;
    const f = [...root.querySelectorAll('button:not([hidden])')], i = f.indexOf(document.activeElement);
    if (!f.length) return; e.preventDefault(); f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
  }, sg);
  document.addEventListener('visibilitychange', () => { vis = !document.hidden; if (!vis) { cancelAnimationFrame(raf); raf = 0; if (au && !au.paused) au.pause(); } else { go(); if (y === 0) later('h', () => hop(1, 1), 600); } }, sg);
  const io = new IntersectionObserver((es) => { const on = es[0].isIntersecting; if (!on) { cancelAnimationFrame(raf); raf = 0; vis = false; } else if (!document.hidden) { vis = true; go(); } });
  io.observe(world);
  addEventListener('resize', () => { x = Math.max(-R(), Math.min(R(), x)); draw(); }, sg);

  setPose('idle'); draw(); xb.focus({ preventScroll: true });
  later('h', () => hop(1, 1), 500); later('f', funny, 3500); later('m', catchMe, 6500);
}
