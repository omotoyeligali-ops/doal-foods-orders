# DOAL FOODS automation

Two pieces turn the Order Desk into a system that runs on its own:

| Piece | What it does | Runs where |
|---|---|---|
| **Shared order sheet** (`apps-script/Code.gs`) | Stores every order from every phone and laptop in one Google Sheet; lets the Kitchen on any device sync; sends emails for the robot | Google Apps Script, inside the "DOAL FOODS Orders" Google Sheet |
| **The robot** (`n8n/doal-foods-robot.json`) | **Real time:** the moment an order is placed, paid, approved or cancelled, the sheet pings n8n and the robot sends receipts, confirmations, quotes and allergy alerts within seconds. Every 15 minutes: a safety-net check. Every morning at 7: deposit and balance reminders and the cook's daily digest | **n8n Cloud** (runs 24/7, no laptop needed) |

```
Customer phone ─┐                  ping on every change ─┐
Kitchen laptop ─┼─► Google Sheet ─────────────────────────►  n8n Cloud robot ─► emails to customers + the cook
Any device    ──┘   (Apps Script) ◄── reads orders ──────── (+ every 15 min, daily 7:00)
```

The robot only *tells people things*. It never confirms an order, records a payment or changes a price; those stay with the rules engine and the cook.

## Set up (about 20 minutes)

### 1. The Google Sheet and its script
1. Create a Google Sheet named **DOAL FOODS Orders** in the DOAL FOODS Google account (the emails are sent from this account).
2. **Extensions → Apps Script**. Delete what is there and paste all of `apps-script/Code.gs`.
3. Change `KITCHEN_KEY` to a long phrase only the cook knows (e.g. four random words). Save.
4. Choose the function **setup** in the toolbar and click **Run**. Approve the Google permission prompts (Google warns because the script is yours and unverified: *Advanced → Go to project*). This creates the tabs **Orders, Log, Sent, Outbox**.
5. **Deploy → New deployment → Web app**. Execute as: **Me**. Who has access: **Anyone**. Deploy and copy the URL ending in `/exec`.

### 2. Connect the Order Desk
1. Open the app → **Kitchen** (owner PIN) → **Settings → Automation: shared order sheet**.
2. Paste the `/exec` URL and the kitchen key → **Save & sync**. The green dot in the Kitchen shows it is connected.
3. **Storefront → Download catalog.json** and upload it to the repo's `data` folder, so every customer's browser also sends its orders to the sheet.

### 3. The n8n Cloud robot
1. Sign in at **app.n8n.cloud**. **Create workflow → ⋯ → Import from file** → `n8n/doal-foods-robot.json`.
2. Open the **Settings** node: paste the `/exec` URL and kitchen key, set `ownerEmail` to the cook's email, and choose a `webhookToken` (any long phrase). Leave `dryRun = true`.
3. Open the **Order changed (webhook)** node and copy its **Production URL**. In the sheet's Apps Script set `N8N_WEBHOOK_URL` to it and `WEBHOOK_TOKEN` to the same phrase, then **Deploy → Manage deployments → Edit → New version**.
4. **Activate** the workflow. Place a test order: within seconds the message appears in the sheet's **Outbox** tab (nothing is emailed in dry run).
5. After a day of checking the Outbox, set `dryRun = false`.

## Guards (all in code)

| Risk | Guard | Where |
|---|---|---|
| A stranger wakes the robot repeatedly | The webhook needs the token; the robot re-reads the sheet itself and never trusts the ping's content; dedupe and caps still apply | n8n Plan messages, `Code.gs` |
| A bug emails customers in a loop | Max 20 emails per run (checked in n8n **and** in the sheet), max 80 per day, each message key sent once (Sent tab) | `plan.js`, `Code.gs` |
| Emails before anyone has checked them | `dryRun = true` by default: messages go to the Outbox tab | n8n Settings, `Code.gs` |
| Someone outside fakes a paid order | Without the kitchen key the sheet only accepts new unpaid orders and the customer's own cancel / guest change (phone must match); max 200 customer writes a day | `Code.gs` |
| Someone reads everyone's orders | Reading all orders and sending email need the kitchen key; a customer can read only their own order (number + matching phone) | `Code.gs` |
| The robot changes business data | The robot reads orders and sends messages only; it has no code path that writes an order | `plan.js` |

**Off switches:** n8n: toggle the workflow inactive (5 seconds). Sheet: Deploy → Manage deployments → Archive (1 minute); the app keeps working on its own.

## Tests

```
node automation/tests/test-plan.js          # 14 checks: what the robot sends, dedupe, reminders, cap
node automation/tests/test-apps-script.js   # 24 checks: sheet trust rules, customer limits, email guards
```

Both run against the real rules engine (`js/rules.js`) with a simulated Google Sheet. The live Google and n8n connections are checked by the dry run in step 3.
