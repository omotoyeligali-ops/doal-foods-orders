/**
 * DOAL FOODS — shared order store (Google Apps Script bound to the "DOAL FOODS Orders" Google Sheet).
 *
 * The Order Desk web app POSTs every new order and every kitchen change here; the Kitchen and the
 * n8n robot read from the same sheet. Deploy: Extensions → Apps Script → paste this file →
 * set KITCHEN_KEY → Deploy → New deployment → Web app (Execute as: Me, Who has access: Anyone).
 *
 * Guards (all in code):
 *  - Only the kitchen (correct KITCHEN_KEY) can read all orders or change an existing order's money/status.
 *  - A customer can create a new order, and can only cancel or change guests on their own order (same phone),
 *    never mark anything paid.
 *  - At most MAX_CUSTOMER_WRITES_PER_DAY customer writes per day (stops spam filling the sheet).
 *  - Order IDs and sizes are validated; one write at a time (LockService).
 *  - Email delivery (called by the n8n robot) needs the kitchen key, never re-sends a message key,
 *    sends at most MAX_EMAILS_PER_RUN per call and MAX_EMAILS_PER_DAY per day, and can run in dry-run
 *    mode (writes to the Outbox tab instead of sending).
 */
const KITCHEN_KEY = 'CHANGE-ME-to-a-long-random-phrase';
const MAX_CUSTOMER_WRITES_PER_DAY = 200;
const MAX_EMAILS_PER_RUN = 20;
const MAX_EMAILS_PER_DAY = 80;
const SENDER_NAME = 'DOAL FOODS';
// Real-time: after every order change, ping the n8n Cloud webhook so the robot reacts within seconds.
const N8N_WEBHOOK_URL = '';      // paste the n8n Production webhook URL (…/webhook/doal-foods-order-change)
const WEBHOOK_TOKEN = 'CHANGE-ME-too';   // same value as webhookToken in the n8n Settings node
const HEAD = ['id', 'lane', 'status', 'date', 'time', 'name', 'phone', 'email', 'eventType', 'guests', 'total', 'paidToDate',
  'deposit', 'depositDueBy', 'balanceDueBy', 'allergy', 'notes', 'flags', 'rev', 'createdAt', 'updatedAt', 'json'];
const STATUSES = ['NEEDS_REVIEW', 'AWAITING_PAYMENT', 'CONFIRMED', 'COMPLETED', 'NEEDS_QUOTE', 'AWAITING_DEPOSIT', 'BOOKED', 'PAID_IN_FULL', 'SERVED', 'CANCELLED'];

