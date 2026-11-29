// Loads public/js/ask-core.js (a browser/UMD file) and the live menu rows exactly as /ask sees them.
import fs from 'node:fs';
const src = fs.readFileSync(new URL('../public/js/ask-core.js', import.meta.url), 'utf8');
const mod = { exports: {} };
new Function('module', 'self', src)(mod, undefined);
export const A = mod.exports;
const menu = JSON.parse(fs.readFileSync(new URL('../public/data/menu.json', import.meta.url), 'utf8'));
let ok = null;
for (const p of ['../dist/ask/index.html']) {
  try { const h = fs.readFileSync(new URL(p, import.meta.url), 'utf8'); ok = JSON.parse(h.match(/<script[^>]*id="ask-ok"[^>]*>([\s\S]*?)<\/script>/)[1]); break; } catch (e) {}
}
if (!ok) throw new Error('run npm run build first (tests read the ask-ok list from dist/ask/index.html)');
export const items = menu.filter((i) => Object.prototype.hasOwnProperty.call(ok, i.n + '|' + i.p)).map((i) => ({ ...i, n: ok[i.n + '|' + i.p] }));
export const ask = (q, mode = 'food') => A.answer(q, items, { mode });
