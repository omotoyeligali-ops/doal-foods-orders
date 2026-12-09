# DOAL FOODS — Order Desk

Final assignment for **BUAN 6385 / MIS 6385 / SYSM 6339 — Robotic Process Automation (Fall 2026)**, UT Dallas.
Author: Olu (Olugbenga Ligali) Omotoye.

DOAL FOODS is a home kitchen in the Rowlett, TX area cooking Nigerian food. Customers order in two ways, and this app (the **Order Desk**) runs both through one front door:

- **Family order:** a household orders pans or trays of food for a date. Paid in full before cooking.
- **Event or party:** a church event, birthday or wedding books a date. The app plans quantities from the guest count, the owner approves the quote, a 50% deposit holds the date, and the balance is due before the event.

- **Live app:** https://omotoyeligali-ops.github.io/doal-foods-orders/
- **Test suite (runs in the browser):** https://omotoyeligali-ops.github.io/doal-foods-orders/tests.html

## How to test it (about 5 minutes)

1. **Order → Family order:** add dishes, pick a date at least 48 hours out, enter a name and phone, place the order.
2. **Order → Event or party:** choose a date at least 14 days out and the guest count; pick **Pickup, Drop-off or Full catering** (venue name, address, ZIP, setup time, on-site contact); choose dishes and give **each dish** its own guest count, spice level and note; tick the cancellation policy; request a quote.
3. **Kitchen:** sign in with owner PIN `2468` (helper `1357` has fewer rights). Review the event quote (discount capped at 10%), record the deposit, then the balance. Try a wrong amount or a reused reference.
4. **Calendar, Prep list, Metrics, Audit log:** see capacity per day, what to cook, money owed and every action, including blocked ones.
5. **Storefront** (owner): edit what customers see (announcement, dish names, descriptions, photos, prices, allergens, show/hide, new dishes), then **Publish**.
6. **Settings:** pause all orders (off switch), change capacity or terms, or simulate the clock to test lead times, the guest-count lock and deposit deadlines.
7. **My order → Cancel this order…:** the customer must pick a reason and sees the refund before confirming (refund tiers below). In the Kitchen, **Start cooking** locks a paid order against refunds.
8. **Get the app:** on a phone, *Get the app* installs DOAL FOODS on the home screen (Android: Install app; iPhone: Share → Add to Home Screen).
9. **Share the app:** send customers https://omotoyeligali-ops.github.io/doal-foods-orders/install.html (step-by-step for iPhone and Android, QR code for computers, WhatsApp/text/email share buttons).
10. **System check** (footer link): 5 automated test cases (60 checks) against the same rules engine.

Staff PINs for the demo (not shown on the customer pages): owner `2468`, helper `1357`.

## Cancellation and refund policy (in the rules engine, `refundPreview`)

| Lane | When the customer cancels | Refund |
|---|---|---|
| Family | 48+ hours before | 100% |
| Family | 24–48 hours before (ingredients bought) | 50% |
| Family | under 24 hours, or cooking started | 0% |
| Event | 14+ days before | 100% |
| Event | 3–14 days before | everything above the 50% deposit |
| Event | under 3 days, or cooking started | 0% |
| Any | DOAL FOODS cancels | 100% |

Every customer ticks the policy before ordering, must give a reason to cancel, and sees the refund first. A refund sent from a customer's phone is recomputed by the Kitchen from the policy, so it cannot be edited. Money is in hand before cooking: family orders are paid in full first, and events are paid in full 2 days before the event.

Demo customers are fictional. Data lives only in your browser; **Settings → Reset demo data** restores it.

## Automation (the robot)

`automation/` adds a shared Google Sheet (orders from every device in one place) and an **n8n robot** that, on its own:

- the moment an order changes (and hourly as a safety net) emails receipts, order confirmations and event quotes, and alerts the cook to allergy notes and quotes waiting;
- every morning at 7 sends deposit and balance reminders and the cook's daily digest (what to cook, unpaid orders, overdue deposits).

The app itself also releases unpaid holds automatically when the Kitchen opens or syncs. Setup steps and guards: [automation/README.md](automation/README.md).

