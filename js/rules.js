/*
 * DOAL FOODS — Order Desk
 * One front door, two lanes:
 *   FAMILY  — a household orders pans/trays of food for a date (paid in full before cooking)
 *   EVENT   — a party, church event or celebration books a date (quote → deposit → balance)
 *
 * Every rule and guard lives HERE, in code. The UI and the test suite call the same functions.
 * Prices, lead times, deposit terms and capacities are placeholders for DOAL FOODS to confirm.
 */
(function (global) {
  'use strict';

  // ------------------------------------------------------------------ DATA
  const pan = (half, full) => [
    { size: 'half', label: 'Half pan', price: half, servings: 12 },
    { size: 'full', label: 'Full pan', price: full, servings: 25 }
  ];
  const DEFAULT_MENU = [
    { id: 'jollof', photo: 'https://upload.wikimedia.org/wikipedia/commons/thumb/f/fb/Spicy_jollof_rice_and_fried_beef.jpg/500px-Spicy_jollof_rice_and_fried_beef.jpg', desc: 'Smoky party-style jollof cooked in a rich tomato and pepper base.',   name: 'Jollof Rice',              kind: 'main',    sizes: pan(70, 130),  allergens: [] },
    { id: 'fried', photo: 'https://upload.wikimedia.org/wikipedia/commons/thumb/2/29/Fried_rice_and_chicken_garnished_with_sweet_corn%2C_carrot_and_green_peas.jpg/500px-Fried_rice_and_chicken_garnished_with_sweet_corn%2C_carrot_and_green_peas.jpg', desc: 'Nigerian fried rice with mixed vegetables, liver and shrimp.',    name: 'Fried Rice',               kind: 'main',    sizes: pan(80, 150),  allergens: ['shellfish (shrimp)'] },
    { id: 'ofada', photo: 'https://upload.wikimedia.org/wikipedia/commons/thumb/3/3d/Ofada_Rice_and_stew_on_leaf.jpg/500px-Ofada_Rice_and_stew_on_leaf.jpg', desc: 'Local ofada rice with the classic green-pepper ayamase sauce.',    name: 'White Rice & Ofada Sauce', kind: 'main',    sizes: pan(90, 170),  allergens: ['crayfish', 'locust bean'] },
    { id: 'beans', photo: 'https://upload.wikimedia.org/wikipedia/commons/thumb/6/68/Ewa_agoyin.jpg/500px-Ewa_agoyin.jpg', desc: 'Slow-cooked honey beans in palm-oil pepper sauce.',    name: 'Beans & Sauce',            kind: 'main',    sizes: pan(60, 110),  allergens: ['crayfish'] },
    { id: 'porridge', photo: 'https://upload.wikimedia.org/wikipedia/commons/thumb/7/72/%C3%80s%C3%A1r%C3%B3_%28Yam_Porridge%29.jpg/500px-%C3%80s%C3%A1r%C3%B3_%28Yam_Porridge%29.jpg', desc: 'Soft yam porridge (asaro) in a peppery palm-oil sauce.', name: 'Porridge & Sauce',         kind: 'main',    sizes: pan(60, 110),  allergens: ['crayfish'] },
    { id: 'eforiro', photo: 'https://upload.wikimedia.org/wikipedia/commons/thumb/6/6a/Efo_riro.jpg/500px-Efo_riro.jpg', desc: 'Spinach stew with peppers, locust beans and assorted meat.',  name: 'Efo Riro',                 kind: 'soup',    sizes: pan(90, 170),  allergens: ['crayfish', 'fish'] },
    { id: 'egusi', photo: 'https://upload.wikimedia.org/wikipedia/commons/thumb/8/84/Egusi_soup_with_ponmo_and_beef.jpg/500px-Egusi_soup_with_ponmo_and_beef.jpg', desc: 'Ground melon-seed soup with leafy greens.',    name: 'Egusi',                    kind: 'soup',    sizes: pan(90, 170),  allergens: ['melon seed', 'crayfish', 'fish'] },
    { id: 'pchicken', photo: 'https://upload.wikimedia.org/wikipedia/commons/thumb/0/08/Bowl_full_of_peppered_chickens.jpg/500px-Bowl_full_of_peppered_chickens.jpg', desc: 'Seasoned chicken, fried and tossed in pepper sauce.', name: 'Peppered Chicken',         kind: 'protein', sizes: pan(80, 150),  allergens: [] },
    { id: 'pbeef', photo: 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/a4/Well_fried_beef.jpg/500px-Well_fried_beef.jpg', desc: 'Tender beef chunks in spicy pepper sauce.',    name: 'Peppered Beef',            kind: 'protein', sizes: pan(90, 170),  allergens: [] },
    { id: 'assorted', photo: 'https://upload.wikimedia.org/wikipedia/commons/thumb/2/2c/Local_assorted_meat_stew_in_Nigeria.jpg/500px-Local_assorted_meat_stew_in_Nigeria.jpg', desc: 'Beef, tripe and cow skin in rich tomato stew.', name: 'Assorted Stew',            kind: 'protein', sizes: pan(100, 190), allergens: ['offal'] },
    { id: 'pfish', photo: 'https://upload.wikimedia.org/wikipedia/commons/thumb/d/dd/Peppered_Grilled_fish_with_fried_Irish%2C_ketchup_and_lemon.jpg/500px-Peppered_Grilled_fish_with_fried_Irish%2C_ketchup_and_lemon.jpg', desc: 'Fried fish finished in a peppery tomato sauce.',    name: 'Peppered Fish',            kind: 'protein', sizes: pan(100, 190), allergens: ['fish'] },
    { id: 'pgoat', photo: 'https://upload.wikimedia.org/wikipedia/commons/thumb/6/6b/Peppered_goat_meat.jpg/500px-Peppered_goat_meat.jpg', desc: 'Goat meat, slow-cooked then peppered.',    name: 'Peppered Goat Meat',       kind: 'protein', sizes: pan(110, 210), allergens: [] },
    { id: 'amala', photo: 'https://upload.wikimedia.org/wikipedia/commons/thumb/1/1b/Amala_and_Gbegiri_with_Ewedu_soup.jpg/500px-Amala_and_Gbegiri_with_Ewedu_soup.jpg', desc: 'Yam-flour amala with gbegiri bean soup and ewedu, served hot on the spot.',    name: 'Amala, Gbegiri & Ewedu',   kind: 'plate',   sizes: [{ size: 'plate', label: 'Plate', price: 16, servings: 1 }], allergens: ['crayfish', 'locust bean'] },
    { id: 'moinmoin', photo: 'https://upload.wikimedia.org/wikipedia/commons/thumb/2/24/Moin_Moin.jpg/500px-Moin_Moin.jpg', desc: 'Steamed bean pudding with egg and fish, wrapped in leaves.', name: 'Moin Moin',                kind: 'side',    sizes: [{ size: 'each', label: 'Wrap', price: 4, servings: 1 }], allergens: ['egg', 'fish', 'crayfish'] }
  ];

  const DEFAULT_SETTINGS = {
    orderingOpen: true,          // KILL SWITCH
    businessName: 'DOAL FOODS',
    tagline: 'Home-style Nigerian cooking for your family and your events',
    announcement: '',            // banner text customers see at the top of the order page
    dayServingsCap: 400,         // THE setting that matters most: servings the kitchen can produce per day
    maxEventsPerDay: 1,          // events that can be served on one date
    familyLeadHours: 48,         // family orders need at least this much notice
    familyMinOrder: 50,          // $
    largeFamilyServings: 60,     // family orders above this go to the owner
    eventLeadDays: 14,           // events need at least this much notice
    eventMinGuests: 20,
    eventMaxGuests: 600,
    dishShare: 0.6,              // planning rule: each chosen dish is sized to serve 60% of guests
    depositPct: 50,              // event deposit, % of quote
    depositDueDays: 3,           // days after quote approval to pay the deposit, else the date is released
    balanceDueDaysBefore: 2,     // event balance due this many days before the event
    guestLockDays: 7,            // final guest count locks this many days before the event
    refundCutoffDays: 14,        // cancel at least this many days out → deposit refunded; later → forfeited
    eventNoRefundDays: 3,        // cancel inside this many days of the event → nothing refunded (food is bought)
    familyFullRefundHours: 48,   // family order cancelled at least this many hours ahead → full refund
    familyPartRefundHours: 24,   // between this and the line above → partial refund
    familyPartRefundPct: 50,     // % refunded in the partial window; inside it → no refund
    serviceArea: 'Rowlett, Garland, Rockwall & the DFW east side',
    contactPhone: '',            // shown in the footer when filled in
    contactEmail: '',
    maxDiscountPct: 10,
    staffHourly: 30,             // serving staff, $ per person-hour
    deliveryFee: 25,
    deliveryZips: ['75088', '75089', '75030', '75040', '75041', '75042', '75043', '75044', '75048', '75098', '75182', '75081', '75080', '75082', '75150', '75149', '75087', '75032'],
    payHandle: 'Zelle or Cash App (details sent with your confirmation)',
    backendUrl: '',              // Google Apps Script web-app URL that stores orders in the Google Sheet (published)
    syncKey: '',                 // kitchen key for reading/updating the sheet (NEVER published)
    ownerPin: '2468',
    helperPin: '1357',
    clockOverride: null
  };

  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function createStore(seed) {
    const s = { version: 2, catalogVersion: 0, menu: clone(DEFAULT_MENU), settings: clone(DEFAULT_SETTINGS), orders: [], audit: [], seq: 100 };
    if (seed) Object.assign(s, clone(seed));
    Object.keys(DEFAULT_SETTINGS).forEach(k => { if (!(k in s.settings)) s.settings[k] = clone(DEFAULT_SETTINGS[k]); });
    return s;
  }

  // ------------------------------------------------------------------ TIME & HELPERS
  function now(store) { const o = store.settings.clockOverride; return o ? new Date(o) : new Date(); }
  const pad = n => String(n).padStart(2, '0');
  function isoDate(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function parseDate(iso) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
    if (!m) return null;
    const d = new Date(+m[1], +m[2] - 1, +m[3]);
    return isNaN(d) ? null : d;
  }
  function at(iso, hhmm) { const d = parseDate(iso); if (!d) return null; const t = /^(\d{1,2}):(\d{2})$/.exec(hhmm || '12:00') || [0, 12, 0]; d.setHours(+t[1], +t[2], 0, 0); return d; }
  function addDays(d, n) { const x = new Date(d); x.setDate(x.getDate() + n); return x; }
  function daysUntil(store, iso) { const d = parseDate(iso); const t = now(store); const today = new Date(t.getFullYear(), t.getMonth(), t.getDate()); return Math.round((d - today) / 864e5); }
  const digits = p => String(p || '').replace(/\D/g, '');
  function normPhone(p) { let d = digits(p); if (d.length === 11 && d[0] === '1') d = d.slice(1); return d; }
  const cents = x => Math.round(Number(x) * 100);
  const money = x => '$' + Number(x).toFixed(2);
  const menuItem = (s, id) => s.menu.find(m => m.id === id);
  const sizeOf = (m, size) => m && m.sizes.find(z => z.size === size);
  const getOrder = (s, id) => s.orders.find(o => o.id === String(id || '').trim().toUpperCase());

  function fnv(str) { let h = 0x811c9dc5; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return ('00000000' + h.toString(16)).slice(-8); }

  // ------------------------------------------------------------------ OBSERVE
  function audit(store, actor, action, orderId, detail) {
    const prev = store.audit.length ? store.audit[store.audit.length - 1].hash : '00000000';
    const e = { at: now(store).toISOString(), actor: actor, action: action, orderId: orderId || null, detail: detail || '' };
    e.hash = fnv([prev, e.at, e.actor, e.action, e.orderId, e.detail].join('|'));
    store.audit.push(e);
    if (orderId) { const o = store.orders.find(x => x.id === orderId); if (o) { o.updatedAt = e.at; o.rev = (o.rev || 0) + 1; } }
    return e;
  }
  function verifyAudit(store) {
    let prev = '00000000';
    for (let i = 0; i < store.audit.length; i++) {
      const e = store.audit[i];
      if (fnv([prev, e.at, e.actor, e.action, e.orderId, e.detail].join('|')) !== e.hash) return i;
      prev = e.hash;
    }
    return -1;
  }

  function statusOf(o) {
    if (o.cancelled) return 'CANCELLED';
    if (o.lane === 'family') {
      if (o.completed) return 'COMPLETED';
      if (o.confirmed) return 'CONFIRMED';
      if (o.reviewRequired && !o.reviewCleared) return 'NEEDS_REVIEW';
      return 'AWAITING_PAYMENT';
    }
    if (o.completed) return 'SERVED';
    if (!o.quoteApproved) return 'NEEDS_QUOTE';
    if (o.paidToDate >= o.total && o.total > 0) return 'PAID_IN_FULL';
    if (o.depositPaid) return 'BOOKED';
    return 'AWAITING_DEPOSIT';
  }
  const HOLDS = ['NEEDS_REVIEW', 'AWAITING_PAYMENT', 'CONFIRMED', 'COMPLETED', 'NEEDS_QUOTE', 'AWAITING_DEPOSIT', 'BOOKED', 'PAID_IN_FULL', 'SERVED'];

  // ------------------------------------------------------------------ DECIDE: price & quantities (rules)
  /** Price ALWAYS comes from the menu. Any price or total sent by a client is ignored. */
  function priceLines(store, lines) {
    const out = []; let sub = 0, servings = 0;
    (lines || []).forEach(l => {
      const m = menuItem(store, l.id), z = sizeOf(m, l.size), q = Number(l.qty);
      if (!m || !z || !Number.isInteger(q) || q <= 0) return;
      out.push({ id: m.id, name: m.name, size: z.size, label: z.label, qty: q, unit: z.price, line: (cents(z.price) * q) / 100, servings: z.servings * q });
      sub += cents(z.price) * q; servings += z.servings * q;
    });
    return { lines: out, subtotal: sub / 100, servings: servings };
  }

  const SPICE = ['Mild', 'Medium', 'Hot', 'Extra hot'];
  /** Planning RULE for events: each chosen pan dish serves dishShare × guests; plate/each items are one per guest. */
  /** How many guests a chosen dish is planned for: the customer's own number, else the rule (pans: dishShare × guests; plates: everyone). */
  function eatersFor(store, guests, m, plan) {
    const n = Number(plan && plan.eaters);
    if (Number.isInteger(n) && n >= 1 && n <= guests) return n;
    return m.sizes[0].size === 'plate' || m.sizes[0].size === 'each' ? guests : Math.ceil(guests * store.settings.dishShare);
  }
  function suggestEventLines(store, guests, dishIds, plans) {
    const out = [];
    (dishIds || []).forEach(id => {
      const m = menuItem(store, id); if (!m) return;
      const eat = eatersFor(store, guests, m, (plans || {})[id]);
      if (m.sizes[0].size === 'plate' || m.sizes[0].size === 'each') { out.push({ id: id, size: m.sizes[0].size, qty: eat }); return; }
      let need = eat;
      const full = Math.floor(need / 25); need -= full * 25;
      let half = 0, extraFull = 0;
      if (need > 12) extraFull = 1; else if (need > 0) half = 1;
      if (full + extraFull) out.push({ id: id, size: 'full', qty: full + extraFull });
      if (half) out.push({ id: id, size: 'half', qty: half });
    });
    return out;
  }

  function quoteTotals(store, o) {
    const p = priceLines(store, o.lines);
    const staff = cents(store.settings.staffHourly) * (o.staffCount || 0) * (o.staffHours || 0);
    const fee = o.delivery ? cents(store.settings.deliveryFee) : 0;
    const disc = Math.round((p.subtotal * 100) * (o.discountPct || 0) / 100);
    const total = cents(p.subtotal) + staff + fee - disc;
    return { lines: p.lines, subtotal: p.subtotal, staff: staff / 100, deliveryFee: fee / 100, discount: disc / 100, total: total / 100, servings: p.servings };
  }

  function usage(store, date, excludeId) {
    let servings = 0, events = 0;
    store.orders.forEach(o => {
      if (o.date !== date || o.id === excludeId || HOLDS.indexOf(statusOf(o)) < 0) return;
      servings += o.servings; if (o.lane === 'event') events++;
    });
    return { servings: servings, events: events };
  }

  const sig = lines => (lines || []).filter(l => Number(l.qty) > 0).map(l => l.id + ':' + l.size + 'x' + Number(l.qty)).sort().join(',');

  /** Order numbers must be unique across every phone and laptop, so customer orders get a random code. Demo data keeps DF-101… */
  const ID_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  function newId(store, actor) {
    store.seq++;
    if (actor === 'system') return 'DF-' + store.seq;
    let id;
    do { id = 'DF-'; for (let i = 0; i < 6; i++) id += ID_CHARS[Math.floor(Math.random() * ID_CHARS.length)]; } while (store.orders.some(o => o.id === id));
    return id;
  }
  function validEmail(e) { return e === '' || /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e); }

  function fail(store, actor, action, id, code, msg) { audit(store, actor, action + '_BLOCKED', id, code); return { ok: false, errors: [{ code: code, msg: msg }] }; }
  function reject(store, actor, errors) { audit(store, actor, 'REQUEST_REJECTED', null, errors.map(e => e.code).join(',')); return { ok: false, errors: errors }; }

  function commonChecks(store, input, errors, actor, isEvent) {
    const name = String(input.name || '').trim(), phone = normPhone(input.phone);
    if (actor === 'customer' && !input.agreeTerms) errors.push({ code: 'TERMS', msg: 'Please tick that you have read the cancellation and refund policy.' });
    if (name.length < 2) errors.push({ code: 'NAME', msg: 'Please enter your name.' });
    if (phone.length !== 10) errors.push({ code: 'PHONE', msg: 'Please enter a 10-digit US phone number.' });
    if (input.delivery) {
      const zip = digits(input.zip).slice(0, 5);
      if (!/^\d{5}$/.test(zip)) errors.push({ code: 'ZIP', msg: 'Please enter the 5-digit ZIP of the ' + (isEvent ? 'venue' : 'delivery address') + '.' });
      else if (!isEvent && store.settings.deliveryZips.indexOf(zip) < 0) errors.push({ code: 'OUT_OF_ZONE', msg: 'We do not deliver to ZIP ' + zip + '. Pickup is available.' });
      if (String(input.address || '').trim().length < 5) errors.push({ code: 'ADDRESS', msg: isEvent ? 'Please enter the event venue address.' : 'Please enter the delivery address.' });
    }
    if (!parseDate(input.date)) errors.push({ code: 'DATE', msg: 'Please choose a date.' });
    const email = String(input.email || '').trim().toLowerCase();
    if (!validEmail(email)) errors.push({ code: 'EMAIL', msg: 'That email address does not look right (or leave it empty).' });
    return { name: name, phone: phone, email: email };
  }

  function capacityChecks(store, date, servings, isEvent, errors, excludeId) {
    const S = store.settings, u = usage(store, date, excludeId);
    if (isEvent && u.events >= S.maxEventsPerDay) errors.push({ code: 'DATE_BOOKED', msg: date + ' already has ' + u.events + ' event(s) booked. Please choose another date.' });
    if (u.servings + servings > S.dayServingsCap) errors.push({ code: 'DAY_FULL', msg: 'The kitchen can make ' + Math.max(0, S.dayServingsCap - u.servings) + ' more servings on ' + date + '; this order needs ' + servings + '.' });
  }

  function duplicateCheck(store, lane, phone, date, key, errors) {
    const d = store.orders.find(o => o.lane === lane && o.phone === phone && o.date === date && !o.cancelled && o.dupKey === key);
    if (d) errors.push({ code: 'DUPLICATE', msg: 'This looks like a repeat of ' + d.id + '. Check your order status instead.' });
  }

  // ------------------------------------------------------------------ CANCELLATION POLICY (one rule for customers, kitchen and robot)
  const CANCEL_CODES = {
    change_of_plans: 'Change of plans', postponed: 'Event postponed or called off', mistake: 'Ordered by mistake',
    other_caterer: 'Going with another option', price: 'Price', customer_request: 'Customer asked to cancel',
    no_payment: 'Customer did not pay', kitchen: 'DOAL FOODS cannot fulfil the order', declined: 'Declined by DOAL FOODS', other: 'Other'
  };
  const CUSTOMER_CODES = ['change_of_plans', 'postponed', 'mistake', 'other_caterer', 'price', 'other'];
  const OWNER_CODES = ['customer_request', 'no_payment', 'kitchen', 'other'];

  /** Plain-language policy shown before ordering and before cancelling. */
  function policyLines(store) {
    const S = store.settings;
    return [
      'Family orders: cancel ' + S.familyFullRefundHours + '+ hours before pickup/delivery for a full refund; ' + S.familyPartRefundHours + '–' + S.familyFullRefundHours + ' hours before, ' + S.familyPartRefundPct + '% is refunded (ingredients are already bought); less than ' + S.familyPartRefundHours + ' hours before, no refund.',
      'Events: cancel ' + S.refundCutoffDays + '+ days before for a full refund. From ' + S.refundCutoffDays + ' days to ' + S.eventNoRefundDays + ' days before, the ' + S.depositPct + '% deposit is kept and anything paid above it is refunded. Inside ' + S.eventNoRefundDays + ' days, nothing is refunded.',
      'Once the kitchen marks an order "cooking started", it can no longer be refunded.',
      'The guest count can be changed until ' + S.guestLockDays + ' days before the event.',
      'If DOAL FOODS has to cancel, you get every cent back.'
    ];
  }

  /** What a cancellation right now would refund, and why. Never moves money; the owner pays refunds by hand. */
  function refundPreview(store, o, code, goodwill) {
    const S = store.settings, paid = o.paidToDate || 0;
    const out = (refund, why) => ({ paid: paid, refund: refund, kept: Math.round((paid - refund) * 100) / 100, why: why });
    if (!paid) return out(0, 'Nothing has been paid, so nothing is owed either way.');
    if (code === 'kitchen' || code === 'declined') return out(paid, 'DOAL FOODS is cancelling, so the full amount is refunded.');
    if (goodwill) return out(paid, 'Refunded in full as a goodwill gesture by the owner.');
    if (o.cooking) return out(0, 'Cooking had already started, so the payment covers food and ingredients already used.');
    if (o.lane === 'family') {
      const h = (at(o.date, o.time) - now(store)) / 36e5;
      if (h >= S.familyFullRefundHours) return out(paid, 'More than ' + S.familyFullRefundHours + ' hours before the order: full refund.');
      if (h >= S.familyPartRefundHours) { const r = Math.round(cents(paid) * S.familyPartRefundPct / 100) / 100; return out(r, 'Less than ' + S.familyFullRefundHours + ' hours before: ingredients are bought, so ' + S.familyPartRefundPct + '% is refunded.'); }
      return out(0, 'Less than ' + S.familyPartRefundHours + ' hours before: the food is being prepared, so no refund.');
    }
    const d = daysUntil(store, o.date);
    if (d >= S.refundCutoffDays) return out(paid, S.refundCutoffDays + '+ days before the event: full refund.');
    if (d >= S.eventNoRefundDays) { const r = Math.max(0, (cents(paid) - cents(o.deposit)) / 100); return out(r, 'Less than ' + S.refundCutoffDays + ' days before the event: the deposit (' + money(o.deposit) + ') is kept' + (r ? '; the rest is refunded.' : '.')); }
    return out(0, 'Less than ' + S.eventNoRefundDays + ' days before the event: food and staff are committed, so no refund.');
  }

  // ------------------------------------------------------------------ LANE 1: FAMILY ORDER
  function submitFamilyOrder(store, input, actor) {
    actor = actor || 'customer';
    const S = store.settings, errors = [];
    if (!S.orderingOpen) return reject(store, actor, [{ code: 'ORDERING_PAUSED', msg: 'DOAL FOODS is not taking orders right now.' }]);
    const who = commonChecks(store, input, errors, actor, false);
    const when = at(input.date, input.time || '12:00');
    if (when && (when - now(store)) / 36e5 < S.familyLeadHours) errors.push({ code: 'TOO_SOON', msg: 'Family orders need at least ' + S.familyLeadHours + ' hours notice.' });
    const lines = (input.lines || []).filter(l => Number(l.qty) > 0);
    lines.forEach(l => { const m = menuItem(store, l.id); if (m && m.hidden) errors.push({ code: 'UNAVAILABLE', msg: m.name + ' is not available right now.' }); else if (!m || !sizeOf(m, l.size) || !Number.isInteger(Number(l.qty)) || Number(l.qty) > 100) errors.push({ code: 'ITEM', msg: 'Check the quantity for ' + (m ? m.name : l.id) + '.' }); });
    const p = priceLines(store, lines);
    if (!p.lines.length) errors.push({ code: 'EMPTY', msg: 'Please add at least one dish.' });
    else if (p.subtotal < S.familyMinOrder) errors.push({ code: 'MIN_ORDER', msg: 'Minimum family order is ' + money(S.familyMinOrder) + ' of food (yours is ' + money(p.subtotal) + ').' });
    if (when) capacityChecks(store, input.date, p.servings, false, errors);
    if (who.phone.length === 10 && p.lines.length) duplicateCheck(store, 'family', who.phone, input.date, sig(lines), errors);
    if (errors.length) return reject(store, actor, errors);

    const flags = [];
    if (input.allergy) flags.push('ALLERGY');
    if (String(input.notes || '').trim()) flags.push('NOTE');
    if (p.servings > S.largeFamilyServings) flags.push('LARGE');
    const fee = input.delivery ? S.deliveryFee : 0;
    const o = {
      id: newId(store, actor), lane: 'family', email: who.email, createdAt: now(store).toISOString(),
      name: who.name, phone: who.phone, date: input.date, time: input.time || '12:00',
      delivery: !!input.delivery, zip: input.delivery ? digits(input.zip).slice(0, 5) : '', address: input.delivery ? String(input.address).trim() : '',
      notes: String(input.notes || '').trim(), allergy: !!input.allergy, flags: flags,
      lines: p.lines, subtotal: p.subtotal, deliveryFee: fee, total: (cents(p.subtotal) + cents(fee)) / 100, servings: p.servings, dupKey: sig(lines),
      reviewRequired: flags.length > 0, reviewCleared: false, reviewNote: '',
      paidToDate: 0, payments: [], receipts: [], confirmed: false, completed: false, cancelled: false, cancelReason: '', refundDue: 0,
      termsAccepted: actor === 'customer', cooking: false
    };
    if (actor === 'system') o.demo = true;   // demo data never leaves this browser
    store.orders.push(o);
    audit(store, actor, 'FAMILY_ORDER_CREATED', o.id, money(o.total) + ' · ' + o.servings + ' servings' + (flags.length ? ' · review: ' + flags.join('+') : ''));
    return { ok: true, order: o, status: statusOf(o) };
  }

  function clearReview(store, id, actor, note) {
    const o = getOrder(store, id);
    if (!o) return fail(store, actor, 'REVIEW', id, 'NOT_FOUND', 'No such order.');
    if (actor !== 'owner') return fail(store, actor, 'REVIEW', id, 'FORBIDDEN', 'Only the owner can clear a review.');
    if (statusOf(o) !== 'NEEDS_REVIEW') return fail(store, actor, 'REVIEW', id, 'NOT_IN_REVIEW', 'Order is not waiting for review.');
    if (o.allergy && String(note || '').trim().length < 5) return fail(store, actor, 'REVIEW', id, 'NOTE_REQUIRED', 'Allergy orders need a written note of what you checked.');
    o.reviewCleared = true; o.reviewNote = String(note || '').trim();
    audit(store, actor, 'REVIEW_CLEARED', o.id, o.reviewNote);
    if (o.paidToDate >= o.total) confirmFamily(store, o);
    return { ok: true, order: o, status: statusOf(o) };
  }
  function confirmFamily(store, o) {
    if (o.cancelled || o.confirmed || o.paidToDate < o.total || (o.reviewRequired && !o.reviewCleared)) return false;
    o.confirmed = true; audit(store, 'system', 'FAMILY_ORDER_CONFIRMED', o.id, 'paid and cleared'); return true;
  }

  // ------------------------------------------------------------------ LANE 2: EVENT / PARTY
  function submitEventRequest(store, input, actor) {
    actor = actor || 'customer';
    const S = store.settings, errors = [];
    if (!S.orderingOpen) return reject(store, actor, [{ code: 'ORDERING_PAUSED', msg: 'DOAL FOODS is not taking bookings right now.' }]);
    const service = ['pickup', 'dropoff', 'catering'].indexOf(input.service) >= 0 ? input.service : (input.delivery ? 'dropoff' : 'pickup');
    input = Object.assign({}, input, { delivery: service !== 'pickup' });
    const who = commonChecks(store, input, errors, actor, true);
    const guests = Number(input.guests);
    if (service === 'catering' && !(Number(input.staffCount) >= 1)) errors.push({ code: 'STAFF', msg: 'Full catering needs at least 1 serving staff.' });
    if (parseDate(input.date) && daysUntil(store, input.date) < S.eventLeadDays) errors.push({ code: 'TOO_SOON', msg: 'Events need at least ' + S.eventLeadDays + ' days notice. For sooner dates, call DOAL FOODS.' });
    if (!Number.isInteger(guests) || guests < S.eventMinGuests || guests > S.eventMaxGuests) errors.push({ code: 'GUESTS', msg: 'Guest count must be a whole number from ' + S.eventMinGuests + ' to ' + S.eventMaxGuests + '.' });
    (input.dishes || []).forEach(id => { const m = menuItem(store, id); if (m && m.hidden) errors.push({ code: 'UNAVAILABLE', msg: m.name + ' is not available right now.' }); });
    const dishes = (input.dishes || []).filter(id => menuItem(store, id) && !menuItem(store, id).hidden);
    if (!dishes.length) errors.push({ code: 'EMPTY', msg: 'Please choose at least one dish.' });
    if (String(input.eventType || '').trim().length < 3) errors.push({ code: 'EVENT_TYPE', msg: 'Please say what the occasion is.' });
    const plans = {};
    dishes.forEach(id => {
      const p = (input.dishPlans || {})[id] || {}, m = menuItem(store, id), n = p.eaters === '' || p.eaters == null ? null : Number(p.eaters);
      if (n !== null && Number.isInteger(guests) && (!Number.isInteger(n) || n < 1 || n > guests)) errors.push({ code: 'DISH_GUESTS', msg: m.name + ': guests eating it must be between 1 and ' + guests + '.' });
      const spice = SPICE.indexOf(p.spice) >= 0 ? p.spice : 'Medium', note = String(p.note || '').trim().slice(0, 200);
      plans[id] = { eaters: n, spice: spice, note: note };
    });
    let lines = [], servings = 0;
    if (!errors.some(e => e.code === 'GUESTS' || e.code === 'DISH_GUESTS') && dishes.length) {
      lines = suggestEventLines(store, guests, dishes, plans);
      servings = priceLines(store, lines).servings;
      if (parseDate(input.date)) capacityChecks(store, input.date, servings, true, errors);
    }
    if (who.phone.length === 10) duplicateCheck(store, 'event', who.phone, input.date, 'event', errors);
    if (errors.length) return reject(store, actor, errors);

    const flags = ['QUOTE'];
    if (input.allergy) flags.push('ALLERGY');
    if (String(input.notes || '').trim() || dishes.some(id => plans[id].note)) flags.push('NOTE');
    if (service !== 'pickup' && store.settings.deliveryZips.indexOf(digits(input.zip).slice(0, 5)) < 0) flags.push('TRAVEL');
    if (service === 'catering') flags.push('CATERING');
    const o = {
      id: newId(store, actor), lane: 'event', service: service, dishPlans: plans,
      venueName: String(input.venueName || '').trim().slice(0, 80), setupTime: String(input.setupTime || '').trim().slice(0, 5),
      siteContact: String(input.siteContact || '').trim().slice(0, 80), accessNotes: String(input.accessNotes || '').trim().slice(0, 300),
      termsAccepted: actor === 'customer', cooking: false, email: who.email, createdAt: now(store).toISOString(),
      name: who.name, phone: who.phone, date: input.date, time: input.time || '15:00', eventType: String(input.eventType).trim(), guests: guests,
      delivery: !!input.delivery, zip: input.delivery ? digits(input.zip).slice(0, 5) : '', address: input.delivery ? String(input.address).trim() : '',
      notes: String(input.notes || '').trim(), allergy: !!input.allergy, flags: flags, dishes: dishes,
      lines: lines, staffCount: Number(input.staffCount) || 0, staffHours: Number(input.staffHours) || 0, discountPct: 0, dupKey: 'event',
      subtotal: 0, total: 0, servings: servings, deposit: 0, quoteApproved: false, quoteNote: '', depositDueBy: null, balanceDueBy: null,
      paidToDate: 0, depositPaid: false, payments: [], receipts: [], completed: false, cancelled: false, cancelReason: '', refundDue: 0, quoteVersion: 0
    };
    Object.assign(o, pickTotals(quoteTotals(store, o)));
    if (actor === 'system') o.demo = true;   // demo data never leaves this browser
    store.orders.push(o);
    audit(store, actor, 'EVENT_REQUESTED', o.id, o.guests + ' guests · ' + o.eventType + ' · draft ' + money(o.total) + ' · ' + flags.join('+'));
    return { ok: true, order: o, status: statusOf(o) };
  }
  function pickTotals(t) { return { lines: t.lines, subtotal: t.subtotal, staff: t.staff, deliveryFee: t.deliveryFee, discount: t.discount, total: t.total, servings: t.servings }; }

  /** HUMAN decision: the owner reviews, adjusts and approves every event quote. */
  function approveQuote(store, id, actor, edits) {
    edits = edits || {};
    const o = getOrder(store, id), S = store.settings;
    if (!o || o.lane !== 'event') return fail(store, actor, 'QUOTE', id, 'NOT_FOUND', 'No such event.');
    if (actor !== 'owner') return fail(store, actor, 'QUOTE', id, 'FORBIDDEN', 'Only the owner can approve a quote.');
    if (o.cancelled || o.completed) return fail(store, actor, 'QUOTE', id, 'CLOSED', 'Event is closed.');
    const disc = edits.discountPct === undefined ? o.discountPct : Number(edits.discountPct);
    if (!isFinite(disc) || disc < 0 || disc > S.maxDiscountPct) return fail(store, actor, 'QUOTE', id, 'DISCOUNT_CAP', 'Discount must be between 0% and ' + S.maxDiscountPct + '%.');
    const note = String(edits.note || '').trim();
    if (o.allergy && note.length < 5) return fail(store, actor, 'QUOTE', id, 'NOTE_REQUIRED', 'This event declared an allergy: write what you agreed with the client.');
    const draft = Object.assign({}, o, {
      lines: edits.lines ? edits.lines.filter(l => Number(l.qty) > 0) : o.lines,
      staffCount: edits.staffCount === undefined ? o.staffCount : Number(edits.staffCount),
      staffHours: edits.staffHours === undefined ? o.staffHours : Number(edits.staffHours),
      discountPct: disc
    });
    const t = quoteTotals(store, draft);
    if (!t.lines.length) return fail(store, actor, 'QUOTE', id, 'EMPTY', 'A quote needs at least one dish.');
    const errs = []; capacityChecks(store, o.date, t.servings, true, errs, o.id);
    if (errs.length) return fail(store, actor, 'QUOTE', id, errs[0].code, errs[0].msg);
    if (t.total < o.paidToDate) return fail(store, actor, 'QUOTE', id, 'BELOW_PAID', 'New total is below what the client has already paid.');
    Object.assign(o, { staffCount: draft.staffCount, staffHours: draft.staffHours, discountPct: disc }, pickTotals(t));
    o.deposit = Math.round(cents(o.total) * S.depositPct / 100) / 100;
    o.quoteApproved = true; o.quoteNote = note; o.quoteVersion++;
    if (!o.depositPaid) o.depositDueBy = isoDate(addDays(now(store), S.depositDueDays));
    o.balanceDueBy = isoDate(addDays(parseDate(o.date), -S.balanceDueDaysBefore));
    audit(store, actor, 'QUOTE_APPROVED', o.id, 'v' + o.quoteVersion + ' ' + money(o.total) + (disc ? ' (−' + disc + '%)' : '') + ' · deposit ' + money(o.deposit) + (note ? ' · ' + note : ''));
    return { ok: true, order: o, status: statusOf(o) };
  }

  /** Change control: guest count changes are free until the lock date; after it, only the owner. */
  function changeGuests(store, id, guests, actor, phone) {
    const o = getOrder(store, id), S = store.settings;
    if (!o || o.lane !== 'event') return fail(store, actor, 'GUESTS', id, 'NOT_FOUND', 'No such event.');
    if (o.cancelled || o.completed) return fail(store, actor, 'GUESTS', id, 'CLOSED', 'Event is closed.');
    if (actor === 'customer' && normPhone(phone) !== o.phone) return fail(store, actor, 'GUESTS', id, 'FORBIDDEN', 'Phone number does not match.');
    if (actor === 'helper') return fail(store, actor, 'GUESTS', id, 'FORBIDDEN', 'Not allowed.');
    if (actor === 'customer' && daysUntil(store, o.date) < S.guestLockDays) return fail(store, actor, 'GUESTS', id, 'GUEST_COUNT_LOCKED', 'The guest count locked ' + S.guestLockDays + ' days before the event. Please call DOAL FOODS.');
    const g = Number(guests);
    if (!Number.isInteger(g) || g < S.eventMinGuests || g > S.eventMaxGuests) return fail(store, actor, 'GUESTS', id, 'GUESTS', 'Guest count out of range.');
    const lines = suggestEventLines(store, g, o.dishes);
    const servings = priceLines(store, lines).servings;
    const errs = []; capacityChecks(store, o.date, servings, true, errs, o.id);
    if (errs.length) return fail(store, actor, 'GUESTS', id, errs[0].code, errs[0].msg);
    const before = o.guests;
    o.guests = g; o.lines = lines; o.quoteApproved = false;
    Object.assign(o, pickTotals(quoteTotals(store, o)));
    audit(store, actor, 'GUESTS_CHANGED', o.id, before + ' → ' + g + ' · quote back to owner');
    return { ok: true, order: o, status: statusOf(o) };
  }

  // ------------------------------------------------------------------ PAYMENTS (both lanes)
  function amountDue(o) {
    if (o.lane === 'family') return o.total - o.paidToDate;
    if (!o.quoteApproved) return 0;
    if (!o.depositPaid) return o.deposit;
    return (cents(o.total) - cents(o.paidToDate)) / 100;
  }

  /** GUARD — owner only; amount must equal exactly what is due now (deposit, balance, or full total); unique reference. */
  function recordPayment(store, id, pay, actor) {
    const o = getOrder(store, id);
    if (!o) return fail(store, actor, 'PAYMENT', id, 'NOT_FOUND', 'No such order.');
    if (actor !== 'owner') return fail(store, actor, 'PAYMENT', id, 'FORBIDDEN', 'Only the owner can record a payment.');
    if (o.cancelled) return fail(store, actor, 'PAYMENT', id, 'CANCELLED', 'Order is cancelled.');
    if (o.lane === 'event' && !o.quoteApproved) return fail(store, actor, 'PAYMENT', id, 'NO_APPROVED_QUOTE', 'Approve the quote before taking money.');
    const due = amountDue(o);
    if (due <= 0) return fail(store, actor, 'PAYMENT', id, 'NOTHING_DUE', 'Nothing is due on this order.');
    const amt = Number(pay && pay.amount);
    const full = (cents(o.total) - cents(o.paidToDate)) / 100;
    const okAmt = isFinite(amt) && (cents(amt) === cents(due) || (o.lane === 'event' && cents(amt) === cents(full)));
    if (!okAmt) return fail(store, actor, 'PAYMENT', id, 'AMOUNT_MISMATCH', 'Amount ' + (isFinite(amt) ? money(amt) : '(blank)') + ' does not match what is due: ' + money(due) + (o.lane === 'event' && due !== full ? ' (or ' + money(full) + ' to pay in full)' : '') + '.');
    const ref = String((pay && pay.reference) || '').trim();
    if (ref.length < 4) return fail(store, actor, 'PAYMENT', id, 'REFERENCE_REQUIRED', 'Enter the Zelle / Cash App / check reference.');
    const used = store.orders.find(x => x.payments.some(p => p.reference.toLowerCase() === ref.toLowerCase()));
    if (used) return fail(store, actor, 'PAYMENT', id, 'REFERENCE_REUSED', 'Reference already used on ' + used.id + '.');
    const p = { amount: amt, method: String((pay && pay.method) || 'Zelle'), reference: ref, at: now(store).toISOString() };
    o.payments.push(p); o.paidToDate = (cents(o.paidToDate) + cents(amt)) / 100;
    let stage = 'full';
    if (o.lane === 'event') { stage = o.depositPaid ? 'balance' : (cents(amt) === cents(full) ? 'full' : 'deposit'); o.depositPaid = true; }
    audit(store, actor, 'PAYMENT_RECORDED', o.id, stage + ' ' + money(amt) + ' ' + p.method + ' ref ' + ref);
    o.receipts.push(receiptText(store, o, p, stage));
    if (o.lane === 'family') confirmFamily(store, o);
    return { ok: true, order: o, status: statusOf(o), receipt: o.receipts[o.receipts.length - 1] };
  }

  function receiptText(store, o, p, stage) {
    const bal = (cents(o.total) - cents(o.paidToDate)) / 100;
    return 'DOAL FOODS — RECEIPT for ' + o.id + '\n' +
      'Received from: ' + o.name + '\nDate: ' + p.at.slice(0, 10) + ' · ' + p.method + ' · ref ' + p.reference + '\n' +
      'Payment (' + stage + '): ' + money(p.amount) + '\nOrder total: ' + money(o.total) + ' · Paid to date: ' + money(o.paidToDate) + ' · Balance: ' + money(bal) +
      (o.lane === 'event' && bal > 0 ? ' due by ' + o.balanceDueBy : '') + '\n' +
      (o.lane === 'event' ? 'Event: ' + o.eventType + ', ' + o.date + ', ' + o.guests + ' guests.' : 'Order for ' + o.date + (o.delivery ? ', delivery.' : ', pickup.'));
  }

  /** Cancel with a reason. Customers may cancel their own order at any time; the refund follows the published policy. */
  function cancelOrder(store, id, actor, reason, phone, opts) {
    opts = opts || {};
    const o = getOrder(store, id);
    if (!o) return fail(store, actor, 'CANCEL', id, 'NOT_FOUND', 'No such order.');
    if (o.cancelled || o.completed) return fail(store, actor, 'CANCEL', id, 'NOT_CANCELLABLE', 'Order is already closed.');
    let code = opts.code;
    if (actor === 'customer') {
      if (normPhone(phone) !== o.phone) return fail(store, actor, 'CANCEL', id, 'FORBIDDEN', 'Phone number does not match.');
      if (CUSTOMER_CODES.indexOf(code) < 0) return fail(store, actor, 'CANCEL', id, 'REASON', 'Please choose a reason for cancelling.');
      if (opts.goodwill) return fail(store, actor, 'CANCEL', id, 'FORBIDDEN', 'Only the owner can waive the policy.');
    } else if (actor === 'owner') {
      code = code || (/^declined/.test(String(reason)) ? 'declined' : 'customer_request');
      if (!(code in CANCEL_CODES)) return fail(store, actor, 'CANCEL', id, 'REASON', 'Unknown reason.');
    } else return fail(store, actor, 'CANCEL', id, 'FORBIDDEN', 'Not allowed.');
    const detail = String(reason || '').trim().slice(0, 300);
    if ((code === 'other' || actor === 'owner') && detail.length < 3) return fail(store, actor, 'CANCEL', id, 'REASON', 'Please write a short reason.');
    const p = refundPreview(store, o, code, !!opts.goodwill);
    o.cancelled = true; o.cancelCode = code; o.cancelledBy = actor; o.cancelledAt = now(store).toISOString();
    o.cancelReason = CANCEL_CODES[code] + (detail ? ': ' + detail : '');
    o.refundDue = p.refund; o.refundRule = p.why;
    audit(store, actor, 'ORDER_CANCELLED', o.id, o.cancelReason + (p.paid ? ' · refund ' + money(p.refund) + ' of ' + money(p.paid) + ' · ' + p.why : ''));
    return { ok: true, order: o, status: statusOf(o), preview: p };
  }

  /** Kitchen marks food as being cooked: from here the order can no longer be refunded. Only firm (paid/booked) orders. */
  function markCooking(store, id, actor) {
    const o = getOrder(store, id);
    if (!o) return fail(store, actor, 'COOKING', id, 'NOT_FOUND', 'No such order.');
    if (actor !== 'owner' && actor !== 'helper') return fail(store, actor, 'COOKING', id, 'FORBIDDEN', 'Not allowed.');
    const st = statusOf(o);
    if (['CONFIRMED', 'BOOKED', 'PAID_IN_FULL'].indexOf(st) < 0) return fail(store, actor, 'COOKING', id, 'NOT_FIRM', 'Only paid (confirmed or booked) orders can go into the pot.');
    if (o.cooking) return fail(store, actor, 'COOKING', id, 'ALREADY', 'Already marked as cooking.');
    o.cooking = true; if (o.flags.indexOf('COOKING') < 0) o.flags.push('COOKING');
    audit(store, actor, 'COOKING_STARTED', o.id, 'no refunds from here');
    return { ok: true, order: o, status: st };
  }

  function markCompleted(store, id, actor) {
    const o = getOrder(store, id);
    if (!o) return fail(store, actor, 'COMPLETE', id, 'NOT_FOUND', 'No such order.');
    if (actor !== 'owner' && actor !== 'helper') return fail(store, actor, 'COMPLETE', id, 'FORBIDDEN', 'Not allowed.');
    const st = statusOf(o);
    if (st !== 'CONFIRMED' && st !== 'PAID_IN_FULL') return fail(store, actor, 'COMPLETE', id, 'NOT_READY', 'Only fully paid, confirmed orders can be handed over.');
    o.completed = true; audit(store, actor, o.lane === 'event' ? 'EVENT_SERVED' : 'ORDER_HANDED_OVER', o.id, '');
    return { ok: true, order: o, status: statusOf(o) };
  }

  /** TRIGGER (scheduled/manual): release dates held by unpaid orders. */
  function expireHolds(store, actor) {
    const t = now(store), out = [];
    store.orders.forEach(o => {
      if (o.cancelled || o.completed) return;
      let why = '';
      if (o.lane === 'family' && o.paidToDate < o.total && (at(o.date, o.time) - t) / 36e5 < store.settings.familyLeadHours) why = 'unpaid at cutoff';
      if (o.lane === 'event' && o.quoteApproved && !o.depositPaid && o.depositDueBy && parseDate(o.depositDueBy) < new Date(t.getFullYear(), t.getMonth(), t.getDate())) why = 'deposit not paid by ' + o.depositDueBy;
      if (why) { o.cancelled = true; o.cancelReason = 'hold released: ' + why; audit(store, actor || 'system', 'HOLD_RELEASED', o.id, why); out.push(o.id); }
    });
    return out;
  }

  // ------------------------------------------------------------------ SETTINGS
  function updateSettings(store, patch, actor) {
    if (actor !== 'owner') return fail(store, actor, 'SETTINGS', null, 'FORBIDDEN', 'Only the owner can change settings.');
    const changed = [];
    Object.keys(patch).forEach(k => {
      if (!(k in DEFAULT_SETTINGS)) return;
      const b = JSON.stringify(store.settings[k]), a = JSON.stringify(patch[k]);
      if (b !== a) { store.settings[k] = patch[k]; changed.push(k + ': ' + (/Pin$/.test(k) ? '****' : b + ' → ' + a)); }
    });
    if (changed.length) audit(store, actor, 'SETTINGS_CHANGED', null, changed.join('; '));
    return { ok: true, changed: changed };
  }
  function updatePrice(store, id, size, price, actor) {
    if (actor !== 'owner') return fail(store, actor, 'MENU', null, 'FORBIDDEN', 'Only the owner can change prices.');
    const z = sizeOf(menuItem(store, id), size), v = Number(price);
    if (!z || !isFinite(v) || v < 0) return { ok: false, errors: [{ code: 'BAD', msg: 'Bad price' }] };
    if (z.price === v) return { ok: true, changed: [] };
    const c = menuItem(store, id).name + ' ' + z.label + ': ' + z.price + ' → ' + v; z.price = v;
    audit(store, actor, 'PRICE_CHANGED', null, c); return { ok: true, changed: [c] };
  }
  // ------------------------------------------------------------------ STOREFRONT (back office: what customers see)
  const PHOTO_MAX = 400000; // characters of data URL (~300 KB image)
  function validPhoto(p) { return p === '' || (typeof p === 'string' && p.length <= PHOTO_MAX && (/^data:image\/(jpeg|png|webp);base64,/.test(p) || /^https:\/\//.test(p))); }

  /** Owner edits one dish: name, description, photo, show/hide, prices. Every change is audited. */
  function updateDish(store, id, patch, actor) {
    if (actor !== 'owner') return fail(store, actor, 'STOREFRONT', null, 'FORBIDDEN', 'Only the owner can change the storefront.');
    const m = menuItem(store, id);
    if (!m) return fail(store, actor, 'STOREFRONT', null, 'NOT_FOUND', 'No such dish.');
    const ch = [];
    if (patch.name !== undefined) { const n = String(patch.name).trim(); if (n.length < 2 || n.length > 40) return fail(store, actor, 'STOREFRONT', null, 'NAME', 'Dish name must be 2–40 characters.'); if (n !== m.name) { ch.push('name: ' + m.name + ' → ' + n); m.name = n; } }
    if (patch.desc !== undefined) { const d = String(patch.desc).trim(); if (d.length > 160) return fail(store, actor, 'STOREFRONT', null, 'DESC', 'Description must be 160 characters or fewer.'); if (d !== (m.desc || '')) { ch.push(m.name + ' description updated'); m.desc = d; } }
    if (patch.photo !== undefined) { if (!validPhoto(patch.photo)) return fail(store, actor, 'STOREFRONT', null, 'PHOTO', 'Photo must be a JPEG/PNG/WebP under about 300 KB, or an https link.'); if (patch.photo !== (m.photo || '')) { ch.push(m.name + (patch.photo ? ' photo set' : ' photo removed')); m.photo = patch.photo; } }
    if (patch.hidden !== undefined) { const h = !!patch.hidden; if (h !== !!m.hidden) { ch.push(m.name + (h ? ' hidden from customers' : ' shown to customers')); m.hidden = h; } }
    if (patch.allergens !== undefined) { const a = String(patch.allergens).split(',').map(x => x.trim()).filter(Boolean).slice(0, 8); if (a.join(',') !== m.allergens.join(',')) { ch.push(m.name + ' allergens: ' + (a.join(', ') || 'none')); m.allergens = a; } }
    if (patch.prices) Object.keys(patch.prices).forEach(size => { const z = sizeOf(m, size), v = Number(patch.prices[size]); if (z && isFinite(v) && v >= 0 && v !== z.price) { ch.push(m.name + ' ' + z.label + ': ' + z.price + ' → ' + v); z.price = v; } });
    if (ch.length) audit(store, actor, 'STOREFRONT_CHANGED', null, ch.join('; '));
    return { ok: true, changed: ch };
  }

  /** Owner adds a new dish (pan dish or per-plate). */
  function addDish(store, d, actor) {
    if (actor !== 'owner') return fail(store, actor, 'STOREFRONT', null, 'FORBIDDEN', 'Only the owner can change the storefront.');
    const name = String(d.name || '').trim();
    if (name.length < 2 || name.length > 40) return fail(store, actor, 'STOREFRONT', null, 'NAME', 'Dish name must be 2–40 characters.');
    let id = name.toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 16) || 'dish';
    while (menuItem(store, id)) id += 'x';
    const plate = d.type === 'plate';
    const p1 = Number(plate ? d.platePrice : d.halfPrice), p2 = Number(d.fullPrice);
    if (!isFinite(p1) || p1 <= 0 || (!plate && (!isFinite(p2) || p2 <= 0))) return fail(store, actor, 'STOREFRONT', null, 'PRICE', 'Enter a price for every size.');
    const m = { id: id, name: name, desc: String(d.desc || '').trim().slice(0, 160), kind: plate ? 'plate' : 'main', art: d.art || 'generic',
      sizes: plate ? [{ size: 'plate', label: 'Plate', price: p1, servings: 1 }] : pan(p1, p2),
      allergens: String(d.allergens || '').split(',').map(x => x.trim()).filter(Boolean).slice(0, 8), hidden: false, photo: '' };
    store.menu.push(m);
    audit(store, actor, 'STOREFRONT_CHANGED', null, 'added dish ' + name);
    return { ok: true, dish: m };
  }

  const PUBLIC_RULES = ['businessName', 'tagline', 'announcement', 'dayServingsCap', 'maxEventsPerDay', 'familyLeadHours', 'familyMinOrder', 'largeFamilyServings',
    'eventLeadDays', 'eventMinGuests', 'eventMaxGuests', 'dishShare', 'depositPct', 'depositDueDays', 'balanceDueDaysBefore', 'guestLockDays', 'refundCutoffDays',
    'maxDiscountPct', 'staffHourly', 'deliveryFee', 'deliveryZips', 'payHandle', 'orderingOpen', 'backendUrl',
    'eventNoRefundDays', 'familyFullRefundHours', 'familyPartRefundHours', 'familyPartRefundPct', 'serviceArea', 'contactPhone', 'contactEmail'];

  /** Publishing: everything customers see, as one file. PINs and test clock are never included. */
  function exportCatalog(store, actor) {
    if (actor !== 'owner') return fail(store, actor, 'PUBLISH', null, 'FORBIDDEN', 'Only the owner can publish.');
    store.catalogVersion = (store.catalogVersion || 0) + 1;
    const rules = {}; PUBLIC_RULES.forEach(k => { rules[k] = store.settings[k]; });
    const cat = { catalogVersion: store.catalogVersion, publishedAt: now(store).toISOString(), menu: clone(store.menu), settings: rules };
    audit(store, actor, 'CATALOG_EXPORTED', null, 'version ' + cat.catalogVersion + ' · ' + store.menu.length + ' dishes');
    return { ok: true, catalog: cat };
  }

  /** Loading a published catalog: validated field by field; anything malformed is refused whole. */
  function importCatalog(store, cat, actor, force) {
    const bad = msg => fail(store, actor, 'CATALOG', null, 'BAD_CATALOG', msg);
    if (!cat || !Array.isArray(cat.menu) || !cat.settings || !Number.isInteger(cat.catalogVersion)) return bad('Not a DOAL FOODS catalog file.');
    if (!force && cat.catalogVersion <= (store.catalogVersion || 0)) return { ok: true, skipped: true };
    for (const m of cat.menu) {
      if (!m || typeof m.id !== 'string' || typeof m.name !== 'string' || !Array.isArray(m.sizes) || !m.sizes.length) return bad('A dish is missing its name or sizes.');
      for (const z of m.sizes) if (!isFinite(Number(z.price)) || Number(z.price) < 0 || !isFinite(Number(z.servings)) || Number(z.servings) <= 0) return bad('Bad price or servings for ' + m.name + '.');
      if (m.photo && !validPhoto(m.photo)) return bad('Bad photo for ' + m.name + '.');
    }
    const st = {};
    for (const k of PUBLIC_RULES) if (k in cat.settings) {
      const v = cat.settings[k], d = DEFAULT_SETTINGS[k];
      if (typeof d === 'number' && (!isFinite(Number(v)) || Number(v) < 0)) return bad('Bad value for ' + k + '.');
      st[k] = typeof d === 'number' ? Number(v) : v;
    }
    store.menu = clone(cat.menu).map(m => Object.assign({ desc: '', allergens: [], hidden: false, photo: '' }, m));
    Object.assign(store.settings, st);
    store.catalogVersion = cat.catalogVersion;
    audit(store, actor, 'CATALOG_LOADED', null, 'version ' + cat.catalogVersion + ' · ' + store.menu.length + ' dishes');
    return { ok: true };
  }

  // ------------------------------------------------------------------ SYNC (shared order store in Google Sheets)
  /** Merge orders pulled from the shared sheet: a missing order is added; a copy with more recorded changes (rev) replaces the older one. */
  /** A cancellation sent from a customer's phone: the refund is recomputed here from the policy, not trusted from the phone. */
  function fixRefund(store, r, local) {
    const base = Object.assign({}, local || r, { cancelled: false, cooking: (local && local.cooking) || r.cooking });
    const saved = store.settings.clockOverride;
    store.settings.clockOverride = r.cancelledAt || null;
    const p = refundPreview(store, base, CUSTOMER_CODES.indexOf(r.cancelCode) >= 0 ? r.cancelCode : 'other', false);
    store.settings.clockOverride = saved;
    r.refundDue = p.refund; r.refundRule = p.why;
  }
  function mergeOrders(store, remote, actor) {
    let added = 0, updated = 0, skipped = 0;
    (remote || []).forEach(r => {
      if (!r || typeof r.id !== 'string' || !/^DF-[A-Z0-9]{3,8}$/.test(r.id) || (r.lane !== 'family' && r.lane !== 'event') || !Array.isArray(r.lines) || !isFinite(Number(r.total))) { skipped++; return; }
      const i = store.orders.findIndex(o => o.id === r.id);
      if (r.cancelled && r.cancelledBy === 'customer') fixRefund(store, r, i < 0 ? null : store.orders[i]);
      if (i < 0) { store.orders.push(clone(r)); added++; }
      else { const l = store.orders[i], rr = Number(r.rev) || 0, lr = Number(l.rev) || 0;
        if (rr > lr || (rr === lr && String(r.updatedAt || '') > String(l.updatedAt || ''))) { store.orders[i] = clone(r); updated++; } }
    });
    if (added || updated || skipped) audit(store, actor || 'system', 'SYNC_MERGED', null, added + ' added, ' + updated + ' updated' + (skipped ? ', ' + skipped + ' malformed skipped' : ''));
    return { ok: true, added: added, updated: updated, skipped: skipped };
  }

  function login(store, pin) { return pin && pin === store.settings.ownerPin ? 'owner' : pin && pin === store.settings.helperPin ? 'helper' : null; }

  // ------------------------------------------------------------------ VIEWS
  function prepList(store, date) {
    const rows = {};
    store.orders.forEach(o => {
      if (o.date !== date) return;
      const st = statusOf(o); if (HOLDS.indexOf(st) < 0) return;
      const firm = ['CONFIRMED', 'COMPLETED', 'BOOKED', 'PAID_IN_FULL', 'SERVED'].indexOf(st) >= 0;
      o.lines.forEach(l => {
        const k = l.id + ':' + l.size;
        rows[k] = rows[k] || { name: l.name, label: l.label, firm: 0, pending: 0, servings: 0 };
        rows[k][firm ? 'firm' : 'pending'] += l.qty; if (firm) rows[k].servings += l.servings;
      });
    });
    return Object.keys(rows).sort().map(k => rows[k]);
  }
  function calendar(store, days) {
    const out = [], t = now(store);
    for (let i = 0; i < (days || 28); i++) {
      const d = isoDate(addDays(new Date(t.getFullYear(), t.getMonth(), t.getDate()), i)), u = usage(store, d);
      const os = store.orders.filter(o => o.date === d && HOLDS.indexOf(statusOf(o)) >= 0);
      if (os.length) out.push({ date: d, servings: u.servings, events: u.events, orders: os.map(o => o.id + ' ' + statusOf(o)) });
    }
    return out;
  }
  function metrics(store) {
    const by = {}; store.orders.forEach(o => { const s = o.lane + ':' + statusOf(o); by[s] = (by[s] || 0) + 1; });
    const rej = store.audit.filter(e => e.action === 'REQUEST_REJECTED'), reasons = {};
    rej.forEach(e => e.detail.split(',').forEach(c => { reasons[c] = (reasons[c] || 0) + 1; }));
    const live = store.orders.filter(o => !o.cancelled);
    const t = now(store); const today = isoDate(t);
    return {
      family: store.orders.filter(o => o.lane === 'family').length, events: store.orders.filter(o => o.lane === 'event').length, byStatus: by,
      collected: store.orders.reduce((a, o) => a + cents(o.paidToDate), 0) / 100,
      outstanding: live.reduce((a, o) => a + (o.quoteApproved || o.lane === 'family' ? cents(o.total) - cents(o.paidToDate) : 0), 0) / 100,
      overdueBalances: live.filter(o => o.lane === 'event' && o.depositPaid && o.paidToDate < o.total && o.balanceDueBy && o.balanceDueBy < today).length,
      quotesWaiting: live.filter(o => statusOf(o) === 'NEEDS_QUOTE').length,
      reviewsWaiting: live.filter(o => statusOf(o) === 'NEEDS_REVIEW').length,
      refundsDue: store.orders.filter(o => o.refundDue > 0).reduce((a, o) => a + cents(o.refundDue), 0) / 100,
      rejected: rej.length, rejectReasons: reasons,
      blocked: store.audit.filter(e => /_BLOCKED$/.test(e.action)).length,
      auditIntact: verifyAudit(store) === -1
    };
  }
  function lookupOrder(store, id, phone) { const o = getOrder(store, id); return o && o.phone === normPhone(phone) ? o : null; }
  function toCSV(store) {
    const h = ['id', 'lane', 'createdAt', 'date', 'name', 'phone', 'guests', 'items', 'servings', 'total', 'paidToDate', 'status', 'refs', 'flags'];
    const e = v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
    return [h.join(',')].concat(store.orders.map(o => [o.id, o.lane, o.createdAt, o.date, o.name, o.phone, o.guests || '', o.lines.map(l => l.qty + 'x ' + l.name + ' (' + l.label + ')').join('; '), o.servings, o.total.toFixed(2), o.paidToDate.toFixed(2), statusOf(o), o.payments.map(p => p.reference).join(' '), o.flags.join('+')].map(e).join(','))).join('\n');
  }

  /** Demo data (fictional customers). */
  function seedDemo(store) {
    const t = now(store), d = n => isoDate(addDays(new Date(t.getFullYear(), t.getMonth(), t.getDate()), n));
    const a = submitFamilyOrder(store, { name: 'Bisi Adeyemi', phone: '972-555-0101', date: d(3), time: '17:00', lines: [{ id: 'jollof', size: 'full', qty: 1 }, { id: 'pchicken', size: 'half', qty: 1 }] }, 'system');
    if (a.ok) recordPayment(store, a.order.id, { amount: a.order.total, method: 'Zelle', reference: 'ZL-30011' }, 'owner');
    submitFamilyOrder(store, { name: 'Ngozi Eze', phone: '469-555-0177', date: d(4), time: '12:00', allergy: true, notes: 'Grandchild allergic to shellfish, no crayfish in the fried rice', lines: [{ id: 'fried', size: 'half', qty: 1 }, { id: 'moinmoin', size: 'each', qty: 10 }] }, 'system');
    submitFamilyOrder(store, { name: 'Tunde Bakare', phone: '214-555-0144', date: d(5), time: '18:00', delivery: true, zip: '75088', address: '10 Sample Lane, Rowlett', lines: [{ id: 'egusi', size: 'half', qty: 1 }, { id: 'amala', size: 'plate', qty: 4 }] }, 'system');
    const e = submitEventRequest(store, { name: 'Grace Fellowship (demo)', phone: '972-555-0190', date: d(30), time: '16:00', eventType: 'Church anniversary', guests: 80, dishes: ['jollof', 'fried', 'pchicken', 'moinmoin'], staffCount: 2, staffHours: 4 }, 'system');
    if (e.ok) { approveQuote(store, e.order.id, 'owner', { discountPct: 5, note: 'Repeat client, 5% loyalty discount' }); recordPayment(store, e.order.id, { amount: e.order.deposit, method: 'Zelle', reference: 'ZL-30022' }, 'owner'); }
    submitEventRequest(store, { name: 'Ada & Femi (demo)', phone: '214-555-0155', date: d(45), time: '18:00', eventType: 'Wedding reception', guests: 100, dishes: ['jollof', 'ofada', 'pgoat', 'assorted', 'amala'], dishPlans: { jollof: { eaters: 80, spice: 'Medium' }, ofada: { eaters: 40, spice: 'Hot', note: 'Ofada sauce extra hot, on the side' }, amala: { eaters: 40, spice: 'Mild' } }, service: 'catering', venueName: 'Demo Banquet Hall', zip: '75089', address: '100 Demo Hall Rd, Rowlett', setupTime: '16:30', siteContact: 'Ada 214-555-0155', staffCount: 4, staffHours: 5, notes: 'Bride wants a small tasting first' }, 'system');
  }

  const api = {
    DEFAULT_MENU, DEFAULT_SETTINGS, createStore, now, isoDate, parseDate, addDays, daysUntil, normPhone, money,
    priceLines, suggestEventLines, quoteTotals, usage, submitFamilyOrder, submitEventRequest, clearReview, approveQuote, changeGuests,
    amountDue, recordPayment, cancelOrder, markCompleted, markCooking, refundPreview, policyLines, CANCEL_CODES, CUSTOMER_CODES, OWNER_CODES, SPICE, eatersFor, expireHolds, updateSettings, updatePrice, login,
    updateDish, addDish, exportCatalog, importCatalog, mergeOrders,
    statusOf, prepList, calendar, metrics, lookupOrder, toCSV, seedDemo, audit, verifyAudit, getOrder
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else global.DOAL = api;
})(typeof window !== 'undefined' ? window : globalThis);
