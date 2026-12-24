# Import and test the competitor price monitor

**English** · [简体中文](IMPORT.zh-CN.md)

[Workflow overview](README.md) · [Workflow JSON](monitor-prices-and-quotas.json) · [State.csv](State.csv) · [Changes.csv](Changes.csv)

Download the JSON with **Download raw file** on GitHub. The two CSVs are only needed for manual setup or recovery. Use a new private spreadsheet so you can inspect the first two runs without changing any existing records.

## Before importing

- Install the verified [Nstdata Crawl](https://n8n.io/integrations/nstdata-crawl/) node. This edition was tested with `@nstdata-ai/n8n-nodes-nstdata` 0.4.0 and self-hosted n8n 2.47.4. Ask an instance owner or administrator to [install the verified node](https://docs.n8n.io/integrations/community-nodes/installation/verified-install/) if it is missing.
- Use n8n Credentials for the [Nstdata API key](https://app.nstdata.io/) with Crawl access and the [DeepSeek API key](https://docs.n8n.io/integrations/builtin/credentials/deepseek/). The model step uses `deepseek-flash`. Both providers may charge.
- Enable Google Sheets and Drive APIs in your Google Cloud project. Configure a [Google service account](https://docs.n8n.io/integrations/builtin/credentials/google/service-account/). Share one blank private spreadsheet with its email address as Editor. Use a dedicated spreadsheet and limit editor access.

## First run

1. Create a blank workflow in the project that owns the credentials. Open **… → Import from File** and select [the JSON](monitor-prices-and-quotas.json). The canvas has 43 executable nodes, one yellow setup note and six white section notes. Start in section 1 and check **Run summary** in section 5. Leave the delivery nodes in section 6 disabled for the preview. [n8n import instructions](https://docs.n8n.io/workflows/export-import/) Leave the schedule inactive.
2. Choose the Nstdata Crawl API credential in **Submit pricing tasks** and **Fetch by task ID**. Select the predefined **DeepSeek** credential in **Extract plans with DeepSeek**.
3. Select the same **Google Service Account** credential on the **six Google Sheets nodes in section 2**. They form a single column from Create missing tabs to Update delivery flags. If your editor does not apply a selection across matching nodes, select it in each unbound node.
4. Paste your spreadsheet URL or ID into `spreadsheetId` in **Monitor settings**. Keep `mode` at `preview`. The starter rows use [CurrencyBeacon](https://currencybeacon.com/pricing) and [Open Exchange Rates](https://openexchangerates.org/signup).
5. Run the manual trigger **Check now**. The manual path creates `PriceWatch_State` and `PriceWatch_Changes` if absent. It seeds the example only when **both tabs are new**. A successful first observation saves a baseline. Expect two `Baseline` rows, an `outcome` of `OK` and just the `_setup` marker in the Changes tab if the example completes successfully. A first run with no alert is normal.
6. Open **Run summary**. Check `state`, `summary` and `last_issue` in the State tab. Confirm the price, billing term, currency and allowance against the page. Run a second time and verify that unchanged values create no duplicate events.

### Enable JavaScript rendering

Open **Submit pricing tasks → Parameters**. With **Operation** set to **Scrape a Page**, look below **URL** for **Render JavaScript**. **Fetch by task ID** only retrieves results.

Keep the expression `{{ $json.render }}` in this template. In `PriceWatch_State`, set column E (`render_js`) to `yes` for pages that load prices with JavaScript or `no` for static pages. The template requests a 3,500 ms wait when enabled. In a new, standalone Crawl node, use **Fixed** to turn the switch on manually.

### Retries and diagnostics

Existing tabs retain their rows. To try the new example without disturbing your history, choose two unused names for `monitorTab` and `changeTab` in **Monitor settings**.

Both sample pages show monthly rates without JavaScript. The workflow reads each price and request limit from the same plan card. It checks four CurrencyBeacon plans and three paid Open Exchange Rates plans. If a named card is missing, prices conflict or the model disagrees, the affected row goes to `Review` and keeps its prior baseline. Replace column G (`focus`) for your own sites. Keep the `Monthly API cards.` prefix only for matching layouts.

Open **Run summary** and inspect `outcome`, `needsReview` and `warnings`. If you see `Partial`, `Review required` or `No checks`, zero events cannot confirm that all prices are unchanged. Match each `captureSummary` entry to the sheet’s `last_issue` by `monitor_id`.

| What you see | What to do |
| --- | --- |
| `submit` without a confirmed task ID | Check task history in Crawl. The row pauses further submissions. Once it is safe to submit again, clear only that row’s `last_issue` cell and run **Check now**. |
| Temporary `lookup` or `read` failure | Network errors, HTTP 429 and common 5xx errors trigger backoff and another check of the same task. The default is seven polling rounds per batch. Inspect `lookupErrors`. For `Waiting`, rerun within 36 hours with the same scope to resume the task. |
| `capture` with an explicit `failed` status | A new task with `internal_error` or a recognized timeout code can trigger one more capture of that page if time and polls remain. The extra capture may incur another charge. Set `retryFailedCapture` to `false` to disable it. Compare `priorAttempts` with `taskId`. |
| `content`, blocked page, missing or incomplete text | Inspect `targetHttp`, `markdownChars` and `errorCode`. Confirm that prices are publicly visible. Even HTTP 200 can carry a verification page. |

`apiHttp` records the Crawl API error status when available. `targetHttp` records the website status. Missing values are `null`. A batch contains at most four pages. Rejected credentials, unconfirmed submissions and challenge pages do not trigger a new capture within the run. Other sites can still save their results.

### Quick checks

| Symptom | Next step |
| --- | --- |
| Missing node or no **Render JavaScript** | Verify the scoped package and version, then reopen the editor. |
| The sheet cannot be opened | Check the full spreadsheet URL, editor access for the service account, and the credential on all six nodes. |
| No preview appears | Check `events`, `warnings` and the State tab. An unchanged page, first baseline or pending task can leave both preview lists empty. |
| `No checks` or `checked=0` | Confirm the State tab contains data, column D is `yes` and column A has unique IDs. Inspect `warnings` and **Prepare monitors**. When upgrading, stop the old workflow before importing this version with the same tabs. |
| A site is marked `Review` | Read `last_issue` and compare the quoted evidence to the pricing page before changing the monitored scope. |

### How the six Sheets nodes work

The same credential is reused on six native Google Sheets nodes. You can leave the built-in column mappings and routing formulas as supplied.

| Node | Purpose |
|---|---|
| Create missing tabs | Checks for the two tabs and creates missing ones on manual runs |
| Insert starter rows | Initializes both new tabs, then checks the inserted rows |
| Read sheet rows | Loads inputs, refreshes rows and reads back changes, state and delivery flags |
| Save changes before alerting | Records changes by event ID before any baseline can advance |
| Update monitor rows | Updates status fields by monitor ID and includes snapshots only when available |
| Update delivery flags | Records claims and receipts for optional live notifications |

The branches share these operations. The same node may execute more than once during a run. A mismatch during a write check stops the next step. Keep the labels, expressions and switch output order intact.

### If setup was interrupted

A newly initialized tab is read back before setup moves on. An empty result allows one retry. If the pair already exists, the workflow uses the existing tabs. A single newly created tab stops automatic seeding to protect existing rows. If a tab is empty or headers are missing after an interruption, choose **two new, unused tab names** and run manually. Alternatively, in Google Sheets choose **File → Import → Upload → Insert new sheet(s)** and import [State.csv](State.csv) and [Changes.csv](Changes.csv) as two new tabs and point `monitorTab` and `changeTab` at those exact names. Keep the `_setup` row in Changes. Preserve any existing history. Scheduled runs skip initialization.

## Add your own websites

Set both demo rows to `no` in column D. Enter one enabled row per scope. For normal edits, change only A–G. Leave H–T empty for a new row. To switch products, market, scope, URL or rendering after a baseline exists, disable the old row and start a new row with a new ID.

| Column | Input |
|---|---|
| A · monitor_id | Unique, case-insensitive, up to 60 characters. Start with a letter. Letters, digits, dots, hyphens and underscores are supported. |
| B · competitor | Vendor or product name, up to 80 characters |
| C · pricing_url | Public HTTPS pricing page without a query string, fragment or login |
| D · enabled | `yes` or `no` |
| E · render_js | `yes` for dynamic pages, `no` for static pages |
| F · market | A short label such as `default`. It provides context and does not set crawler geography. |
| G · focus | Up to 420 characters. For example, use `Core subscriptions only. Main quota: included credits per month. Exclude add-ons and trials.` |

For known tiers you can end the focus with `Expected plans: Free, Starter, Pro` using the exact names from that page. Use `Track concurrency` only for comparable concurrent request limits.

## Interpret the output

- **State** contains the latest verified snapshot, status, issue and any pending task. A recent complete snapshot with identical normalized content can skip extraction for up to seven days. A changing page can invoke the model even if prices stay flat.
- **Review** means a field or plan needs verification. A price event can coexist with Review. A missing allowance or concurrency limit retains the earlier evidence in `quotaAnchor` or `concurrencyAnchor` inside `plans_json`. Baselines can be partial. A missing plan, a renamed plan or an uncertain period needs manual review.
- **Waiting** indicates a pending task or a result that could not yet be retrieved. Its ID can be used on a later run within the recovery window. Check Crawl history if submission was not confirmed.
- **Changes** holds one event per verified difference, including `prior_evidence`, `current_evidence` and the source URL. `quota_cut_same_price` indicates a comparable decrease at a flat price. After an evidence gap, a recovered decrease is labeled conservatively as a quota cut. Unit cost assumes full use and comparable periods.
- **Run summary** shows counts, review notes and previews. Check both the sheet and the source before making a decision. Access blocks, variable pricing, promotions and unsupported layouts can reduce coverage.

## Optional delivery and schedule

`preview` writes to Sheets and prepares previews of new events. `off` writes changes without previews. The Slack and email sender nodes start disabled. No notification account is needed for preview.

For actual delivery, choose `slack`, `email` or `both` in `channels`. Enable and configure **Notify Slack** with a bot credential and `slackChannelId`, or **Notify Email** with SMTP, `emailFrom` and `emailTo`. Invite the bot to the selected Slack channel. Review recipients and pending rows before switching to `live`. Preview events are not queued for later delivery. Resolve `sending` and `check_delivery` against provider receipts before retrying.

Set the desired schedule and timezone before enabling the workflow. The default is daily at 08:00 Asia/Shanghai. Run one writer per spreadsheet and avoid overlapping runs.

## Data flow

Only monitor public pages you may process. Nstdata receives URLs and rendering options. DeepSeek receives selected page text, market and focus. Sheets stores task identifiers, extracted snapshots and evidence. Notifications can include a private sheet link. Keep confidential information and keys out of monitor fields. A spreadsheet editor can influence requests and messages.
