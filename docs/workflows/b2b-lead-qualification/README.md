# Qualify B2B leads in Google Sheets with Nstdata Crawl and AI

**English** · [简体中文](README.zh-CN.md)

Which companies on your list are worth a conversation? Add public websites to Google Sheets and describe your offer and ideal customer in an n8n form. Each result goes back to the original row with company facts, a fit score, supporting quotes and a suggested next step.

**[Import and run the sample](IMPORT.md)** · [Workflow JSON](nstdata-b2b-google-sheets-v8.json) · [Blank sheet](leads-template.csv) · [Sample companies](leads-test.csv) · [Sheet access check](leads-check.csv)

This workflow qualifies an existing list. It never sends outreach. The form starts one batch per submission. A spreadsheet edit alone won’t run it.

## An example for a sales team

Imagine you sell a data API to software companies that track prices or inventory for their clients. You want to know which companies to contact first. The following fictional scenarios illustrate the priority levels.

| Example business | Possible priority | Suggested next step |
| --- | --- | --- |
| A price tracking platform that checks stock daily | High | Ask whether an external feed could improve coverage or reduce maintenance. |
| A retail analytics firm that publishes monthly research | Medium | Check how it collects prices and how often the data needs to refresh. |
| A design agency with no relevant monitoring service | Low | Hold outreach until a recurring data need is confirmed. |

The sample CSV uses public company websites so you can test live crawling. Their inclusion is illustrative and implies no customer relationship. Results can vary with the offer, profile, source pages and model. A fit score describes how closely the business matches your criteria. Confirm buying interest directly.

## How the workflow runs

```mermaid
flowchart TD
    A["Submit offer and customer profile"] --> B["Read pending Google Sheets rows"]
    B --> C{"Valid, unique website?"}
    C -->|Yes| D["Nstdata Crawl • Entry page and up to two linked pages"]
    C -->|No| E["Flag Duplicate or Invalid"]
    D --> F{"Enough usable text?"}
    F -->|Yes| G["Extract facts, check quotes and calculate fit"]
    F -->|No| H["Flag Review or Waiting"]
    E --> J["Collect results for the batch"]
    G --> J
    H --> J
    J --> K{"Selected rows unchanged?"}
    K -->|Yes| L["Update by lead_id and verify saved fields"]
    K -->|No| M["Stop before writing"]
```

| Stage | What happens |
| --- | --- |
| **Start a batch** | One offer and one profile apply to every row in this batch. Each field needs at least six letters or digits and allows up to 1,200 characters. Put non-negotiable rules on separate lines and required operating markets in the market field. |
| **Build lead queue** | Select up to `limit` eligible rows in sheet order. Default 10, maximum 50. A missing, invalid or repeated ID stops the batch. Empty website cells are ignored. |
| **Read page and discover links** | Nstdata Crawl retrieves Markdown and links from the supplied website. The workflow can retry a transient entry error once. It looks for relevant company and product links, such as About or Solutions, on the site. |
| **Read selected pages** | Fetch up to two linked pages. Rank and deduplicate excerpts. Fewer than 200 usable characters leaves the row unscored. |
| **Enrich and assess with OpenAI** | The model receives the offer, profile, explicit non-market checks, language, website and up to 2,200 characters of excerpts, plus instructions. Lead IDs and the rest of the sheet stay out of the model prompt. |
| **Verify quotes and score** | Check references against the excerpts. Mark unsupported facts as undisclosed. An invalid reference, missing check or transient model failure can trigger one retry. Code calculates points from the validated labels. |
| **Choose the next step** | Suggest a use case, a small pilot or reason to pause, and a question or action for the seller. |
| **Refresh before write** | After the batch, check all selected rows again. If a selected row changed, stop the write. Otherwise update the existing rows by `lead_id`, read them back and compare 19 fields per row. |

A website can require up to three distinct page fetches, an additional entry retry and two model requests. Actual usage depends on the website and validation outcome. Keep one run per tab and avoid edits while it runs. Sheets can still change between the final check and update.

## Where to use human review

