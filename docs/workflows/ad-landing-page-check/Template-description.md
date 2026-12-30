# Verify ad prices and billing by country with Nstdata Crawl and DeepSeek

## Who this helps

Paid search and growth teams can check whether subscription ads match what visitors see in each country before launching a campaign.

For example, a UK ad promises £10 per user per month. Its original page asks visitors to choose a country. The UK option then quotes £15. The workflow recommends holding the ad and records where the conflict appeared. The original page's price stays unconfirmed.

## Try it without API keys

1. Ask an instance owner or administrator to [install the verified community node](https://docs.n8n.io/integrations/community-nodes/installation/verified-install/). Tested on self-hosted n8n 2.47.4 with [Nstdata Crawl](https://n8n.io/integrations/nstdata-crawl/) package `@nstdata-ai/n8n-nodes-nstdata` 0.4.0.
2. In **Campaign settings**, keep `mode` on `demo` and leave `onlyIds` empty. Execute the workflow. The six fictional examples run locally.
3. Open **Review launch list**. Expect one MATCH, three HOLD and two REVIEW. Inspect GB02, then disable `checkMarketSelector` and run again. Its HOLD changes to REVIEW when only the original page counts.
4. Open **Download evidence CSV → Binary** to download the results. Restore the selector setting before testing your own inputs.

## How it works

Crawl groups visits by country and URL. Two location checks help flag inconsistent routing. The workflow also checks market signals on the destination. A supported country link can expose a conflict when standard and rendered captures agree. Only the original page can confirm a match.

DeepSeek selects relevant quotations from page excerpts. Local checks verify the plan, regular price, currency, billing period, unit and stated conditions. The output separates original and linked evidence. Copy `retestIds` into `onlyIds` to check affected ads again.

## Check live pages

1. Select one Nstdata Crawl API credential on **Submit a capture** and **Read Crawl result**.
2. In **Find offer evidence with DeepSeek**, select a [DeepSeek credential](https://docs.n8n.io/integrations/builtin/credentials/deepseek/) with access to `deepseek-flash`.
3. Replace the sample `offers` with public HTTPS destinations and approved claims. Follow the field guide on **Campaign settings**. Start with one ID, set `mode` to `live` and execute. Keep `checkRoutes` enabled for multiple countries.

## Limits and costs

Each batch supports 20 ads, five countries and 25 initial jobs including route checks. Live calls and follow-ups can cost credits. Set `extraCaptureLimit` to 0 to prevent replacement captures after lost submission receipts. Nstdata receives URLs and countries, Cloudflare receives route checks and DeepSeek receives selected excerpts and offer details. Keep private data out of inputs.

Location probes cannot establish the IP of each page request. Review missing evidence manually. Text checks focus on English, German and Japanese. The workflow never changes an ad account.

[Input fields and troubleshooting](https://github.com/nstdata-ai/n8n-nodes-nstdata/blob/main/docs/workflows/ad-landing-page-check/IMPORT.md)

![Workflow map of the six sections, demo path and live capture queue](https://raw.githubusercontent.com/nstdata-ai/n8n-nodes-nstdata/main/docs/workflows/ad-landing-page-check/workflow.png)
