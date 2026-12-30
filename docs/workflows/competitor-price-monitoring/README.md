# Monitor competitor prices and plan limits in Google Sheets

**English** · [简体中文](README.zh-CN.md)

A competitor still charges $9 a month but now includes 500 credits instead of 1,000. At full use, each credit costs twice as much. This n8n workflow checks public pricing pages for changes like these and saves the old and new evidence side by side.

**[Import and test the workflow](IMPORT.md)** · [Workflow JSON](monitor-prices-and-quotas.json) · [State.csv](State.csv) · [Changes.csv](Changes.csv)

Start with a blank, private Google spreadsheet. The first manual run creates two tabs and checks the public pricing pages of [CurrencyBeacon](https://currencybeacon.com/pricing) and [Open Exchange Rates](https://openexchangerates.org/signup). Preview mode writes to the sheet and shows proposed messages in n8n. You can try it without Slack or an email account.

**What should the first run show?** Open **Run summary** and look for `outcome` of `OK` and two `Baseline` rows. The starter rows cover four CurrencyBeacon plans and three paid Open Exchange Rates plans. Compare the monthly prices and request limits in the sheet’s `summary` column. The first run establishes a reference point, so zero changes is expected.

If one site fails, the other can still establish its baseline. See `captureSummary` for task IDs, stages, error codes and retry history. The default settings allow one additional, potentially billable capture after a confirmed temporary failure. [Check the retry and recovery rules](IMPORT.md#retries-and-diagnostics)

[Download the V7.5 workflow JSON](https://raw.githubusercontent.com/nstdata-ai/n8n-nodes-nstdata/main/docs/workflows/competitor-price-monitoring/monitor-prices-and-quotas.json) · [View the full workflow map](workflow.png)

![Six sections and return paths in V7.5](workflow.png)

## Estimate when usage would exceed the new allowance

In section 6, open **Run summary → allowanceReview → cuts**. The list includes new `quota_cut_same_price` events from this run. It excludes historical redelivery, price increases and free-standing allowance changes with an unconfirmed price. The list is sorted by `fullUsageUnitCostChangePct` where available.

For example, a monthly allowance that falls from 62,500 to 50,000 at $10 per month is 20% smaller. Each included request costs 25% more at full usage. The old usage threshold, `previousUsageThresholdPct`, is 80%. Someone using 55,000 requests a month would now exceed the allowance by 5,000. This example uses simulated historical values.

Check the two evidence fields and follow `source`. The threshold is approximate. Compare actual usage with the new limit. A null metric means no comparable ratio was available. Always check `outcome`, `needsReview` and `warnings`. A baseline, an incomplete check and no changes can all produce an empty list. `outcome` describes monitoring. Check `delivery` separately for the status of each alert.

[See a two-plan example and its expected output](IMPORT.md#worked-example-with-two-monthly-plans)

## What gets flagged

These examples use fictional values for the same plan, currency and billing period.

| Previous terms | Current terms | What to look for |
| --- | --- | --- |
| $9 for 1,000 credits | $9 for 500 credits | `quota_cut_same_price`, allowance down 50%, cost per included credit up 100% at full use |
| $20 per month, 5 concurrent requests | $24 per month, concurrency unclear | `price_increase` and a review of the missing limit when concurrency tracking is enabled |
| $39 per month | $39 per month billed annually | Check the billing terms before comparing. The two amounts may have different commitments. |
| Same verified offer | Same verified offer | No new event for the same values |

## How a check works

```mermaid
flowchart TD
    A["Check now or daily schedule"] --> B["Read enabled rows in Google Sheets"]
    B --> C["Nstdata Crawl fetches public pricing pages in batches"]
    C --> D{"Can a recent complete snapshot be reused?"}
    D -->|Yes| H["Update row status"]
    D -->|No| E["DeepSeek extracts plans from page excerpts"]
    E --> F["Check evidence and compare like billing terms"]
    F --> G["Record verified changes and flag gaps for review"]
    G --> H
    H --> I["Run summary and optional notifications"]
```

1. **Choose the scope.** Use one row for each page and product range. A precise `focus` such as `Core API plans. Main quota: included requests per month. Exclude add-ons.` helps separate plans from unrelated offers.
2. **Read the page.** Nstdata Crawl can render JavaScript. The workflow polls unfinished tasks by ID. When the normalized content is unchanged and a complete snapshot is less than seven days old, the workflow can skip model extraction.
3. **Compare the evidence.** DeepSeek extracts candidate plan values. The workflow checks those values against page text and compares matching plans, currencies, billing terms and units. A missing limit can require review even when the price change is clear.
4. **Keep a history.** The workflow checks saved events before advancing the baseline. Repeating the same comparison should not create another event. Optional Slack and email delivery starts disabled.

## Where to look after a run

| Location | What it tells you |
| --- | --- |
| `PriceWatch_State` | One row per monitor. Check `state`, `last_issue` and `summary`. The latest saved plan data lives in `plans_json`. |
| `PriceWatch_Changes` | One row per detected event. Compare `old_value` and `new_value` with `prior_evidence`, `current_evidence` and `pricing_url`. Ignore the `_setup` marker. |
| **Run summary** in n8n | Counts, warnings, capture status, model token usage and any `slackPreview` or `emailPreview` entries for new events. |

**Check the status even when there are no events.** `Baseline` is the first successful reference point. `Unchanged` and `No material change` indicate that the check found no new comparable change. `Waiting` needs another check. `Review` can mean a partial snapshot or an uncertain match. A row under review can still have a valid price event.

## Coverage and privacy

Regional pricing, monthly and annual toggles, hidden tiers, promotions and usage calculators can change what a crawler sees. A newly observed plan may have existed before. Check the linked source and the quoted text before acting. The `market` label supplies context and does not change the crawler's location.

Use pages you have permission to monitor. Nstdata receives URLs and rendering options. DeepSeek receives selected page text, scope and market. Sheets stores task IDs, snapshots and evidence. Messages may include a private sheet link. Limit edit access and keep keys in n8n Credentials.

V7.5 was tested on self-hosted n8n 2.47.4 with Nstdata Crawl 0.4.0 and `deepseek-flash`. The [setup guide](IMPORT.md) covers credentials, the first two runs, recovery and optional scheduling.
