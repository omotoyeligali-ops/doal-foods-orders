/* DOAL FOODS Order Desk — UI only. Every decision and guard is in rules.js. */
(function () {
  'use strict';
  const D = window.DOAL, KEY = 'doal_order_desk_v2', app = document.getElementById('app');
  function load() { try { const r = localStorage.getItem(KEY); if (r) return D.createStore(JSON.parse(r)); } catch (e) { /* ignore */ } const s = D.createStore(); D.seedDemo(s); return s; }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) { /* memory only */ } pushChanged(); }

  // ---------- SYNC with the shared Google Sheet (Apps Script web app). Every change is pushed; the kitchen pulls.
  const pushed = {};            // order id -> rev already sent from this browser
  let syncState = { at: null, msg: 'Not connected', busy: false };
  function trusted() { return !!(ui && ui.role && S().syncKey); }
  function pushChanged(all) {
    const url = S().backendUrl; if (!url) return;
    store.orders.forEach(o => {
      if (o.demo) return;          // fictional demo orders are never sent to the shared sheet
      const rev = o.rev || 0;
      if (!all && pushed[o.id] === rev) return;
      const known = o.id in pushed;
      pushed[o.id] = rev;
      if (!trusted() && known && !all && ['CANCELLED', 'NEEDS_QUOTE'].indexOf(D.statusOf(o)) < 0) return;   // customers may only create, cancel or change guests
      fetch(url, { method: 'POST', body: JSON.stringify({ order: o, status: D.statusOf(o), key: trusted() ? S().syncKey : '' }) })
        .then(r => r.json()).then(j => { if (!j.ok) { delete pushed[o.id]; syncState.msg = 'Sheet refused ' + o.id + ': ' + j.error; } })
        .catch(() => { delete pushed[o.id]; syncState.msg = 'Could not reach the sheet; will retry.'; });
    });
  }
  function pullOrders(cb) {
    const url = S().backendUrl;
    if (!url || !S().syncKey) { syncState.msg = 'Add the sheet URL and kitchen key in Settings → Automation.'; if (cb) cb(); return; }
    syncState.busy = true;
    fetch(url + (url.indexOf('?') < 0 ? '?' : '&') + 'key=' + encodeURIComponent(S().syncKey), { cache: 'no-store' })
      .then(r => r.json()).then(j => {
        if (!j.ok) throw new Error(j.error || 'refused');
        const m = D.mergeOrders(store, j.orders, 'system');
        const rel = D.expireHolds(store, 'system');
        syncState.msg = 'Synced: ' + m.added + ' new, ' + m.updated + ' updated' + (rel.length ? ', released ' + rel.length + ' unpaid hold(s)' : '') + '.';
      })
      .catch(e => { syncState.msg = 'Sync failed: ' + e.message; })
      .then(() => { syncState.busy = false; syncState.at = new Date(); pushChanged(true); try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) { /* ignore */ } if (cb) cb(); });
  }
  setInterval(() => { if (ui.role && ui.view === 'kitchen' && S().backendUrl && !syncState.busy) pullOrders(() => { if (!document.querySelector('dialog[open]')) render(); }); }, 60000);
  let ui = null;
  let store = load();
  store.orders.forEach(o => { pushed[o.id] = o.rev || 0; });
  const ART = window.DOAL_ART;
  try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) { /* ignore */ }
  // Every customer's browser picks up the owner's latest published catalog (data/catalog.json in the repo).
  try {
    fetch('data/catalog.json', { cache: 'no-store' }).then(r => r.ok ? r.json() : null).then(cat => {
      if (!cat) return;
      const r = D.importCatalog(store, cat, 'system', false);
      if (r.ok && !r.skipped) { save(); render(); }
    }).catch(() => {});
  } catch (e) { /* offline or file missing: keep local data */ }
  ui = { view: 'order', lane: 'family', role: null, tab: 'orders', cart: {}, fam: { delivery: false, time: '17:00' }, ev: { dishes: [], plans: {}, service: 'pickup', time: '16:00', staffCount: 0, staffHours: 4, delivery: false }, result: null, laneFilter: 'all' };

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = D.money;
  const fmtDate = iso => { const d = D.parseDate(iso); return d ? d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }) : (iso || ''); };
  const fmtTime = iso => new Date(iso).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  const pill = st => '<span class="pill s-' + st + '">' + st.replace(/_/g, ' ') + '</span>';
  const errList = errs => '<div class="errors"><b>We could not take this:</b><ul>' + errs.map(e => '<li>' + esc(e.msg) + '</li>').join('') + '</ul></div>';
  const S = () => store.settings;
  const minDate = days => D.isoDate(D.addDays(D.now(store), days));
  const pic = (m, cls) => '<div class="' + (cls || 'pic') + '">' + (m.photo ? '<img src="' + esc(m.photo) + '" alt="' + esc(m.name) + '" loading="lazy">' : ART.art(m)) + '</div>';
  const visibleMenu = () => store.menu.filter(m => !m.hidden);
  const HERO = (window.DOAL_PHOTOS || {}).hero || '';
  function hero() {
    return '<section class="hero2" style="background-image:linear-gradient(100deg,rgba(20,12,4,.86) 0%,rgba(20,12,4,.62) 48%,rgba(20,12,4,.25) 100%),url(\'' + HERO + '\')"><div class="hero2-in">' +
      '<div class="script">A taste of home</div><h1>Authentic Nigerian food,<br>cooked to order</h1><p>' + esc(S().tagline) + '. Serving ' + esc(S().serviceArea) + '.</p>' +
      '<div class="hero-cta"><button class="btn cta" data-act="lane" data-lane="family">Order for your family</button><button class="btn ghost" data-act="lane" data-lane="event">Plan an event</button></div>' +
      '<div class="hero-facts"><span>Family meals · ' + S().familyLeadHours + ' h notice</span><span>Events &amp; parties · ' + S().eventLeadDays + ' days notice</span><span>Pickup · delivery · full catering</span></div></div></section>' +
      (S().announcement ? '<div class="banner announce">' + esc(S().announcement) + '</div>' : '');
  }
  function extras() {
    const m = id => store.menu.find(x => x.id === id) || {};
    return '<section class="band dark"><div class="band-in"><div class="band-pics">' + ['ofada', 'pgoat', 'egusi'].map(id => '<img src="' + esc(m(id).photo || '') + '" alt="' + esc(m(id).name || '') + '" loading="lazy">').join('') + '</div>' +
      '<div><div class="script">Weddings · birthdays · church</div><h2>Catering for your event</h2><p>From 20 to ' + S().eventMaxGuests + ' guests. Choose your dishes, tell us how many guests eat each one, and we plan the pans. Pickup, drop-off at your venue, or full catering with serving staff.</p>' +
      '<button class="btn cta" data-act="lane" data-lane="event">Request an event quote</button></div></div></section>' +
      '<section class="steps"><div class="script center">How it works</div><h2 class="center">Order in three easy steps</h2><div class="steps-row">' +
      [['1', 'Choose your food', 'Pick dishes and sizes for your family, or plan an event menu.'], ['2', 'Pay to confirm', 'Family orders are paid in full; events hold the date with a ' + S().depositPct + '% deposit.'], ['3', 'Pickup or delivery', 'We cook fresh for your date. Pick it up, or we bring it to you.']]
        .map(x => '<div class="step"><span>' + x[0] + '</span><h3>' + x[1] + '</h3><p>' + x[2] + '</p></div>').join('') + '</div></section>' +
      '<section class="band app"><div class="band-in"><img class="app-mark" src="assets/logo-mark-dark.svg" alt=""><div><div class="script">On your phone</div><h2>Get the DOAL FOODS app</h2><p>Order again in two taps. It installs from your browser: no app store needed, on iPhone and Android.</p>' +
      '<a class="btn cta" href="install.html">How to install</a></div></div></section>';
  }
  function dialog(html) { document.getElementById('dlgBody').innerHTML = html; document.getElementById('dlg').showModal(); }
  const closeDialog = () => document.getElementById('dlg').close();

  // ---------------------------------------------------------------- CUSTOMER: order
  function viewOrder() {
    let h = hero();
    if (!S().orderingOpen) h += '<div class="banner bad">DOAL FOODS is not taking orders right now. Please check back later.</div>';
    h += '<div class="lanes"><button data-act="lane" data-lane="family" class="lane fam' + (ui.lane === 'family' ? ' on' : '') + '"><span class="ic">🍲</span><b>Family order</b><small>Pans and plates for home · paid in full</small></button>' +
      '<button data-act="lane" data-lane="event" class="lane evt' + (ui.lane === 'event' ? ' on' : '') + '"><span class="ic">🎉</span><b>Event or party</b><small>Weddings, birthdays, church · quote + deposit</small></button></div>';
    h += '<div id="start"></div>' + (ui.lane === 'family' ? familyForm() : eventForm()) + extras();
    app.innerHTML = h;
  }

  function contactFields(f, key) {
    const ev = key === 'ev';
    let h = '<label>Name</label><input type="text" data-' + key + '="name" value="' + esc(f.name) + '">' +
      '<label>Phone (we confirm by text)</label><input type="tel" data-' + key + '="phone" value="' + esc(f.phone) + '" placeholder="972-555-0100">' +
      '<label>Email (optional: for your receipt and reminders)</label><input type="email" data-' + key + '="email" value="' + esc(f.email) + '" placeholder="you@example.com">';
    if (!ev) h += '<label class="check"><input type="checkbox" data-' + key + '="delivery"' + (f.delivery ? ' checked' : '') + '> Deliver it (+' + money(S().deliveryFee) + ', ' + esc(S().serviceArea) + ')</label>' +
      (f.delivery ? '<label>Delivery address</label><input type="text" data-' + key + '="address" value="' + esc(f.address) + '"><label>ZIP</label><input type="text" maxlength="5" data-' + key + '="zip" value="' + esc(f.zip) + '">' : '');
    h += '<label class="check"><input type="checkbox" data-' + key + '="allergy"' + (f.allergy ? ' checked' : '') + '> Someone eating this has a food allergy</label>' +
      '<label>' + (ev ? 'Anything else for the cook (every note is read by a person)' : 'Notes for the cook (every note is read by a person)') + '</label><textarea data-' + key + '="notes">' + esc(f.notes) + '</textarea>' +
      '<div class="policy-mini"><b>Cancellation &amp; refunds</b><ul>' + D.policyLines(store).filter((x, i) => ev ? i !== 0 : i !== 1 && i !== 3).map(x => '<li>' + esc(x) + '</li>').join('') + '</ul></div>' +
      '<label class="check terms"><input type="checkbox" data-' + key + '="agreeTerms"' + (f.agreeTerms ? ' checked' : '') + '> I have read and agree to the cancellation and refund policy.</label>';
    return h;
  }

  function serviceFields(f) {
    const opt = (v, ic, t, d) => '<label class="svc' + (f.service === v ? ' on' : '') + '"><input type="radio" name="svc" data-ev="service" value="' + v + '"' + (f.service === v ? ' checked' : '') + '><span class="ic">' + ic + '</span><b>' + t + '</b><small>' + d + '</small></label>';
    let h = '<h3 class="sec">Where is the event?</h3><div class="svcs">' + opt('pickup', '🏠', 'Pickup', 'You collect the food') + opt('dropoff', '🚚', 'Drop-off', 'We deliver to the venue (+' + money(S().deliveryFee) + ')') + opt('catering', '🍽️', 'Full catering', 'We deliver, set up and serve') + '</div>';
    if (f.service !== 'pickup') {
      h += '<div class="grid" style="grid-template-columns:1fr 1fr"><div><label>Venue name</label><input type="text" data-ev="venueName" value="' + esc(f.venueName) + '" placeholder="Hall, church, home…"></div>' +
        '<div><label>' + (f.service === 'catering' ? 'Arrive to set up by' : 'Deliver by') + '</label><input type="time" data-ev="setupTime" value="' + esc(f.setupTime) + '"></div></div>' +
        '<label>Venue street address</label><input type="text" data-ev="address" value="' + esc(f.address) + '" placeholder="123 Main St, Garland">' +
        '<div class="grid" style="grid-template-columns:1fr 2fr"><div><label>ZIP</label><input type="text" maxlength="5" data-ev="zip" value="' + esc(f.zip) + '"></div>' +
        '<div><label>Contact person at the venue (name &amp; phone)</label><input type="text" data-ev="siteContact" value="' + esc(f.siteContact) + '"></div></div>' +
        '<label>Parking, entrance, floor, kitchen access</label><input type="text" data-ev="accessNotes" value="' + esc(f.accessNotes) + '" placeholder="Loading door at the back, 2nd floor, elevator…">';
      const z = String(f.zip || '');
      if (z.length === 5 && S().deliveryZips.indexOf(z) < 0) h += '<div class="banner warn" style="margin-top:8px">ZIP ' + esc(z) + ' is outside our usual area. We can still come; travel is added to your quote.</div>';
    }
    return h;
  }

  function familyForm() {
    const f = ui.fam;
    if (!f.date) f.date = minDate(3);
    const lines = Object.keys(ui.cart).map(k => { const [id, size] = k.split(':'); return { id: id, size: size, qty: ui.cart[k] }; }).filter(l => l.qty > 0);
    const p = D.priceLines(store, lines), u = D.usage(store, f.date);
    let h = '<div class="banner info">Family orders need ' + S().familyLeadHours + ' hours notice and are paid in full before cooking. ' +
      (D.parseDate(f.date) ? 'On ' + fmtDate(f.date) + ' the kitchen has <b>' + Math.max(0, S().dayServingsCap - u.servings) + '</b> servings left.' : '') + '</div>';
    h += '<div class="two"><div><h2>Menu</h2><div class="grid menu-grid">';
    visibleMenu().forEach(m => {
      h += '<div class="card dish">' + pic(m) + '<h4>' + esc(m.name) + '</h4>' + (m.desc ? '<div class="desc">' + esc(m.desc) + '</div>' : '') + '<div class="meta">' + (m.allergens.length ? 'Contains: ' + esc(m.allergens.join(', ')) : 'No listed allergens') + '</div>';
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
    const lines = g ? D.suggestEventLines(store, g, f.dishes, f.plans) : [];
    const plan = g ? D.quoteTotals(store, { lines: lines, staffCount: Number(f.staffCount) || 0, staffHours: Number(f.staffHours) || 0, delivery: f.service !== 'pickup', discountPct: 0 }) : null;
    let h = '<div class="banner info">Events need ' + S().eventLeadDays + ' days notice. You get an estimate now; the cook reviews it and sends a final quote. A ' + S().depositPct + '% deposit holds your date; the balance is due ' + S().balanceDueDaysBefore + ' days before the event.</div>';
    h += '<div class="two"><div><div class="card"><h3 class="sec">Your event</h3><div class="grid" style="grid-template-columns:1fr 1fr">' +
      '<div><label>Event date</label><input type="date" data-ev="date" value="' + esc(f.date) + '" min="' + minDate(0) + '"></div>' +
      '<div><label>Serving time</label><input type="time" data-ev="time" value="' + esc(f.time) + '"></div>' +
      '<div><label>Occasion</label><input type="text" data-ev="eventType" value="' + esc(f.eventType) + '" placeholder="Birthday, wedding, church event…"></div>' +
      '<div><label>Guests (' + S().eventMinGuests + '–' + S().eventMaxGuests + ')</label><input type="number" data-ev="guests" value="' + esc(f.guests) + '"></div>' +
      '<div><label>Serving staff (people)</label><input type="number" min="0" data-ev="staffCount" value="' + esc(f.staffCount) + '"></div>' +
      '<div><label>Hours of service</label><input type="number" min="0" data-ev="staffHours" value="' + esc(f.staffHours) + '"></div></div>' + serviceFields(f) + '</div>' +
      '<div class="card" style="margin-top:14px"><h3 class="sec">Choose dishes</h3><div class="chips">' +
      visibleMenu().map(m => '<label class="chip' + (f.dishes.indexOf(m.id) >= 0 ? ' on' : '') + '">' + pic(m, 'thumb') + '<input type="checkbox" data-dish="' + m.id + '"' + (f.dishes.indexOf(m.id) >= 0 ? ' checked' : '') + '> ' + esc(m.name) + '</label>').join('') + '</div>';
    if (f.dishes.length) {
      h += '<h3 class="sec" style="margin-top:18px">Details for each dish</h3><p class="muted">Tell us how many guests will eat each dish, how spicy, and anything special. Leave “guests” empty and we plan it for you.</p><div class="dplans">';
      f.dishes.forEach(id => {
        const m = store.menu.find(x => x.id === id); if (!m) return;
        const p = f.plans[id] || {}, eat = g ? D.eatersFor(store, g, m, p) : 0;
        const ls = lines.filter(l => l.id === id).map(l => { const z = m.sizes.find(x => x.size === l.size); return l.qty + ' ' + (z ? z.label.toLowerCase() : l.size) + (l.qty > 1 && z && z.size !== 'plate' && z.size !== 'each' ? 's' : ''); });
        h += '<div class="dplan">' + pic(m, 'dp-pic') + '<div class="dp-body"><div class="dp-head"><b>' + esc(m.name) + '</b>' + (g ? '<span class="dp-calc">' + eat + ' guests → ' + esc(ls.join(' + ')) + '</span>' : '') + '<button class="x" data-act="rmDish" data-id="' + id + '" title="Remove">×</button></div>' +
          '<div class="dp-fields"><div><label>Guests eating it</label><input type="number" min="1" data-plan="' + id + ':eaters" value="' + esc(p.eaters) + '" placeholder="' + (g ? eat : 'auto') + '"></div>' +
          '<div><label>Spice</label><select data-plan="' + id + ':spice">' + D.SPICE.map(x => '<option' + ((p.spice || 'Medium') === x ? ' selected' : '') + '>' + x + '</option>').join('') + '</select></div>' +
          '<div class="wide"><label>Note for this dish</label><input type="text" maxlength="200" data-plan="' + id + ':note" value="' + esc(p.note) + '" placeholder="e.g. sauce on the side, no pepper for kids"></div></div></div></div>';
      });
      h += '</div>';
    }
    h += '</div></div>';
    h += '<div class="card sticky"><h3 class="sec">Contact & estimate</h3>' + contactFields(f, 'ev') + '<div class="summary" style="margin-top:14px">';
    if (plan && plan.lines.length) {
      plan.lines.forEach(l => { h += '<div class="line"><span>' + l.qty + ' × ' + esc(l.name) + ' (' + l.label + ')</span><span>' + money(l.line) + '</span></div>'; });
      if (plan.staff) h += '<div class="line"><span>Serving staff</span><span>' + money(plan.staff) + '</span></div>';
      if (plan.deliveryFee) h += '<div class="line"><span>' + (f.service === 'catering' ? 'Delivery & setup' : 'Delivery') + '</span><span>' + money(plan.deliveryFee) + '</span></div>';
      h += '<div class="line total"><span>Estimate</span><span>' + money(plan.total) + '</span></div><div class="muted">' + plan.servings + ' servings for ' + g + ' guests · deposit about ' + money(plan.total * S().depositPct / 100) + ' after the cook approves</div>';
    } else h += '<div class="muted">Enter guests and choose dishes to see an estimate.</div>';
    h += '</div><button class="btn big" style="width:100%;margin-top:12px" data-act="submitEvent">Request a quote</button>' + (ui.result || '') + '</div></div>';
    return h;
  }

  function submitted(r, laneWord) {
    save();
    if (r.ok) { ui.lkId = r.order.id; ui.lkPhone = r.order.phone; }
    if (!r.ok) { ui.result = errList(r.errors); return render(); }
    const o = r.order;
    ui.result = '<div class="ok"><b>' + laneWord + ' ' + o.id + ' received.</b> ' +
      (o.lane === 'family'
        ? (o.reviewRequired ? 'The cook will read your note and text you. ' : '') + 'Please pay <b>' + money(o.total) + '</b> by ' + esc(S().payHandle) + ' with <b>' + o.id + '</b> in the memo. It is confirmed once payment is checked.'
        : 'Estimate ' + money(o.total) + ' for ' + o.guests + ' guests on ' + fmtDate(o.date) + '. The cook will review it and text you the final quote and deposit amount.') +
      ' Keep your order number to check status.</div>';
    if (o.lane === 'family') { ui.cart = {}; ui.fam = { delivery: false, time: '17:00', name: ui.fam.name, phone: ui.fam.phone }; }
    else ui.ev = { dishes: [], plans: {}, service: 'pickup', time: '16:00', staffCount: 0, staffHours: 4, delivery: false, name: ui.ev.name, phone: ui.ev.phone };
    render();
  }

  // ---------------------------------------------------------------- CUSTOMER: status
  function viewStatus() {
    let h = '<div class="card" style="max-width:620px"><h2>Check my order</h2><label>Order number</label><input type="text" id="lkId" placeholder="DF-101" value="' + esc(ui.lkId || '') + '">' +
      '<label>Phone used on the order</label><input type="tel" id="lkPhone" value="' + esc(ui.lkPhone || '') + '"><button class="btn" style="margin-top:12px" data-act="lookup">Look up</button>';
    if (ui.lookup === 'none') h += '<div class="errors">No order matches that number and phone.</div>';
    else if (ui.lookup) {
      const o = D.getOrder(store, ui.lookup), st = D.statusOf(o);
      h += '<div style="margin-top:16px"><h3>' + o.id + ' ' + pill(st) + '</h3><div class="muted">' + (o.lane === 'event' ? esc(o.eventType) + ' · ' + o.guests + ' guests · ' : 'Family order · ') + fmtDate(o.date) + '</div>' + venueHtml(o) + summaryHtml(o) + plansHtml(o);
      if (o.cancelled) h += '<div class="banner bad" style="font-weight:400">Cancelled: ' + esc(o.cancelReason) + (o.paidToDate ? '<br>Refund due to you: <b>' + money(o.refundDue) + '</b>. ' + esc(o.refundRule || '') : '') + '</div>';
      const due = D.amountDue(o);
      if (st === 'NEEDS_QUOTE') h += '<div class="banner warn">The cook is preparing your final quote.</div>';
      if (st === 'NEEDS_REVIEW') h += '<div class="banner warn">The cook is reading your note and will text you.</div>';
      if (due > 0 && st !== 'NEEDS_QUOTE') h += '<div class="banner warn">Amount due now: <b>' + money(due) + '</b>' + (o.lane === 'event' && !o.depositPaid ? ' (deposit, by ' + fmtDate(o.depositDueBy) + ')' : o.lane === 'event' ? ' (balance, by ' + fmtDate(o.balanceDueBy) + ')' : '') + ' via ' + esc(S().payHandle) + ', memo ' + o.id + '.</div>';
      o.receipts.forEach(r => { h += '<div class="copybox" style="margin-top:8px">' + esc(r) + '</div>'; });
      if (o.lane === 'event' && ['NEEDS_QUOTE', 'AWAITING_DEPOSIT', 'BOOKED'].indexOf(st) >= 0) h += '<div style="display:flex;gap:8px;align-items:end;margin-top:12px"><div><label>Change guest count</label><input type="number" id="newGuests" value="' + o.guests + '" style="max-width:120px"></div><button class="btn alt sm" data-act="custGuests" data-id="' + o.id + '">Update</button></div>';
      if (['CANCELLED', 'COMPLETED', 'SERVED'].indexOf(st) < 0) h += '<button class="btn bad sm" style="margin-top:12px" data-act="custCancel" data-id="' + o.id + '">Cancel this order…</button>';
      h += (ui.custMsg || '') + '</div>';
    }
    h += '</div>';
    app.innerHTML = h;
  }

  const SVC = { pickup: 'Pickup', dropoff: 'Drop-off delivery', catering: 'Full catering' };
  function venueHtml(o) {
    if (o.lane !== 'event') return o.delivery ? '<div class="venue">🚚 Deliver to ' + esc(o.address) + ' ' + esc(o.zip) + '</div>' : '';
    const sv = o.service || (o.delivery ? 'dropoff' : 'pickup');
    if (sv === 'pickup') return '<div class="venue">🏠 Pickup at ' + esc(o.time) + '</div>';
    return '<div class="venue">' + (sv === 'catering' ? '🍽️' : '🚚') + ' <b>' + SVC[sv] + '</b> · ' + (o.venueName ? esc(o.venueName) + ', ' : '') + esc(o.address) + ' ' + esc(o.zip) +
      (o.setupTime ? ' · ' + (sv === 'catering' ? 'set up by ' : 'deliver by ') + esc(o.setupTime) : '') + (o.siteContact ? '<br>On site: ' + esc(o.siteContact) : '') + (o.accessNotes ? '<br>Access: ' + esc(o.accessNotes) : '') + '</div>';
  }
  function plansHtml(o) {
    const ps = o.dishPlans || {}, ids = Object.keys(ps); if (!ids.length) return '';
    return '<div class="plans"><b>Dish details</b>' + ids.map(id => { const m = store.menu.find(x => x.id === id) || { name: id }, p = ps[id];
      return '<div>' + esc(m.name) + ': ' + (p.eaters ? p.eaters + ' guests · ' : '') + esc(p.spice) + (p.note ? ' · “' + esc(p.note) + '”' : '') + '</div>'; }).join('') + '</div>';
  }
  function cancelDialog(o, who) {
    const codes = who === 'customer' ? D.CUSTOMER_CODES : D.OWNER_CODES;
    let h = '<h3>Cancel ' + o.id + '?</h3><p class="muted">' + (o.lane === 'event' ? esc(o.eventType) + ' · ' + o.guests + ' guests' : 'Family order') + ' · ' + fmtDate(o.date) + ' ' + esc(o.time) + '</p>' +
      '<label>Reason</label><select id="cxCode">' + codes.map(c => '<option value="' + c + '">' + esc(D.CANCEL_CODES[c]) + '</option>').join('') + '</select>' +
      '<label>' + (who === 'customer' ? 'Tell us a little more (optional, required for “Other”)' : 'Details (required)') + '</label><textarea id="cxText"></textarea>' +
      (who === 'owner' && o.paidToDate ? '<label class="check"><input type="checkbox" id="cxGood"> Refund in full anyway (goodwill)</label>' : '') +
      '<div id="cxPrev" class="refund"></div>' +
      '<label class="check"><input type="checkbox" id="cxSure"> I understand this cannot be undone.</label>' +
      '<div style="display:flex;gap:8px;margin-top:12px"><button class="btn bad" data-dlg="' + (who === 'customer' ? 'custCancelGo' : 'ownCancelGo') + '" data-id="' + o.id + '">Cancel the order</button></div><div id="cxErr"></div>';
    dialog(h); updateCancelPreview(o);
  }
  function updateCancelPreview(o) {
    const c = document.getElementById('cxCode'), g = document.getElementById('cxGood'), box = document.getElementById('cxPrev'); if (!c || !box) return;
    const p = D.refundPreview(store, o, c.value, g && g.checked);
    box.innerHTML = p.paid ? '<div class="line"><span>Paid so far</span><b>' + money(p.paid) + '</b></div><div class="line"><span>Refund</span><b>' + money(p.refund) + '</b></div><div class="line"><span>Kept by DOAL FOODS</span><b>' + money(p.kept) + '</b></div><div class="muted">' + esc(p.why) + '</div>' : '<div class="muted">' + esc(p.why) + '</div>';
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
      app.innerHTML = '<div class="card" style="max-width:380px"><h2>Kitchen</h2><label>PIN</label><input type="password" id="pin" inputmode="numeric"><button class="btn" style="margin-top:12px" data-act="login">Sign in</button><p class="muted">Staff only. Ask the owner for your PIN.</p>' + (ui.loginErr ? '<div class="errors">Wrong PIN.</div>' : '') + '</div>';
      return;
    }
    const tabs = [['orders', 'Orders'], ['calendar', 'Calendar'], ['prep', 'Prep list'], ['storefront', 'Storefront'], ['metrics', 'Metrics'], ['audit', 'Audit log'], ['settings', 'Settings']];
    let h = '<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:10px"><h2 style="margin:0">Kitchen</h2>' + pill(ui.role.toUpperCase()) +
      '<span class="muted">Clock: ' + D.now(store).toLocaleString() + (S().clockOverride ? ' (simulated)' : '') + '</span><button class="btn alt sm" style="margin-left:auto" data-act="logout">Sign out</button></div>';
    if (!S().orderingOpen) h += '<div class="banner bad">OFF SWITCH ON: new orders and bookings are refused.</div>';
    h += '<div class="syncbar"><span class="dot ' + (S().backendUrl && S().syncKey ? 'on' : '') + '"></span><span>' + (S().backendUrl && S().syncKey ? 'Shared order sheet: ' : '') + esc(syncState.msg) + (syncState.at ? ' <span class="muted">(' + syncState.at.toLocaleTimeString() + ')</span>' : '') + '</span>' + (S().backendUrl ? '<button class="btn alt sm" data-act="sync"' + (syncState.busy ? ' disabled' : '') + '>' + (syncState.busy ? 'Syncing…' : 'Sync now') + '</button>' : '') + '</div>';
    h += (ui.msg || '') + '<div class="subnav">' + tabs.map(t => '<button data-act="tab" data-tab="' + t[0] + '"' + (ui.tab === t[0] ? ' class="on"' : '') + '>' + t[1] + '</button>').join('') + '</div>';
    if (ui.tab === 'orders') h += tabOrders();
    if (ui.tab === 'calendar') h += tabCalendar();
    if (ui.tab === 'prep') h += tabPrep();
    if (ui.tab === 'metrics') h += tabMetrics();
    if (ui.tab === 'audit') h += tabAudit();
    if (ui.tab === 'settings') h += tabSettings();
    if (ui.tab === 'storefront') h += tabStorefront();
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
      if (!o.cooking && ['CONFIRMED', 'BOOKED', 'PAID_IN_FULL'].indexOf(st) >= 0) a += '<button class="btn warn sm" data-act="cook" data-id="' + o.id + '">Start cooking</button>';
      if (st === 'CONFIRMED' || st === 'PAID_IN_FULL') a += '<button class="btn sm" data-act="done" data-id="' + o.id + '">' + (o.lane === 'event' ? 'Served' : 'Handed over') + '</button>';
      if (own && ['CANCELLED', 'COMPLETED', 'SERVED'].indexOf(st) < 0) a += '<button class="btn bad sm" data-act="cancel" data-id="' + o.id + '">Cancel</button>';
      h += '<tr><td><b>' + o.id + '</b><div class="muted">' + (o.lane === 'event' ? 'EVENT' : 'FAMILY') + '</div></td><td>' + fmtDate(o.date) + '<div class="muted">' + o.time + '</div></td>' +
        '<td>' + esc(o.name) + '<div class="muted">' + o.phone + (o.lane === 'event' ? ' · ' + esc(o.eventType) + ' · ' + o.guests + ' guests' : '') + '</div>' + venueHtml(o) + (o.notes ? '<div class="muted">“' + esc(o.notes) + '”</div>' : '') + '</td>' +
        '<td>' + o.lines.map(l => { const p = (o.dishPlans || {})[l.id]; return l.qty + '× ' + esc(l.name) + ' <span class="muted">' + l.label + '</span>' + (p && (p.spice !== 'Medium' || p.note) ? '<div class="dnote">' + esc(p.spice) + (p.note ? ' · ' + esc(p.note) : '') + '</div>' : ''); }).join('<br>') + '<div class="muted">' + o.servings + ' servings</div></td>' +
        '<td>' + money(o.total) + '<div class="muted">paid ' + money(o.paidToDate) + (o.lane === 'event' && o.quoteApproved && !o.depositPaid ? '<br>deposit ' + money(o.deposit) + ' by ' + o.depositDueBy : '') + (o.cancelled && o.paidToDate ? '<br><b>refund due ' + money(o.refundDue) + '</b><br>kept ' + money(o.paidToDate - o.refundDue) : '') + '</div></td>' +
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
      n('refundCutoffDays', 'Event: full refund if cancelled at least (days before)') + n('eventNoRefundDays', 'Event: no refund inside (days before)') +
      n('familyFullRefundHours', 'Family: full refund if cancelled at least (hours before)') + n('familyPartRefundHours', 'Family: partial refund down to (hours before)') + n('familyPartRefundPct', 'Family: partial refund (%)') + n('maxDiscountPct', 'Maximum discount (%)') + n('staffHourly', 'Serving staff ($/person-hour)') + n('deliveryFee', 'Delivery fee ($)') +
      '<div><label>Delivery ZIPs</label><input type="text" data-set="deliveryZips" value="' + esc(s.deliveryZips.join(', ')) + '"></div></div><button class="btn" style="margin-top:12px" data-act="saveSettings">Save rules</button></div>';
    h += '<div class="card" style="margin-top:14px"><h3>Prices</h3><table><thead><tr><th>Dish</th><th>Size</th><th>Price ($)</th></tr></thead><tbody>' +
      store.menu.map(m => m.sizes.map(z => '<tr><td>' + esc(m.name) + '</td><td>' + z.label + '</td><td><input type="number" step="0.5" data-price="' + m.id + ':' + z.size + '" value="' + z.price + '" style="max-width:110px"></td></tr>').join('')).join('') +
      '</tbody></table><button class="btn" style="margin-top:12px" data-act="savePrices">Save prices</button></div>';
    h += '<div class="card" style="margin-top:14px"><h3>Automation: shared order sheet</h3><p class="muted">Paste the Google Apps Script web-app URL (ends in /exec) and the kitchen key you set in the script. The URL is published so customers\' orders reach the sheet; the key stays only on this device.</p>' +
      '<label>Sheet web-app URL</label><input type="text" id="bkUrl" value="' + esc(s.backendUrl) + '" placeholder="https://script.google.com/macros/s/…/exec">' +
      '<label>Kitchen key</label><input type="password" id="bkKey" value="' + esc(s.syncKey) + '">' +
      '<div style="margin-top:10px;display:flex;gap:8px"><button class="btn sm" data-act="saveBackend">Save & sync</button></div></div>';
    h += '<div class="card" style="margin-top:14px"><h3>Testing tools</h3><label>Simulate the current time</label><input type="datetime-local" id="clock" value="' + (s.clockOverride ? s.clockOverride.slice(0, 16) : '') + '" style="max-width:280px">' +
      '<div style="margin-top:8px;display:flex;gap:8px;flex-wrap:wrap"><button class="btn alt sm" data-act="setClock">Set clock</button><button class="btn alt sm" data-act="clearClock">Use real time</button><button class="btn bad sm" data-act="reset">Reset demo data</button></div></div>';
    return h;
  }

  function tabStorefront() {
    if (ui.role !== 'owner') return '<div class="banner warn">Only the owner can change what customers see.</div>';
    const s = S();
    let h = '<div class="banner info"><b>This is the back office for the customer pages.</b> Edits show in this browser at once. To show them to <b>every</b> customer, click <b>Publish</b> at the bottom and upload the file it downloads (steps below). Live catalog version: <b>' + (store.catalogVersion || 0) + '</b>.</div>';
    h += '<div class="card"><h3>Shop front</h3><div class="grid" style="grid-template-columns:1fr 2fr">' +
      '<div><label>Business name</label><input type="text" data-sf="businessName" value="' + esc(s.businessName) + '"></div>' +
      '<div><label>Tagline under the name</label><input type="text" data-sf="tagline" value="' + esc(s.tagline) + '"></div></div>' +
      '<label>Announcement banner (leave empty to hide). E.g. "No orders 24–26 Dec: Merry Christmas!"</label><input type="text" data-sf="announcement" value="' + esc(s.announcement) + '">' +
      '<label>How to pay (shown to customers)</label><input type="text" data-sf="payHandle" value="' + esc(s.payHandle) + '">' +
      '<div class="grid"><div><label>Business phone (footer)</label><input type="text" data-sf="contactPhone" value="' + esc(s.contactPhone) + '"></div><div><label>Business email (footer)</label><input type="text" data-sf="contactEmail" value="' + esc(s.contactEmail) + '"></div><div><label>Service area</label><input type="text" data-sf="serviceArea" value="' + esc(s.serviceArea) + '"></div></div>' +
      '<button class="btn" style="margin-top:12px" data-act="saveShopFront">Save shop front</button></div>';
    h += '<div class="card" style="margin-top:14px"><h3>Dishes customers see</h3><p class="muted">Upload a photo of your own food to replace the drawing (JPEG or PNG; it is shrunk automatically). Untick “Show” to hide a dish without deleting it.</p><div class="sf-list">';
    store.menu.forEach(m => {
      h += '<div class="sf-row' + (m.hidden ? ' off' : '') + '">' + pic(m, 'sf-pic') + '<div class="sf-fields">' +
        '<div class="grid" style="grid-template-columns:2fr 1fr"><div><label>Name</label><input type="text" data-dish-f="' + m.id + ':name" value="' + esc(m.name) + '"></div>' +
        '<div><label>Allergens (comma-separated)</label><input type="text" data-dish-f="' + m.id + ':allergens" value="' + esc(m.allergens.join(', ')) + '"></div></div>' +
        '<label>Description</label><input type="text" maxlength="160" data-dish-f="' + m.id + ':desc" value="' + esc(m.desc || '') + '">' +
        '<div class="sf-bottom">' + m.sizes.map(z => '<span><label>' + z.label + ' $</label><input type="number" step="0.5" data-dish-p="' + m.id + ':' + z.size + '" value="' + z.price + '"></span>').join('') +
        '<label class="check"><input type="checkbox" data-dish-f="' + m.id + ':show"' + (m.hidden ? '' : ' checked') + '> Show</label>' +
        '<label class="btn alt sm filebtn">Upload photo<input type="file" accept="image/jpeg,image/png,image/webp" data-photo="' + m.id + '"></label>' +
        (m.photo ? '<button class="btn alt sm" data-act="rmPhoto" data-id="' + m.id + '">Use drawing</button>' : '') +
        '<button class="btn sm" data-act="saveDish" data-id="' + m.id + '">Save</button></div></div></div>';
    });
    h += '</div></div>';
    h += '<div class="card" style="margin-top:14px"><h3>Add a dish</h3><div class="grid">' +
      '<div><label>Name</label><input type="text" id="ndName"></div><div><label>Sold as</label><select id="ndType"><option value="pan">Half / full pan</option><option value="plate">Per plate</option></select></div>' +
      '<div><label>Half pan or plate price $</label><input type="number" id="ndP1"></div><div><label>Full pan price $ (pans only)</label><input type="number" id="ndP2"></div>' +
      '<div><label>Drawing style (until you add a photo)</label><select id="ndArt">' + ART.kinds.map(k => '<option>' + k + '</option>').join('') + '</select></div>' +
      '<div><label>Allergens</label><input type="text" id="ndAll"></div></div><label>Description</label><input type="text" id="ndDesc" maxlength="160">' +
      '<button class="btn" style="margin-top:12px" data-act="addDish">Add dish</button></div>';
    h += '<div class="card" style="margin-top:14px"><h3>Publish to every customer</h3><ol class="steps"><li>Click <b>Download catalog.json</b>.</li><li>On GitHub open <b>omotoyeligali-ops/doal-foods-orders</b>, go to the <b>data</b> folder, choose <b>Add file → Upload files</b>, drop in <b>catalog.json</b> and click <b>Commit changes</b>.</li><li>Within a few minutes every customer sees the new menu, prices, photos and rules.</li></ol>' +
      '<button class="btn" data-act="publish">Download catalog.json</button> <label class="btn alt filebtn">Load a catalog file<input type="file" accept="application/json" id="loadCat"></label>' +
      '<p class="muted">Logins (PINs), orders and the test clock are never put in the published file.</p></div>';
    return h;
  }

  /** Shrink an uploaded photo to at most 640 px wide JPEG so it stays small. */
  function shrinkPhoto(file, cb) {
    const fr = new FileReader();
    fr.onload = () => { const img = new Image(); img.onload = () => { const w = Math.min(640, img.width), h = Math.round(img.height * w / img.width); const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(img, 0, 0, w, h); let q = 0.82, d = c.toDataURL('image/jpeg', q); while (d.length > 380000 && q > 0.4) { q -= 0.1; d = c.toDataURL('image/jpeg', q); } cb(d); }; img.onerror = () => cb(null); img.src = fr.result; };
    fr.readAsDataURL(file);
  }

  function quoteDialog(o) {
    let h = '<h3>Quote for ' + o.id + ' — ' + esc(o.eventType) + '</h3><p class="muted">' + o.guests + ' guests · ' + fmtDate(o.date) + ' ' + o.time + '</p>' + venueHtml(o) + plansHtml(o) + (o.flags.indexOf('TRAVEL') >= 0 ? '<p class="errors">Venue is outside the delivery zone: add travel to the quote (e.g. extra staff hour).</p>' : '') +
      (o.notes ? '<p><b>Client note:</b> “' + esc(o.notes) + '”</p>' : '') + (o.allergy ? '<p class="errors">Allergy declared. Write what you agreed with the client.</p>' : '') +
      '<p class="muted">Quantities were planned by the rule (each dish serves ' + Math.round(S().dishShare * 100) + '% of guests). Adjust if needed.</p><table><tbody>';
    o.lines.forEach((l, i) => { h += '<tr><td>' + esc(l.name) + '</td><td>' + l.label + '</td><td><input type="number" min="0" data-ql="' + i + '" value="' + l.qty + '" style="max-width:80px"></td><td>' + money(l.unit) + '</td></tr>'; });
    h += '</tbody></table><div class="grid" style="grid-template-columns:1fr 1fr 1fr"><div><label>Staff</label><input type="number" id="qStaff" value="' + o.staffCount + '"></div><div><label>Hours</label><input type="number" id="qHours" value="' + o.staffHours + '"></div><div><label>Discount % (max ' + S().maxDiscountPct + ')</label><input type="number" id="qDisc" value="' + o.discountPct + '"></div></div>' +
      '<label>Note (what you agreed)</label><textarea id="qNote">' + esc(o.quoteNote) + '</textarea>' +
      '<div style="display:flex;gap:8px;margin-top:12px"><button class="btn" data-dlg="approve" data-id="' + o.id + '">Approve & send quote</button><button class="btn bad" data-dlg="decline" data-id="' + o.id + '">Decline</button></div>';
    dialog(h);
  }

  // ---------------------------------------------------------------- EVENTS
  let render = function () {
    document.querySelectorAll('#nav button[data-view]').forEach(b => b.classList.toggle('on', b.dataset.view === ui.view));
    ({ order: viewOrder, status: viewStatus, kitchen: viewKitchen })[ui.view]();
  };
  function flash(res, ok) { ui.msg = res.ok ? '<div class="banner info">' + esc(ok) + '</div>' : '<div class="banner bad">Blocked: ' + esc(res.errors.map(e => e.msg).join(' ')) + '</div>'; save(); render(); }

  document.getElementById('nav').addEventListener('click', e => { const b = e.target.closest('button[data-view]'); if (!b) return; ui.view = b.dataset.view; ui.result = null; ui.msg = null; render(); });

  app.addEventListener('input', e => {
    const t = e.target;
    ['fam', 'ev'].forEach(k => { if (t.dataset[k] && t.type !== 'checkbox' && t.type !== 'date' && t.type !== 'time') ui[k][t.dataset[k]] = t.value; });
    if (t.dataset.act === 'qty') { const v = parseInt(t.value, 10); ui.cart[t.dataset.k] = isNaN(v) || v < 0 ? 0 : v; }
    if (t.dataset.plan) { const [id, k] = t.dataset.plan.split(':'); ui.ev.plans[id] = ui.ev.plans[id] || {}; ui.ev.plans[id][k] = t.value; }
  });
  app.addEventListener('change', e => {
    const t = e.target;
    let rer = false;
    ['fam', 'ev'].forEach(k => { if (t.dataset[k]) { ui[k][t.dataset[k]] = t.type === 'checkbox' ? t.checked : t.value; rer = true; } });
    if (t.dataset.dish) { const d = ui.ev.dishes, i = d.indexOf(t.dataset.dish); if (t.checked && i < 0) d.push(t.dataset.dish); if (!t.checked && i >= 0) d.splice(i, 1); rer = true; }
    if (t.dataset.act === 'qty') rer = true;
    if (t.dataset.plan) { const [id, k] = t.dataset.plan.split(':'); ui.ev.plans[id] = ui.ev.plans[id] || {}; ui.ev.plans[id][k] = t.value; rer = true; }
    if (t.dataset.ev === 'service' && t.value === 'catering' && !(Number(ui.ev.staffCount) >= 1)) ui.ev.staffCount = 2;
    if (t.dataset.act === 'laneFilter') { ui.laneFilter = t.value; rer = true; }
    if (t.dataset.act === 'prepDate') { ui.prepDate = t.value; rer = true; }
    if (t.dataset.photo && t.files && t.files[0]) { const id = t.dataset.photo; shrinkPhoto(t.files[0], d => { flash(d ? D.updateDish(store, id, { photo: d }, ui.role) : { ok: false, errors: [{ msg: 'That file could not be read as an image.' }] }, 'Photo saved for ' + store.menu.find(m => m.id === id).name + '. Publish to show it to customers.'); }); return; }
    if (t.id === 'loadCat' && t.files && t.files[0]) { const fr = new FileReader(); fr.onload = () => { let c = null; try { c = JSON.parse(fr.result); } catch (e) { /* bad json */ } const r = c ? D.importCatalog(store, c, ui.role, true) : { ok: false, errors: [{ msg: 'Not a JSON file.' }] }; flash(r, 'Catalog loaded.'); }; fr.readAsText(t.files[0]); return; }
    if (rer) setTimeout(renderKeepFocus, 0);
  });

  // Re-render without losing the field the user just moved to.
  function renderKeepFocus() {
    const a = document.activeElement, keys = ['fam', 'ev', 'k', 'dish', 'plan', 'set', 'price'];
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
    if (act === 'lane') { ui.lane = b.dataset.lane; ui.result = null; render(); if (b.closest('.hero2, .band')) { const t = document.getElementById('start'); if (t) t.scrollIntoView({ behavior: 'smooth' }); } }
    if (act === 'inc') { ui.cart[b.dataset.k] = (ui.cart[b.dataset.k] || 0) + 1; render(); }
    if (act === 'dec') { ui.cart[b.dataset.k] = Math.max(0, (ui.cart[b.dataset.k] || 0) - 1); render(); }
    if (act === 'submitFamily') {
      const lines = Object.keys(ui.cart).map(k => { const p = k.split(':'); return { id: p[0], size: p[1], qty: ui.cart[k] }; });
      submitted(D.submitFamilyOrder(store, Object.assign({}, ui.fam, { lines: lines }), 'customer'), 'Family order');
    }
    if (act === 'submitEvent') submitted(D.submitEventRequest(store, Object.assign({}, ui.ev, { guests: Number(ui.ev.guests), dishPlans: ui.ev.plans }), 'customer'), 'Event request');
    if (act === 'rmDish') { ui.ev.dishes = ui.ev.dishes.filter(x => x !== id); delete ui.ev.plans[id]; render(); }
    if (act === 'lookup') {
      ui.lkId = document.getElementById('lkId').value; ui.lkPhone = document.getElementById('lkPhone').value; ui.custMsg = null;
      const o = D.lookupOrder(store, ui.lkId, ui.lkPhone); ui.lookup = o ? o.id : 'none';
      const url = S().backendUrl;
      if (url) {   // ask the shared sheet for the latest copy of this one order (needs order number + matching phone)
        fetch(url + '?id=' + encodeURIComponent(ui.lkId.trim().toUpperCase()) + '&phone=' + encodeURIComponent(D.normPhone(ui.lkPhone)), { cache: 'no-store' })
          .then(r => r.json()).then(j => { if (j.ok && j.order) { D.mergeOrders(store, [j.order], 'system'); try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) { /* ignore */ } const f = D.lookupOrder(store, ui.lkId, ui.lkPhone); if (f) { ui.lookup = f.id; render(); } } }).catch(() => {});
      }
      render();
    }
    if (act === 'custCancel') cancelDialog(D.getOrder(store, id), 'customer');
    if (act === 'custGuests') { const r = D.changeGuests(store, id, Number(document.getElementById('newGuests').value), 'customer', ui.lkPhone); save(); ui.custMsg = r.ok ? '<div class="ok">Guest count updated. The cook will send a revised quote.</div>' : errList(r.errors); render(); }
    if (act === 'login') {
      ui.role = D.login(store, document.getElementById('pin').value); ui.loginErr = !ui.role;
      if (ui.role) { const rel = D.expireHolds(store, 'system'); if (rel.length) ui.msg = '<div class="banner info">Released ' + rel.length + ' unpaid hold(s) automatically: ' + rel.join(', ') + '</div>'; save(); pullOrders(render); }
      render();
    }
    if (act === 'sync') { pullOrders(render); render(); }
    if (act === 'logout') { ui.role = null; ui.msg = null; render(); }
    if (act === 'tab') { ui.tab = b.dataset.tab; ui.msg = null; render(); }
    if (act === 'expire') { const ids = D.expireHolds(store, ui.role); flash({ ok: true }, ids.length ? 'Released ' + ids.length + ' hold(s): ' + ids.join(', ') : 'No holds are due for release.'); }
    if (act === 'csv') { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([D.toCSV(store)], { type: 'text/csv' })); a.download = 'doal-foods-orders.csv'; a.click(); }
    if (act === 'quote') quoteDialog(D.getOrder(store, id));
    if (act === 'review') { const o = D.getOrder(store, id); dialog('<h3>Review ' + o.id + '</h3><p><b>Flags:</b> ' + o.flags.join(', ') + '</p>' + (o.notes ? '<p><b>Note:</b> “' + esc(o.notes) + '”</p>' : '') + '<p class="muted">' + o.lines.map(l => l.qty + '× ' + esc(l.name) + ' (' + l.label + ')').join(', ') + '</p><label>What did you check or agree?' + (o.allergy ? ' (required)' : '') + '</label><textarea id="rNote"></textarea><div style="display:flex;gap:8px;margin-top:12px"><button class="btn" data-dlg="clear" data-id="' + o.id + '">Clear</button><button class="btn bad" data-dlg="decline" data-id="' + o.id + '">Decline</button></div>'); }
    if (act === 'pay') { const o = D.getOrder(store, id), due = D.amountDue(o); dialog('<h3>Record payment — ' + o.id + '</h3><p class="muted">Due now: <b>' + money(due) + '</b>' + (o.lane === 'event' && !o.depositPaid ? ' (deposit; or ' + money(o.total) + ' to pay in full)' : '') + '. Check the Zelle / Cash App / bank app first and enter exactly what arrived.</p><label>Amount received ($)</label><input type="number" step="0.01" id="pAmt"><label>Method</label><select id="pMethod"><option>Zelle</option><option>Cash App</option><option>Check</option><option>Cash</option></select><label>Reference / confirmation no.</label><input type="text" id="pRef"><button class="btn" style="margin-top:12px" data-dlg="pay" data-id="' + o.id + '">Save payment</button>'); }
    if (act === 'receipts') { const o = D.getOrder(store, id); dialog('<h3>Receipts — ' + o.id + '</h3>' + o.receipts.map(r => '<div class="copybox" style="margin-bottom:8px">' + esc(r) + '</div>').join('') + '<p class="muted">Copy and send to the customer. The app does not send messages itself.</p>'); }
    if (act === 'done') flash(D.markCompleted(store, id, ui.role), id + ' closed.');
    if (act === 'cancel') cancelDialog(D.getOrder(store, id), 'owner');
    if (act === 'cook') flash(D.markCooking(store, id, ui.role), id + ' is now cooking: from here it cannot be refunded.');
    if (act === 'saveShopFront') { const p = {}; app.querySelectorAll('[data-sf]').forEach(i => { p[i.dataset.sf] = i.value.trim(); }); if (!p.businessName) p.businessName = 'DOAL FOODS'; const r = D.updateSettings(store, p, ui.role); flash(r, r.changed && r.changed.length ? 'Shop front saved. Publish to show it to customers.' : 'No changes.'); }
    if (act === 'saveDish') {
      const g = k => { const n = app.querySelector('[data-dish-f="' + id + ':' + k + '"]'); return n ? (n.type === 'checkbox' ? n.checked : n.value) : undefined; };
      const prices = {}; app.querySelectorAll('[data-dish-p^="' + id + ':"]').forEach(i => { prices[i.dataset.dishP.split(':')[1]] = i.value; });
      const r = D.updateDish(store, id, { name: g('name'), desc: g('desc'), allergens: g('allergens'), hidden: !g('show'), prices: prices }, ui.role);
      flash(r, r.changed && r.changed.length ? 'Saved: ' + r.changed.join('; ') + '. Publish to show customers.' : 'No changes.');
    }
    if (act === 'rmPhoto') flash(D.updateDish(store, id, { photo: '' }, ui.role), 'Photo removed; the drawing is back.');
    if (act === 'addDish') { const v = x => document.getElementById(x).value; const r = D.addDish(store, { name: v('ndName'), type: v('ndType'), halfPrice: v('ndP1'), platePrice: v('ndP1'), fullPrice: v('ndP2'), art: v('ndArt'), allergens: v('ndAll'), desc: v('ndDesc') }, ui.role); flash(r, r.ok ? 'Added ' + r.dish.name + '. Publish to show customers.' : ''); }
    if (act === 'publish') { const r = D.exportCatalog(store, ui.role); if (r.ok) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(r.catalog, null, 1)], { type: 'application/json' })); a.download = 'catalog.json'; a.click(); } flash(r, 'catalog.json (version ' + (r.ok ? r.catalog.catalogVersion : '') + ') downloaded. Now upload it to the data folder on GitHub.'); }
    if (act === 'kill') { const next = !S().orderingOpen; flash(D.updateSettings(store, { orderingOpen: next }, ui.role), 'Orders are now ' + (next ? 'OPEN' : 'PAUSED') + '.'); }
    if (act === 'saveSettings') { const p = {}; app.querySelectorAll('[data-set]').forEach(i => { p[i.dataset.set] = i.dataset.set === 'deliveryZips' ? i.value.split(',').map(z => z.trim()).filter(Boolean) : Number(i.value); }); const r = D.updateSettings(store, p, ui.role); flash(r, r.changed && r.changed.length ? 'Saved: ' + r.changed.join('; ') : 'No changes.'); }
    if (act === 'savePrices') { const ch = []; app.querySelectorAll('[data-price]').forEach(i => { const k = i.dataset.price.split(':'); const r = D.updatePrice(store, k[0], k[1], i.value, ui.role); if (r.changed) ch.push.apply(ch, r.changed); }); flash({ ok: true }, ch.length ? 'Saved: ' + ch.join('; ') : 'No changes.'); }
    if (act === 'saveBackend') {
      const url = document.getElementById('bkUrl').value.trim(), key = document.getElementById('bkKey').value.trim();
      if (url && !/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(url)) { flash({ ok: false, errors: [{ msg: 'That does not look like an Apps Script web-app URL (https://script.google.com/macros/s/…/exec).' }] }); return; }
      const r = D.updateSettings(store, { backendUrl: url, syncKey: key }, ui.role); flash(r, 'Saved. Syncing with the sheet… Publish the Storefront so customers\' orders go to the sheet too.'); pullOrders(render);
    }
    if (act === 'setClock') { const v = document.getElementById('clock').value; if (v) flash(D.updateSettings(store, { clockOverride: v + ':00' }, ui.role), 'Clock set to ' + v); }
    if (act === 'clearClock') flash(D.updateSettings(store, { clockOverride: null }, ui.role), 'Using real time.');
    if (act === 'reset') { if (confirm('Erase everything in this browser and reload the demo data?')) { store = D.createStore(); D.seedDemo(store); ui.cart = {}; flash({ ok: true }, 'Demo data reset.'); } }
  });

  document.getElementById('dlg').addEventListener('change', e => { if (['cxCode', 'cxGood'].indexOf(e.target.id) >= 0) { const b = document.querySelector('#dlg [data-dlg$="CancelGo"]'); if (b) updateCancelPreview(D.getOrder(store, b.dataset.id)); } });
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
    if (b.dataset.dlg === 'custCancelGo' || b.dataset.dlg === 'ownCancelGo') {
      const cust = b.dataset.dlg === 'custCancelGo', err = document.getElementById('cxErr');
      if (!document.getElementById('cxSure').checked) { err.innerHTML = '<div class="errors">Tick the box to confirm.</div>'; return; }
      const g = document.getElementById('cxGood');
      const r = D.cancelOrder(store, id, cust ? 'customer' : ui.role, document.getElementById('cxText').value, cust ? ui.lkPhone : null, { code: document.getElementById('cxCode').value, goodwill: !!(g && g.checked) });
      if (!r.ok) { err.innerHTML = errList(r.errors); save(); return; }
      closeDialog();
      if (cust) { save(); ui.custMsg = '<div class="ok">Your order is cancelled.' + (r.order.paidToDate ? ' Refund due to you: <b>' + money(r.order.refundDue) + '</b>. DOAL FOODS will send it to you.' : '') + '</div>'; render(); }
      else flash(r, id + ' cancelled.' + (r.order.paidToDate ? ' Refund due: ' + money(r.order.refundDue) + ' (kept ' + money(r.order.paidToDate - r.order.refundDue) + ').' : ''));
    }
    if (b.dataset.dlg === 'decline') { const n = (document.getElementById('qNote') || document.getElementById('rNote') || {}).value || 'no note'; const r = D.cancelOrder(store, id, ui.role, 'declined by owner: ' + n); closeDialog(); flash(r, id + ' declined.'); }
  });

  // ---------------------------------------------------------------- FOOTER, POLICY, INSTALL AS A PHONE APP
  function footer() {
    const s = S(), f = document.getElementById('foot'); if (!f) return;
    f.innerHTML = '<div class="foot-in"><div><img class="foot-logo" src="assets/logo-dark.svg" alt="DOAL FOODS"><div>' + esc(s.tagline) + '</div><div class="muted2">Serving ' + esc(s.serviceArea) + '</div></div>' +
      '<div><b>Order ahead</b><div>Family meals: ' + s.familyLeadHours + ' hours</div><div>Events &amp; parties: ' + s.eventLeadDays + ' days</div><div>Pay by ' + esc(s.payHandle.split('(')[0].trim()) + '</div></div>' +
      '<div><b>Get in touch</b>' + (s.contactPhone ? '<div><a href="tel:' + esc(D.normPhone(s.contactPhone)) + '">' + esc(s.contactPhone) + '</a></div>' : '') + (s.contactEmail ? '<div><a href="mailto:' + esc(s.contactEmail) + '">' + esc(s.contactEmail) + '</a></div>' : '') +
      '<div><a href="#" data-foot="policy">Cancellation &amp; refund policy</a></div><div><a href="install.html">Get the app on your phone</a></div><div><a href="#" data-foot="credits">Photo credits</a></div></div></div>' +
      '<div class="foot-bottom">© ' + new Date().getFullYear() + ' ' + esc(s.businessName) + ' · Home-style Nigerian cooking, made to order · <a href="tests.html">System check</a></div>';
  }
  let installEvt = null;
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; });
  function appDialog() {
    if (installEvt) { installEvt.prompt(); installEvt = null; return; }
    if (!document.getElementById('dlg').open) { location.href = 'install.html'; return; }
    dialog('<h3>Put ' + esc(S().businessName) + ' on your phone</h3><p>It works like an app: its own icon, full screen, no app store needed.</p>' +
      '<p><b>iPhone (Safari):</b> tap the Share button <span class="kbd">⬆︎</span>, then <b>Add to Home Screen</b>, then <b>Add</b>.</p>' +
      '<p><b>Android (Chrome):</b> tap the menu <span class="kbd">⋮</span>, then <b>Install app</b> (or <b>Add to Home screen</b>).</p><p class="muted">Already installed? Open it from your home screen.</p>');
  }
  document.addEventListener('click', e => {
    const a = e.target.closest('[data-foot]'); if (!a) return; e.preventDefault();
    if (a.dataset.foot === 'policy') dialog('<h3>Cancellation &amp; refund policy</h3><ul class="pol">' + D.policyLines(store).map(x => '<li>' + esc(x) + '</li>').join('') + '</ul><p class="muted">Family orders are paid in full before we cook. Events are confirmed with a ' + S().depositPct + '% deposit and paid in full ' + S().balanceDueDaysBefore + ' days before the event.</p>');
    if (a.dataset.foot === 'app') appDialog();
    if (a.dataset.foot === 'credits') { const P = window.DOAL_PHOTOS || { credits: [] }; dialog('<h3>Photo credits</h3><p class="muted">Sample photos from Wikimedia Commons under open licenses, used until DOAL FOODS adds its own. Not photos of DOAL FOODS dishes.</p><ul class="pol">' + P.credits.map(c => '<li><a href="' + esc(c.page) + '" target="_blank" rel="noopener">' + esc(c.title) + '</a> by ' + esc(c.by) + ' · ' + esc(c.license) + '</li>').join('') + '</ul>'); }
  });
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
  const _render = render;
  render = function () { _render(); footer(); };

  render();
})();
