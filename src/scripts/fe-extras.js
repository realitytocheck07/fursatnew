// fe-extras.js: everything extra on the Catering / Banquet forms. Loaded lazily by fe-flow.js on the first touch of the form.
// message preview, phone grouping + email chips, step-change touches, and the done-screen card + calendar buttons.
import { fields } from './fe-fields.js';

const EASE = 'cubic-bezier(.22, 1, .36, 1)';

export function feExtras({ form, card, done, compose, kind }) {
  const $ = (s, r = form) => r.querySelector(s);
  const info = () => ({ kind, what: $('#fe-occ').value, date: $('[data-v="date"]').value, guests: $('[data-v="count"]').value.trim() });
  const coarse = matchMedia('(pointer: coarse)').matches;
  const buzz = (p) => { if (coarse) navigator.vibrate?.(p); };
  fields(form);

  /* 1 · "What we'll send": the exact WhatsApp text, from the same builder the Send button uses */
  const host = $('.fe-step[data-step="3"] .fe-actions'); // step 3: right above Send, where the guest has just typed name and phone
  if (host) {
    const wa = document.createElement('div');
    wa.className = 'fe-wa';
    wa.innerHTML = '<button type="button" class="fe-wa-tg" aria-expanded="false" aria-controls="fe-wa-b">Preview message</button><p class="fe-wa-h">What we’ll send</p><div class="fe-wa-b" id="fe-wa-b"><p class="fe-wa-t"></p></div>';
    host.before(wa);
    const txt = $('.fe-wa-t', wa), tg = $('.fe-wa-tg', wa);
    tg.addEventListener('click', () => { const o = wa.classList.toggle('is-open'); tg.setAttribute('aria-expanded', String(o)); });
    const render = () => { try { txt.textContent = compose().text; } catch (e) {} };
    let raf = 0;
    const sched = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(render); };
    ['input', 'change', 'click'].forEach((t) => form.addEventListener(t, sched));
    document.addEventListener('pb:pkg', sched); // Banquet: a package picked in "Craft your feast"
    render();
  }

  /* 5 · step change: the number pulses once, a light sweeps the line once, a short tick on phones */
  const bar = $('.fe-steps');
  let sweep = null;
  if (bar) { sweep = document.createElement('span'); sweep.className = 'fe-sweep'; sweep.setAttribute('aria-hidden', 'true'); sweep.appendChild(document.createElement('b')); bar.appendChild(sweep); }
  let last = card.dataset.step;
  new MutationObserver(() => {
    const s = card.dataset.step; if (s === last) return; last = s;
    const dot = $('.fe-steps li[data-n="' + s + '"] i');
    if (dot) dot.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.18)' }, { transform: 'scale(1)' }], { duration: 260, easing: EASE });
    if (sweep) sweep.firstChild.animate([{ transform: 'translateX(-100%)' }, { transform: 'translateX(100%)' }], { duration: 600, easing: EASE });
    buzz(10);
  }).observe(card, { attributes: true, attributeFilter: ['data-step'] });

  /* 3 · done screen: enquiry card + calendar file (module loads now, files are made on tap) */
  let mod = null, snap = null;
  const act = (label, id) => { const b = document.createElement('button'); b.type = 'button'; b.id = id; b.className = 'fe-link fe-edit fe-act'; b.textContent = label; return b; };
  const make = async (b, run) => { if (b.getAttribute('aria-busy')) return; b.setAttribute('aria-busy', 'true'); try { await run(await mod); } catch (e) {} b.removeAttribute('aria-busy'); };
  const FILE = () => new File([new Blob()], 'fursat-enquiry.png', { type: 'image/png' });
  return {
    done() {
      buzz([14, 40, 14]);
      snap = info();
      mod = mod || import('./enquiry-card.js');
      if ($('.fe-acts', done)) return;
      const row = document.createElement('div'); row.className = 'fe-acts';
      const save = act('Save card', 'fe-save'), cal = act('Add to calendar', 'fe-cal');
      save.addEventListener('click', () => make(save, async (m) => m.save(await m.card(snap), 'fursat-enquiry.png')));
      cal.addEventListener('click', () => make(cal, async (m) => m.save(m.ics(snap), 'fursat-enquiry.ics')));
      row.append(save, cal);
      if (navigator.canShare && navigator.canShare({ files: [FILE()] })) {
        const sh = act('Share card', 'fe-share');
        sh.addEventListener('click', () => make(sh, async (m) => {
          const blob = await m.card(snap), file = new File([blob], 'fursat-enquiry.png', { type: 'image/png' });
          try { await navigator.share({ files: [file] }); } catch (e) { if (!e || e.name !== 'AbortError') m.save(blob, 'fursat-enquiry.png'); }
        }));
        row.append(sh);
      }
      const swoosh = $('.fe-swoosh', done);
      done.insertBefore(row, swoosh);
    },
  };
}
