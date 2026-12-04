// Run: node src/lib/cms/offer.test.mjs   (no network, no packages)
import { readFileSync } from 'node:fs';
import { getOffer, buildFromSanity, fallbackOffer, offerJson } from './offer.ts';
import { discountFor, cleanOffer, bestUpcoming, offerLine, normTime, istToday, addDays, SLOT_TIMES } from '../../scripts/offer.ts';

const slots = JSON.parse(readFileSync(new URL('../../data/slots.json', import.meta.url), 'utf8'));
let fails = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : '  ' + extra}`); if (!ok) fails++; };
const quiet = () => {};
const doc = (o = {}) => ({ enabled: true, defaultDiscount: 10, slotOverrides: [], dateRules: [], ...o });
const build = (o) => buildFromSanity(doc(o));

// 1. Precedence: date rule > slot override > default
{
  const o = build({ defaultDiscount: 10, slotOverrides: [{ time: '8 PM', discount: 20 }], dateRules: [{ fromDate: '2026-12-24', toDate: '2026-12-26', slots: ['8 PM'], discount: 30 }] });
  check('default applies to a plain slot', discountFor('2026-12-01', '1 PM', o) === 10);
  check('slot override beats default', discountFor('2026-12-01', '8 PM', o) === 20);
  check('date rule beats slot override', discountFor('2026-12-25', '8 PM', o) === 30);
  check('date rule for one slot leaves other slots alone', discountFor('2026-12-25', '7 PM', o) === 10);
}

// 2. All-slots rule, specific rule on top, later rule wins among equals
{
  const o = build({ dateRules: [
    { fromDate: '2026-12-20', toDate: '2026-12-31', slots: [], discount: 5 },
    { fromDate: '2026-12-24', toDate: '2026-12-25', slots: ['9 PM'], discount: 25 },
    { fromDate: '2026-12-22', toDate: '2026-12-23', slots: [], discount: 40 },
    { fromDate: '2026-12-22', toDate: '2026-12-23', slots: [], discount: 45 },
  ] });
  check('all-slots rule covers every slot', discountFor('2026-12-21', '12 PM', o) === 5 && discountFor('2026-12-21', '11 PM', o) === 5);
  check('slot-specific rule beats an all-slots rule on the same date', discountFor('2026-12-24', '9 PM', o) === 25 && discountFor('2026-12-24', '8 PM', o) === 5);
  check('later rule wins when two all-slots rules overlap', discountFor('2026-12-22', '8 PM', o) === 45);
}

// 3. Date edges (inclusive), same-day rule, IST helpers
{
  const o = build({ dateRules: [{ fromDate: '2026-12-10', toDate: '2026-12-12', slots: [], discount: 50 }, { fromDate: '2026-12-15', toDate: '2026-12-15', slots: [], discount: 60 }] });
  check('from day is inside', discountFor('2026-12-10', '8 PM', o) === 50);
  check('to day is inside', discountFor('2026-12-12', '8 PM', o) === 50);
  check('day before and day after are outside', discountFor('2026-12-09', '8 PM', o) === 10 && discountFor('2026-12-13', '8 PM', o) === 10);
  check('one-day rule (from = to)', discountFor('2026-12-15', '8 PM', o) === 60 && discountFor('2026-12-16', '8 PM', o) === 10);
  check('istToday: 20:00 UTC is already tomorrow in India', istToday(new Date('2026-11-14T20:00:00Z')) === '2026-11-15');
  check('istToday: 23:30 IST is still today', istToday(new Date('2026-11-14T23:30:00+05:30')) === '2026-11-14');
  check('addDays crosses month and year', addDays('2026-12-31', 1) === '2027-01-01' && addDays('2026-03-01', -1) === '2026-02-28');
}

// 4. 0 = no offer, also inside a rule; switch off
{
  const o = build({ defaultDiscount: 10, dateRules: [{ fromDate: '2026-12-01', toDate: '2026-12-31', slots: ['8 PM'], discount: 0 }] });
  check('rule with 0 switches the offer off for that date and slot', discountFor('2026-12-05', '8 PM', o) === 0 && discountFor('2026-12-05', '7 PM', o) === 10);
  check('default 0 = no offer', discountFor('2026-12-05', '7 PM', build({ defaultDiscount: 0 })) === 0);
  const off = build({ enabled: false, defaultDiscount: 40, slotOverrides: [{ time: '8 PM', discount: 50 }] });
  check('switch off: 0 everywhere', SLOT_TIMES.every((t) => discountFor('2026-12-05', t, off) === 0));
  check('switch off: line hidden', offerLine(off, '2026-12-03') === '');
  check('no offer object: 0 and hidden', discountFor('2026-12-05', '8 PM', null) === 0 && offerLine(null, '2026-12-03') === '');
}

// 5. Malformed data is ignored
{
  const o = build({
    defaultDiscount: 10,
    slotOverrides: [{ time: '8 PM', discount: 150 }, { time: '3 AM', discount: 20 }, { time: '9 PM', discount: 12.5 }, { time: '10 PM', discount: 18 }, null, 'x'],
    dateRules: [
      { fromDate: '2026-12-10', toDate: '2026-12-05', slots: [], discount: 30 },
      { fromDate: 'soon', toDate: '2026-12-05', slots: [], discount: 30 },
      { fromDate: '2026-02-30', toDate: '2026-03-02', slots: [], discount: 30 },
      { fromDate: '2026-12-01', toDate: '2026-12-31', slots: ['2 AM'], discount: 30 },
      { fromDate: '2026-12-01', toDate: '2026-12-31', slots: [], discount: -5 },
      { fromDate: '2026-12-01', toDate: '2026-12-31', slots: [], discount: 101 },
      { fromDate: '2026-12-01', toDate: '2026-12-31', slots: [], discount: 7.5 },
      null,
    ],
  });
  check('bad slot overrides dropped, good one kept', o.slots['8 PM'] === undefined && o.slots['9 PM'] === undefined && o.slots['10 PM'] === 18 && Object.keys(o.slots).length === 1, JSON.stringify(o.slots));
  check('every bad date rule dropped', o.rules.length === 0, JSON.stringify(o.rules));
  check('a bad slot list never widens a rule to every slot', discountFor('2026-12-05', '8 PM', o) === 10);
  check('unknown time or date asks resolve to 0', discountFor('2026-12-05', 'noon', o) === 0 && discountFor('05/12/2026', '8 PM', o) === 0);
  check('embedded data is cleaned too', cleanOffer({ default: 'x' }) === null && cleanOffer(null) === null && cleanOffer({ default: 5, slots: { '8 PM': 500, '9 PM': 9 }, rules: 'no' }).slots['9 PM'] === 9);
  check('unusable default: whole document rejected', buildFromSanity(doc({ defaultDiscount: 'ten' })) === null && buildFromSanity(doc({ defaultDiscount: 101 })) === null && buildFromSanity(null) === null);
  check('times are read in any common spelling', normTime('8 pm') === '8 PM' && normTime('8:00 PM') === '8 PM' && normTime('12PM') === '12 PM' && normTime('12 AM') === null);
}

// 6. Up to N% line: window of 30 days, wording unchanged when the number is the same everywhere
{
  const flat = build({ defaultDiscount: 10 });
  check('same everywhere: today\'s exact wording', offerLine(flat, '2026-12-03') === '10% off when you book online');
  const spike = build({ defaultDiscount: 10, dateRules: [{ fromDate: '2026-12-20', toDate: '2026-12-21', slots: [], discount: 25 }] });
  check('a better day inside 30 days: "Up to"', offerLine(spike, '2026-12-03') === 'Up to 25% off when you book online');
  check('window edge: day 30 is in, day 31 is out', bestUpcoming(build({ defaultDiscount: 10, dateRules: [{ fromDate: '2027-01-01', toDate: '2027-01-01', slots: [], discount: 30 }] }), '2026-12-03').max === 30 && bestUpcoming(build({ defaultDiscount: 10, dateRules: [{ fromDate: '2027-01-02', toDate: '2027-01-02', slots: [], discount: 30 }] }), '2026-12-03').max === 10);
  check('rule already over: ignored', offerLine(build({ defaultDiscount: 10, dateRules: [{ fromDate: '2026-11-01', toDate: '2026-11-30', slots: [], discount: 40 }] }), '2026-12-03') === '10% off when you book online');
  check('default 0 but one slot has an offer: "Up to"', offerLine(build({ defaultDiscount: 0, slotOverrides: [{ time: '8 PM', discount: 15 }] }), '2026-12-03') === 'Up to 15% off when you book online');
  check('everything 0: hidden', offerLine(build({ defaultDiscount: 0 }), '2026-12-03') === '');
}

// 7. Fallback = slots.json exactly
{
  const fb = fallbackOffer(slots);
  check('fallback gives every slot of slots.json its own discount', slots.every((s) => discountFor('2026-12-05', s.time, fb) === s.discount && discountFor('2027-03-01', s.time, fb) === s.discount));
  check('fallback line = today\'s text', offerLine(fb, '2026-12-03') === `${Math.max(...slots.map((s) => s.discount))}% off when you book online`);
  const mixed = fallbackOffer([{ time: '12 PM', discount: 10 }, { time: '1 PM', discount: 0 }]);
  check('fallback with a 0 slot: that slot has no offer', discountFor('2026-12-05', '1 PM', mixed) === 0 && discountFor('2026-12-05', '12 PM', mixed) === 10);
  check('slots.json unreadable: null, not a throw', fallbackOffer(undefined) === null);
}

// 8. getOffer never throws and falls back
{
  const q = (data, reason) => async () => ({ data, reason });
  const r1 = await getOffer({ query: q(null, 'Sanity unreachable'), log: quiet });
  check('no Sanity data: fallback, same numbers as slots.json', r1.source === 'fallback' && slots.every((s) => discountFor('2026-12-05', s.time, r1.offer) === s.discount));
  const r2 = await getOffer({ query: async () => { throw new Error('boom'); }, log: quiet });
  check('query throws: fallback', r2.source === 'fallback' && !!r2.offer);
  const r3 = await getOffer({ query: q({ enabled: true, defaultDiscount: 'bad' }), log: quiet });
  check('malformed document: fallback', r3.source === 'fallback');
  const r4 = await getOffer({ query: q(doc({ defaultDiscount: 15 })), log: quiet });
  check('good document: used', r4.source === 'sanity' && discountFor('2026-12-05', '8 PM', r4.offer) === 15);
  const r5 = await getOffer({ query: q(doc({ enabled: false })), log: quiet });
  check('switch off in Sanity: source sanity, no discount', r5.source === 'sanity' && discountFor('2026-12-05', '8 PM', r5.offer) === 0);
  const r6 = await getOffer({ query: q(null, 'x'), slots: 'broken', log: quiet });
  check('Sanity down and slots.json broken: offer null, no throw', r6.offer === null);
  const r7 = await getOffer({ query: q([1, 2]), log: quiet });
  check('array instead of document: fallback', r7.source === 'fallback');
  check('embedded JSON is compact and cannot close a script tag', offerJson(build({ defaultDiscount: 10 })) === '{"default":10,"slots":{},"rules":[]}' && offerJson(null) === 'null');
}

console.log(fails ? `\n${fails} FAILED` : '\nall passed');
process.exit(fails ? 1 : 0);
