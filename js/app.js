/* DOAL FOODS Order Desk — UI only. Every decision and guard is in rules.js. */
(function () {
  'use strict';
  const D = window.DOAL, KEY = 'doal_order_desk_v2', app = document.getElementById('app');
  function load() { try { const r = localStorage.getItem(KEY); if (r) return D.createStore(JSON.parse(r)); } catch (e) { /* ignore */ } const s = D.createStore(); D.seedDemo(s); return s; }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) { /* memory only */ } }
  let store = load(); save();
  const ui = { view: 'order', lane: 'family', role: null, tab: 'orders', cart: {}, fam: { delivery: false, time: '17:00' }, ev: { dishes: [], time: '16:00', staffCount: 0, staffHours: 4, delivery: false }, result: null, laneFilter: 'all' };

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = D.money;
  const fmtDate = iso => { const d = D.parseDate(iso); return d ? d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }) : (iso || ''); };
  const fmtTime = iso => new Date(iso).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  const pill = st => '<span class="pill s-' + st + '">' + st.replace(/_/g, ' ') + '</span>';
  const errList = errs => '<div class="errors"><b>We could not take this:</b><ul>' + errs.map(e => '<li>' + esc(e.msg) + '</li>').join('') + '</ul></div>';
  const S = () => store.settings;
  const minDate = days => D.isoDate(D.addDays(D.now(store), days));
  function dialog(html) { document.getElementById('dlgBody').innerHTML = html; document.getElementById('dlg').showModal(); }
  const closeDialog = () => document.getElementById('dlg').close();

  // ---------------------------------------------------------------- CUSTOMER: order
  function viewOrder() {
    let h = '';
    if (!S().orderingOpen) h += '<div class="banner bad">DOAL FOODS is not taking orders right now. Please check back later.</div>';
    h += '<div class="subnav"><button data-act="lane" data-lane="family"' + (ui.lane === 'family' ? ' class="on"' : '') + '>Family order</button><button data-act="lane" data-lane="event"' + (ui.lane === 'event' ? ' class="on"' : '') + '>Event or party</button></div>';
    h += ui.lane === 'family' ? familyForm() : eventForm();
    app.innerHTML = h;
  }

  function contactFields(f, key) {
    return '<label>Name</label><input type="text" data-' + key + '="name" value="' + esc(f.name) + '">' +
      '<label>Phone (we confirm by text)</label><input type="tel" data-' + key + '="phone" value="' + esc(f.phone) + '" placeholder="972-555-0100">' +
      '<label class="check"><input type="checkbox" data-' + key + '="delivery"' + (f.delivery ? ' checked' : '') + '> Deliver it (+' + money(S().deliveryFee) + ', DFW east side)</label>' +
      (f.delivery ? '<label>Delivery address</label><input type="text" data-' + key + '="address" value="' + esc(f.address) + '"><label>ZIP</label><input type="text" maxlength="5" data-' + key + '="zip" value="' + esc(f.zip) + '">' : '') +
      '<label class="check"><input type="checkbox" data-' + key + '="allergy"' + (f.allergy ? ' checked' : '') + '> Someone eating this has a food allergy</label>' +
      '<label>Notes for the cook (every note is read by a person)</label><textarea data-' + key + '="notes">' + esc(f.notes) + '</textarea>';
  }

  function familyForm() {
    const f = ui.fam;
    if (!f.date) f.date = minDate(3);
    const lines = Object.keys(ui.cart).map(k => { const [id, size] = k.split(':'); return { id: id, size: size, qty: ui.cart[k] }; }).filter(l => l.qty > 0);
    const p = D.priceLines(store, lines), u = D.usage(store, f.date);
    let h = '<div class="banner info">Family orders need ' + S().familyLeadHours + ' hours notice and are paid in full before cooking. ' +
      (D.parseDate(f.date) ? 'On ' + fmtDate(f.date) + ' the kitchen has <b>' + Math.max(0, S().dayServingsCap - u.servings) + '</b> servings left.' : '') + '</div>';
    h += '<div class="two"><div><h2>Menu</h2><div class="grid">';
    store.menu.forEach(m => {
      h += '<div class="card dish"><h4>' + esc(m.name) + '</h4><div class="meta">' + (m.allergens.length ? 'Contains: ' + esc(m.allergens.join(', ')) : 'No listed allergens') + '</div>';
      m.sizes.forEach(z => {
        const k = m.id + ':' + z.size, q = ui.cart[k] || 0;
        h += '<div class="row"><span><span class="price">' + money(z.price) + '</span> <span class="muted">' + z.label + (z.servings > 1 ? ' · serves ~' + z.servings : '') + '</span></span>' +
          '<span class="qty"><button data-act="dec" data-k="' + k + '">−</button><input data-act="qty" data-k="' + k + '" value="' + q + '" inputmode="numeric"><button data-act="inc" data-k="' + k + '">+</button></span></div>';
      });
      h += '</div>';
    });
    h += '</div></div><div class="card"><h3>Your family order</h3>' +
      '<label>Date</label><input type="date" data-fam="date" value="' + esc(f.date) + '" min="' + minDate(0) + '">' +
      '<label>Ready by</label><input type="time" data-fam="time" value="' + esc(f.time) + '">' + contactFields(f, 'fam') + '<div class="summary" style="margin-top:14px">';
    p.lines.forEach(l => { h += '<div class="line"><span>' + l.qty + ' × ' + esc(l.name) + ' (' + l.label + ')</span><span>' + money(l.line) + '</span></div>'; });
    if (f.delivery) h += '<div class="line"><span>Delivery</span><span>' + money(S().deliveryFee) + '</span></div>';
    h += '<div class="line total"><span>Total</span><span>' + money(p.subtotal + (f.delivery ? S().deliveryFee : 0)) + '</span></div><div class="muted">' + p.servings + ' servings · minimum ' + money(S().familyMinOrder) + ' of food</div></div>' +
      '<button class="btn" style="width:100%;margin-top:12px" data-act="submitFamily">Place family order</button>' + (ui.result || '') + '</div></div>';
    return h;
  }

  function eventForm() {
    const f = ui.ev;
    if (!f.date) f.date = minDate(S().eventLeadDays + 7);
    const g = Number(f.guests) || 0;
    const plan = g ? D.quoteTotals(store, { lines: D.suggestEventLines(store, g, f.dishes), staffCount: Number(f.staffCount) || 0, staffHours: Number(f.staffHours) || 0, delivery: f.delivery, discountPct: 0 }) : null;
    let h = '<div class="banner info">Events need ' + S().eventLeadDays + ' days notice. You get an estimate now; the cook reviews it and sends a final quote. A ' + S().depositPct + '% deposit holds your date; the balance is due ' + S().balanceDueDaysBefore + ' days before the event.</div>';
    h += '<div class="two"><div class="card"><h3>Your event</h3><div class="grid" style="grid-template-columns:1fr 1fr">' +
      '<div><label>Event date</label><input type="date" data-ev="date" value="' + esc(f.date) + '" min="' + minDate(0) + '"></div>' +
      '<div><label>Serving time</label><input type="time" data-ev="time" value="' + esc(f.time) + '"></div>' +
      '<div><label>Occasion</label><input type="text" data-ev="eventType" value="' + esc(f.eventType) + '" placeholder="Birthday, wedding, church event…"></div>' +
      '<div><label>Guests (' + S().eventMinGuests + '–' + S().eventMaxGuests + ')</label><input type="number" data-ev="guests" value="' + esc(f.guests) + '"></div>' +
      '<div><label>Serving staff (people)</label><input type="number" min="0" data-ev="staffCount" value="' + esc(f.staffCount) + '"></div>' +
      '<div><label>Hours of service</label><input type="number" min="0" data-ev="staffHours" value="' + esc(f.staffHours) + '"></div></div>' +
      '<h3 style="margin-top:16px">Choose dishes</h3><div class="chips">' +
      store.menu.map(m => '<label class="chip' + (f.dishes.indexOf(m.id) >= 0 ? ' on' : '') + '"><input type="checkbox" data-dish="' + m.id + '"' + (f.dishes.indexOf(m.id) >= 0 ? ' checked' : '') + '> ' + esc(m.name) + '</label>').join('') + '</div></div>';
    h += '<div class="card"><h3>Contact & estimate</h3>' + contactFields(f, 'ev') + '<div class="summary" style="margin-top:14px">';
    if (plan && plan.lines.length) {
      plan.lines.forEach(l => { h += '<div class="line"><span>' + l.qty + ' × ' + esc(l.name) + ' (' + l.label + ')</span><span>' + money(l.line) + '</span></div>'; });
      if (plan.staff) h += '<div class="line"><span>Serving staff</span><span>' + money(plan.staff) + '</span></div>';
      if (plan.deliveryFee) h += '<div class="line"><span>Delivery</span><span>' + money(plan.deliveryFee) + '</span></div>';
      h += '<div class="line total"><span>Estimate</span><span>' + money(plan.total) + '</span></div><div class="muted">' + plan.servings + ' servings for ' + g + ' guests · deposit about ' + money(plan.total * S().depositPct / 100) + ' after the cook approves</div>';
    } else h += '<div class="muted">Enter guests and choose dishes to see an estimate.</div>';
    h += '</div><button class="btn" style="width:100%;margin-top:12px" data-act="submitEvent">Request a quote</button>' + (ui.result || '') + '</div></div>';
    return h;
  }

  function submitted(r, laneWord) {
    save();
    if (!r.ok) { ui.result = errList(r.errors); return render(); }
    const o = r.order;
    ui.result = '<div class="ok"><b>' + laneWord + ' ' + o.id + ' received.</b> ' +
      (o.lane === 'family'
        ? (o.reviewRequired ? 'The cook will read your note and text you. ' : '') + 'Please pay <b>' + money(o.total) + '</b> by ' + esc(S().payHandle) + ' with <b>' + o.id + '</b> in the memo. It is confirmed once payment is checked.'
        : 'Estimate ' + money(o.total) + ' for ' + o.guests + ' guests on ' + fmtDate(o.date) + '. The cook will review it and text you the final quote and deposit amount.') +
      ' Keep your order number to check status.</div>';
    if (o.lane === 'family') { ui.cart = {}; ui.fam = { delivery: false, time: '17:00', name: ui.fam.name, phone: ui.fam.phone }; }
    else ui.ev = { dishes: [], time: '16:00', staffCount: 0, staffHours: 4, delivery: false, name: ui.ev.name, phone: ui.ev.phone };
    render();
  }

  // ---------------------------------------------------------------- CUSTOMER: status
  function viewStatus() {
    let h = '<div class="card" style="max-width:620px"><h2>Check my order</h2><label>Order number</label><input type="text" id="lkId" placeholder="DF-101" value="' + esc(ui.lkId || '') + '">' +
      '<label>Phone used on the order</label><input type="tel" id="lkPhone" value="' + esc(ui.lkPhone || '') + '"><button class="btn" style="margin-top:12px" data-act="lookup">Look up</button>';
    if (ui.lookup === 'none') h += '<div class="errors">No order matches that number and phone.</div>';
    else if (ui.lookup) {
      const o = D.getOrder(store, ui.lookup), st = D.statusOf(o);
      h += '<div style="margin-top:16px"><h3>' + o.id + ' ' + pill(st) + '</h3><div class="muted">' + (o.lane === 'event' ? esc(o.eventType) + ' · ' + o.guests + ' guests · ' : 'Family order · ') + fmtDate(o.date) + '</div>' + summaryHtml(o);
      const due = D.amountDue(o);
      if (st === 'NEEDS_QUOTE') h += '<div class="banner warn">The cook is preparing your final quote.</div>';
      if (st === 'NEEDS_REVIEW') h += '<div class="banner warn">The cook is reading your note and will text you.</div>';
      if (due > 0 && st !== 'NEEDS_QUOTE') h += '<div class="banner warn">Amount due now: <b>' + money(due) + '</b>' + (o.lane === 'event' && !o.depositPaid ? ' (deposit, by ' + fmtDate(o.depositDueBy) + ')' : o.lane === 'event' ? ' (balance, by ' + fmtDate(o.balanceDueBy) + ')' : '') + ' via ' + esc(S().payHandle) + ', memo ' + o.id + '.</div>';
      o.receipts.forEach(r => { h += '<div class="copybox" style="margin-top:8px">' + esc(r) + '</div>'; });
      if (o.lane === 'event' && ['NEEDS_QUOTE', 'AWAITING_DEPOSIT', 'BOOKED'].indexOf(st) >= 0) h += '<div style="display:flex;gap:8px;align-items:end;margin-top:12px"><div><label>Change guest count</label><input type="number" id="newGuests" value="' + o.guests + '" style="max-width:120px"></div><button class="btn alt sm" data-act="custGuests" data-id="' + o.id + '">Update</button></div>';
      if (['CANCELLED', 'COMPLETED', 'SERVED'].indexOf(st) < 0) h += '<button class="btn bad sm" style="margin-top:12px" data-act="custCancel" data-id="' + o.id + '">Cancel</button>';
      h += (ui.custMsg || '') + '</div>';
    }
    h += '<p class="muted" style="margin-top:16px">Demo: order <b>DF-101</b> with phone <b>972-555-0101</b>, or event <b>DF-104</b> with <b>972-555-0190</b>.</p></div>';
    app.innerHTML = h;
  }

  function summaryHtml(o) {
    let h = '<div class="summary">';
    o.lines.forEach(l => { h += '<div class="line"><span>' + l.qty + ' × ' + esc(l.name) + ' (' + l.label + ')</span><span>' + money(l.line) + '</span></div>'; });
    if (o.staff) h += '<div class="line"><span>Serving staff (' + o.staffCount + ' × ' + o.staffHours + ' h)</span><span>' + money(o.staff) + '</span></div>';
    if (o.deliveryFee) h += '<div class="line"><span>Delivery</span><span>' + money(o.deliveryFee) + '</span></div>';
    if (o.discount) h += '<div class="line"><span>Discount (' + o.discountPct + '%)</span><span>−' + money(o.discount) + '</span></div>';
    h += '<div class="line total"><span>Total</span><span>' + money(o.total) + '</span></div><div class="line"><span>Paid to date</span><span>' + money(o.paidToDate) + '</span></div></div>';
    return h;
  }

  // ---------------------------------------------------------------- KITCHEN
  function viewKitchen() {
    if (!ui.role) {
      app.innerHTML = '<div class="card" style="max-width:380px"><h2>Kitchen</h2><label>PIN</label><input type="password" id="pin" inputmode="numeric"><button class="btn" style="margin-top:12px" data-act="login">Sign in</button><p class="muted">Demo: owner 2468 · helper 1357. Prototype sign-in only.</p>' + (ui.loginErr ? '<div class="errors">Wrong PIN.</div>' : '') + '</div>';
      return;
    }
    const tabs = [['orders', 'Orders'], ['calendar', 'Calendar'], ['prep', 'Prep list'], ['metrics', 'Metrics'], ['audit', 'Audit log'], ['settings', 'Settings']];
    let h = '<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:10px"><h2 style="margin:0">Kitchen</h2>' + pill(ui.role.toUpperCase()) +
      '<span class="muted">Clock: ' + D.now(store).toLocaleString() + (S().clockOverride ? ' (simulated)' : '') + '</span><button class="btn alt sm" style="margin-left:auto" data-act="logout">Sign out</button></div>';
    if (!S().orderingOpen) h += '<div class="banner bad">OFF SWITCH ON: new orders and bookings are refused.</div>';
    h += (ui.msg || '') + '<div class="subnav">' + tabs.map(t => '<button data-act="tab" data-tab="' + t[0] + '"' + (ui.tab === t[0] ? ' class="on"' : '') + '>' + t[1] + '</button>').join('') + '</div>';
    if (ui.tab === 'orders') h += tabOrders();
    if (ui.tab === 'calendar') h += tabCalendar();
    if (ui.tab === 'prep') h += tabPrep();
    if (ui.tab === 'metrics') h += tabMetrics();
    if (ui.tab === 'audit') h += tabAudit();
    if (ui.tab === 'settings') h += tabSettings();
    app.innerHTML = h;
  }

  function tabOrders() {
    const rank = { NEEDS_QUOTE: 0, NEEDS_REVIEW: 1, AWAITING_DEPOSIT: 2, AWAITING_PAYMENT: 3, BOOKED: 4, CONFIRMED: 5, PAID_IN_FULL: 6, COMPLETED: 7, SERVED: 8, CANCELLED: 9 };
    const os = store.orders.filter(o => ui.laneFilter === 'all' || o.lane === ui.laneFilter).sort((a, b) => rank[D.statusOf(a)] - rank[D.statusOf(b)] || a.date.localeCompare(b.date));
    let h = '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px"><select data-act="laneFilter" style="max-width:180px">' + [['all', 'All orders'], ['family', 'Family orders'], ['event', 'Events']].map(x => '<option value="' + x[0] + '"' + (ui.laneFilter === x[0] ? ' selected' : '') + '>' + x[1] + '</option>').join('') + '</select>' +
      (ui.role === 'owner' ? '<button class="btn alt sm" data-act="expire">Release unpaid holds</button>' : '') + '<button class="btn alt sm" data-act="csv">Export CSV</button></div>';
    h += '<table><thead><tr><th>Order</th><th>Date</th><th>Customer</th><th>Items</th><th>Money</th><th>Status</th><th>Actions</th></tr></thead><tbody>';
    if (!os.length) h += '<tr><td colspan="7" class="muted">No orders.</td></tr>';
    os.forEach(o => {
      const st = D.statusOf(o), own = ui.role === 'owner'; let a = '';
      if (own && st === 'NEEDS_QUOTE') a += '<button class="btn warn sm" data-act="quote" data-id="' + o.id + '">Review quote</button>';
      if (own && st === 'NEEDS_REVIEW') a += '<button class="btn warn sm" data-act="review" data-id="' + o.id + '">Review</button>';
      if (own && D.amountDue(o) > 0 && !o.cancelled && !(o.lane === 'event' && !o.quoteApproved)) a += '<button class="btn sm" data-act="pay" data-id="' + o.id + '">Record payment</button>';
      if (o.receipts.length) a += '<button class="btn alt sm" data-act="receipts" data-id="' + o.id + '">Receipts</button>';
      if (st === 'CONFIRMED' || st === 'PAID_IN_FULL') a += '<button class="btn sm" data-act="done" data-id="' + o.id + '">' + (o.lane === 'event' ? 'Served' : 'Handed over') + '</button>';
      if (own && ['CANCELLED', 'COMPLETED', 'SERVED'].indexOf(st) < 0) a += '<button class="btn bad sm" data-act="cancel" data-id="' + o.id + '">Cancel</button>';
      h += '<tr><td><b>' + o.id + '</b><div class="muted">' + (o.lane === 'event' ? 'EVENT' : 'FAMILY') + '</div></td><td>' + fmtDate(o.date) + '<div class="muted">' + o.time + '</div></td>' +
        '<td>' + esc(o.name) + '<div class="muted">' + o.phone + (o.lane === 'event' ? ' · ' + esc(o.eventType) + ' · ' + o.guests + ' guests' : '') + (o.delivery ? ' · deliver ' + o.zip : '') + '</div>' + (o.notes ? '<div class="muted">“' + esc(o.notes) + '”</div>' : '') + '</td>' +
        '<td>' + o.lines.map(l => l.qty + '× ' + esc(l.name) + ' <span class="muted">' + l.label + '</span>').join('<br>') + '<div class="muted">' + o.servings + ' servings</div></td>' +
        '<td>' + money(o.total) + '<div class="muted">paid ' + money(o.paidToDate) + (o.lane === 'event' && o.quoteApproved && !o.depositPaid ? '<br>deposit ' + money(o.deposit) + ' by ' + o.depositDueBy : '') + (o.refundDue ? '<br><b>refund due ' + money(o.refundDue) + '</b>' : '') + '</div></td>' +
        '<td>' + pill(st) + '<div>' + o.flags.map(f => '<span class="flag">' + f + '</span>').join('') + '</div>' + (o.cancelReason ? '<div class="muted">' + esc(o.cancelReason) + '</div>' : '') + '</td>' +
        '<td><div class="actions">' + (a || '<span class="muted">—</span>') + '</div></td></tr>';
    });
    return h + '</tbody></table>';
  }

  function tabCalendar() {
    const cal = D.calendar(store, 60);
    let h = '<p class="muted">Next 60 days. Each day can take ' + S().maxEventsPerDay + ' event(s) and ' + S().dayServingsCap + ' servings in total.</p><table><thead><tr><th>Date</th><th>Events</th><th>Servings held</th><th>Load</th><th>Orders</th></tr></thead><tbody>';
    if (!cal.length) h += '<tr><td colspan="5" class="muted">Nothing booked.</td></tr>';
    cal.forEach(c => { h += '<tr><td>' + fmtDate(c.date) + '</td><td>' + c.events + ' / ' + S().maxEventsPerDay + '</td><td>' + c.servings + ' / ' + S().dayServingsCap + '</td><td><div class="bar"><i style="width:' + Math.min(100, 100 * c.servings / S().dayServingsCap) + '%"></i></div></td><td class="muted">' + c.orders.join('<br>') + '</td></tr>'; });
    return h + '</tbody></table>';
  }

  function tabPrep() {
    if (!ui.prepDate) ui.prepDate = (D.calendar(store, 60)[0] || {}).date || D.isoDate(D.now(store));
    const rows = D.prepList(store, ui.prepDate);
    let h = '<label>Prep date</label><input type="date" data-act="prepDate" value="' + ui.prepDate + '" style="max-width:200px"><p class="muted">Cook from <b>Firm</b> (paid or booked). Pending = not yet paid, reviewed or quoted.</p>';
    h += '<table><thead><tr><th>Dish</th><th>Size</th><th>Firm</th><th>Pending</th><th>Firm servings</th></tr></thead><tbody>';
    if (!rows.length) h += '<tr><td colspan="5" class="muted">Nothing for this date.</td></tr>';
    rows.forEach(r => { h += '<tr><td>' + esc(r.name) + '</td><td>' + r.label + '</td><td><b>' + r.firm + '</b></td><td>' + r.pending + '</td><td>' + r.servings + '</td></tr>'; });
    return h + '</tbody></table>';
  }

  function tabMetrics() {
    const m = D.metrics(store), k = (v, l) => '<div class="kpi"><div class="v">' + v + '</div><div class="k">' + l + '</div></div>';
    let h = '<div class="kpis">' + k(m.family, 'family orders') + k(m.events, 'event requests') + k(money(m.collected), 'money collected') + k(money(m.outstanding), 'still owed on live orders') +
      k(m.quotesWaiting, 'quotes waiting for owner') + k(m.reviewsWaiting, 'family orders waiting for review') + k(m.overdueBalances, 'event balances overdue') + k(money(m.refundsDue), 'refunds owed') +
      k(m.rejected, 'requests refused') + k(m.blocked, 'blocked staff actions') + k(m.auditIntact ? 'Intact' : 'TAMPERED', 'audit log') + '</div>';
    h += '<div class="two"><div class="card"><h3>Why requests were refused</h3><table><tbody>' + (Object.keys(m.rejectReasons).map(r => '<tr><td>' + r + '</td><td>' + m.rejectReasons[r] + '</td></tr>').join('') || '<tr><td class="muted">None yet</td></tr>') + '</tbody></table></div>' +
      '<div class="card"><h3>Status mix</h3><table><tbody>' + Object.keys(m.byStatus).sort().map(s => '<tr><td>' + s.split(':')[0] + '</td><td>' + pill(s.split(':')[1]) + '</td><td>' + m.byStatus[s] + '</td></tr>').join('') + '</tbody></table></div></div>';
    return h;
  }

  function tabAudit() {
    const bad = D.verifyAudit(store);
    let h = '<div class="banner ' + (bad < 0 ? 'info' : 'bad') + '">' + (bad < 0 ? 'Audit chain intact: ' + store.audit.length + ' entries, each linked to the one before.' : 'Audit chain broken at entry #' + (bad + 1) + '.') + '</div><table><thead><tr><th>#</th><th>When</th><th>Who</th><th>Action</th><th>Order</th><th>Detail</th><th>Hash</th></tr></thead><tbody>';
    store.audit.slice().reverse().forEach((e, i) => { h += '<tr><td>' + (store.audit.length - i) + '</td><td>' + fmtTime(e.at) + '</td><td>' + e.actor + '</td><td>' + (/BLOCKED|REJECTED/.test(e.action) ? '<b style="color:var(--bad)">' + e.action + '</b>' : e.action) + '</td><td>' + (e.orderId || '') + '</td><td>' + esc(e.detail) + '</td><td class="mono">' + e.hash + '</td></tr>'; });
    return h + '</tbody></table>';
  }

  function tabSettings() {
    if (ui.role !== 'owner') return '<div class="banner warn">Only the owner can change settings.</div>';
    const s = S(), n = (k, l, st) => '<div><label>' + l + '</label><input type="number" data-set="' + k + '" value="' + s[k] + '" step="' + (st || 1) + '"></div>';
    let h = '<div class="switch ' + (s.orderingOpen ? 'on' : 'off') + '"><div><b>Orders are ' + (s.orderingOpen ? 'OPEN' : 'PAUSED') + '</b><div class="muted">Off switch: refuses every new family order and event request at once. Existing orders are kept.</div></div><button class="btn ' + (s.orderingOpen ? 'bad' : '') + '" style="margin-left:auto" data-act="kill">' + (s.orderingOpen ? 'Pause all orders' : 'Re-open orders') + '</button></div>';
    h += '<div class="card" style="margin-top:14px"><h3>Rules</h3><div class="grid">' + n('dayServingsCap', 'Servings the kitchen can make per day (most important)') + n('maxEventsPerDay', 'Events per day') +
      n('familyLeadHours', 'Family order notice (hours)') + n('familyMinOrder', 'Family minimum ($)') + n('largeFamilyServings', 'Family order review above (servings)') +
      n('eventLeadDays', 'Event notice (days)') + n('eventMinGuests', 'Event minimum guests') + n('dishShare', 'Each event dish serves this share of guests', 0.05) +
      n('depositPct', 'Event deposit (%)') + n('depositDueDays', 'Days to pay deposit after quote') + n('balanceDueDaysBefore', 'Balance due (days before event)') + n('guestLockDays', 'Guest count locks (days before)') +
      n('refundCutoffDays', 'Deposit refunded if cancelled at least (days before)') + n('maxDiscountPct', 'Maximum discount (%)') + n('staffHourly', 'Serving staff ($/person-hour)') + n('deliveryFee', 'Delivery fee ($)') +
      '<div><label>Delivery ZIPs</label><input type="text" data-set="deliveryZips" value="' + esc(s.deliveryZips.join(', ')) + '"></div></div><button class="btn" style="margin-top:12px" data-act="saveSettings">Save rules</button></div>';
    h += '<div class="card" style="margin-top:14px"><h3>Prices</h3><table><thead><tr><th>Dish</th><th>Size</th><th>Price ($)</th></tr></thead><tbody>' +
      store.menu.map(m => m.sizes.map(z => '<tr><td>' + esc(m.name) + '</td><td>' + z.label + '</td><td><input type="number" step="0.5" data-price="' + m.id + ':' + z.size + '" value="' + z.price + '" style="max-width:110px"></td></tr>').join('')).join('') +
      '</tbody></table><button class="btn" style="margin-top:12px" data-act="savePrices">Save prices</button></div>';
    h += '<div class="card" style="margin-top:14px"><h3>Testing tools</h3><label>Simulate the current time</label><input type="datetime-local" id="clock" value="' + (s.clockOverride ? s.clockOverride.slice(0, 16) : '') + '" style="max-width:280px">' +
      '<div style="margin-top:8px;display:flex;gap:8px;flex-wrap:wrap"><button class="btn alt sm" data-act="setClock">Set clock</button><button class="btn alt sm" data-act="clearClock">Use real time</button><button class="btn bad sm" data-act="reset">Reset demo data</button></div></div>';
    return h;
  }

  function quoteDialog(o) {
    let h = '<h3>Quote for ' + o.id + ' — ' + esc(o.eventType) + '</h3><p class="muted">' + o.guests + ' guests · ' + fmtDate(o.date) + ' ' + o.time + (o.delivery ? ' · deliver to ' + esc(o.address) : ' · pickup') + '</p>' +
      (o.notes ? '<p><b>Client note:</b> “' + esc(o.notes) + '”</p>' : '') + (o.allergy ? '<p class="errors">Allergy declared. Write what you agreed with the client.</p>' : '') +
      '<p class="muted">Quantities were planned by the rule (each dish serves ' + Math.round(S().dishShare * 100) + '% of guests). Adjust if needed.</p><table><tbody>';
    o.lines.forEach((l, i) => { h += '<tr><td>' + esc(l.name) + '</td><td>' + l.label + '</td><td><input type="number" min="0" data-ql="' + i + '" value="' + l.qty + '" style="max-width:80px"></td><td>' + money(l.unit) + '</td></tr>'; });
    h += '</tbody></table><div class="grid" style="grid-template-columns:1fr 1fr 1fr"><div><label>Staff</label><input type="number" id="qStaff" value="' + o.staffCount + '"></div><div><label>Hours</label><input type="number" id="qHours" value="' + o.staffHours + '"></div><div><label>Discount % (max ' + S().maxDiscountPct + ')</label><input type="number" id="qDisc" value="' + o.discountPct + '"></div></div>' +
      '<label>Note (what you agreed)</label><textarea id="qNote">' + esc(o.quoteNote) + '</textarea>' +
      '<div style="display:flex;gap:8px;margin-top:12px"><button class="btn" data-dlg="approve" data-id="' + o.id + '">Approve & send quote</button><button class="btn bad" data-dlg="decline" data-id="' + o.id + '">Decline</button></div>';
    dialog(h);
  }

  // ---------------------------------------------------------------- EVENTS
  function render() {
    document.querySelectorAll('#nav button[data-view]').forEach(b => b.classList.toggle('on', b.dataset.view === ui.view));
    ({ order: viewOrder, status: viewStatus, kitchen: viewKitchen })[ui.view]();
  }
  function flash(res, ok) { ui.msg = res.ok ? '<div class="banner info">' + esc(ok) + '</div>' : '<div class="banner bad">Blocked: ' + esc(res.errors.map(e => e.msg).join(' ')) + '</div>'; save(); render(); }

  document.getElementById('nav').addEventListener('click', e => { const b = e.target.closest('button[data-view]'); if (!b) return; ui.view = b.dataset.view; ui.result = null; ui.msg = null; render(); });

  app.addEventListener('input', e => {
    const t = e.target;
    ['fam', 'ev'].forEach(k => { if (t.dataset[k] && t.type !== 'checkbox' && t.type !== 'date' && t.type !== 'time') ui[k][t.dataset[k]] = t.value; });
    if (t.dataset.act === 'qty') { const v = parseInt(t.value, 10); ui.cart[t.dataset.k] = isNaN(v) || v < 0 ? 0 : v; }
  });
  app.addEventListener('change', e => {
    const t = e.target;
    let rer = false;
    ['fam', 'ev'].forEach(k => { if (t.dataset[k]) { ui[k][t.dataset[k]] = t.type === 'checkbox' ? t.checked : t.value; rer = true; } });
    if (t.dataset.dish) { const d = ui.ev.dishes, i = d.indexOf(t.dataset.dish); if (t.checked && i < 0) d.push(t.dataset.dish); if (!t.checked && i >= 0) d.splice(i, 1); rer = true; }
    if (t.dataset.act === 'qty') rer = true;
    if (t.dataset.act === 'laneFilter') { ui.laneFilter = t.value; rer = true; }
    if (t.dataset.act === 'prepDate') { ui.prepDate = t.value; rer = true; }
    if (rer) setTimeout(renderKeepFocus, 0);
  });

  // Re-render without losing the field the user just moved to.
  function renderKeepFocus() {
    const a = document.activeElement, keys = ['fam', 'ev', 'k', 'dish', 'set', 'price'];
    let sel = null, pos = null;
    if (a && app.contains(a)) {
      if (a.id) sel = '#' + a.id;
      else keys.forEach(k => { if (!sel && a.dataset[k] !== undefined) sel = '[data-' + k + '="' + a.dataset[k] + '"]'; });
      try { pos = a.selectionStart; } catch (e) { pos = null; }
    }
    render();
    if (sel) { const n = app.querySelector(sel); if (n) { n.focus(); try { if (pos != null) n.setSelectionRange(pos, pos); } catch (e) { /* not a text field */ } } }
  }

  app.addEventListener('click', e => {
    const b = e.target.closest('[data-act]'); if (!b || b.tagName === 'INPUT' || b.tagName === 'SELECT') return;
    const act = b.dataset.act, id = b.dataset.id;
    if (act === 'lane') { ui.lane = b.dataset.lane; ui.result = null; render(); }
    if (act === 'inc') { ui.cart[b.dataset.k] = (ui.cart[b.dataset.k] || 0) + 1; render(); }
    if (act === 'dec') { ui.cart[b.dataset.k] = Math.max(0, (ui.cart[b.dataset.k] || 0) - 1); render(); }
    if (act === 'submitFamily') {
      const lines = Object.keys(ui.cart).map(k => { const p = k.split(':'); return { id: p[0], size: p[1], qty: ui.cart[k] }; });
      submitted(D.submitFamilyOrder(store, Object.assign({}, ui.fam, { lines: lines }), 'customer'), 'Family order');
    }
    if (act === 'submitEvent') submitted(D.submitEventRequest(store, Object.assign({}, ui.ev, { guests: Number(ui.ev.guests) }), 'customer'), 'Event request');
    if (act === 'lookup') { ui.lkId = document.getElementById('lkId').value; ui.lkPhone = document.getElementById('lkPhone').value; ui.custMsg = null; const o = D.lookupOrder(store, ui.lkId, ui.lkPhone); ui.lookup = o ? o.id : 'none'; render(); }
    if (act === 'custCancel') { const r = D.cancelOrder(store, id, 'customer', 'cancelled by customer', ui.lkPhone); save(); ui.custMsg = r.ok ? '<div class="ok">Cancelled.' + (r.order.refundDue ? ' Refund due to you: ' + money(r.order.refundDue) + '.' : r.order.paidToDate ? ' Deposit forfeited under the cancellation terms.' : '') + '</div>' : errList(r.errors); render(); }
    if (act === 'custGuests') { const r = D.changeGuests(store, id, Number(document.getElementById('newGuests').value), 'customer', ui.lkPhone); save(); ui.custMsg = r.ok ? '<div class="ok">Guest count updated. The cook will send a revised quote.</div>' : errList(r.errors); render(); }
    if (act === 'login') { ui.role = D.login(store, document.getElementById('pin').value); ui.loginErr = !ui.role; render(); }
    if (act === 'logout') { ui.role = null; ui.msg = null; render(); }
    if (act === 'tab') { ui.tab = b.dataset.tab; ui.msg = null; render(); }
    if (act === 'expire') { const ids = D.expireHolds(store, ui.role); flash({ ok: true }, ids.length ? 'Released ' + ids.length + ' hold(s): ' + ids.join(', ') : 'No holds are due for release.'); }
    if (act === 'csv') { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([D.toCSV(store)], { type: 'text/csv' })); a.download = 'doal-foods-orders.csv'; a.click(); }
    if (act === 'quote') quoteDialog(D.getOrder(store, id));
    if (act === 'review') { const o = D.getOrder(store, id); dialog('<h3>Review ' + o.id + '</h3><p><b>Flags:</b> ' + o.flags.join(', ') + '</p>' + (o.notes ? '<p><b>Note:</b> “' + esc(o.notes) + '”</p>' : '') + '<p class="muted">' + o.lines.map(l => l.qty + '× ' + esc(l.name) + ' (' + l.label + ')').join(', ') + '</p><label>What did you check or agree?' + (o.allergy ? ' (required)' : '') + '</label><textarea id="rNote"></textarea><div style="display:flex;gap:8px;margin-top:12px"><button class="btn" data-dlg="clear" data-id="' + o.id + '">Clear</button><button class="btn bad" data-dlg="decline" data-id="' + o.id + '">Decline</button></div>'); }
    if (act === 'pay') { const o = D.getOrder(store, id), due = D.amountDue(o); dialog('<h3>Record payment — ' + o.id + '</h3><p class="muted">Due now: <b>' + money(due) + '</b>' + (o.lane === 'event' && !o.depositPaid ? ' (deposit; or ' + money(o.total) + ' to pay in full)' : '') + '. Check the Zelle / Cash App / bank app first and enter exactly what arrived.</p><label>Amount received ($)</label><input type="number" step="0.01" id="pAmt"><label>Method</label><select id="pMethod"><option>Zelle</option><option>Cash App</option><option>Check</option><option>Cash</option></select><label>Reference / confirmation no.</label><input type="text" id="pRef"><button class="btn" style="margin-top:12px" data-dlg="pay" data-id="' + o.id + '">Save payment</button>'); }
    if (act === 'receipts') { const o = D.getOrder(store, id); dialog('<h3>Receipts — ' + o.id + '</h3>' + o.receipts.map(r => '<div class="copybox" style="margin-bottom:8px">' + esc(r) + '</div>').join('') + '<p class="muted">Copy and send to the customer. The app does not send messages itself.</p>'); }
    if (act === 'done') flash(D.markCompleted(store, id, ui.role), id + ' closed.');
    if (act === 'cancel') { const r = prompt('Reason for cancelling ' + id + '?'); if (r !== null) { const res = D.cancelOrder(store, id, ui.role, r); flash(res, id + ' cancelled.' + (res.ok && res.order.paidToDate ? ' Refund due: ' + money(res.order.refundDue) + '.' : '')); } }
    if (act === 'kill') { const next = !S().orderingOpen; flash(D.updateSettings(store, { orderingOpen: next }, ui.role), 'Orders are now ' + (next ? 'OPEN' : 'PAUSED') + '.'); }
    if (act === 'saveSettings') { const p = {}; app.querySelectorAll('[data-set]').forEach(i => { p[i.dataset.set] = i.dataset.set === 'deliveryZips' ? i.value.split(',').map(z => z.trim()).filter(Boolean) : Number(i.value); }); const r = D.updateSettings(store, p, ui.role); flash(r, r.changed && r.changed.length ? 'Saved: ' + r.changed.join('; ') : 'No changes.'); }
    if (act === 'savePrices') { const ch = []; app.querySelectorAll('[data-price]').forEach(i => { const k = i.dataset.price.split(':'); const r = D.updatePrice(store, k[0], k[1], i.value, ui.role); if (r.changed) ch.push.apply(ch, r.changed); }); flash({ ok: true }, ch.length ? 'Saved: ' + ch.join('; ') : 'No changes.'); }
    if (act === 'setClock') { const v = document.getElementById('clock').value; if (v) flash(D.updateSettings(store, { clockOverride: v + ':00' }, ui.role), 'Clock set to ' + v); }
    if (act === 'clearClock') flash(D.updateSettings(store, { clockOverride: null }, ui.role), 'Using real time.');
    if (act === 'reset') { if (confirm('Erase everything in this browser and reload the demo data?')) { store = D.createStore(); D.seedDemo(store); ui.cart = {}; flash({ ok: true }, 'Demo data reset.'); } }
  });

  document.getElementById('dlg').addEventListener('click', e => {
    const b = e.target.closest('[data-dlg]'); if (!b) return;
    const id = b.dataset.id, o = D.getOrder(store, id);
    if (b.dataset.dlg === 'pay') { const r = D.recordPayment(store, id, { amount: document.getElementById('pAmt').value, method: document.getElementById('pMethod').value, reference: document.getElementById('pRef').value }, ui.role); closeDialog(); flash(r, 'Payment recorded for ' + id + '. Status: ' + (r.ok ? D.statusOf(r.order) : '') + '. A receipt was created.'); }
    if (b.dataset.dlg === 'clear') { const r = D.clearReview(store, id, ui.role, document.getElementById('rNote').value); closeDialog(); flash(r, 'Review cleared for ' + id + '. Status: ' + (r.ok ? D.statusOf(r.order) : '')); }
    if (b.dataset.dlg === 'approve') {
      const lines = o.lines.map((l, i) => ({ id: l.id, size: l.size, qty: Number(document.querySelector('[data-ql="' + i + '"]').value) }));
      const r = D.approveQuote(store, id, ui.role, { lines: lines, staffCount: Number(document.getElementById('qStaff').value), staffHours: Number(document.getElementById('qHours').value), discountPct: Number(document.getElementById('qDisc').value), note: document.getElementById('qNote').value });
      closeDialog(); flash(r, r.ok ? 'Quote approved: ' + money(r.order.total) + ', deposit ' + money(r.order.deposit) + ' due by ' + r.order.depositDueBy + '. Text the client.' : '');
    }
    if (b.dataset.dlg === 'decline') { const n = (document.getElementById('qNote') || document.getElementById('rNote') || {}).value || 'no note'; const r = D.cancelOrder(store, id, ui.role, 'declined by owner: ' + n); closeDialog(); flash(r, id + ' declined.'); }
  });

  render();
})();
