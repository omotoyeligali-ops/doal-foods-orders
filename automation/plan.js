/*
 * DOAL FOODS robot — decides which messages to send (used inside the n8n "Plan messages" Code node).
 *
 * Input:  orders (the JSON copies stored in the Google Sheet), sentKeys (keys already sent),
 *         opts { mode: 'frequent' | 'daily', today: 'YYYY-MM-DD', ownerEmail, maxPerRun, businessName, payHandle }
 * Output: { messages: [{ key, kind, to, subject, body }], held: n, noEmail: n }
 *
 * Guards (in code):
 *   - every message has a unique key and is never sent twice (sentKeys)
 *   - at most maxPerRun messages per run; owner messages go first; the rest wait for the next run
 *   - no customer messages for cancelled orders or customers without a valid email
 *   - the robot never changes an order, never takes or confirms money; it only tells people things
 */
function plan(orders, sentKeys, opts) {
  'use strict';
  const o = Object.assign({ mode: 'frequent', maxPerRun: 20, businessName: 'DOAL FOODS', payHandle: 'Zelle or Cash App' }, opts || {});
  const sent = sentKeys instanceof Set ? sentKeys : new Set(sentKeys || []);
  const money = x => '$' + Number(x || 0).toFixed(2);
  const okEmail = e => typeof e === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);
  const days = (a, b) => Math.round((Date.parse(a + 'T12:00:00Z') - Date.parse(b + 'T12:00:00Z')) / 864e5);
  const status = x => {
    if (x.cancelled) return 'CANCELLED';
    if (x.lane === 'family') return x.completed ? 'COMPLETED' : x.confirmed ? 'CONFIRMED' : (x.reviewRequired && !x.reviewCleared) ? 'NEEDS_REVIEW' : 'AWAITING_PAYMENT';
    if (x.completed) return 'SERVED';
    if (!x.quoteApproved) return 'NEEDS_QUOTE';
    if (Number(x.paidToDate) >= Number(x.total) && Number(x.total) > 0) return 'PAID_IN_FULL';
    return x.depositPaid ? 'BOOKED' : 'AWAITING_DEPOSIT';
  };
  const items = x => (x.lines || []).map(l => l.qty + ' x ' + l.name + ' (' + l.label + ')').join('\n');
  const sig = '\n\nThank you,\n' + o.businessName;
  const owner = [], customer = [];
  let noEmail = 0;
  const add = (list, m) => { if (!sent.has(m.key)) list.push(m); };
  const toCustomer = (x, m) => { if (!okEmail(x.email)) { noEmail++; return; } add(customer, Object.assign({ to: x.email }, m)); };

  (orders || []).forEach(x => {
    if (!x || !x.id) return;
    const st = status(x), first = String(x.name || '').split(' ')[0] || 'there';

    // ---- every run (frequent and daily)
    if (st !== 'CANCELLED') {
      (x.payments || []).forEach((p, i) => toCustomer(x, { key: 'receipt:' + x.id + ':' + p.reference, kind: 'receipt',
        subject: o.businessName + ' receipt for ' + x.id, body: 'Hi ' + first + ',\n\n' + ((x.receipts || [])[i] || ('We received ' + money(p.amount) + ' for ' + x.id + '.')) + sig }));
      if (st === 'CONFIRMED') toCustomer(x, { key: 'confirmed:' + x.id, kind: 'confirmation', subject: 'Your ' + o.businessName + ' order ' + x.id + ' is confirmed',
        body: 'Hi ' + first + ',\n\nYour order ' + x.id + ' for ' + x.date + ' is confirmed:\n' + items(x) + '\n\nTotal paid: ' + money(x.paidToDate) + '. ' + (x.delivery ? 'We will deliver to ' + x.address + '.' : 'Pickup at ' + x.time + '.') + sig });
      if (st === 'AWAITING_DEPOSIT') toCustomer(x, { key: 'quote:' + x.id + ':v' + (x.quoteVersion || 1), kind: 'quote', subject: 'Your ' + o.businessName + ' quote ' + x.id,
        body: 'Hi ' + first + ',\n\nHere is your quote for ' + (x.eventType || 'your event') + ' on ' + x.date + ' (' + x.guests + ' guests):\n' + items(x) +
          (x.staff ? '\nServing staff: ' + money(x.staff) : '') + (x.discount ? '\nDiscount: -' + money(x.discount) : '') + '\n\nTotal: ' + money(x.total) +
          '\nDeposit to hold your date: ' + money(x.deposit) + ' by ' + x.depositDueBy + ' via ' + o.payHandle + ' (memo ' + x.id + ').\nBalance due by ' + x.balanceDueBy + '.' + sig });
      if ((st === 'NEEDS_REVIEW' || st === 'NEEDS_QUOTE') && o.ownerEmail) add(owner, { key: 'alert:' + x.id + ':' + st, kind: 'owner-alert', to: o.ownerEmail,
        subject: (x.allergy ? 'ALLERGY · ' : '') + (st === 'NEEDS_QUOTE' ? 'Quote needed' : 'Review needed') + ': ' + x.id + ' ' + x.name,
        body: x.name + ' (' + x.phone + ') · ' + (x.lane === 'event' ? (x.eventType + ', ' + x.guests + ' guests, ') : 'family order, ') + x.date + '\n' + items(x) +
          (x.notes ? '\nNote: "' + x.notes + '"' : '') + (x.allergy ? '\nALLERGY DECLARED: read before confirming.' : '') + '\n\nOpen the Kitchen to ' + (st === 'NEEDS_QUOTE' ? 'approve the quote.' : 'review it.') });
    }

    // ---- cancellations: the owner hears about every customer cancellation at once; the customer gets a written record
    if (st === 'CANCELLED' && x.cancelledBy === 'customer') {
      const ref = Number(x.paidToDate) ? '\nPaid: ' + money(x.paidToDate) + ' · refund due under the policy: ' + money(x.refundDue || 0) + ' · kept: ' + money(Number(x.paidToDate) - Number(x.refundDue || 0)) + (x.refundRule ? '\n' + x.refundRule : '') : '\nNothing was paid.';
      if (o.ownerEmail) add(owner, { key: 'cancelled:' + x.id, kind: 'owner-alert', to: o.ownerEmail, subject: 'Cancelled by customer: ' + x.id + ' ' + x.name,
        body: x.name + ' (' + x.phone + ') cancelled ' + x.id + ' for ' + x.date + '.\nReason: ' + (x.cancelReason || 'not given') + ref + '\n\nStop any shopping or cooking for this order. The Kitchen shows the verified refund after it syncs.' });
      toCustomer(x, { key: 'cancelled:' + x.id, kind: 'cancellation', subject: 'Your ' + o.businessName + ' order ' + x.id + ' is cancelled',
        body: 'Hi ' + first + ',\n\nWe have cancelled order ' + x.id + ' for ' + x.date + ' as you asked.\nReason: ' + (x.cancelReason || 'not given') + (Number(x.paidToDate) ? '\nRefund due to you: ' + money(x.refundDue || 0) + ' of ' + money(x.paidToDate) + ' paid. ' + (x.refundRule || '') + '\nWe will confirm once it is sent.' : '') + sig });
    }

    // ---- daily only: reminders
    if (o.mode === 'daily' && o.today) {
      if (st === 'AWAITING_DEPOSIT' && x.depositDueBy && days(x.depositDueBy, o.today) >= 0 && days(x.depositDueBy, o.today) <= 1)
        toCustomer(x, { key: 'deposit-reminder:' + x.id + ':' + o.today, kind: 'deposit-reminder', subject: 'Reminder: deposit for ' + x.id + ' due ' + x.depositDueBy,
          body: 'Hi ' + first + ',\n\nA quick reminder that the ' + money(x.deposit) + ' deposit for ' + x.id + ' (' + x.date + ') is due by ' + x.depositDueBy + '. Without it the date is released.\nPay via ' + o.payHandle + ' with ' + x.id + ' in the memo.' + sig });
      const bal = (Math.round(Number(x.total) * 100) - Math.round(Number(x.paidToDate) * 100)) / 100;
      if (st === 'BOOKED' && x.balanceDueBy && bal > 0 && days(x.balanceDueBy, o.today) >= 0 && days(x.balanceDueBy, o.today) <= 2)
        toCustomer(x, { key: 'balance-reminder:' + x.id + ':' + o.today, kind: 'balance-reminder', subject: 'Reminder: balance for ' + x.id + ' due ' + x.balanceDueBy,
          body: 'Hi ' + first + ',\n\nYour event on ' + x.date + ' is coming up. The balance of ' + money(bal) + ' is due by ' + x.balanceDueBy + '.\nPay via ' + o.payHandle + ' with ' + x.id + ' in the memo.' + sig });
    }
  });

  // ---- daily owner digest
  if (o.mode === 'daily' && o.today && o.ownerEmail) {
    const live = (orders || []).filter(x => x && status(x) !== 'CANCELLED');
    const soon = live.filter(x => { const d = days(x.date, o.today); return d >= 0 && d <= 1; });
    const firm = ['CONFIRMED', 'BOOKED', 'PAID_IN_FULL'];
    const prep = {};
    soon.filter(x => firm.indexOf(status(x)) >= 0).forEach(x => (x.lines || []).forEach(l => { const k = x.date + ' · ' + l.name + ' (' + l.label + ')'; prep[k] = (prep[k] || 0) + l.qty; }));
    const lateDep = live.filter(x => status(x) === 'AWAITING_DEPOSIT' && x.depositDueBy && x.depositDueBy < o.today);
    const lateBal = live.filter(x => status(x) === 'BOOKED' && x.balanceDueBy && x.balanceDueBy < o.today);
    const waiting = live.filter(x => status(x) === 'NEEDS_QUOTE' || status(x) === 'NEEDS_REVIEW');
    const unpaidSoon = soon.filter(x => status(x) === 'AWAITING_PAYMENT');
    const line = x => '  ' + x.id + ' · ' + x.name + ' · ' + x.date + ' · ' + status(x) + ' · ' + money(x.total);
    add(owner, { key: 'digest:' + o.today, kind: 'owner-digest', to: o.ownerEmail, subject: o.businessName + ' daily digest ' + o.today,
      body: 'Good morning!\n\nCOOK TODAY AND TOMORROW (paid or booked):\n' + (Object.keys(prep).sort().map(k => '  ' + prep[k] + ' x ' + k).join('\n') || '  nothing') +
        '\n\nUNPAID ORDERS DUE TODAY/TOMORROW (do not cook yet):\n' + (unpaidSoon.map(line).join('\n') || '  none') +
        '\n\nWAITING FOR YOU (quotes / reviews):\n' + (waiting.map(line).join('\n') || '  none') +
        '\n\nDEPOSITS PAST DEADLINE (the Kitchen releases these dates when you open it):\n' + (lateDep.map(line).join('\n') || '  none') +
        '\n\nEVENT BALANCES OVERDUE:\n' + (lateBal.map(line).join('\n') || '  none') +
        '\n\nCustomer orders with no email (no automatic messages): ' + noEmail + '\n\n— your DOAL FOODS robot' });
  }

  // ---- cap: owner first, then customers; anything over the cap waits for the next run
  const all = owner.concat(customer);
  const messages = all.slice(0, Math.max(0, o.maxPerRun));
  return { messages: messages, held: all.length - messages.length, noEmail: noEmail };
}
if (typeof module !== 'undefined' && module.exports) module.exports = { plan: plan };
