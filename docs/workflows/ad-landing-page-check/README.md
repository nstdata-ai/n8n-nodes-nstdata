# Check subscription ads against local landing pages

**English** · [简体中文](README.zh-CN.md)

[Download V4.1 JSON](https://raw.githubusercontent.com/nstdata-ai/n8n-nodes-nstdata/main/docs/workflows/ad-landing-page-check/verify-ad-offers-by-market.json) · [Import and run](IMPORT.md) · [Full workflow map](workflow.png)

A customer clicks a UK ad promising £10 per user per month. The first page asks them to choose a country. The UK page then quotes £15 for the same plan. Should the campaign launch?

This n8n workflow flags the conflicting UK offer and keeps the original page's price unconfirmed. The distinction helps paid search teams decide whether to change the ad, fix the destination or verify a market manually. It never publishes, pauses or edits an ad.

![Six sections, the shared capture queue, the offline demo path and both outputs](workflow.png)

## Try the built-in examples

Install [Nstdata Crawl](https://n8n.io/integrations/nstdata-crawl/) and import [the workflow](verify-ad-offers-by-market.json). Leave **Campaign settings → mode** at `demo` and run **Execute workflow**. No credentials or external API calls are needed for this run. The examples are fictional.

**Review launch list** should show **1 MATCH, 3 HOLD and 2 REVIEW**. Open **Download evidence CSV → Binary** to save `offer-review.csv` with six data rows and 48 columns.

| Example | Decision | What to check |
| --- | --- | --- |
| UK01 | HOLD | The price is shown per month, but the customer is billed annually. |
| DE01 | HOLD | The ad promises a trial without a card. The page requires one. |
| US01 | MATCH | The plan, price, billing and stated trial conditions agree. |
| JP01 | REVIEW | A country picker appears before any verifiable offer. |
| CA01 | REVIEW | The two route checks disagree and the page shows the US offer. |
| GB02 | HOLD | The UK option shows £15 against £10 in the ad. The original price is unknown. |

To reproduce the opening example, set `onlyIds` to `GB02` and rerun. The row shows `entryResult=REVIEW`, `scope=MARKET_SELECTOR` and `result=HOLD`. Switch off `checkMarketSelector` and rerun. The result becomes `REVIEW`. A country selection can expose a conflict. Only the original destination can support a match.

## How the workflow works

1. **Check the ad brief.** Validate the offer rows and group ads with the same URL and market.
2. **Capture and recover.** In live mode, submit public pages to Crawl and poll known task IDs. Repeated captures of an identical URL are spaced apart.
3. **Check market evidence.** Compare location signals with the destination itself. A country link is considered only when the supporting evidence meets the workflow's checks.
4. **Prepare evidence.** Demo runs use local examples. Live runs select short price excerpts for the specified plans.
5. **Verify terms.** DeepSeek can identify relevant quotes. Local rules check the wording, currency, amount, payment period, unit and optional conditions. Missing evidence can require review.
6. **Review and retest.** Inspect decisions, export the evidence and use the affected IDs to recheck changes.

## Use the results

| Result | Recommended action |
| --- | --- |
| MATCH | Keep the original quote and check time. The declared terms were supported during this visit. |
| HOLD | Investigate a verified conflict. Check `scope` to see whether it came from the original URL or a market selection. |
| REVIEW | Inspect the route, page and missing terms. Recheck the affected IDs before launch. |

`reviewIds` lists unresolved rows. `retestIds` includes both holds and reviews. Copy it into `onlyIds` in the same campaign to repeat just those checks. Each execution creates a separate output. Save the CSV before leaving the editor.

## Scope

Tested on self-hosted n8n 2.47.4 with `@nstdata-ai/n8n-nodes-nstdata` 0.4.0 and `deepseek-flash`. Install the verified community node using the [n8n instructions](https://docs.n8n.io/integrations/community-nodes/installation/verified-install/). Live use requires Crawl and DeepSeek credentials and may incur charges.

This checks public text, primarily in English, German and Japanese. It cannot establish a user's checkout price, prove the actual IP used on every request or guarantee ad-platform approval. [Follow the setup guide](IMPORT.md) for input limits, data handling and troubleshooting.
