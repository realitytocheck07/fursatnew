// Ask Fursat: phrase tests. Run: npm run build && node --test tests/
// Every phrase must give a correct answer or a deliberate fallback, and never a wrong card.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ask, items, A } from './ask-load.mjs';

const cats = (r) => (r.items || []).map((x) => x.it.c);
const kinds = (r) => (r.items || []).map((x) => x.it.k);
const words = (it) => new Set(A.norm(it.n + ' ' + (it.d || '') + ' ' + it.c).split(' ').map(A.stem));
const href = (r) => (r.ctas || []).map((c) => c.h).join(' ');
function check(q, spec, mode) {
  const r = ask(q, mode);
  const tag = `“${q}” -> ${r.type}`;
  assert.equal(r.type, spec.type || 'dishes', tag);
  if (r.type !== 'dishes') { if (spec.cta) assert.ok(href(r).includes(spec.cta), tag + ' cta ' + href(r)); if (spec.lead) assert.match(r.lead || '', spec.lead, tag); return r; }
  assert.ok(r.items.length > 0, tag + ' has no cards');
  if (!spec.liquor) assert.ok(r.items.every((x) => !x.it.a), tag + ' shows alcohol');
  if (spec.liquor) assert.ok(r.liquor && r.items.every((x) => x.it.a), tag + ' liquor items');
  if (spec.cats) assert.ok(cats(r).every((c) => spec.cats.includes(c)), tag + ' cats ' + cats(r));
  if (spec.kind) assert.ok(kinds(r).every((k) => k === spec.kind), tag + ' kinds ' + kinds(r));
  if (spec.veg) assert.ok(r.items.every((x) => x.it.v === 'veg' || x.it.v === 'opt'), tag + ' not veg');
  if (spec.nonveg) assert.ok(r.items.every((x) => x.it.v === 'nonveg' || x.it.v === 'opt'), tag + ' not non-veg');
  if (spec.max) assert.ok(r.items.every((x) => x.it.p <= spec.max), tag + ' over budget');
  if (spec.has) assert.ok(r.items.some((x) => spec.has.test(x.it.n)), tag + ' missing ' + spec.has);
  if (spec.not) assert.ok(r.items.every((x) => !spec.not.test(x.it.n)), tag + ' has ' + spec.not);
  if (spec.lead) assert.match(r.lead || '', spec.lead, tag + ' lead');
  if (spec.mustWord) { const w = A.stem(spec.mustWord); assert.ok(r.items.every((x) => words(x.it).has(w)), tag + ' off-topic card'); }
  return r;
}
const SOFT = ['Soft drinks'], FOODCAT = (c) => c;
/* 1. the owner's keywords (and the typos he typed) */
const OWNER = [
  ['hard', { liquor: true }], ['hard drinks', { liquor: true }], ['liquor', { liquor: true }], ['liquor menu', { liquor: true }], ['liquor menu for liquor', { liquor: true }],
  ['soft', { cats: SOFT, kind: 'drink' }], ['soft drinks', { cats: SOFT, kind: 'drink' }], ['cool', { kind: 'drink' }], ['drinks', { kind: 'drink' }], ['soft hard', { liquor: true }],
  ['veg', { veg: true }], ['non veg', { nonveg: true }], ['nonveg', { nonveg: true }], ['non-veg', { nonveg: true }],
  ['protein', { has: /egg|chicken|paneer|protein|fish|prawn|mutton|lamb|tofu|nuts/i }], ['calories', { lead: /calorie/i }], ['clarioe', { lead: /calorie/i }],
  ['gluten free', { type: 'info' }], ['gulten free', { type: 'info' }], ['spicy', {}], ['oil less', { lead: /oil/i }], ['healthy', {}], ['energy', { has: /red bull|coffee|frappe|smoothie/i, kind: 'drink' }],
  ['vibe', {}], ['lets rock', { not: /rocketmelon/i }], ['rock', { not: /rocketmelon/i }], ['let\u2019s rock', { not: /rocketmelon/i }], ['love u', { type: 'talk' }], ['love you', { type: 'talk' }],
  ['stomach filling', { cats: ['Biryani & rice', 'Mains', 'South Indian', 'Regional specials'] }], ['latest', { has: /./ }], ['couple', { cats: ['Desserts', 'Mocktails', 'Pasta', 'Pizza', 'Starters'] }],
  ['lovers', {}], ['husband wife', {}], ['kids', { cats: ['Kids menu', 'Pizza', 'Cookies', 'Milk shakes'] }], ['family', {}],
  ['menu', { type: 'route', cta: '/menu/' }], ['menu routing', { type: 'route', cta: '/menu/' }], ['order now', { type: 'route', cta: '/order/' }], ['order', { type: 'route', cta: '/order/' }]
];
const each = (list, fn) => { const bad = []; for (const x of list) { try { fn(x); } catch (e) { bad.push(String(e.message || e).split('\n')[0].slice(0, 140)); } } assert.equal(bad.length, 0, '\n' + bad.join('\n')); };
test('owner keywords', () => each(OWNER.flatMap(([q, s]) => ['food', 'drinks'].map((m) => [q, s, m])), ([q, s, m]) => check(q, s, m)));
/* 2. every dish word on the menu finds its dish, also with a typo */
const SKIP = new Set(['route', 'info', 'talk']);
const SIGW = new Set(['menu', 'order', 'catering', 'bar', 'cafe', 'story', 'venue', 'liquor', 'who', 'thanks', 'bye', 'love', 'joke', 'offers', 'special_diet'].flatMap((k) => A.LEX[k].flatMap((p) => A.norm(p).split(' ').map(A.stem))));
const NAMEW = [...new Set(items.filter((i) => i.k !== 'sree').flatMap((i) => A.norm(i.n).split(' ')).filter((w) => w.length >= 6 && /^[a-z]+$/.test(w)))].filter((w) => !['special', 'classic', 'chicken', 'cheese', 'fursat'].includes(w) && !SIGW.has(A.stem(w)));
test('dish words (' + NAMEW.length + ')', () => {
  each(NAMEW, (w) => {
    const r = ask(w);
    assert.ok(r.type === 'dishes' && r.items.length, '“' + w + '” -> ' + r.type);
    assert.ok(r.items.some((x) => words(x.it).has(A.stem(w))), '“' + w + '” top cards do not contain it');
  });
});
test('typos still find the dish', () => {
  let n = 0, bad = [];
  for (const w of NAMEW.slice(0, 60)) { const t = w.slice(0, 2) + w[3] + w[2] + w.slice(4); const r = ask(t); n++; if (!(r.type === 'dishes' && r.items.some((x) => words(x.it).has(A.stem(w))))) bad.push(t + '/' + w); }
  assert.ok(bad.length <= n * 0.1, 'typo misses: ' + bad.join(', '));
});
/* 3. moods, words, Hinglish, Telugu, emoji */
const MOOD = [
  ['i am hungry', {}], ['bhookh lagi hai', {}], ['pet bhar', {}], ['aakali', {}], ['starving', {}], ['heavy meal', {}], ['full meal', {}], ['lunch', {}], ['dinner', {}], ['thali', {}],
  ['its raining', {}], ['barish', {}], ['monsoon', {}], ['cold weather', {}], ['comfort food', {}], ['feeling sad', {}], ['tired', {}], ['stress', {}],
  ['something sweet', { has: /./ }], ['dessert', { cats: ['Desserts'] }], ['meetha', {}], ['chocolate', {}], ['icecream', {}], ['ice cream', {}], ['cake', {}], ['treat', {}], ['sweet tooth', {}],
  ['coffee', { kind: 'drink' }], ['kaapi', { kind: 'drink' }], ['latte', { kind: 'drink' }], ['cappuccino', { kind: 'drink' }], ['cold coffee', { kind: 'drink' }], ['tea', { kind: 'drink' }], ['chai', { kind: 'drink' }], ['green tea', { kind: 'drink' }],
  ['thanda', { kind: 'drink' }], ['refreshing', { kind: 'drink' }], ['summer', { kind: 'drink' }], ['thirsty', { kind: 'drink' }], ['pyaas', { kind: 'drink' }], ['mocktail', { kind: 'drink' }], ['mocktails', { kind: 'drink' }], ['juice', { kind: 'drink' }], ['milkshake', { kind: 'drink' }], ['smoothie', { kind: 'drink' }], ['shake', { kind: 'drink' }],
  ['coke', { cats: SOFT }], ['pepsi', {}], ['red bull', { has: /red bull/i }], ['soda', { kind: 'drink' }], ['water', {}], ['cold drink', { cats: SOFT }],
  ['karam', {}], ['teekha', {}], ['guntur', {}], ['mirchi', {}], ['very spicy', {}], ['not spicy', { has: /./ }], ['mild', { has: /./ }],
  ['light', {}], ['salad', { cats: ['Salads', 'Healthy bowls'] }], ['diet', {}], ['grilled', {}], ['keto', { lead: /calorie|oil/i }], ['low carb', { lead: /calorie|oil/i }], ['sugar free', { lead: /calorie|oil/i }], ['weight loss', {}],
  ['breakfast', { cats: ['All day breakfast', 'Finger bites', 'Cookies'] }], ['morning', {}], ['brunch', {}],
  ['kid', {}], ['children', {}], ['baby', {}], ['little one', {}], ['bachcha', {}],
  ['snack', {}], ['starters', { cats: ['Starters', 'Quick bites', 'Finger bites'] }], ['bites', {}], ['chakna', {}], ['finger food', {}],
  ['party', {}], ['birthday', {}], ['friends', {}], ['group', {}], ['sharing', {}], ['platter', {}], ['kitty', {}], ['celebration', {}], ['get together', {}],
  ['romantic', {}], ['date night', {}], ['anniversary', {}], ['wife', {}], ['husband', {}], ['girlfriend', {}], ['valentine', {}], ['candle light', {}], ['table for two', {}],
  ['parents', {}], ['mom', {}], ['grandparents', {}], ['joint family', {}],
  ['vibes', {}], ['masti', {}], ['party mood', {}], ['josh', {}],
  ['biriyani', { has: /biryani|pulao|rice/i }], ['biryani', {}], ['pizza', { cats: ['Pizza', 'Kids menu'] }], ['pizaa', { cats: ['Pizza', 'Kids menu'] }], ['pasta', { cats: ['Pasta'] }], ['momos', { cats: ['Momos'] }], ['burger', { cats: ['Sandwiches & burgers'] }], ['sandwich', {}], ['noodles', {}], ['chinese', {}], ['naan', { cats: ['Breads'] }], ['roti', {}], ['soup', { cats: ['Soups'] }], ['kebab', {}], ['tikka', {}], ['curry', {}], ['gongura', {}], ['kodi', {}], ['andhra', {}], ['telangana', {}], ['hyderabadi', {}],
  ['chicken', { nonveg: true }], ['mutton', { nonveg: true }], ['egg', {}], ['fish', {}], ['prawns', {}], ['paneer', { veg: true }], ['mushroom', {}], ['vegetarian', { veg: true }], ['pure veg', { veg: true }], ['veggie', { veg: true }],
  ['\u{1F336}\uFE0F', {}], ['\u{1F355}', { cats: ['Pizza', 'Kids menu'] }], ['\u2615', { kind: 'drink' }], ['\u{1F370}', {}], ['\u{1F37A}', { liquor: true }], ['\u2764\uFE0F', { type: 'talk' }]
];
test('moods and words (' + MOOD.length + ')', () => { each(MOOD, ([q, s]) => check(q, s)); });
/* 4. combinations: mood x diet x budget must respect every filter */
const TH = ['spicy', 'sweet', 'coffee', 'snack', 'light', 'hungry', 'kids', 'party', 'dessert', 'biryani', 'starters', 'drinks'], DI = ['', 'veg', 'non veg'], BU = ['', 'under 300', 'under 200', 'below 500', '\u20b9250', 'under 150'];
test('combinations (' + TH.length * DI.length * BU.length + ')', () => {
  let fb = 0, n = 0;
  for (const t of TH) for (const d of DI) for (const b of BU) {
    const q = [t, d, b].filter(Boolean).join(' '), r = ask(q); n++;
    const cs = { spicy: null, sweet: ['Desserts', 'Cookies', 'Milk shakes'], coffee: ['Hot coffee', 'Cold coffee & frappes', 'Iced coffee'], snack: ['Starters', 'Quick bites', 'Finger bites'], light: ['Salads', 'Healthy bowls', 'Soups'], hungry: ['Biryani & rice', 'Mains', 'South Indian', 'Regional specials'], kids: ['Kids menu', 'Pizza', 'Cookies', 'Milk shakes'], party: ['Starters', 'Pizza', 'Quick bites', 'Desserts', 'Finger bites', 'Mocktails'], dessert: ['Desserts'], biryani: ['Biryani & rice'], starters: ['Starters', 'Quick bites', 'Finger bites'], drinks: null }[t];
    const mx = (q.match(/(\d{3})/) || [])[1];
    const exists = items.some((i) => i.k !== 'sree' && !i.a && (!mx || i.p <= +mx) && (d !== 'veg' || i.v === 'veg' || i.v === 'opt') && (d !== 'non veg' || i.v === 'nonveg' || i.v === 'opt') && (t === 'spicy' ? i.s : t === 'drinks' ? i.k === 'drink' : cs.includes(i.c)));
    if (r.type === 'fallback') { assert.ok(!exists, q + ' fell back although a dish exists'); fb++; continue; }
    assert.ok(['dishes', 'info', 'talk', 'route'].includes(r.type), q + ' -> ' + r.type);
    const max = (q.match(/(\d{3})/) || [])[1];
    for (const x of r.items || []) {
      if (max) assert.ok(x.it.p <= +max, q + ' over budget: ' + x.it.n + ' ' + x.it.p);
      if (d === 'veg') assert.ok(x.it.v === 'veg' || x.it.v === 'opt', q + ' not veg: ' + x.it.n);
      if (d === 'non veg') assert.ok(x.it.v === 'nonveg' || x.it.v === 'opt', q + ' not non-veg: ' + x.it.n);
      assert.ok(!x.it.a, q + ' alcohol');
    }
  }
  console.log('   combinations with no dish (genuinely empty):', fb, 'of', n);
});
test('chef special and todays special show specials, not the Story page', () => { for (const q of ['chef special', "chef's special", 'chefs special', 'todays special', "today's special", 'special']) { const r = ask(q); assert.equal(r.type, 'dishes', q); assert.ok(!href(r).includes('/story/'), q + ' went to story'); } for (const q of ['who is the chef', 'chef', 'our story']) assert.ok(href(ask(q)).includes('/story/'), q + ' should still go to story'); });
/* 5. routes, facts we do not have, small talk */
const ROUTE = [
  ['menu', '/menu/'], ['full menu', '/menu/'], ['show me the menu', '/menu/'], ['menu card', '/menu/'], ['see menu', '/menu/'], ['whats on the menu', '/menu/'], ['what do you serve', '/menu/'], ['price list', '/menu/'],
  ['order now', '/order/'], ['order online', '/order/'], ['takeaway', '/order/'], ['delivery', '/order/'], ['swiggy', '/order/'], ['zomato', '/order/'], ['pickup', '/order/'], ['parcel', '/order/'], ['place an order', '/order/'],
  ['catering', '/catering/'], ['bulk order', '/catering/'], ['wedding', '/catering/'], ['buffet', '/catering/'], ['cafe', '/cafe/'], ['laptop', '/cafe/'], ['our story', '/story/'], ['about us', '/story/'], ['who owns fursat', '/story/'], ['restaurant', '/restaurant-bar/'], ['dine in', '/restaurant-bar/']
];
test('routes (' + ROUTE.length + ')', () => { each(ROUTE, ([q, c]) => check(q, { type: 'route', cta: c })); });
const INFO = ['wifi', 'wi-fi', 'live music', 'dj', 'parking fee', 'valet', 'ac', 'smoking area', 'hookah', 'rooftop', 'pets allowed', 'dog', 'wheelchair', 'upi', 'card payment', 'gst', 'service charge', 'dress code', 'corkage', 'outside food', 'photoshoot', 'ipl match', 'karaoke', 'capacity', 'high chair', 'birthday decoration', 'offers', 'discount', 'coupon', 'happy hour', 'deals'];
test('facts we do not have go to the team (' + INFO.length + ')', () => { each(INFO, (q) => { const r = ask(q); assert.ok(r.type === 'info' || (q === 'parking fee' && r.type !== 'dishes'), q + ' -> ' + r.type); assert.ok(!(r.items || []).length, q + ' invented dishes'); }); });
const SAFE = ['gluten free', 'gluten', 'allergy', 'nut allergy', 'peanut allergy', 'halal', 'jain', 'vegan', 'eggless', 'no onion no garlic', 'dairy free', 'lactose', 'celiac', 'allergic to nuts'];
test('allergy and special diets never get dish claims (' + SAFE.length + ')', () => { each(SAFE, (q) => { const r = ask(q); assert.equal(r.type, 'info', q); assert.ok(!(r.items || []).length, q); assert.ok(/team|kitchen/i.test(r.lead), q); }); });
const TALK = ['thanks', 'thank you', 'thx', 'dhanyavad', 'bye', 'goodbye', 'see you', 'love you', 'love u', 'luv u', 'who are you', 'what can you do', 'help', 'tell me a joke', 'are you a bot', 'awesome', 'amazing'];
test('small talk (' + TALK.length + ')', () => { each(TALK, (q) => { const r = ask(q); assert.equal(r.type, 'talk', q + ' -> ' + r.type); }); });
const LIQ = ['beer', 'whisky', 'whiskey', 'wine', 'vodka', 'rum', 'cocktail', 'cocktails', 'alcohol', 'booze', 'scotch', 'tequila', 'gin', 'kingfisher', 'b52', 'daaru', 'tipsy', 'bar menu', 'liquor', 'hard drink'];
test('liquor words only show the cocktail list with the 21+ note (' + LIQ.length + ')', () => { each(LIQ, (q) => { const r = ask(q); assert.ok(r.liquor, q + ' -> ' + r.type); assert.ok(r.fine.some((f) => /21/.test(f)), q); }); });
test('nothing else ever shows alcohol, in any mode', () => { for (const q of ['special menu', 'special', 'drinks', 'cool', 'mocktail', 'party', 'celebration', 'latest']) for (const mode of ['food', 'drinks', 'sree']) { const r = ask(q, mode); if (!r.liquor) assert.ok((r.items || []).every((x) => !x.it.a), q + ' ' + mode); } });
test('words that used to give a wrong card', () => {
  assert.ok(!ask('rock').items.some((x) => /rocketmelon/i.test(x.it.n)));
  assert.equal(ask('menu').type, 'route');
  assert.ok(ask('soft').items.every((x) => x.it.c === 'Soft drinks'));
  assert.ok(ask('hard drinks').liquor);
  assert.ok(ask('kids menu').items.every((x) => x.it.c === 'Kids menu' || x.it.k !== 'sree'));
});
test('nonsense gets the fallback, with a way forward', () => { for (const q of ['asdfgh', 'xyzzy', 'qwerty uiop', 'zzzz']) { const r = ask(q); assert.equal(r.type, 'fallback', q); assert.ok(r.ctas.length >= 1 && r.chips.length >= 1); } });
test('empty input', () => { assert.equal(ask('').type, 'empty'); assert.equal(ask('   ').type, 'empty'); });
