// fe-fields.js: phone grouping + email domain chips. Loaded lazily on the first touch of a booking form (Catering, Banquet, Reserve).
// Only the visible text of the field changes; each form's own handlers, validation and WhatsApp text keep using their digits normaliser.
const DOMAINS = ['gmail.com', 'yahoo.com', 'outlook.com', 'icloud.com'];
const CSS = '.fk-dom{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0 2px}.fk-dom[hidden]{display:none}' +
  '.fk-dom button{min-height:40px;padding:0 14px;border:1px solid var(--fk-gold-500,#c99a43);border-radius:999px;background:var(--fk-cream-50,#fcf7f0);color:var(--fk-ink,#2b2416);font:500 14px/1 Poppins,system-ui,sans-serif;cursor:pointer;-webkit-tap-highlight-color:transparent;transition:transform 120ms cubic-bezier(.25,.46,.45,.94),background-color 150ms ease;animation:fk-dom-in 160ms cubic-bezier(.16,1,.3,1) both}' +
  '.fk-dom button:active{transform:scale(.97)}.fk-dom button:focus-visible{outline:2px solid var(--fe-green,#2a5019);outline-offset:2px}' +
  '@media (hover:hover){.fk-dom button:hover{background:var(--fk-cream-100,#f8eee2)}}' +
  '@keyframes fk-dom-in{from{opacity:0;transform:translateY(4px)}}';

/* "9876543210" -> "98765 43210"; leaves anything else (a +, letters, more than 10 digits) exactly as typed */
export const group = (v) => {
  if (/[^\d\s]/.test(v)) return v;
  const d = v.replace(/\s/g, '');
  if (d.length > 10) return v;
  return d.length > 5 ? d.slice(0, 5) + ' ' + d.slice(5) : d;
};

const phone = (el) => {
  const fix = () => {
    const v = el.value;
    if (el.selectionStart !== v.length || el.selectionEnd !== v.length) return; // never fight the cursor
    const n = group(v);
    if (n !== v) el.value = n;
  };
  el.addEventListener('input', fix);
  const n = group(el.value); if (n !== el.value) el.value = n; // a number the form already filled in (saved details)
};

const email = (el) => {
  const anchor = el.closest('.fe-fl') || el.closest('.rs-box') || el;
  const box = document.createElement('div');
  box.className = 'fk-dom'; box.hidden = true;
  anchor.after(box);
  const hide = () => { box.hidden = true; box.textContent = ''; };
  const update = () => {
    const v = el.value, at = v.indexOf('@');
    if (at < 0 || document.activeElement !== el) return hide();
    const rest = v.slice(at + 1);
    if (rest.includes('.') || rest.includes('@')) return hide(); // a complete domain is already there
    const list = DOMAINS.filter((d) => d.startsWith(rest.toLowerCase()));
    if (!list.length) return hide();
    box.textContent = '';
    list.forEach((d) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = d; box.appendChild(b); });
    box.hidden = false;
  };
  box.addEventListener('mousedown', (e) => e.preventDefault()); // the field keeps focus (and the phone keyboard) while a chip is tapped
  box.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    const v = el.value, at = v.indexOf('@');
    el.value = v.slice(0, at + 1) + b.textContent;
    el.dispatchEvent(new Event('input', { bubbles: true })); // the form's own handlers run
    hide();
  });
  el.addEventListener('input', update);
  el.addEventListener('focus', update);
  el.addEventListener('blur', hide);
};

let styled = false;
export function fields(root) {
  if (!styled) { styled = true; const s = document.createElement('style'); s.textContent = CSS; document.head.appendChild(s); }
  root.querySelectorAll('input[type="tel"]').forEach(phone);
  root.querySelectorAll('input[type="email"]').forEach(email);
}
