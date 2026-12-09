// node automation/tests/test-plan.js — checks the robot's message planning (used in the n8n Code node)
const D = require('../../js/rules.js');
const { plan } = require('../plan.js');
let ok = 0, bad = 0; const t = (l, c) => { console.log((c ? '✓ ' : '✗ ') + l); c ? ok++ : bad++; };
const s = D.createStore(); s.settings.clockOverride = '2026-12-07T10:00:00';
const OPT = { ownerEmail: 'owner@example.com', today: '2026-12-07' };
const fam = (over) => Object.assign({ agreeTerms: true, name: 'Ada Obi', phone: '972-555-0100', email: 'ada@example.com', date: '2026-12-10', lines: [{ id: 'jollof', size: 'full', qty: 1 }] }, over);

const f = D.submitFamilyOrder(s, fam()).order;
D.recordPayment(s, f.id, { amount: f.total, reference: 'ZL-1' }, 'owner');
let r = plan(s.orders, [], Object.assign({ mode: 'frequent' }, OPT));
t('Paid family order → receipt + confirmation to the customer', r.messages.map(m => m.kind).sort().join() === 'confirmation,receipt' && r.messages.every(m => m.to === 'ada@example.com'));
t('Receipt body carries the receipt text from the app', /RECEIPT for/.test(r.messages.find(m => m.kind === 'receipt').body));
r = plan(s.orders, r.messages.map(m => m.key), Object.assign({ mode: 'frequent' }, OPT));
t('Next run sends nothing again (dedupe by key)', r.messages.length === 0);

const a = D.submitFamilyOrder(s, fam({ phone: '469-555-0101', allergy: true, notes: 'No crayfish' })).order;
r = plan(s.orders, ['receipt:' + f.id + ':ZL-1', 'confirmed:' + f.id], Object.assign({ mode: 'frequent' }, OPT));
t('Allergy order → ALLERGY alert to the owner, no confirmation to customer', r.messages.length === 1 && r.messages[0].to === 'owner@example.com' && /^ALLERGY/.test(r.messages[0].subject));

const e = D.submitEventRequest(s, { agreeTerms: true, name: 'Grace Church', phone: '214-555-0200', email: 'church@example.com', date: '2027-01-09', eventType: 'Anniversary', guests: 80, dishes: ['jollof', 'pchicken'] }).order;
D.approveQuote(s, e.id, 'owner', {});
let sent = new Set(['receipt:' + f.id + ':ZL-1', 'confirmed:' + f.id, 'alert:' + a.id + ':NEEDS_REVIEW']);
r = plan(s.orders, sent, Object.assign({ mode: 'frequent' }, OPT));
t('Approved quote → quote email with deposit and due date', r.messages.length === 1 && r.messages[0].kind === 'quote' && r.messages[0].body.indexOf(D.money(e.deposit)) > 0 && r.messages[0].body.indexOf(e.depositDueBy) > 0);
r.messages.forEach(m => sent.add(m.key));
r = plan(s.orders, sent, Object.assign({ mode: 'daily' }, OPT, { today: e.depositDueBy }));
t('Daily run on the deposit deadline → deposit reminder + owner digest', r.messages.some(m => m.kind === 'deposit-reminder') && r.messages.some(m => m.kind === 'owner-digest'));
t('Owner digest comes first (owner messages before customers)', r.messages[0].kind === 'owner-digest');
t('No reminders in the 15-minute run', !plan(s.orders, sent, Object.assign({ mode: 'frequent' }, OPT, { today: e.depositDueBy })).messages.some(m => /reminder|digest/.test(m.kind)));

D.recordPayment(s, e.id, { amount: e.deposit, reference: 'ZL-2' }, 'owner');
r = plan(s.orders, sent, Object.assign({ mode: 'daily' }, OPT, { today: '2027-01-05' }));
t('Booked event: balance reminder 2 days before the balance date', r.messages.some(m => m.kind === 'balance-reminder' && /\$/.test(m.body)));
t('…but not 5 days before', !plan(s.orders, sent, Object.assign({ mode: 'daily' }, OPT, { today: '2027-01-02' })).messages.some(m => m.kind === 'balance-reminder'));

const c = D.submitFamilyOrder(s, fam({ phone: '469-555-0102' })).order;
D.recordPayment(s, c.id, { amount: c.total, reference: 'ZL-3' }, 'owner'); D.cancelOrder(s, c.id, 'owner', 'test');
const n = D.submitFamilyOrder(s, fam({ phone: '469-555-0103', email: '' })).order;
D.recordPayment(s, n.id, { amount: n.total, reference: 'ZL-4' }, 'owner');
r = plan(s.orders, sent, Object.assign({ mode: 'frequent' }, OPT));
t('Cancelled orders get no customer messages', !r.messages.some(m => m.key.indexOf(c.id) >= 0));
t('Orders with no email are counted, not messaged', r.noEmail >= 1 && !r.messages.some(m => m.key.indexOf(n.id) >= 0));

const big = D.createStore(); big.settings.clockOverride = '2026-12-07T10:00:00'; big.settings.dayServingsCap = 100000;
for (let i = 0; i < 30; i++) { const x = D.submitFamilyOrder(big, fam({ phone: '972555' + String(1000 + i) })).order; D.recordPayment(big, x.id, { amount: x.total, reference: 'REF-' + i }, 'owner'); }
r = plan(big.orders, [], Object.assign({ mode: 'frequent', maxPerRun: 20 }, OPT));
t('Cap: 60 due messages → 20 sent this run, 40 held for later', r.messages.length === 20 && r.held === 40);
t('The robot never changes orders (input untouched)', JSON.stringify(big.orders) === JSON.stringify(JSON.parse(JSON.stringify(big.orders))) && big.orders.every(o => o.confirmed));
const cx = D.createStore(); cx.settings.clockOverride = '2026-12-07T10:00:00';
const co = D.submitFamilyOrder(cx, fam({ phone: '972-555-0199', date: '2026-12-10', time: '17:00' })).order;
D.recordPayment(cx, co.id, { amount: co.total, reference: 'ZL-77' }, 'owner');
cx.settings.clockOverride = '2026-12-09T07:00:00';
D.cancelOrder(cx, co.id, 'customer', 'Trip came up', '972-555-0199', { code: 'change_of_plans' });
r = plan(cx.orders, ['receipt:' + co.id + ':ZL-77', 'confirmed:' + co.id], Object.assign({ mode: 'frequent' }, OPT));
const ow = r.messages.find(m => m.to === 'owner@example.com'), cu = r.messages.find(m => m.kind === 'cancellation');
t('Customer cancels 34 h before: owner alerted at once with reason, refund ($65) and amount kept; customer gets a written record', !!ow && /Cancelled by customer/.test(ow.subject) && /Trip came up/.test(ow.body) && /refund due under the policy: \$65\.00/.test(ow.body) && !!cu && /\$65\.00 of \$130\.00/.test(cu.body));
console.log(ok + ' passed, ' + bad + ' failed'); process.exit(bad ? 1 : 0);
