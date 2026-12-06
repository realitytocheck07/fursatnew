// Run: node src/lib/cms/coupon.test.mjs   (no network, no packages). The fixtures below live only in this test; no prize is ever shipped.
import { getCoupon, buildCoupon, cleanCoupon, couponJson, pickPrize, makeCode, validUntil, resolveCoupon, feedLog, claimLink, CODE_ALPHABET } from './coupon.ts';

let fails = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : '  ' + extra}`); if (!ok) fails++; };
const quiet = () => {};
const doc = (o = {}) => ({ enabled: true, foodPrizes: [{ text: 'Fixture food prize', weight: 10 }], drinkPrizes: [{ text: 'Fixture drink prize', weight: 10 }], validDays: 7, termsText: 'Fixture terms.', ...o });
const seq = (...v) => { let i = 0; return () => v[Math.min(i++, v.length - 1)]; };
const NOW = new Date('2026-12-06T10:00:00+05:30');

// 1. disabled -> none; empty lists -> none
check('no document -> none', buildCoupon(null) === null && buildCoupon(undefined) === null);
check('enabled false -> none', buildCoupon(doc({ enabled: false })) === null);
check('enabled missing -> none', buildCoupon({ ...doc(), enabled: undefined }) === null);
check('both lists empty -> none', buildCoupon(doc({ foodPrizes: [], drinkPrizes: [] })) === null);
check('lists missing -> none', buildCoupon({ enabled: true }) === null);
check('blank prize text is dropped', buildCoupon(doc({ foodPrizes: [{ text: '   ', weight: 5 }], drinkPrizes: [] })) === null);
{
  const c = buildCoupon(doc({ drinkPrizes: [] }));
  check('one empty list: coupon exists, that kind gives nothing', c && resolveCoupon(c, 'drink', { rng: () => 0.5, now: NOW }) === null && resolveCoupon(c, 'food', { rng: () => 0.5, now: NOW }) !== null);
  check('resolve with no coupon -> none', resolveCoupon(null, 'food') === null);
}

// 2. clamping
{
  const c = buildCoupon(doc({ foodPrizes: [{ text: 'A', weight: 99 }, { text: 'B' }, { text: 'C', weight: 0 }], validDays: 400 }));
  check('weight clamps to 1..20, default 10', c.food.map((p) => p.w).join() === '20,10,1', JSON.stringify(c.food));
  check('validDays clamps to 30', c.days === 30);
  check('validDays default 7', buildCoupon(doc({ validDays: undefined })).days === 7);
}

// 3. weighted pick with an injected rng
{
  const items = [{ t: 'A', w: 1 }, { t: 'B', w: 10 }, { t: 'C', w: 9 }];   // total 20
  check('rng 0 -> first', pickPrize(items, () => 0).t === 'A');
  check('rng just under 1/20 -> first', pickPrize(items, () => 0.049).t === 'A');
  check('rng 1/20 -> second', pickPrize(items, () => 0.05).t === 'B');
  check('rng 0.5 -> second', pickPrize(items, () => 0.5).t === 'B');
  check('rng 0.56 -> third', pickPrize(items, () => 0.56).t === 'C');
  check('rng 0.999 -> last', pickPrize(items, () => 0.999).t === 'C');
  check('empty list -> null', pickPrize([], () => 0) === null);
  const hits = { A: 0, B: 0, C: 0 }; let s = 1; const lcg = () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296;
  for (let i = 0; i < 20000; i++) hits[pickPrize(items, lcg).t]++;
  check('weights are respected over many picks', hits.B > hits.C && hits.C > hits.A * 5 && hits.A > 600 && hits.A < 1400, JSON.stringify(hits));
}

// 4. code and expiry
{
  const t = resolveCoupon(buildCoupon(doc()), 'food', { rng: seq(0, 0, 0.5, 0.999, 0.25), now: NOW });
  check('code format FURSAT-XXXX from the alphabet', /^FURSAT-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{4}$/.test(t.code), t.code);
  check('code uses rng after the prize pick', t.code === 'FURSAT-' + CODE_ALPHABET[0] + CODE_ALPHABET[16] + CODE_ALPHABET[31] + CODE_ALPHABET[8], t.code);
  check('alphabet has no 0 O 1 I', !/[01OI]/.test(CODE_ALPHABET) && CODE_ALPHABET.length === 32);
  check('ticket carries prize text and terms from the data', t.prize === 'Fixture food prize' && t.terms === 'Fixture terms.');
  check('valid until = today + validDays (India date)', /13 Dec 2026/.test(t.until) && /13 Dec 2026/.test(validUntil(NOW, 7)) && /7 Jan 2027/.test(validUntil(NOW, 32)), t.until);
  check('10000 random codes are well-formed', Array.from({ length: 10000 }, () => makeCode()).every((c) => /^FURSAT-[A-HJ-NP-Z2-9]{4}$/.test(c)));
}

// 5. once per day per kind; storage unavailable
{
  const mk = () => { const m = {}; return { getItem: (k) => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); } }; };
  const store = mk(), log = feedLog(() => store);
  check('nothing fed at first', !log.done('food', NOW) && !log.done('drink', NOW));
  log.set('food', NOW, { prize: 'P', code: 'FURSAT-AAAA', until: 'x', terms: '', note: '' });
  check('food done today, drink not', log.done('food', NOW) && !log.done('drink', NOW));
  check('a second log object on the same storage sees it (survives reload)', feedLog(() => store).done('food', NOW));
  check('the stored ticket comes back', feedLog(() => store).get('food', NOW).t.code === 'FURSAT-AAAA');
  check('next day it is open again', !log.done('food', new Date('2026-12-07T09:00:00+05:30')));
  log.set('drink', NOW, null);
  check('a feeding with no coupon is still remembered', feedLog(() => store).done('drink', NOW) && feedLog(() => store).get('drink', NOW).t === null);
  const dead = feedLog(() => { throw new Error('denied'); });
  check('storage throws: nothing breaks, nothing done', dead.done('food', NOW) === false);
  dead.set('food', NOW, null);
  check('storage throws: still once per page visit', dead.done('food', NOW) === true && dead.done('drink', NOW) === false);
  const none = feedLog(() => null); none.set('drink', NOW, null);
  check('no storage object: works in memory', none.done('drink', NOW));
  const bad = mk(); bad.setItem('fk_ele_fed', '{not json'); check('corrupt storage value is ignored', feedLog(() => bad).done('food', NOW) === false);
}

// 6. loader: fallback, Sanity, JSON
{
  const lines = []; const log = (l) => lines.push(l);
  const a = await getCoupon({ query: async () => ({ data: null, reason: 'no network' }), log });
  check('unreachable -> no coupon + "[cms] coupon: fallback" logged', a.coupon === null && a.source === 'fallback' && /\[cms\] coupon: fallback/.test(lines[0]), lines.join('|'));
  const b = await getCoupon({ query: async () => { throw new Error('boom'); }, log: quiet });
  check('a throwing query never throws out', b.coupon === null && b.source === 'fallback');
  const c = await getCoupon({ query: async () => ({ data: null }), log: quiet });
  check('no document in Sanity -> fallback', c.coupon === null && c.source === 'fallback');
  const d = await getCoupon({ query: async () => ({ data: { enabled: false } }), log: quiet });
  check('document present but off -> sanity, no coupon', d.coupon === null && d.source === 'sanity');
  const e = await getCoupon({ query: async () => ({ data: doc() }), log: quiet });
  check('document on with prizes -> coupon', e.coupon && e.coupon.food.length === 1 && e.coupon.days === 7 && e.coupon.terms === 'Fixture terms.');
  check('couponJson of none is the text null (no offer text in the page)', couponJson(null) === 'null');
  check('couponJson escapes "<"', !couponJson(buildCoupon(doc({ termsText: 'a </script> b' }))).includes('<'));
  const rt = cleanCoupon(JSON.parse(couponJson(e.coupon)));
  check('the embedded JSON round-trips', rt && rt.food[0].t === 'Fixture food prize' && rt.days === 7);
  check('garbage embedded JSON -> none', cleanCoupon('x') === null && cleanCoupon({}) === null && cleanCoupon({ food: 'no' }) === null);
}

// 7. claim link carries only prize text and code
{
  const t = { prize: 'Fixture food prize', code: 'FURSAT-AB23', until: 'u', terms: 'secret terms', note: 'secret note' };
  const href = claimLink('+91 90596 70033', t), msg = decodeURIComponent(href.split('text=')[1]);
  check('claim link goes to the given number', href.startsWith('https://wa.me/919059670033?text='));
  check('message holds only prize text and code', msg === 'Fixture food prize - FURSAT-AB23' && !/secret/.test(msg), msg);
}

console.log(fails ? `\n${fails} FAILED` : '\nall passed');
process.exit(fails ? 1 : 0);
