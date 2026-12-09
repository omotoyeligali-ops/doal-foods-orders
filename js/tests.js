/*
 * DOAL FOODS Order Desk — automated test suite (Part 7).
 * Five test cases on the core process, run against the real rules engine.
 * Browser: tests.html   ·   Command line: node js/run-tests.js
 */
(function (global) {
  'use strict';
  const D = (typeof module !== 'undefined' && module.exports) ? require('./rules.js') : global.DOAL;

  // Fixed clock: Monday 7 Dec 2026, 10:00 am.
  const MONDAY = '2026-12-07T10:00:00';
  function fresh() { const s = D.createStore(); s.settings.clockOverride = MONDAY; return s; }
  const fam = (over) => Object.assign({ agreeTerms: true, name: 'Test Family', phone: '972-555-0100', date: '2026-12-10', time: '17:00', lines: [{ id: 'jollof', size: 'full', qty: 1 }, { id: 'pchicken', size: 'half', qty: 1 }] }, over || {});
  const evt = (over) => Object.assign({ agreeTerms: true, name: 'Test Church', phone: '214-555-0200', date: '2027-01-09', time: '16:00', eventType: 'Church anniversary', guests: 80, dishes: ['jollof', 'pchicken', 'moinmoin'], staffCount: 2, staffHours: 4 }, over || {});
  const code = r => r && r.errors && r.errors[0] && r.errors[0].code;
  const has = (r, c) => !r.ok && r.errors.some(e => e.code === c);

  const CASES = [
    {
      id: 'TC-01', title: 'Family order, end to end: menu pricing → full payment → confirmed → prep list → handed over',
      run(check) {
        const s = fresh();
        const r = D.submitFamilyOrder(s, fam({ total: 1 }));
        check('Order accepted for Thu 10 Dec, 5 pm', r.ok);
        check('Total from menu = $210.00 (Jollof full pan $130 + Chicken half pan $80); client-sent $1 ignored', r.ok && r.order.total === 210);
        check('37 servings counted against the day', r.order.servings === 37);
        check('Status AWAITING_PAYMENT', r.status === 'AWAITING_PAYMENT');
        const p = D.recordPayment(s, r.order.id, { amount: 210, method: 'Zelle', reference: 'ZL-1001' }, 'owner');
        check('Exact payment accepted → CONFIRMED automatically', p.ok && D.statusOf(r.order) === 'CONFIRMED');
        check('Receipt issued showing balance $0.00', p.receipt && /Balance: \$0\.00/.test(p.receipt));
        const prep = D.prepList(s, '2026-12-10');
        check('Prep list: 1 firm full pan of Jollof Rice', prep.some(x => x.name === 'Jollof Rice' && x.label === 'Full pan' && x.firm === 1));
        check('Helper marks it handed over → COMPLETED', D.markCompleted(s, r.order.id, 'helper').ok && D.statusOf(r.order) === 'COMPLETED');
        check('Audit chain intact', D.verifyAudit(s) === -1);
      }
    },
    {
      id: 'TC-02', title: 'Event booking, end to end: request → planned quantities → owner quote → 50% deposit → balance → served',
      run(check) {
        const s = fresh();
        const r = D.submitEventRequest(s, evt());
        check('80-guest request accepted, status NEEDS_QUOTE (owner must review)', r.ok && r.status === 'NEEDS_QUOTE');
        const L = r.order.lines.map(l => l.qty + 'x' + l.id + ':' + l.size).sort().join(',');
        check('Planning rule: 2 full pans Jollof, 2 full pans Chicken, 80 Moin Moin (each dish serves 60% of guests)', L === '2xjollof:full,2xpchicken:full,80xmoinmoin:each');
        check('Taking money before the quote is approved is blocked', code(D.recordPayment(s, r.order.id, { amount: 100, reference: 'ZL-2000' }, 'owner')) === 'NO_APPROVED_QUOTE');
        const q = D.approveQuote(s, r.order.id, 'owner', { discountPct: 5, note: 'Repeat client' });
        check('Owner approves with 5% off food: $880 food + $240 staff − $44 = $1,076.00', q.ok && r.order.total === 1076);
        check('Deposit is 50% = $538.00, due 10 Dec; balance due 7 Jan', r.order.deposit === 538 && r.order.depositDueBy === '2026-12-10' && r.order.balanceDueBy === '2027-01-07');
        check('Deposit $538 recorded → BOOKED', D.recordPayment(s, r.order.id, { amount: 538, reference: 'ZL-2001' }, 'owner').ok && D.statusOf(r.order) === 'BOOKED');
        check('Wrong balance $500 blocked', code(D.recordPayment(s, r.order.id, { amount: 500, reference: 'ZL-2002' }, 'owner')) === 'AMOUNT_MISMATCH');
        const b = D.recordPayment(s, r.order.id, { amount: 538, reference: 'ZL-2002' }, 'owner');
        check('Balance $538 → PAID_IN_FULL, two receipts issued', b.ok && D.statusOf(r.order) === 'PAID_IN_FULL' && r.order.receipts.length === 2);
        check('Event marked SERVED', D.markCompleted(s, r.order.id, 'owner').ok && D.statusOf(r.order) === 'SERVED');
        const pd = D.submitEventRequest(s, evt({ phone: '214-555-0210', date: '2027-01-30', dishPlans: { jollof: { eaters: 50, spice: 'Hot', note: 'Smoky party jollof' }, moinmoin: { eaters: 40 } } }));
        const L2 = pd.order.lines.map(l => l.qty + 'x' + l.id + ':' + l.size).sort().join(',');
        check('Per-dish detail: Jollof for 50 guests (Hot, with note), Chicken by the rule, 40 Moin Moin → 2 full Jollof, 2 full Chicken, 40 Moin Moin', pd.ok && L2 === '2xjollof:full,2xpchicken:full,40xmoinmoin:each' && pd.order.dishPlans.jollof.spice === 'Hot' && pd.order.dishPlans.jollof.note === 'Smoky party jollof');
        check('A dish planned for more guests than invited is refused (DISH_GUESTS)', code(D.submitEventRequest(s, evt({ phone: '214-555-0211', date: '2027-02-06', dishPlans: { jollof: { eaters: 500 } } }))) === 'DISH_GUESTS');
        check('Full catering needs a venue address and at least 1 server; a venue outside the delivery zone is flagged TRAVEL for the quote, not refused',
          has(D.submitEventRequest(s, evt({ phone: '214-555-0212', date: '2027-02-13', service: 'catering', staffCount: 0 })), 'STAFF') &&
          has(D.submitEventRequest(s, evt({ phone: '214-555-0212', date: '2027-02-13', service: 'catering' })), 'ADDRESS') &&
          D.submitEventRequest(s, evt({ phone: '214-555-0212', date: '2027-02-13', service: 'catering', venueName: 'Lakeside Hall', address: '5 Lake Rd, Plano', zip: '75024' })).order.flags.indexOf('TRAVEL') >= 0);
      }
    },
    {
      id: 'TC-03', title: 'Date & capacity guards: one event per day, kitchen servings cap, lead times, release on cancel',
      run(check) {
        const s = fresh();
        const a = D.submitEventRequest(s, evt());
        check('First event on 9 Jan accepted (180 servings)', a.ok && a.order.servings === 180);
        const b = D.submitEventRequest(s, evt({ phone: '469-555-0300', name: 'Other Party', eventType: 'Birthday' }));
        check('Second event on the same date blocked (DATE_BOOKED)', has(b, 'DATE_BOOKED'));
        const c = D.submitFamilyOrder(s, fam({ date: '2027-01-09', lines: [{ id: 'jollof', size: 'full', qty: 9 }] }));
        check('Family order of 225 servings on that date blocked: only 220 left of 400 (DAY_FULL)', has(c, 'DAY_FULL'));
        check('Family order 26 hours ahead blocked (48-hour lead time)', has(D.submitFamilyOrder(s, fam({ date: '2026-12-08', time: '12:00' })), 'TOO_SOON'));
        check('Event 12 days ahead blocked (14-day lead time)', has(D.submitEventRequest(s, evt({ phone: '469-555-0301', date: '2026-12-19' })), 'TOO_SOON'));
        D.cancelOrder(s, a.order.id, 'owner', 'client postponed');
        check('After cancelling the first event, the second is accepted', D.submitEventRequest(s, evt({ phone: '469-555-0300', name: 'Other Party', eventType: 'Birthday' })).ok);
        check('All four refusals logged', s.audit.filter(e => e.action === 'REQUEST_REJECTED').length === 4);
      }
    },
    {
      id: 'TC-04', title: 'Money guards: exact amounts, unique references, owner-only, discount cap, refund rules, unpaid holds released',
      run(check) {
        const s = fresh();
        const f = D.submitFamilyOrder(s, fam({ lines: [{ id: 'egusi', size: 'full', qty: 1 }] }));
        check('Family order $170.00', f.ok && f.order.total === 170);
        check('Helper cannot record payment', code(D.recordPayment(s, f.order.id, { amount: 170, reference: 'ZL-4001' }, 'helper')) === 'FORBIDDEN');
        check('$150 underpayment blocked', code(D.recordPayment(s, f.order.id, { amount: 150, reference: 'ZL-4001' }, 'owner')) === 'AMOUNT_MISMATCH');
        check('Missing reference blocked', code(D.recordPayment(s, f.order.id, { amount: 170, reference: '' }, 'owner')) === 'REFERENCE_REQUIRED');
        check('Exact $170 with reference accepted', D.recordPayment(s, f.order.id, { amount: 170, reference: 'ZL-4001' }, 'owner').ok);
        const f2 = D.submitFamilyOrder(s, fam({ phone: '214-555-0401', lines: [{ id: 'egusi', size: 'full', qty: 1 }] }));
        check('Reusing reference zl-4001 on another order blocked', code(D.recordPayment(s, f2.order.id, { amount: 170, reference: 'zl-4001' }, 'owner')) === 'REFERENCE_REUSED');
        const e = D.submitEventRequest(s, evt());
        check('15% discount blocked (cap 10%)', code(D.approveQuote(s, e.order.id, 'owner', { discountPct: 15 })) === 'DISCOUNT_CAP');
        D.approveQuote(s, e.order.id, 'owner', {});
        D.recordPayment(s, e.order.id, { amount: e.order.deposit, reference: 'ZL-4002' }, 'owner');
        const c1 = D.cancelOrder(s, e.order.id, 'owner', 'client cancelled');
        check('Cancel 33 days out: full deposit refund due ($' + e.order.deposit.toFixed(2) + ')', c1.ok && e.order.refundDue === e.order.deposit);
        const e2 = D.submitEventRequest(s, evt({ phone: '214-555-0402', date: '2027-01-16' }));
        D.approveQuote(s, e2.order.id, 'owner', {});
        D.recordPayment(s, e2.order.id, { amount: e2.order.deposit, reference: 'ZL-4003' }, 'owner');
        s.settings.clockOverride = '2027-01-06T10:00:00';
        D.cancelOrder(s, e2.order.id, 'owner', 'client cancelled late');
        check('Cancel 10 days out: deposit forfeited, refund $0.00', e2.order.refundDue === 0);
        s.settings.clockOverride = MONDAY;
        const e3 = D.submitEventRequest(s, evt({ phone: '214-555-0403', date: '2027-01-23' }));
        D.approveQuote(s, e3.order.id, 'owner', {});
        s.settings.clockOverride = '2026-12-11T09:00:00';
        const rel = D.expireHolds(s, 'system');
        check('Quote unpaid past its 3-day deposit deadline → date released', rel.indexOf(e3.order.id) >= 0 && D.statusOf(e3.order) === 'CANCELLED');
        s.settings.clockOverride = MONDAY;
        check('A customer must agree to the cancellation policy before ordering (TERMS)', code(D.submitFamilyOrder(s, fam({ phone: '214-555-0409', date: '2026-12-12', agreeTerms: false }))) === 'TERMS');
        const fx = D.submitFamilyOrder(s, fam({ phone: '214-555-0410', date: '2026-12-12' }));
        D.recordPayment(s, fx.order.id, { amount: fx.order.total, reference: 'ZL-4100' }, 'owner');
        const pv = t => { s.settings.clockOverride = t; return D.refundPreview(s, fx.order, 'change_of_plans').refund; };
        check('Family refund tiers on $210: 55 h before → $210, 31 h before → $105 (ingredients bought), 17 h before → $0', pv('2026-12-10T10:00:00') === 210 && pv('2026-12-11T10:00:00') === 105 && pv('2026-12-12T00:00:00') === 0);
        s.settings.clockOverride = MONDAY;
        check('Customer cancel without a reason is refused (REASON)', code(D.cancelOrder(s, fx.order.id, 'customer', '', '214-555-0410')) === 'REASON');
        check('Unpaid order cannot go into the pot; helper marks this paid one "cooking started" → refund drops to $0 even 5 days out',
          code(D.markCooking(s, D.submitFamilyOrder(s, fam({ phone: '214-555-0411', date: '2026-12-12' })).order.id, 'helper')) === 'NOT_FIRM' &&
          D.markCooking(s, fx.order.id, 'helper').ok && D.refundPreview(s, fx.order, 'change_of_plans').refund === 0);
        const fc = D.cancelOrder(s, fx.order.id, 'customer', 'party moved', '214-555-0410', { code: 'postponed' });
        check('Customer cancels with a reason: recorded with the rule that applied; DOAL FOODS keeps $210', fc.ok && fx.order.refundDue === 0 && /Event postponed/.test(fx.order.cancelReason) && /Cooking had already started/.test(fx.order.refundRule));
        const k = fresh(), ph = fresh();
        const g = D.submitFamilyOrder(k, fam({ phone: '214-555-0412', date: '2026-12-12' }));
        D.recordPayment(k, g.order.id, { amount: g.order.total, reference: 'ZL-4120' }, 'owner');
        D.mergeOrders(ph, JSON.parse(JSON.stringify(k.orders)), 'system');
        ph.settings.clockOverride = '2026-12-11T10:00:00';
        D.cancelOrder(ph, g.order.id, 'customer', '', '214-555-0412', { code: 'mistake' });
        const fake = JSON.parse(JSON.stringify(ph.orders)); fake[0].refundDue = 210; fake[0].cancelCode = 'kitchen';
        D.mergeOrders(k, fake, 'system');
        check('A phone that edits its own refund ($210, "kitchen fault") is overruled: the kitchen recomputes $105 from the policy', D.getOrder(k, g.order.id).cancelled && D.getOrder(k, g.order.id).refundDue === 105);
      }
    },
    {
      id: 'TC-05', title: 'Human in the loop & change control: allergies, guest-count changes, lock date, duplicates, storefront publishing, off switch, audit',
      run(check) {
        const s = fresh();
        const a = D.submitFamilyOrder(s, fam({ allergy: true, notes: 'Shellfish allergy, no crayfish', lines: [{ id: 'fried', size: 'full', qty: 1 }] }));
        check('Allergy family order → NEEDS_REVIEW', a.ok && D.statusOf(a.order) === 'NEEDS_REVIEW');
        D.recordPayment(s, a.order.id, { amount: a.order.total, reference: 'ZL-5001' }, 'owner');
        check('Paid but NOT confirmed while review pending', !a.order.confirmed && D.statusOf(a.order) === 'NEEDS_REVIEW');
        check('Helper cannot clear review; owner needs a written note', !D.clearReview(s, a.order.id, 'helper', 'ok').ok && code(D.clearReview(s, a.order.id, 'owner', '')) === 'NOTE_REQUIRED');
        check('Owner note → CONFIRMED', D.clearReview(s, a.order.id, 'owner', 'Called client; cooked separately, no shrimp or crayfish').ok && D.statusOf(a.order) === 'CONFIRMED');
        const e = D.submitEventRequest(s, evt({ allergy: true }));
        check('Allergy event quote cannot be approved without a note', code(D.approveQuote(s, e.order.id, 'owner', {})) === 'NOTE_REQUIRED');
        D.approveQuote(s, e.order.id, 'owner', { note: 'Two guests nut-free; packed separately' });
        D.recordPayment(s, e.order.id, { amount: e.order.deposit, reference: 'ZL-5002' }, 'owner');
        check('Wrong phone cannot change guest count', code(D.changeGuests(s, e.order.id, 100, 'customer', '000-000-0000')) === 'FORBIDDEN');
        const g = D.changeGuests(s, e.order.id, 100, 'customer', '214-555-0200');
        check('Client raises guests 80 → 100 before lock: quote goes back to owner', g.ok && D.statusOf(e.order) === 'NEEDS_QUOTE');
        D.approveQuote(s, e.order.id, 'owner', { note: 'Two guests nut-free; packed separately' });
        check('Re-approved: balance due = new total − deposit already paid', D.amountDue(e.order) === (Math.round(e.order.total * 100) - Math.round(e.order.paidToDate * 100)) / 100 && e.order.depositPaid);
        s.settings.clockOverride = '2027-01-04T10:00:00';
        check('5 days out: client change blocked (GUEST_COUNT_LOCKED); owner can still change', code(D.changeGuests(s, e.order.id, 110, 'customer', '214-555-0200')) === 'GUEST_COUNT_LOCKED' && D.changeGuests(s, e.order.id, 110, 'owner').ok);
        s.settings.clockOverride = '2026-12-07T10:00:00';
        D.submitFamilyOrder(s, fam({ phone: '469-555-0600', date: '2026-12-12' }));
        check('Identical family order (phone in another format) blocked as DUPLICATE', has(D.submitFamilyOrder(s, fam({ phone: '(469) 555-0600', date: '2026-12-12' })), 'DUPLICATE'));
        check('Storefront: helper cannot edit dishes; owner hides Peppered Goat Meat and it cannot be ordered', code(D.updateDish(s, 'pgoat', { hidden: true }, 'helper')) === 'FORBIDDEN' && D.updateDish(s, 'pgoat', { hidden: true, desc: 'Back next month' }, 'owner').ok && has(D.submitFamilyOrder(s, fam({ phone: '469-555-0650', lines: [{ id: 'pgoat', size: 'full', qty: 1 }] })), 'UNAVAILABLE'));
        const pub = D.exportCatalog(s, 'owner'), other = fresh();
        check('Published catalog carries no PINs; another device loads it and sees the change', pub.ok && !('ownerPin' in pub.catalog.settings) && D.importCatalog(other, pub.catalog, 'system').ok && D.getOrder(other, 'x') === undefined && other.menu.find(m => m.id === 'pgoat').hidden === true);
        const badCat = JSON.parse(JSON.stringify(pub.catalog)); badCat.catalogVersion = 99; badCat.menu[0].sizes[0].price = -5;
        check('A tampered catalog (negative price) is refused whole', code(D.importCatalog(other, badCat, 'system')) === 'BAD_CATALOG' && other.menu[0].sizes[0].price === 70);
        const phoneStore = fresh(), kitchenStore = fresh();
        const po = D.submitFamilyOrder(phoneStore, fam({ phone: '469-555-0660', email: 'ada@example.com' }));
        D.mergeOrders(kitchenStore, JSON.parse(JSON.stringify(phoneStore.orders)), 'owner');
        D.recordPayment(kitchenStore, po.order.id, { amount: po.order.total, reference: 'ZL-5009' }, 'owner');
        const m2 = D.mergeOrders(phoneStore, JSON.parse(JSON.stringify(kitchenStore.orders)), 'system');
        check('Shared store: an order placed on a phone reaches the kitchen, and the paid copy syncs back (newer wins); malformed rows skipped', m2.updated === 1 && D.statusOf(phoneStore.orders[0]) === 'CONFIRMED' && D.mergeOrders(kitchenStore, [{ id: 'bad' }], 'system').skipped === 1);
        D.updateSettings(s, { orderingOpen: false }, 'owner');
        check('Off switch: new family order and event both refused', code(D.submitFamilyOrder(s, fam({ phone: '469-555-0700' }))) === 'ORDERING_PAUSED' && code(D.submitEventRequest(s, evt({ phone: '469-555-0701', date: '2027-02-06' }))) === 'ORDERING_PAUSED');
        check('Audit intact, then an edited entry is detected', D.verifyAudit(s) === -1 && ((s.audit[2].detail = 'edited'), D.verifyAudit(s) === 2));
      }
    }
  ];

  function runAll() {
    return CASES.map(tc => {
      const checks = [];
      try { tc.run((label, cond) => checks.push({ label: label, pass: !!cond })); }
      catch (e) { checks.push({ label: 'Unexpected error: ' + e.message, pass: false }); }
      return { id: tc.id, title: tc.title, checks: checks, pass: checks.length > 0 && checks.every(c => c.pass) };
    });
  }
  const api = { CASES, runAll };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else global.DOAL_TESTS = api;
})(typeof window !== 'undefined' ? window : globalThis);
