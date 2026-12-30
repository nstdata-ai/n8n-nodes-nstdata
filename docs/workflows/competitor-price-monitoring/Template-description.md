# Track competitor price changes and quota cuts with Nstdata Crawl, DeepSeek and Google Sheets

## Who this helps

Pricing analysts and product marketers can spot a cut in included usage even when the monthly fee stays the same.

For example, a $10 plan drops from 100 to 80 monthly requests. The allowance falls by 20%. At full use, the cost per included request rises from $0.10 to $0.125, a 25% increase. A customer using 90 requests would exceed the new limit by 10. This example uses simulated terms. The workflow does not access customer usage or predict invoices.

## How it works

Nstdata Crawl fetches public pricing pages. DeepSeek extracts plan details from excerpts. The workflow checks the evidence, matches comparable plans and records changes in Google Sheets. Uncertain terms are flagged for review.

Open **Run summary → allowanceReview → cuts** in section 6. New cuts at unchanged prices are ranked by the increase in cost per included unit at full use, when available. Each entry includes the old and new evidence. Check the source before acting.

## Setup

1. Ask an instance owner or admin to [install the verified community node](https://docs.n8n.io/integrations/community-nodes/installation/verified-install/). Tested with [Nstdata Crawl](https://n8n.io/integrations/nstdata-crawl/) package `@nstdata-ai/n8n-nodes-nstdata` 0.4.0 on self-hosted n8n 2.47.4.
2. Enable the Google Sheets and Drive APIs. Share a blank private spreadsheet with a [Google service account](https://docs.n8n.io/integrations/builtin/credentials/google/service-account/) as Editor. Select its credential on all six Sheets nodes in section 2.
3. Connect one Nstdata Crawl API credential to **Submit pricing tasks** and **Fetch by task ID**. Select a [DeepSeek credential](https://docs.n8n.io/integrations/builtin/credentials/deepseek/) with access to `deepseek-flash` in section 4.
4. In **Monitor settings**, paste the spreadsheet URL into `spreadsheetId`. Keep `mode` set to `preview`. Run **Check now** to create two tabs and check CurrencyBeacon and Open Exchange Rates.

## Check the first two runs

A successful first run shows two `Baseline` rows in `PriceWatch_State` and no alerts. Run again. Unchanged offers should add no events to `PriceWatch_Changes`. For `Waiting` or `Review`, inspect `last_issue` before assuming prices are stable.

## Customize and schedule

Disable both examples in column D. Use a unique ID and one public HTTPS URL per row. Fill columns A to G only. Set E to `yes` for JavaScript. Describe the plans and allowance to track in G.

Preview writes to Sheets. Crawl and DeepSeek may charge. A confirmed temporary capture failure may trigger one paid retry. Avoid overlapping runs. Check the daily 08:00 Asia/Shanghai schedule before publishing.

Slack and email are optional and disabled by default. For live delivery, select the channels, configure the Slack bot or SMTP account and recipients, then enable the matching senders before switching to `live`. Check delivery separately.

![Workflow map showing the six sections and the paths for checking saved rows](https://raw.githubusercontent.com/nstdata-ai/n8n-nodes-nstdata/main/docs/workflows/competitor-price-monitoring/workflow.png)