- **Separate your requirements.** Use the two optional form fields. Each line is one condition. Enter markets separately. Do not rely on automatic parsing of a paragraph or on mixed AND/OR logic. Each required market must match. Check whether the source describes actual operations. Only a limited range of English and Chinese descriptions can be verified automatically.
- **Check the evidence for each ID.** An `R` number identifies a condition. An `E` number identifies a source passage. A confirmed conflict excludes the lead. Unclear evidence without a confirmed conflict leaves the score blank. Missing, repeated or invented model IDs cannot pass the gate.
- **Use one primary URL per company.** A homepage and an About page on the same host count as a duplicate. Independent tenants on a shared host can also be grouped together. Subdomains other than `www` remain distinct.
- **Read the quote in context.** The workflow uses source line numbers to retrieve the original passages. This verifies where a passage came from. A quote about a product can establish what a company sells while leaving its purchasing plans unknown.

## Market example

Suppose the hard requirement is `Must supply B2B software` and the market field is `Spain`. A software vendor operating exclusively in Canada is excluded. A direct statement of service in Spain satisfies the market check. A Spanish research article, language selector or worldwide slogan alone leaves the market unverified. Silence is insufficient to establish a conflict. Territory checks are conservative heuristics on the available text, independent of model-generated scores. Use the source to verify the market before outreach.

## Reading a result

Start with `priority` and `reason`. Follow an evidence ID such as `[E01]` into the same row’s `evidence` cell to check the quote and page URL. Read `gap` before using the suggested sales question.

| Columns | Meaning |
| --- | --- |
| `lead_id`, `website` | User inputs preserved by the workflow. Use stable IDs such as `L001` and public URLs without query strings or fragments. |
| `status`, `issue` | Outcome and any missing evidence, processing problem or duplicate flag. |
| `company`, `industry`, `products`, `customers`, `business` | The prospect’s identity, market, offering, audience and business summary. |
| `score`, `priority`, `reason`, `breakdown` | Fit out of 100, follow-up priority, explanation, points and applicable limits. |
| `evidence`, `source_url` | Numbered quotes with page links and the normalized entry URL. |
| `potential_use_case`, `sales_opportunity`, `recommended_next_step`, `gap` | How the offer might help, what to try or why to pause, next action and open question. |
| `checked_at`, `run_id` | UTC timestamp and n8n execution reference for the latest write. |

### Why the score can be lower than the sum

| Evidence | Maximum points |
| --- | ---: |
| Customer segment matches the profile | 30 |
| The prospect does work the offer supports | 35 |
| That work repeats | 14 |
| A relevant buying team or role is identifiable | 11 |
| A business target or operational constraint is visible | 10 |

**High** starts at 80, **Medium** at 50 and **Low** covers 0–49. A confirmed conflict with a hard condition scores zero. An outside segment or unrelated use case caps the score at 39. A remote application caps it at 49, a partial segment or indirect use case at 79. A blank score means that a row needs review or was skipped.

### What each status means

| Status | Next action |
| --- | --- |
| Blank, `Pending` or `Ready` | Eligible on the next submission if the row has a website. |
| `Done` | Scored. Check `issue` for any unverified fields. The row is skipped on subsequent runs. |
| `Duplicate` | A completed or earlier pending row uses the same host, ignoring protocol, paths, case and leading `www.`. |
| `Invalid` | Fix the public URL. Remove parameters, fragments and spaces. |
| `Review` | Check `issue`. For `unverified: R2` check the second requirement. For `reference` or `clause` inspect the source and rule IDs. For `billing` or `model` check model access and quota. For `insufficient` use a more informative page. |
| `Waiting` | The entry page was still processing. Check the crawl before retrying. There is no background polling after the batch. |
| `Retry` | Explicitly rerun this row on submission. It bypasses duplicate suppression and can replace earlier output. Back up any result you need to keep. |

**Confirmed writes** counts verified updates, including flags. **Scored** counts verified `Done` rows only. **Remaining** counts eligible rows beyond the batch limit. Each new submission uses the form answers you enter that time.

## Template scope

This example includes a workflow, an overview and import guide in English and Simplified Chinese, and three CSV files. It contains no saved credentials, customer records, pinned responses or execution history. Supply your own spreadsheet ID, account credentials and model. The workflow starts unpublished.

The template was imported into n8n 2.47.4 with Nstdata Crawl 0.4.0. Start with the yellow setup note and use the seven numbered sections to follow a lead from form submission to verified write-back. The example model ID is `gpt-4.1-mini`. Check your account’s model access and test the response format on the sample before using your own list.