## Back office: changing what customers see

The **Kitchen → Storefront** tab is the back office. Edits show in that browser at once. To show them to every customer:

1. Click **Download catalog.json**.
2. On GitHub, open this repo's `data` folder → **Add file → Upload files** → drop in `catalog.json` → **Commit changes**.
3. Every customer's page loads the new `data/catalog.json` within a few minutes (GitHub Pages refresh).

The catalog holds the menu, photos, prices, announcement and public rules. PINs, orders and the test clock are never published. A malformed or tampered catalog (e.g. a negative price) is refused whole.

## The six layers in code

| Layer | Where |
|---|---|
| Trigger | Customer submits a family order or event request; owner approves a quote or records a payment; customer changes guest count; "Release unpaid holds" |
| Data | `DEFAULT_MENU` (half pan, full pan, plate, wrap; price and servings) and `DEFAULT_SETTINGS` in `js/rules.js` |
| Decide | `priceLines`, `suggestEventLines` (planning rule), lead-time, capacity, zone, minimum and duplicate rules; owner decides quotes and reviews |
| Act | `submitFamilyOrder`, `submitEventRequest`, `approveQuote`, `recordPayment` (+ receipt), `changeGuests`, `cancelOrder`, `markCompleted` |
| Guard | Off switch, one event per day, daily servings cap, exact payment and unique reference, owner-only money and quotes, discount cap, guest-count lock, allergy notes required |
| Observe | Hash-chained audit log, metrics (collected, owed, overdue, refunds, refusals), calendar, prep list, CSV export |

## Files

```
index.html        app shell
css/style.css     styling
js/rules.js       rules engine: every decision and guard
js/app.js         UI only (renders and calls rules.js)
js/art.js         original dish illustrations and header pattern, drawn in code
data/catalog.json the published menu, photos and rules every customer loads
js/tests.js       5 test cases, 60 checks (Part 7)
js/run-tests.js   command-line runner:  node js/run-tests.js
tests.html        browser test runner
manifest.webmanifest, sw.js, icons/   installable phone app (PWA)
install.html      the link to send customers: how to install the app
assets/           DF logo (mark, wordmark, dark versions) and share card
js/credits.js     photo credits
automation/       shared Google Sheet script, n8n robot workflow, robot logic and their tests
```

## Tools used

| Tool | Used for |
|---|---|
| HTML, CSS, JavaScript (no framework, no build step) | The app and the rules engine |
| Browser localStorage | Demo data storage (prototype only) |
| Node.js 22 | Running the test suite from the command line |
| Playwright + headless Chrome | Clicking through the UI end to end to check it works |
| Git + GitHub | Version control |
| GitHub Pages | Hosting the live app |
| Google Sheets + Google Apps Script | Shared order store; sends the robot's emails |
| n8n | The scheduled robot (receipts, quotes, reminders, daily digest) |
| SVG (drawn in code) | Original dish illustrations and the patterned header; no stock photos |
| Canvas API | Shrinking the owner's uploaded dish photos before saving |
| Web App Manifest + Service Worker (PWA) | Installing the app on Android and iPhone home screens; opens offline |
| Python + Pillow, sharp | Drawing and resizing the app icons |
| Google Fonts (Playfair Display, Dancing Script, Poppins) | Restaurant-style typography |
| Wikimedia Commons | Sample dish photos under open licenses (credited in the footer) until DOAL FOODS adds its own |
| qrcode.js | QR code on the install page |
| Claude (Anthropic) | AI assistant: drafted the code, tests and parts of the report. See AI disclosure in the report. |

## Prototype limits (honest list)

- PIN sign-in is checked in the browser. A real deployment needs real authentication and a server-side database. Anyone who opens the browser's developer tools can bypass a client-side PIN.
- The app does **not** send texts or check Zelle/Cash App itself. The owner checks the payment app and copies the confirmation text.
- Prices, servings per pan, lead times, deposit and refund terms, capacity and delivery ZIPs are placeholders until DOAL FOODS confirms them.
