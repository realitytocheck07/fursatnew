// FURSAT menu book v2 — page-flip book that mirrors the printed PDFs. Data comes from #mb-data (built from food.json / drinks.json / dish-info.json).
const AGE = 'fursat_age_ok'; // same key the site's 21+ check uses (menu-v2.ts)
const A = '/assets/menu-book/';
const esc = (s: unknown) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] as string));
const RATIO = 0.7054; // PDF art box width / height
const MARK = { v: '<svg class="fb-mk" viewBox="0 0 16 16" aria-hidden="true"><rect x="1" y="1" width="14" height="14" rx="2" fill="none" stroke="#2f7d32" stroke-width="1.6"/><circle cx="8" cy="8" r="3.6" fill="#2f7d32"/></svg>', n: '<svg class="fb-mk" viewBox="0 0 16 16" aria-hidden="true"><rect x="1" y="1" width="14" height="14" rx="2" fill="none" stroke="#c4302b" stroke-width="1.6"/><path d="M8 4.2 12.2 11.6H3.8Z" fill="#c4302b"/></svg>' };
const money = (n: number) => '₹' + n.toLocaleString('en-IN');
const KEY = 'fursat_picks_v1';
const cap = (t: string) => (t === t.toUpperCase() ? t.charAt(0) + t.slice(1).toLowerCase() : t);
const tocName = (t: string, first: string, cur: string) => (t ? cap(t) : /^Asian Veg/.test(first || '') ? 'Asian & Continental' : cap(first || cur));
const RM = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export function initMenuBook() {
  const root = document.getElementById('mb-root') as HTMLDialogElement | null;
  const raw = document.getElementById('mb-data')?.textContent;
  if (!root || !raw) return;
  const D = JSON.parse(raw);
  const $ = <T extends HTMLElement>(s: string) => root.querySelector(s) as T;
  const lv = $('#fb-lv'), stage = $('#fb-stage'), drawer = $('#fb-drawer'), where = $('#fb-where');
  let bookEl = $('#fb-book');
  const picks = new Map<string, { n: string; l: string | null; p: number }>();
  let pf: any = null, tab: 'food' | 'drinks' = 'food', starts = { food: 0, drinks: 0 }, opener: HTMLElement | null = null, zoom = 1, listView = false, curPg = 0, curSec = '', pendingPg = -1;
  const meta: Record<string, { pg: number; sec: string; n: string }> = {}; const toc: { t: string; pg: number }[] = [];

  // ───────── page html
  const infoIc = '<i class="fb-i" aria-hidden="true">i</i>';
  function foodRow(r: any) {
    const price = r.hf ? `${r.vs[0][1]} <small>(Half)</small> | ${r.vs[1][1]}/-` : r.vs.map((x: any) => x[1]).join('/') + '/-';
    meta[r.k] = { pg: curPg, sec: curSec, n: r.n };
    const fl = `${r.v ? ' fv' : ''}${r.vs.some((x: any) => !x[2]) ? ' fn' : ''}${r.s ? ' fs' : ''}${r.c ? ' fc' : ''}`;
    return `<li><button type="button" data-f="1" class="fb-d${fl}" data-k="${esc(r.k)}" aria-label="${esc(r.n)}, ${esc(price.replace(/<[^>]+>/g, ''))}. Dish details"><span class="fb-n">${esc(r.n)}${r.c ? `<img src="${A}chef.webp" alt="Chef's special" class="fb-ic">` : ''}${r.s ? `<img src="${A}spicy.webp" alt="Spicy" class="fb-ic">` : ''}${infoIc}</span><span class="fb-p">${price}</span>${r.d ? `<span class="fb-ds">${esc(r.d)}</span>` : ''}</button></li>`;
  }
  const list = (rs: any[]) => `<ul class="fb-l">${rs.map(foodRow).join('')}</ul>`;
  function foodBlock(b: any, cafe: boolean) {
    curSec = b.t || b.subs?.[0]?.l || curSec; toc.push({ t: tocName(b.t, b.subs?.[0]?.l, curSec), pg: curPg });
    const head = b.t ? (cafe ? `<h2 class="fb-lab"><span>${esc(b.t)}</span></h2>` : `<h2 class="fb-h">${esc(b.t)}</h2>`) : '';
    const sl = b.sl ? `<p class="fb-sl">${esc(b.sl)}</p>` : '';
    const body = b.subs ? b.subs.map((s: any) => { if (!b.t) curSec = s.l; return `<h3 class="fb-s${s.sm ? ' sm' : ''}">${s.m ? MARK[s.m as 'v' | 'n'] : ''}${esc(s.l)}</h3>${list(s.r)}`; }).join('') : list(b.r) + (b.r2 ? list(b.r2) : '');
    return `<section class="fb-b">${head}${sl}${body}</section>`;
  }
  const foot = `<img class="fb-ot" src="${A}orn-top.webp" alt="" aria-hidden="true"><div class="fb-ft" aria-hidden="true"><img src="${A}orn-bot-l.webp" alt=""><img class="fb-rd" src="${A}roundel.webp" alt=""><img src="${A}orn-bot-r.webp" alt=""></div>`;
  const legend = `<p class="fb-lg"><span><img src="${A}chef.webp" alt="">Chef's Special</span><span><img src="${A}spicy.webp" alt="">Spicy</span></p>`;
  function foodPage(p: any) {
    if (p.k === 'cafe') return `<div class="fb-pg f cafe">${foot}<div class="fb-side"><img src="${A}hat-white.webp" alt=""><b>CAFE</b><span>FOOD MENU</span></div><div class="fb-in">${p.b.map((b: any) => foodBlock(b, true)).join('')}</div>${p.m ? `<img class="fb-mascot" src="${A}mascot.webp" alt="Fursat chef elephant" loading="lazy">` : ''}</div>`;
    if (p.k === 'sp') { const b = p.b[0]; return `<div class="fb-pg f sp"><div class="fb-sp-t"><h2>${esc(b.t.toUpperCase())}</h2><p>Her Menu. Your New Favorite.</p></div><div class="fb-sp-b"><div class="fb-sp-c"><div>${list(b.r)}</div><div>${list(b.r2)}</div></div></div></div>`; }
    return `<div class="fb-pg f">${foot}<div class="fb-in">${p.b.map((b: any) => foodBlock(b, false)).join('')}${p.tc ? `<section class="fb-tc"><h3>Terms and Conditions</h3><p>* Taxes Applicable * We levy 5% service charge on the bill which is optional. * An order takes a minimum of 15 to 20 mins to be served. * If you have any food allergies or dietary restrictions, please notify our staff. * Outside food and beverages are not permitted within the premises. * Children must be supervised by an adult at all times for safety. * Smoking is allowed only in designated areas. * We accept all major cards and digital payment options for your convenience.</p></section>` : ''}</div>${legend}</div>`;
  }
  const fmtD = (n: number | null, d2: number) => (n == null ? '–' : d2 ? n.toFixed(2) : String(n));
  function drinkBlock(b: any) {
    if (b.t) { curSec = b.t.charAt(0) + b.t.slice(1).toLowerCase(); toc.push({ t: curSec, pg: curPg }); }
    const head = (b.t ? `<h2 class="fb-dh">${esc(b.t)}</h2>` : '') + (b.cols.length ? `<p class="fb-ch" style="--nc:${b.cols.length}"><span></span>${b.cols.map((c: string) => `<b>${c}</b>`).join('')}</p>` : '');
    const rs = b.r.map((r: any) => { meta[r.k] = { pg: curPg, sec: curSec, n: r.n }; return `<li><button type="button" class="fb-d" data-k="${esc(r.k)}" aria-label="${esc(r.n)}. Drink details"><span class="fb-n">${esc(r.n)}${infoIc}</span><span class="fb-pc" style="--nc:${b.cols.length || 1}">${r.pr.map((p: number | null) => `<span>${fmtD(p, b.d2)}</span>`).join('')}</span>${r.d ? `<span class="fb-ds">${esc(r.d)}</span>` : ''}</button></li>`; }).join('');
    return `<section class="fb-b"${b.cols.length ? ' style="--nc:' + b.cols.length + '"' : ''}>${head}<ul class="fb-l">${rs}</ul></section>`;
  }
  const drinkPage = (p: any) => `<div class="fb-pg d ${p.c}"><img class="fb-dl" src="${A}${p.c === 'r' ? 'roundel-cream' : 'roundel'}.webp" alt=""><div class="fb-in">${p.b.map(drinkBlock).join('')}</div></div>`;
  curPg = -1;
  const TC = 'Taxes applicable. 5% service charge on the bill is optional. An order takes a minimum of 15 to 20 mins to be served. If you have any food allergies or dietary restrictions, please notify our staff. Outside food and beverages are not permitted within the premises. Children must be supervised by an adult at all times. Smoking is allowed only in designated areas. We accept all major cards and digital payments.';
  const lvFood = D.food.map((p: any) => p.b.map((x: any) => foodBlock(x, false)).join('')).join('') + `<section class="fb-tc"><h3>Terms and Conditions</h3><p>${TC}</p><p class="fb-ph2">Corporate bookings, kitty parties, private parties and outdoor catering: <a href="tel:+919059670033">${D.phones[0]}</a>, <a href="tel:+919848360033">${D.phones[1]}</a></p></section>`;
  const lvDrinks = D.drinks.map((p: any) => p.b.map(drinkBlock).join('')).join('');
  toc.length = 0;
  const pages: string[] = [`<div class="fb-pg cover" data-density="hard"><div class="fb-cv"><img src="${A}logo.webp" alt="FURSAT Kitchen Bar"><p>FOOD MENU</p></div></div>`];
  D.food.forEach((p: any) => { curPg = pages.length; pages.push(foodPage(p)); });
  pages.push(`<div class="fb-pg cover back"><div class="fb-cv"><p class="fb-bk">For Corporate bookings, Kitty parties, Private parties and Outdoor Catering Services</p><p class="fb-ph"><a href="tel:+919059670033">${D.phones[0]}</a>,<br><a href="tel:+919848360033">${D.phones[1]}</a></p><img class="fb-rd2" src="${A}roundel.webp" alt=""></div></div>`);
  starts = { food: 0, drinks: pages.length };
  pages.push(`<div class="fb-pg dcover"><div class="fb-cv"><img src="${A}logo-cream.webp" alt="FURSAT Kitchen Bar"><p>DRINKS MENU</p></div></div>`);
  D.drinks.forEach((p: any) => { curPg = pages.length; pages.push(drinkPage(p)); });
  pages.push(`<div class="fb-pg dcover" data-density="hard"><div class="fb-cv"><img class="fb-rd2" src="${A}roundel-cream.webp" alt=""></div></div>`);
  const dedupe = (l: { t: string; pg: number }[]) => l.filter((x, i) => l.findIndex((y) => y.t === x.t) === i);
  const tocFood = dedupe(toc.filter((x) => x.pg < starts.drinks)), tocDrinks = dedupe(toc.filter((x) => x.pg >= starts.drinks));

  // ───────── build / flip
  const lib = () => new Promise<void>((ok, no) => { if ((window as any).St) return ok(); const s = document.createElement('script'); s.src = A + 'page-flip.min.js'; s.onload = () => ok(); s.onerror = () => no(); document.head.appendChild(s); });
  function size() {
    const w = stage.clientWidth, h = stage.clientHeight, single = w < 860 || w < h;
    const pw = Math.floor(Math.min(single ? w * 0.98 : w * 0.49, h * RATIO * 0.99) * zoom);
    return { single, pw, ph: Math.round(pw / RATIO) };
  }
  // measure every page off-screen (page-flip hides the other pages), shrink text until it fits, remember the factor per page
  function fitAll(pw: number, ph: number): number[] {
    const m = document.createElement('div'); m.style.cssText = `position:absolute;left:-9999px;top:0;width:${pw}px;height:${ph}px;visibility:hidden;--fs:${pw / 37}px`;
    m.innerHTML = pages.map((p) => `<div style="position:relative;width:${pw}px;height:${ph}px">${p}</div>`).join(''); root.appendChild(m);
    const out = [...m.querySelectorAll<HTMLElement>('.fb-pg')].map((pg) => {
      const inn = pg.querySelector<HTMLElement>('.fb-in, .fb-sp-b'); let r = 1; if (!inn) return r;
      while (r > 0.72 && inn.scrollHeight > inn.clientHeight + 1) { r -= 0.02; pg.style.setProperty('--r', r.toFixed(2)); }
      return +r.toFixed(2);
    });
    m.remove(); return out;
  }
  // fitAll() must measure with the real faces: ask for every one the book uses (document.fonts.ready ignores faces nobody has requested yet)
  const FACES = ['400 16px Poppins', '500 16px Poppins', '600 16px Poppins', '700 16px Poppins', '400 16px Montserrat', '500 16px Montserrat', '600 16px Montserrat', '400 16px Marcellus', '800 16px "Playfair Display"', 'italic 400 16px "Playfair Display"', '400 16px FKRupee', '500 16px FKRupee', '600 16px FKRupee', '700 16px FKRupee'];
  async function loadFaces() {
    const f = (document as any).fonts; if (!f?.load) return;
    try { await Promise.all(FACES.map((x) => f.load(x, '₹Aa0'))); await f.ready; } catch { /* a failed font keeps the fallback */ }
  }
  async function build(at = 0) {
    if (listView) return;
    const { single, pw, ph } = size();
    await loadFaces();
    const rs = fitAll(pw, ph);
    pf?.destroy(); pf = null; stage.querySelectorAll('#fb-book').forEach((x) => x.remove()); bookEl = document.createElement('div'); bookEl.id = 'fb-book'; stage.appendChild(bookEl);
    bookEl.innerHTML = pages.map((p, i) => `<div class="fb-leaf">${p.replace('class="fb-pg', `style="--r:${rs[i]}" class="fb-pg`)}</div>`).join('');
    bookEl.style.setProperty('--fs', pw / 37 + 'px');
    await lib();
    pf = new (window as any).St.PageFlip(bookEl, { width: pw, height: ph, size: 'fixed', showCover: true, usePortrait: single, drawShadow: !RM, flippingTime: RM ? 120 : 650, maxShadowOpacity: 0.45, mobileScrollSupport: zoom > 1, swipeDistance: 24, startPage: at, useMouseEvents: true, disableFlipByClick: false, clickEventForward: true });
    pf.loadFromHTML(bookEl.querySelectorAll('.fb-leaf'));
    pf.on('flip', label); label();
  }
  function label() {
    const i = pf?.getCurrentPageIndex?.() ?? 0, n = pages.length, dri = i >= starts.drinks;
    if (dri && !ageOk()) { pendingPg = starts.drinks; pf.turnToPage(starts.drinks - 1); ageDlg.showModal(); return; }
    tab = dri ? 'drinks' : 'food';
    root.querySelectorAll<HTMLElement>('[data-tab]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === tab)));
    where.textContent = i === 0 ? 'Cover' : i >= n - 1 ? 'Back cover' : `${dri ? 'Drinks' : 'Food'} · page ${i + 1} of ${n}`;
    ($('#fb-prev') as HTMLButtonElement).disabled = i <= 0; ($('#fb-next') as HTMLButtonElement).disabled = i >= n - 1;
  }

  // ───────── dish drawer, picks, search, contents
  const waLink = (t: string) => `https://wa.me/${D.wa}?text=${encodeURIComponent(t)}`;
  const find = (k: string) => { let hit: any = null; const w = (o: any) => { if (hit || !o || typeof o !== 'object') return; if (o.k === k) { hit = o; return; } Object.values(o).forEach(w); }; w(D.food); w(D.drinks); return hit; };
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify([...picks])); } catch { /* private mode */ } };
  try { // restore picks, re-priced from today's data; dishes that no longer exist are dropped
    for (const [id, p] of JSON.parse(localStorage.getItem(KEY) || '[]') as [string, any][]) {
      const r = find(id.split('|')[0]); const v = r?.vs.find((x: any) => (x[0] ?? '') === (p.l ?? ''));
      if (r && v) picks.set(id, { n: r.n, l: v[0], p: v[1] });
    }
  } catch { /* ignore a bad value */ }
  function open(html: string, cls = '') {
    drawer.className = 'fb-drawer on ' + cls; drawer.inert = false; drawer.innerHTML = html + '<button type="button" class="fb-dx" data-dx aria-label="Close">×</button>';
    drawer.scrollTop = 0; root.classList.add('dr-on'); (drawer.querySelector('.fb-dx') as HTMLElement)?.focus({ preventScroll: true });
  }
  const closeDrawer = () => { if (!drawer.classList.contains('on')) return; drawer.classList.remove('on'); drawer.inert = true; root.classList.remove('dr-on'); };
  const NOTE = ['Core', 'Taste', 'Best with'];
  function dish(k: string, again = false) {
    const r = find(k); if (!r) return; const inf = D.info[k], sec = meta[k]?.sec || '';
    const food = r.v !== undefined;
    const tags = [food ? (r.vs.every((v: any) => v[2]) ? '<span class="t v">Vegetarian</span>' : r.vs.some((v: any) => v[2]) ? '<span class="t v">Veg and non-veg options</span>' : '<span class="t n">Non-vegetarian</span>') : '', r.c ? '<span class="t c">Chef special</span>' : '', r.s ? '<span class="t s">Spicy</span>' : '', inf?.a ? '<span class="t a">Contains alcohol</span>' : ''].join('');
    const notes = inf?.x?.length ? `<dl class="fb-nt">${inf.x.map((t: string, i: number) => (t ? `<div><dt>${NOTE[i] || ''}</dt><dd>${esc(t)}</dd></div>` : '')).join('')}</dl>` : '';
    const vs = r.vs.map((v: any, i: number) => { const on = picks.has(k + '|' + (v[0] ?? '')); return `<li><span>${esc(v[0] ?? 'Price')}</span><b>${money(v[1])}</b><button type="button" class="${on ? 'on' : ''}" data-add="${esc(k)}" data-i="${i}" aria-pressed="${on}">${on ? '✓ On my table' : 'Add to my table'}</button></li>`; }).join('');
    const prices = r.vs.map((v: any) => (v[0] ? v[0] + ' ' : '') + money(v[1])).join(' / ');
    open(`<h2 id="fb-dt">${esc(r.n)}</h2><div class="fb-tg">${tags}</div>${inf?.ab ? `<p class="fb-ab">${esc(inf.ab)}</p>` : r.d ? `<p class="fb-ab">${esc(r.d)}</p>` : ''}${notes}<ul class="fb-vs">${vs}</ul><div class="fb-df"><span class="fb-br"><img src="${A}ele.webp" alt="">${esc(sec)}</span></div><div class="fb-ac2"><a class="fb-wa" href="${waLink('Hi Fursat, a question about ' + r.n)}" target="_blank" rel="noopener">Ask on WhatsApp</a><button type="button" class="fb-btn alt" data-share="${esc(k)}" data-t="${esc(r.n + ' at Fursat: ' + prices)}">Share</button></div>`, again ? 'swap' : '');
  }
  const sum = () => [...picks.values()].reduce((a, p) => a + p.p, 0);
  function paint() { $('#fb-pn').textContent = String(picks.size); $('#fb-ps').textContent = money(sum()); root.classList.toggle('has-picks', picks.size > 0); }
  function pickList(waiter = false) {
    if (!picks.size) return open('<h2 id="fb-dt">My table</h2><p class="fb-ab">Nothing here yet. Tap a dish, then Add to my table.</p>');
    const items = [...picks.entries()].map(([id, p]) => `<li><span>${esc(p.n)}${p.l ? ` <small>${esc(p.l)}</small>` : ''}</span><b>${money(p.p)}</b>${waiter ? '' : `<button type="button" data-rm="${esc(id)}" aria-label="Remove ${esc(p.n)}">×</button>`}</li>`).join('');
    const msg = 'Hi Fursat! My picks from the menu:\n' + [...picks.values()].map((p) => `- ${p.n}${p.l ? ' (' + p.l + ')' : ''} (${money(p.p)})`).join('\n') + `\nMenu prices total: ${money(sum())} (+ taxes)`;
    open(`<h2 id="fb-dt">${waiter ? 'Show this to your server' : 'My table'}</h2><ul class="fb-pl">${items}</ul><p class="fb-tt"><span>Menu prices total</span><b>${money(sum())}</b></p>${waiter ? '<button type="button" class="fb-btn" data-picks>Back</button>' : `<div class="fb-ac"><a class="fb-btn" href="${waLink(msg)}" target="_blank" rel="noopener">Send to Fursat on WhatsApp</a><button type="button" class="fb-btn alt" data-waiter>Show to server</button><a class="fb-btn alt" href="${D.dotpe}" target="_blank" rel="noopener">Order online</a></div>`}`, waiter ? 'big' : '');
  }
  // scroll inside the list only (scrollIntoView also scrolled the dialog and pushed the top bar off-screen)
  function scrollList(el: HTMLElement | null | undefined, center = false) {
    if (!el) return; const top = el.getBoundingClientRect().top - lv.getBoundingClientRect().top + lv.scrollTop - (center ? lv.clientHeight / 2 - el.offsetHeight / 2 : 8);
    lv.scrollTo({ top: Math.max(0, top), behavior: RM ? 'auto' : 'smooth' });
  }
  // keep the Food / Drinks tab in step with the list while it scrolls or jumps
  function syncTabList() {
    const d = lv.querySelector<HTMLElement>('#lv-drinks'); if (!d) return;
    const dri = d.getBoundingClientRect().top - lv.getBoundingClientRect().top < lv.clientHeight * 0.35; tab = dri ? 'drinks' : 'food';
    root.querySelectorAll<HTMLElement>('[data-tab]').forEach((x) => x.setAttribute('aria-selected', String(x.dataset.tab === tab)));
  }
  let lvRaf = 0; lv.addEventListener('scroll', () => { if (!lvRaf) lvRaf = requestAnimationFrame(() => { lvRaf = 0; if (listView) syncTabList(); }); }, { passive: true });
  function contents() {
    if (listView) { const hs = [...lv.querySelectorAll<HTMLElement>('.fb-h,.fb-dh,.fb-s.sm')].filter((h) => h.offsetParent); return open(`<h2 id="fb-dt">Jump to</h2><ul class="fb-toc">${hs.map((h, i) => { h.dataset.hi = String(i); return `<li><button type="button" data-hi="${i}"><span>${esc(cap((h.textContent || '').trim()))}</span></button></li>`; }).join('')}</ul>`); }
    const li = (l: { t: string; pg: number }[]) => l.map((x) => `<li><button type="button" data-pg="${x.pg}"><span>${esc(x.t)}</span><em>${x.pg + 1}</em></button></li>`).join('');
    open(`<h2 id="fb-dt">Jump to</h2><h3 class="fb-ch2">Food</h3><ul class="fb-toc">${li(tocFood)}</ul><h3 class="fb-ch2">Drinks</h3><ul class="fb-toc">${li(tocDrinks)}</ul>`);
  }
  // elephant that trots up from the Add button (transform/opacity only, off with reduced motion)
  function fly(b: HTMLElement) {
    if (RM) return; const r = b.getBoundingClientRect(), a = root.getBoundingClientRect(), e = document.createElement('img');
    e.src = A + 'ele.webp'; e.alt = ''; e.className = 'fb-fly'; e.style.left = r.left - a.left + r.width / 2 - 12 + 'px'; e.style.top = r.top - a.top - 6 + 'px';
    root.appendChild(e); e.addEventListener('animationend', () => e.remove(), { once: true });
  }
  // search
  const q = $('#fb-q') as HTMLInputElement, res = $('#fb-res');
  const ageOk = () => { try { return localStorage.getItem(AGE) === '1'; } catch { return false; } };
  const ageDlg = $('#fb-age') as HTMLDialogElement;
  function jump(pg: number, k?: string) {
    if (pg >= starts.drinks && !ageOk()) { pendingPg = pg; return ageDlg.showModal(); }
    closeDrawer();
    if (listView) {
      const el = k ? [...lv.querySelectorAll<HTMLElement>('.fb-d')].find((x) => x.dataset.k === k) : (lv.querySelector(pg >= starts.drinks ? '#lv-drinks' : '#lv-food') as HTMLElement);
      scrollList(el, !!k); setTimeout(syncTabList, 400); if (k && el) { el.classList.add('hit'); setTimeout(() => el.classList.remove('hit'), 2200); }
      return;
    }
    pf?.turnToPage(pg); setTimeout(() => { if (pf && Math.abs((pf.getCurrentPageIndex?.() ?? 0) - pg) > 1) pf.turnToPage(pg); label(); }, 80);
    if (k) setTimeout(() => { const el = [...bookEl.querySelectorAll<HTMLElement>('.fb-d')].find((x) => x.dataset.k === k); if (!el) return; el.classList.add('hit'); setTimeout(() => el.classList.remove('hit'), 2200); }, RM ? 200 : 900);
  }
  const norm = (t: string) => t.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '');
  function search() {
    const t = norm(q.value); if (t.length < 2) { res.hidden = true; return; }
    const hits = Object.entries(meta).map(([k, m]) => ({ k, m, a: norm(m.n), s: norm(m.sec) })).filter((x) => x.a.includes(t) || x.s.includes(t)).sort((x, y) => +(y.a.startsWith(t)) - +(x.a.startsWith(t))).slice(0, 8);
    res.innerHTML = hits.length ? hits.map((h) => `<li role="option"><button type="button" data-hit="${esc(h.k)}"><span>${esc(h.m.n)}</span><em>${esc(h.m.sec)}</em></button></li>`).join('') : '<li class="none">No match. Try another word.</li>'; res.hidden = false;
  }
  q.addEventListener('input', search);
  q.addEventListener('keydown', (e) => { if (e.key === 'Enter') { (res.querySelector('[data-hit]') as HTMLElement | null)?.click(); e.preventDefault(); } if (e.key === 'Escape' && !res.hidden) { res.hidden = true; e.stopPropagation(); e.preventDefault(); } });

  // ───────── readability: text size + list view (large type, same data)
  const ZS = [1, 1.25, 1.5, 1.8];
  let zi = 0; try { zi = Math.max(0, Math.min(3, +(localStorage.getItem('fursat_menu_zoom') || 0))); } catch { /* ignore */ } zoom = ZS[zi];
  function paintZoom() { lv.style.setProperty('--lvfs', 16 * zoom + 'px'); ($('#fb-zm') as HTMLButtonElement).disabled = zi === 0; ($('#fb-zp') as HTMLButtonElement).disabled = zi === 3; stage.classList.toggle('zoomed', zoom > 1); }
  function setZoom(d: number) { zi = Math.max(0, Math.min(3, zi + d)); zoom = ZS[zi]; try { localStorage.setItem('fursat_menu_zoom', String(zi)); } catch { /* ignore */ } paintZoom(); if (!listView) build(pf?.getCurrentPageIndex?.() ?? 0); }
  function setView(v: boolean) {
    listView = v; root.classList.toggle('lv', v); lv.hidden = !v; closeDrawer(); const vb = $('#fb-view'); vb.textContent = v ? 'Book view' : 'List view'; vb.setAttribute('aria-pressed', String(v));
    if (v) { pf?.destroy(); pf = null; where.textContent = 'List view'; } else build(0);
  }
  lv.innerHTML = `<div id="lv-food" class="fb-lvs f">${lvFood}</div><div id="lv-drinks" class="fb-lvs d b${ageOk() ? '' : ' gated'}">${lvDrinks}</div>`;

  // The page-flip library takes over touches on the book, so a finger tap on a dish never became a click and the details did not open. Treat a short, still touch on a dish as a tap (a swipe still flips the page).
  let lastTap = 0, tapAt: { x: number; y: number; t: number } | null = null;
  stage.addEventListener('pointerdown', (e: PointerEvent) => { tapAt = e.pointerType === 'mouse' ? null : { x: e.clientX, y: e.clientY, t: Date.now() }; }, true);
  stage.addEventListener('pointerup', (e: PointerEvent) => {
    const a = tapAt; tapAt = null;
    if (!a || Math.hypot(e.clientX - a.x, e.clientY - a.y) > 10 || Date.now() - a.t > 700) return;
    const k = (e.target as HTMLElement).closest<HTMLElement>('.fb-d')?.dataset.k; if (!k) return;
    lastTap = Date.now(); dish(k, drawer.classList.contains('on'));
  }, true);
  // ───────── events
  root.addEventListener('click', (e) => {
    const t = e.target as HTMLElement, c = (s: string) => t.closest<HTMLElement>(s);
    if (!c('.fb-search')) res.hidden = true;
    if (c('[data-mb-close]')) return root.close();
    const h = c('[data-hit]'); if (h) { const k = h.dataset.hit!; res.hidden = true; return jump(meta[k].pg, k); }
    const d = c('.fb-d'); if (d?.dataset.k) { if (Date.now() - lastTap < 600) return; return dish(d.dataset.k, drawer.classList.contains('on')); }
    const add = c('[data-add]'); if (add) {
      const r = find(add.dataset.add!), v = r.vs[+add.dataset.i!], id = r.k + '|' + (v[0] ?? '');
      if (picks.has(id)) picks.delete(id); else { picks.set(id, { n: r.n, l: v[0], p: v[1] }); fly(add); }
      save(); paint(); return dish(r.k);
    }
    const rm = c('[data-rm]'); if (rm) { picks.delete(rm.dataset.rm!); save(); paint(); return pickList(); }
    const sh = c('[data-share]'); if (sh) { const txt = sh.dataset.t!; return void (navigator.share ? navigator.share({ title: 'Fursat', text: txt, url: location.origin + '/menu' }).catch(() => {}) : window.open(waLink(txt + ' ' + location.origin + '/menu'), '_blank', 'noopener')); }
    const pgb = c('[data-pg]'); if (pgb) return jump(+pgb.dataset.pg!);
    const hi = c('[data-hi]'); if (hi) { closeDrawer(); scrollList(lv.querySelector<HTMLElement>(`[data-hi="${hi.dataset.hi}"]`)); return; }
    if (c('#fb-view')) return setView(!listView);
    if (c('#fb-zp') || c('#fb-zm')) return setZoom(c('#fb-zp') ? 1 : -1);
    if (c('[data-dx]')) return closeDrawer();
    if (c('#fb-picks') || c('[data-picks]')) return pickList();
    if (c('[data-waiter]')) return pickList(true);
    if (c('#fb-toc')) return contents();
    if (c('#fb-prev')) return pf?.flipPrev();
    if (c('#fb-next')) return pf?.flipNext();
    const tb = c('[data-tab]'); if (tb) return jump(starts[tb.dataset.tab as 'food' | 'drinks']);
    const fl = c('[data-flt]'); if (fl) { const on = fl.getAttribute('aria-pressed') !== 'true'; fl.setAttribute('aria-pressed', String(on)); root.classList.toggle('flt-' + fl.dataset.flt, on); return; }
    if (!c('.fb-drawer') && drawer.classList.contains('on') && !c('.fb-picks') && !c('.fb-top')) closeDrawer();
  });
  ageDlg.addEventListener('close', () => { if (ageDlg.returnValue === 'yes') { try { localStorage.setItem(AGE, '1'); } catch { /* private mode */ } lv.querySelector('#lv-drinks')?.classList.remove('gated'); if (pendingPg >= 0) { const p = pendingPg; pendingPg = -1; jump(p); } } else pendingPg = -1; });
  root.addEventListener('cancel', (e) => { if (drawer.classList.contains('on')) { e.preventDefault(); closeDrawer(); } });
  root.addEventListener('keydown', (e) => { if ((e.target as HTMLElement).tagName === 'INPUT') return; if (e.key === 'ArrowRight') pf?.flipNext(); if (e.key === 'ArrowLeft') pf?.flipPrev(); });
  root.addEventListener('close', () => { closeDrawer(); pf?.destroy(); pf = null; document.documentElement.classList.remove('mb-lock'); opener?.focus(); });
  let rt = 0; window.addEventListener('resize', () => { if (!root.open || listView) return; clearTimeout(rt); rt = window.setTimeout(() => build(pf?.getCurrentPageIndex?.() ?? 0), 200); });
  document.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-mb-open]'); if (!b) return;
    opener = b; if (!root.open) root.showModal(); document.documentElement.classList.add('mb-lock'); paintZoom();
    setView(window.innerWidth < 860);
  });
  root.addEventListener('scroll', () => { if (root.scrollTop) root.scrollTop = 0; }, { passive: true });
  drawer.inert = true; paint();
}
