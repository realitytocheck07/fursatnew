// Table-offer loader (build time). Same contract as news.ts: never throws, falls back to src/data/slots.json.
// Output is one compact object { default, slots, rules } that Base.astro embeds in every page.
import { sanityQuery } from './sanity.ts';
import type { SanityResult } from './sanity.ts';
import { cleanOffer, normTime, pct, isoDay } from '../../scripts/offer.ts';
import type { Offer } from '../../scripts/offer.ts';
import slotsJson from '../../data/slots.json' with { type: 'json' };

export const OFFER_QUERY = `*[_type == "tableOffer" && !(_id in path("drafts.**"))][0]{
  enabled, defaultDiscount,
  slotOverrides[]{ time, discount },
  dateRules[]{ fromDate, toDate, slots, discount }
}`; // field names follow studio/schemaTypes/tableOffer.js

export type OfferResult = { offer: Offer | null; source: 'sanity' | 'fallback' };
export type GetOfferOptions = {
  slots?: any;
  query?: (q: string) => Promise<SanityResult<any>>;
  log?: (line: string) => void;
};

const NONE: Offer = { default: 0, slots: {}, rules: [] };

/** Pure: today's behaviour. Each slot in slots.json carries its own discount. */
export function fallbackOffer(slots: any): Offer | null {
  if (!Array.isArray(slots)) return null;
  const map: Record<string, number> = {};
  for (const s of slots) {
    const t = normTime(s?.time), p = pct(Number(s?.discount) || 0);
    if (t && p !== null) map[t] = p;
  }
  return cleanOffer({ default: 0, slots: map, rules: [] });
}

/** Pure: a Sanity "tableOffer" document -> compact offer. null when unusable (caller falls back). Switch off -> no offer at all. */
export function buildFromSanity(doc: any): Offer | null {
  if (!doc || typeof doc !== 'object') return null;
  if (doc.enabled === false) return { ...NONE, slots: {}, rules: [] };
  const slots: Record<string, number> = {};
  for (const o of Array.isArray(doc.slotOverrides) ? doc.slotOverrides : []) {
    const t = normTime(o?.time), p = pct(o?.discount);
    if (t && p !== null) slots[t] = p;
  }
  const rules = (Array.isArray(doc.dateRules) ? doc.dateRules : []).map((r: any) => ({
    from: isoDay(r?.fromDate), to: isoDay(r?.toDate), slots: Array.isArray(r?.slots) ? r.slots : null, d: pct(r?.discount),
  }));
  return cleanOffer({ default: doc.defaultDiscount, slots, rules });
}

export async function getOffer(opts: GetOfferOptions = {}): Promise<OfferResult> {
  const log = opts.log || ((l: string) => console.log(l));
  const fallback = (reason: string): OfferResult => {
    let offer: Offer | null = null;
    try { offer = fallbackOffer(opts.slots ?? slotsJson); } catch { reason += '; slots.json unreadable'; }
    log(`[cms] offer: fallback (${reason})`);
    return { offer, source: 'fallback' };
  };
  try {
    const res = await (opts.query ? opts.query(OFFER_QUERY) : sanityQuery<any>(OFFER_QUERY));
    if (res.data === null || typeof res.data !== 'object') return fallback(res.reason || 'no offer document in Sanity');
    const offer = buildFromSanity(res.data);
    if (!offer) return fallback('offer document unusable');
    log(`[cms] offer: from Sanity (default ${offer.default}%, ${Object.keys(offer.slots).length} slot overrides, ${offer.rules.length} date rules)`);
    return { offer, source: 'sanity' };
  } catch {
    return fallback('unexpected error');
  }
}

let once: Promise<OfferResult> | null = null;
/** One lookup per build, shared by every page. */
export function getOfferOnce(): Promise<OfferResult> {
  return (once ??= getOffer());
}

/** JSON for the <script type="application/json"> tag; "<" is escaped so the data can never close the tag. */
export function offerJson(offer: Offer | null): string {
  return JSON.stringify(offer).replace(/</g, '\\u003c');
}
