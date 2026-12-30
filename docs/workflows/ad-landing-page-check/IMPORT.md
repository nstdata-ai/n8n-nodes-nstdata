# Import and run the ad landing page check

**English** · [简体中文](IMPORT.zh-CN.md) · [Example results](README.md) · [Workflow map](workflow.png)

## 1. Import a clean copy

1. Ask an instance owner or administrator to [install the verified community node](https://docs.n8n.io/integrations/community-nodes/installation/verified-install/). Search for [Nstdata Crawl](https://n8n.io/integrations/nstdata-crawl/). This guide was tested on self-hosted n8n 2.47.4 with `@nstdata-ai/n8n-nodes-nstdata` 0.4.0. Other versions and n8n Cloud have not been tested here.
2. Open [the V4.1 workflow JSON](verify-ad-offers-by-market.json) and choose **Download raw file**. If your browser displays [the raw JSON](https://raw.githubusercontent.com/nstdata-ai/n8n-nodes-nstdata/main/docs/workflows/ad-landing-page-check/verify-ad-offers-by-market.json), save it as a file ending in `.json`.
3. Create an empty workflow in your n8n project. In the workflow menu, choose **Import from File** and select the downloaded file. [n8n import instructions](https://docs.n8n.io/workflows/export-import/)
4. Look for a yellow overview, six white sections and 19 executable nodes. The manual trigger is **Run preflight**. No publishing, spreadsheet, ad account or sub-workflow is required.

## 2. Check the demo before entering keys

In **Campaign settings**, leave `mode` at `demo`, `onlyIds` empty and `checkMarketSelector` enabled. Click **Execute workflow**. Demo reads six built-in cases and ignores the custom `offers` rows.

| Test | Expected result in Review launch list |
| --- | --- |
| First run | `total=6`, `match=1`, `hold=3`, `review=2`, `selectorHolds=1` |
| Set `checkMarketSelector` to false and rerun all six | 1 match, 2 holds, 3 reviews |
| Turn it back on and set `onlyIds` to `GB02` | 1 hold with an unconfirmed entry price and a verified conflict on the UK page |

Open **Download evidence CSV → Binary**. Download `offer-review.csv`. The first run returns six data rows and 48 fields. Each execution creates a separate file. Clear `onlyIds` and restore the selector check before changing inputs.

## 3. Connect live services

Use n8n Credentials. Never put keys in the offer list, code, headers or URLs.

| Node | Credential and access |
| --- | --- |
| **Submit a capture** and **Read Crawl result** | Use the same Nstdata Crawl API credential on both. The account needs credits and access to the requested proxy countries. |
| **Find offer evidence with DeepSeek** | Choose the built-in [DeepSeek API credential](https://docs.n8n.io/integrations/builtin/credentials/deepseek/) and provide a DeepSeek key with access to [deepseek-flash](https://api-docs.deepseek.com/quick_start/pricing/). Keep the supplied endpoint and authentication settings. |

The public template uses the native `deepSeekApi` credential type. If your existing key is saved under an OpenAI-compatible credential, create a DeepSeek credential in n8n for this node. Only a DeepSeek key is needed for the model step.

## 4. Enter the approved offers

Replace the entire `offers` field in **Campaign settings**. Use one pipe-delimited row per ad. Lines starting with `#` are comments. Fields 1–8 are required. Keep empty separators between optional values. The examples below show the layout only. Replace the reserved addresses with public HTTPS pages that you may check. Live mode rejects `.example` addresses.

~~~text
# ID|country|URL|plan|amount|currency|billing|unit|trial|card|term|eligibility
AD1|GB|https://studio.example/business|Studio Business|10|GBP|month|seat||||
AD2|US|https://studio.example/business|Studio Business|12|USD|month|seat|14d|no|month|new
~~~

| Field | Enter |
| --- | --- |
| ID | A unique ID, 1–41 characters. Start with a letter or digit. Use letters, digits, hyphens or underscores. |
| country, URL | The intended two-letter country code and original public HTTPS landing page. Use `GB` for the UK. Exclude fragments, signed links, login URLs and personal tracking data. |
| plan | The visible plan name. Use `@starting` only to check an explicit minimum price. |
| amount, currency | A positive regular amount, at most two decimal places, and an uppercase currency code. Exclude any introductory discount. |
| billing, unit | Choose `month`, `year` or `once` and `seat`, `plan` or `item`. For a monthly equivalent billed annually, enter the monthly figure and `year`. Avoid entering the full annual total as a monthly amount. |
| trial, card | Examples include `14d` or `3m`. For a required card use `yes`. For an explicit no-card promise use `no`. |
| term, eligibility | Commitment of `month` or `year`. Use `new` for new customers only or `all` for everyone. Leave unclaimed optional fields empty. |

Country codes are `US GB DE JP CA AU FR ES IT NL IN SG BR NZ IE`. Currencies are `USD CAD GBP EUR JPY AUD SGD INR BRL NZD`. Geographic coverage and language support differ. The rules focus on English, German and Japanese.

## 5. Run a small live check

1. In `onlyIds`, enter one ID from the new list. Change `mode` to `live`. Check the settings below before executing.
2. Confirm the quotation, currency and payment period on the original page. Verify any linked URL separately. Save the CSV.
3. Add IDs separated by commas, or clear the field to run the entire batch. Use at most 20 rows, five countries and 25 initial jobs. Count one job per distinct country and URL pair plus two per country when route checks are enabled. Follow-ups can add calls.

| Setting | Default and effect |
| --- | --- |
| `checkRoutes` | On. Required for multiple countries. Compares shared and country-specific Cloudflare checks. These are separate requests from the landing page. |
| `renderJavaScript` | Off. Turn on to render the first landing page. In **Submit a capture**, **Render JavaScript** reads the job's render flag. Keep the expression. Probe requests stay unrendered. |
| `checkMarketSelector` | On. A qualifying country link can trigger follow-ups, including standard and rendered captures. Turn off for original-page decisions only. |
| `extraCaptureLimit` | 12 across the batch. Set to 0 to prevent replacement captures after lost submission receipts. Normal first visits, probes and planned follow-ups still consume credits. |

## 6. Read the evidence and resolve failures

- **Original destination**. Inspect `entryResult`, `priceOnEntry`, `evidence` and `marketEvidence`. A missing term can require review even when the amount looks correct.
- **Country selection**. For `scope=MARKET_SELECTOR`, compare `selectorURL`, `selectorPrice` and `selectorEvidence`. The limited fallback requires a supported monthly offer, the corresponding same-site country link and consistent standard and rendered evidence. It can only raise a hold.
- **Routing**. Inspect `sharedCountry`, `uniqueCountry`, `cacheCheck` and `traceReuse`. Two identical pages can be legitimate. A probe does not prove the IP of the landing page request. Check ambiguous cases manually.
- **Unfinished requests**. The queue sends one operation at a time with up to three tasks outstanding. Repeated captures of the same URL are separated by at least 16 seconds from the most recent submission response and result read within the run. This delay cannot guarantee cache expiry.
- **Failures**. Known task IDs receive up to six reads. A missing submission receipt can cause up to two extra submissions per job within the batch limit. A recognized Crawl HTTP 401, 402, 403, 429 or 503 stops remaining work in the queue. Check access, balance and availability before retrying. Partial results can still appear.
- **Model uncertainty**. The rules can use verified page text when model output is missing or invalid. Review unresolved rows. A successful execution can contain `REVIEW` rows.

Use `reviewIds` to inspect unresolved ads or `retestIds` to include holds as well. Paste IDs into `onlyIds` for another run. A new run can incur additional charges.

## Costs and data handling

Live mode sends URLs and country choices to Nstdata. Cloudflare receives location checks through Crawl. DeepSeek receives selected text, plan names, billing periods and excerpt labels. Use public, non-sensitive inputs and check the CSV for sensitive content before sharing. No ad account is changed. Keep raw execution data private. The workflow does not assess signed-in offers, checkout totals, legal compliance or ad-platform approval.
