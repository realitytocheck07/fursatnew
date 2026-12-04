// Build-time coverage check for the menu book info panel (not wired into any other script).
// Run: node scripts/check-dish-info.mjs
// Lists every dish in food.json / drinks.json that has neither a dish-info.json entry nor its own description,
// and every dish-info.json key that matches no dish. Exits 1 if either list is not empty.
// It also prints length notes (x line over 38 characters, ab over 170, not three x lines) for information only.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => JSON.parse(readFileSync(path.join(root, p), 'utf8'));
const info = read('src/data/dish-info.json');
const dishes = [];
for (const [file, kind] of [['src/data/food.json', 'food'], ['src/data/drinks.json', 'drinks']])
  for (const sec of read(file)) for (const it of sec.items) dishes.push({ kind, section: sec.section, ...it });

const names = new Set(dishes.map((d) => d.name));
const has = (d) => Boolean(info[d.name]) || Boolean((d.description || '').trim());
const missing = dishes.filter((d) => !has(d));
const orphans = Object.keys(info).filter((k) => !names.has(k));
const notes = [];
for (const [k, v] of Object.entries(info)) {
  if (!Array.isArray(v.x) || v.x.length !== 3) notes.push(`${k}: x should have three lines`);
  else v.x.forEach((t, i) => { if (t.length > 38) notes.push(`${k}: x${i + 1} is ${t.length} characters`); });
  if (!v.ab || v.ab.length > 170) notes.push(`${k}: ab is ${v.ab ? v.ab.length : 0} characters`);
}
const count = (kind) => {
  const l = dishes.filter((d) => d.kind === kind);
  return `${l.filter(has).length}/${l.length}`;
};
console.log(`dish-info coverage: food ${count('food')}, drinks ${count('drinks')} (dish-info entries: ${Object.keys(info).length})`);
if (missing.length) { console.log(`\nDishes with no info and no description (${missing.length}):`); for (const d of missing) console.log(`  [${d.kind}] ${d.section} / ${d.name}`); }
if (orphans.length) { console.log(`\ndish-info keys that match no dish (${orphans.length}):`); for (const k of orphans) console.log(`  ${k}`); }
if (notes.length) { console.log(`\nLength notes (${notes.length}, informational):`); for (const n of notes) console.log(`  ${n}`); }
if (missing.length || orphans.length) process.exit(1);
console.log('OK: every dish has info or a description, and every key matches a dish.');