function sheet_(name, head) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(name);
  if (!sh) { sh = ss.insertSheet(name); if (head) sh.appendRow(head); }
  return sh;
}
function ensureTabs_() {
  sheet_('Orders', HEAD); sheet_('Log', ['at', 'id', 'status', 'by', 'rev']);
  sheet_('Sent', ['at', 'key', 'kind', 'to', 'subject']); sheet_('Outbox', ['at', 'key', 'kind', 'to', 'subject', 'body']);
}
/** Run once from the editor (select setup → Run) to create the tabs. */
function setup() { ensureTabs_(); }
function sentKeys_() { const sh = sheet_('Sent'), n = sh.getLastRow() - 1; return n < 1 ? [] : sh.getRange(2, 2, n, 1).getValues().map(r => String(r[0])); }
function emailQuotaOk_(n) {
  const p = PropertiesService.getScriptProperties(), day = Utilities.formatDate(new Date(), 'America/Chicago', 'yyyy-MM-dd');
  const k = 'emails_' + day, used = Number(p.getProperty(k) || 0);
  if (used + n > MAX_EMAILS_PER_DAY) return false;
  p.setProperty(k, String(used + n)); return true;
}
/** Called by the n8n robot: send (or, in dry run, file) planned messages. */
function deliver_(body) {
  const msgs = Array.isArray(body.messages) ? body.messages : [];
  const done = new Set(sentKeys_());
  if (body.dryRun) { const ob = sheet_('Outbox'), n = ob.getLastRow() - 1; if (n > 0) ob.getRange(2, 2, n, 1).getValues().forEach(r => done.add(String(r[0]))); }  // dry run: file each message once
  const okEmail = e => typeof e === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);
  let sent = 0, filed = 0, skipped = 0, refused = 0;
  for (const m of msgs) {
    if (!m || typeof m.key !== 'string' || !m.key || done.has(m.key)) { skipped++; continue; }
    if (!okEmail(m.to) || typeof m.subject !== 'string' || typeof m.body !== 'string' || m.subject.length > 200 || m.body.length > 6000) { refused++; continue; }
    if (sent + filed >= MAX_EMAILS_PER_RUN) { skipped++; continue; }
    if (body.dryRun) {
      sheet_('Outbox').appendRow([new Date(), m.key, m.kind || '', m.to, m.subject, m.body]); done.add(m.key); filed++;
    } else {
      if (!emailQuotaOk_(1)) { refused++; continue; }
      MailApp.sendEmail(m.to, m.subject, m.body, { name: SENDER_NAME });
      sheet_('Sent').appendRow([new Date(), m.key, m.kind || '', m.to, m.subject]); done.add(m.key); sent++;
    }
  }
  return { ok: true, sent: sent, filed: filed, skipped: skipped, refused: refused, dryRun: !!body.dryRun };
}
/** Tell n8n an order changed. n8n re-reads the sheet itself, so the ping carries no order data. */
function pingRobot_(id, status) {
  if (!N8N_WEBHOOK_URL) return;
  try {
    UrlFetchApp.fetch(N8N_WEBHOOK_URL, { method: 'post', contentType: 'application/json', muteHttpExceptions: true,
      payload: JSON.stringify({ token: WEBHOOK_TOKEN, id: id, status: status }) });
  } catch (x) { /* the 15-minute schedule catches anything missed */ }
}
function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function digits_(p) { let d = String(p || '').replace(/\D/g, ''); if (d.length === 11 && d[0] === '1') d = d.slice(1); return d; }
function findRow_(sh, id) {
  const n = sh.getLastRow() - 1; if (n < 1) return -1;
  const ids = sh.getRange(2, 1, n, 1).getValues().map(r => r[0]);
  const i = ids.indexOf(id); return i < 0 ? -1 : i + 2;
}
function rowFor_(o, status) {
  return HEAD.map(h => {
    if (h === 'json') return JSON.stringify(o);
    if (h === 'status') return status;
    if (h === 'flags') return (o.flags || []).join('+');
    if (h === 'phone') return "'" + o.phone;          // keep leading zeros / stop number formatting
    const v = o[h]; return v === undefined || v === null ? '' : v;
  });
}
function customerQuotaOk_() {
  const p = PropertiesService.getScriptProperties(), day = Utilities.formatDate(new Date(), 'America/Chicago', 'yyyy-MM-dd');
  const k = 'writes_' + day, n = Number(p.getProperty(k) || 0);
  if (n >= MAX_CUSTOMER_WRITES_PER_DAY) return false;
  p.setProperty(k, String(n + 1)); return true;
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return out_({ ok: false, error: 'busy, try again' });
  try {
    let body;
    try { body = JSON.parse(e.postData.contents); } catch (x) { return out_({ ok: false, error: 'not JSON' }); }
    ensureTabs_();
    if (body.action === 'deliver') return out_(body.key === KITCHEN_KEY ? deliver_(body) : { ok: false, error: 'kitchen key required' });
    const o = body.order, status = body.status;
    if (!o || typeof o.id !== 'string' || !/^DF-[A-Z0-9]{3,8}$/.test(o.id)) return out_({ ok: false, error: 'bad order id' });
    if (STATUSES.indexOf(status) < 0) return out_({ ok: false, error: 'bad status' });
    if (JSON.stringify(o).length > 50000) return out_({ ok: false, error: 'order too large' });
    const trusted = body.key === KITCHEN_KEY;
    const sh = sheet_('Orders', HEAD), r = findRow_(sh, o.id);
    if (!trusted) {
      if (!customerQuotaOk_()) return out_({ ok: false, error: 'daily limit reached' });
      if (r < 0) {
        if (Number(o.paidToDate) > 0 || (status !== 'AWAITING_PAYMENT' && status !== 'NEEDS_REVIEW' && status !== 'NEEDS_QUOTE')) return out_({ ok: false, error: 'customers cannot create a paid or confirmed order' });
      } else {
        const old = JSON.parse(sh.getRange(r, HEAD.length).getValue());
        if (digits_(old.phone) !== digits_(o.phone)) return out_({ ok: false, error: 'phone does not match' });
        if (Number(o.paidToDate) !== Number(old.paidToDate) || Number(o.total) < 0) return out_({ ok: false, error: 'customers cannot change payments' });
        if (status !== 'CANCELLED' && status !== 'NEEDS_QUOTE') return out_({ ok: false, error: 'customers can only cancel or change guests' });
      }
    }
    const row = rowFor_(o, status);
    if (r > 0) sh.getRange(r, 1, 1, HEAD.length).setValues([row]); else sh.appendRow(row);
    sheet_('Log', ['at', 'id', 'status', 'by', 'rev']).appendRow([new Date(), o.id, status, trusted ? 'kitchen' : 'customer', o.rev || 0]);
    lock.releaseLock();
    pingRobot_(o.id, status);
    return out_({ ok: true });
  } finally { lock.releaseLock(); }
}

function doGet(e) {
  const q = (e && e.parameter) || {};
  const sh = sheet_('Orders', HEAD), v = sh.getDataRange().getValues().slice(1);
  const parse = r => { try { return JSON.parse(r[HEAD.length - 1]); } catch (x) { return null; } };
  if (q.key === KITCHEN_KEY) return out_({ ok: true, orders: v.map(parse).filter(Boolean), sentKeys: q.sent ? sentKeys_() : undefined });
  if (q.id && q.phone) {                                  // a customer checking one order: number + matching phone
    const row = v.find(r => r[0] === String(q.id).toUpperCase());
    const o = row && parse(row);
    if (o && digits_(o.phone) === digits_(q.phone)) return out_({ ok: true, order: o });
    return out_({ ok: false, error: 'not found' });
  }
  return out_({ ok: false, error: 'kitchen key required' });
}
