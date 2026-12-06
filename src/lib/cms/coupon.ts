// Elephant coupon: build-time loader (Sanity "elephantCoupon") and the small browser-side resolver used by AskFab.
// Same contract as offer.ts: the loader never throws; with no Sanity, no document or the switch off there is NO coupon (null) and no offer text anywhere.
// No prizes are ever shipped in this repo: the prize text is whatever the client types in the Studio.
import { sanityQuery } from './sanity.ts';
import type { SanityResult } from './sanity.ts';

export const COUPON_QUERY = `*[_type == "elephantCoupon" && !(_id in path("drafts.**"))][0]{
  enabled, foodPrizes[]{ text, weight }, drinkPrizes[]{ text, weight }, validDays, termsText, claimNote
}`; // field names follow studio/schemaTypes/elephantCoupon.js

export type Kind = 'food' | 'drink';
export type Prize = { t: string; w: number };
export type Coupon = { food: Prize[]; drink: Prize[]; days: number; terms: string; note: string };
export type Ticket = { prize: string; code: string; until: string; terms: string; note: string };
export type CouponResult = { coupon: Coupon | null; source: 'sanity' | 'fallback' };
export type GetCouponOptions = { query?: (q: string) => Promise<SanityResult<any>>; log?: (line: string) => void };

export const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const num = (v: any, lo: number, hi: number, d: number): number => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, Math.round(n))) : d;
};
const str = (v: any, max: number): string => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');
const list = (l: any): Prize[] =>
  (Array.isArray(l) ? l : []).map((p: any) => ({ t: str(p?.text ?? p?.t, 160), w: num(p?.weight ?? p?.w, 1, 20, 10) })).filter((p) => p.t);

/** Pure: the compact shape (also what is embedded in the page) -> a clean coupon. null = nothing to show. */
export function cleanCoupon(raw: any): Coupon | null {
  if (!raw || typeof raw !== 'object') return null;
  const food = list(raw.food), drink = list(raw.drink);
  if (!food.length && !drink.length) return null;
  return { food, drink, days: num(raw.days, 1, 30, 7), terms: str(raw.terms, 600), note: str(raw.note, 160) };
}

/** Pure: a Sanity "elephantCoupon" document -> coupon. Switched off (or never switched on) -> null. */
export function buildCoupon(doc: any): Coupon | null {
  if (!doc || typeof doc !== 'object' || doc.enabled !== true) return null;
  return cleanCoupon({ food: doc.foodPrizes, drink: doc.drinkPrizes, days: doc.validDays, terms: doc.termsText, note: doc.claimNote });
}

export async function getCoupon(opts: GetCouponOptions = {}): Promise<CouponResult> {
  const log = opts.log || ((l: string) => console.log(l));
  const fallback = (reason: string): CouponResult => { log(`[cms] coupon: fallback (${reason})`); return { coupon: null, source: 'fallback' }; };
  try {
    const res = await (opts.query ? opts.query(COUPON_QUERY) : sanityQuery<any>(COUPON_QUERY));
    if (res.data === null || typeof res.data !== 'object') return fallback(res.reason || 'no coupon document in Sanity');
    const coupon = buildCoupon(res.data);
    log(`[cms] coupon: from Sanity (${coupon ? 'on' : 'off'})`);
    return { coupon, source: 'sanity' };
  } catch {
    return fallback('unexpected error');
  }
}

let once: Promise<CouponResult> | null = null;
/** One lookup per build, shared by every page. */
export function getCouponOnce(): Promise<CouponResult> {
  return (once ??= getCoupon());
}

/** JSON for the <script type="application/json" id="fz-coupon"> tag; "<" is escaped so the data can never close the tag. */
export function couponJson(coupon: Coupon | null): string {
  return JSON.stringify(coupon).replace(/</g, '\\u003c');
}

// ---------- browser side ----------

/** Weighted pick; rng() is in [0, 1). */
export function pickPrize(items: Prize[], rng: () => number = Math.random): Prize | null {
  if (!items.length) return null;
  const total = items.reduce((s, p) => s + p.w, 0);
  let r = rng() * total;
  for (const p of items) { if (r < p.w) return p; r -= p.w; }
  return items[items.length - 1];
}

export function makeCode(rng: () => number = Math.random): string {
  let s = '';
  for (let i = 0; i < 4; i++) s += CODE_ALPHABET[Math.min(CODE_ALPHABET.length - 1, Math.floor(rng() * CODE_ALPHABET.length))];
  return 'FURSAT-' + s;
}

export function formatDay(d: Date): string {
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });
}

/** "Valid until" = today + validDays (India date). */
export function validUntil(now: Date, days: number): string {
  return formatDay(new Date(now.getTime() + days * 86400000));
}

/** null when there is no coupon or that kind has no prizes: then nothing is offered. */
export function resolveCoupon(coupon: Coupon | null, kind: Kind, opts: { rng?: () => number; now?: Date } = {}): Ticket | null {
  const items = coupon && coupon[kind];
  if (!coupon || !items || !items.length) return null;
  const rng = opts.rng || Math.random, now = opts.now || new Date();
  const prize = pickPrize(items, rng);
  if (!prize) return null;
  return { prize: prize.t, code: makeCode(rng), until: validUntil(now, coupon.days), terms: coupon.terms, note: coupon.note };
}

export function dayKey(now: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

/** One feeding per kind per day. getStore may throw or return null (private mode): then it counts per page visit only. */
export function feedLog(getStore: () => any, key = 'fk_ele_fed') {
  const mem: Record<string, { d: string; t: Ticket | null }> = {};
  const read = (): Record<string, any> => { try { const s = getStore(); const raw = s && s.getItem(key); const o = raw ? JSON.parse(raw) : {}; return o && typeof o === 'object' ? o : {}; } catch { return {}; } };
  const write = (o: any) => { try { const s = getStore(); if (s) s.setItem(key, JSON.stringify(o)); } catch { /* storage unavailable: memory only */ } };
  const get = (kind: Kind, now: Date) => { const e = mem[kind] || read()[kind]; return e && typeof e.d === 'string' && e.d === dayKey(now) ? (e as { d: string; t: Ticket | null }) : null; };
  return {
    get,
    done: (kind: Kind, now: Date) => !!get(kind, now),
    set(kind: Kind, now: Date, ticket: Ticket | null) { const e = { d: dayKey(now), t: ticket }; mem[kind] = e; const o = read(); o[kind] = e; write(o); },
  };
}

/** wa.me link; the message holds only the prize text and the code. */
export function claimLink(whatsapp: string, t: Ticket): string {
  return `https://wa.me/${String(whatsapp).replace(/\D/g, '')}?text=${encodeURIComponent(`${t.prize} - ${t.code}`)}`;
}
