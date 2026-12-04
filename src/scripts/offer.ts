// The one place that decides "what discount applies to this date and this slot".
// Pure functions, no imports: used at build time (src/lib/cms/offer.ts, Astro components) and in the browser (Base.astro bundles it).
// Data shape (compact, embedded once per page as JSON): { default, slots: { "8 PM": 15 }, rules: [{ from, to, slots, d }] }
// Precedence: date rule for that date and slot > per-slot override > default. Dates are IST calendar days, "YYYY-MM-DD".

export type OfferRule = { from: string; to: string; slots: string[] | null; d: number };
export type Offer = { default: number; slots: Record<string, number>; rules: OfferRule[] };

export const SLOT_TIMES = ['12 PM', '1 PM', '2 PM', '3 PM', '4 PM', '5 PM', '6 PM', '7 PM', '8 PM', '9 PM', '10 PM', '11 PM'];
export const LOOKAHEAD_DAYS = 30;
const MAX_RULES = 200;
const IST_MS = 5.5 * 3600 * 1000;

/** "8 pm", "8PM", "8:00 PM" -> "8 PM". null when it is not a slot time (12 PM to 11 PM). */
export function normTime(t: unknown): string | null {
  const m = /^\s*(\d{1,2})(?::00)?\s*(AM|PM)\s*$/i.exec(String(t ?? ''));
  if (!m) return null;
  const s = `${Number(m[1])} ${m[2].toUpperCase()}`;
  return SLOT_TIMES.includes(s) ? s : null;
}

/** A whole number 0-100, else null. */
export function pct(v: unknown): number | null {
  if (typeof v === 'string' && v.trim() !== '') v = Number(v);
  return typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 100 ? v : null;
}

/** A real calendar day "YYYY-MM-DD", else null. */
export function isoDay(v: unknown): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(v ?? ''));
  if (!m) return null;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3] ? String(v) : null;
}

export function istToday(now: Date = new Date()): string {
  return new Date(now.getTime() + IST_MS).toISOString().slice(0, 10);
}

export function addDays(day: string, n: number): string {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

/** Checks untrusted data (Sanity or embedded JSON). Bad entries are dropped; null when the default itself is unusable. */
export function cleanOffer(raw: any): Offer | null {
  if (!raw || typeof raw !== 'object') return null;
  const def = pct(raw.default);
  if (def === null) return null;
  const slots: Record<string, number> = {};
  const src = raw.slots && typeof raw.slots === 'object' && !Array.isArray(raw.slots) ? raw.slots : {};
  for (const k of Object.keys(src)) {
    const t = normTime(k), p = pct(src[k]);
    if (t && p !== null) slots[t] = p;
  }
  const rules: OfferRule[] = [];
  for (const r of Array.isArray(raw.rules) ? raw.rules.slice(0, MAX_RULES) : []) {
    if (!r || typeof r !== 'object') continue;
    const from = isoDay(r.from), to = isoDay(r.to), d = pct(r.d);
    if (!from || !to || d === null || to < from) continue;
    let list: string[] | null = null;
    if (Array.isArray(r.slots) && r.slots.length) {
      list = [...new Set(r.slots.map(normTime).filter((x: string | null): x is string => !!x))];
      if (!list.length) continue; // a slot list with no usable time: skip the rule rather than widen it to every slot
    }
    rules.push({ from, to, slots: list, d });
  }
  return { default: def, slots, rules };
}

/** The discount (0-100) for one date and one slot. 0 = no offer. */
export function discountFor(dateISO: string, timeText: string, offer: Offer | null | undefined = readEmbedded()): number {
  if (!offer) return 0;
  const day = isoDay(dateISO), time = normTime(timeText);
  if (!day || !time) return 0;
  let hit: OfferRule | null = null, hitSpecific = false;
  for (const r of offer.rules || []) {
    if (day < r.from || day > r.to) continue;
    const specific = !!r.slots;
    if (specific && !r.slots!.includes(time)) continue;
    // a rule naming this slot beats an all-slots rule; among equals the later one in the list wins
    if (!hit || specific || !hitSpecific) { hit = r; hitSpecific = specific; }
  }
  if (hit) return hit.d;
  if (Object.prototype.hasOwnProperty.call(offer.slots || {}, time)) return offer.slots[time];
  return offer.default;
}

/** Best discount over today and the next 29 days; `uniform` when every date and slot in that window gets the same number. */
export function bestUpcoming(offer: Offer | null | undefined, today: string, times: string[] = SLOT_TIMES, days = LOOKAHEAD_DAYS): { max: number; uniform: boolean } {
  if (!offer) return { max: 0, uniform: true };
  let max = 0, min = 100;
  for (let i = 0; i < days; i++) {
    const day = addDays(today, i);
    for (const t of times) {
      const d = discountFor(day, t, offer);
      if (d > max) max = d;
      if (d < min) min = d;
    }
  }
  return { max, uniform: max === min };
}

/** The line shown on Sticky bar and the concierge. '' = hide it. Wording is the site's own; "Up to" only when the number varies. */
export function offerLine(offer: Offer | null | undefined, today: string): string {
  const b = bestUpcoming(offer, today);
  if (b.max <= 0) return '';
  return `${b.uniform ? '' : 'Up to '}${b.max}% off when you book online`;
}

/** Browser only: the offer JSON embedded by Base.astro. Parsed once; null when absent or unusable. */
let cached: Offer | null | undefined;
export function readEmbedded(): Offer | null {
  if (cached !== undefined) return cached;
  cached = null;
  try {
    const el = typeof document !== 'undefined' ? document.getElementById('fz-offer') : null;
    if (el && el.textContent) cached = cleanOffer(JSON.parse(el.textContent));
  } catch { /* unusable data: no offer */ }
  return cached;
}
