# Import and test the product redirect audit · V1.3

[Overview](README.md) · [Download JSON](https://raw.githubusercontent.com/nstdata-ai/n8n-nodes-nstdata/main/docs/workflows/product-redirect-audit/audit-product-redirects.json) · [中文教程](IMPORT.zh-CN.md)

## 1. Run a migration check offline

1. Download the JSON above. If your browser shows plain text, save the page as **audit-product-redirects.json**.
2. Ask your administrator to [install the community node](https://docs.n8n.io/integrations/community-nodes/installation/verified-install/). The tested setup is self-hosted n8n 2.47.4 with [Nstdata Crawl](https://n8n.io/integrations/nstdata-crawl/) package `@nstdata-ai/n8n-nodes-nstdata` 0.4.0. n8n Cloud was not tested.
3. Create a blank workflow, open the upper-right menu, choose **Import from File** and select the JSON. Save the workflow. In **Audit settings**, leave **mode** set to **demo** and **onlyIds** empty. Click **Execute workflow**. The nine simulated cases need no credentials or network access after installation.
4. Open **Review findings**. Expect 3 PASS, 4 FIX and 2 REVIEW. Under **repairPlan**, locate A02 and A03. Both links end at the same page for SKU A103. A102 occurs only in a recommendation. A02 needs a different target. A03 should stay as it is.
5. In **Audit settings**, enable **repairDemo** and enter `A02,A03` in **onlyIds**. Rerun and confirm both pass. For a one-row test, enter `A02`. Reset **repairDemo** and clear **onlyIds** before using real data.

![Five stages of the migration audit and the recovery paths](workflow.png)

## 2. Supply a small migration map

Assign the same Nstdata Crawl API credential to **Read product pages** and **Resume Crawl tasks**. It needs permission to submit captures and read results. Live calls may use credits. The workflow checks public routes from n8n and sends eligible destination URLs to Crawl. Keep private URLs, personal data, credentials and signed links out of all inputs.

Replace both example domains and product codes with your own. The following rows illustrate the format.

```csv
id,old_url,expected_id,approved_id
R01,https://old.example.org/item/123,SKU001,
R02,https://old.example.org/item/124,SKU002,SKU244
```

| Field in Audit settings | What to enter |
| --- | --- |
| approvedHosts | Comma-separated, exact trusted public hostnames for the old site, every intermediate hop and the destination. For example, `old.example.org,shop.example.org`. Omit schemes, ports and paths. |
| catalogCsv | The four-column header and 1–20 rows. Provide a unique row ID, an old HTTPS URL, the original product code and any approved replacement. When no replacement exists, keep the last comma. |
| onlyIds | Start with `R01`. Separate IDs with commas. Clear the field to check every row. |
| publicFallback | Enabled by default. After a redirect, Crawl can independently check an approved public destination if the local request fails or returns 403, 408, 502, 503 or 504. Turn it off to keep those cases in review. |
| renderJS | Enable for pages whose product information appears only after scripts run. |
| waitForSelector | Leave empty at first. When rendering, use a specific product selector if needed. The workflow ignores `h1`, `body`, `html` and `*`. |
| mode | When ready, select **live** and execute manually. |

Keep product codes case-sensitive and preserve leading zeros. Use comparable identifiers. A parent SKU and a size-specific variant SKU can represent different items. Only a limited set of product query parameters is accepted. Use your own trusted hosts and maintain network egress controls.

## 3. Read and retest the results

Open **Review findings** to inspect **wrongIds**, **sharedTargets** and **repairPlan**. Open **Download audit CSV → Binary** and download the report. Import SKU columns as text.

| Result | Interpretation |
| --- | --- |
| PASS | The main product matches the original code or an approved replacement. Also check local reachability. |
| FIX | Inspect a product mismatch, missing page, loop, home page or collection landing. Check retirements and replacements before editing a redirect. |
| REVIEW | Verify missing evidence, an unsupported product variant, a missing baseline or an inaccessible page. |

Use **fixIds** to scope changes, **keepIds** to protect correct routes and **verifyIds** for uncertain records. After you fix your store, copy the group's **retestIds** into **onlyIds** and rerun. The workflow never edits redirects.

- **status_path**, **last_http** and **local_retry** describe local requests. **crawl_http**, **capture_history** and **verification_path** describe the evidence used.
- **route_access** and **accessCheckIds** identify local access issues independently of product identity. For example, a matching remote SKU after a local 403 still needs a visitor access check.
- **release_action** distinguishes CHECK_REDIRECT, VERIFY_ACCESS, VERIFY_PRODUCT and KEEP. Use **retest_group** to retest related routes together.

## 4. Understand limits and retries

The audit checks up to five route steps and focuses on server redirects and English product labels. It does not verify stock or prices. A local connection failure or a temporary 408, 502, 503 or 504 without a Retry-After header can trigger one extra request. Only approved public hosts qualify.

The initial Crawl wait is 65 seconds. An unfinished task with an ID can be checked twice at eight-second intervals, with one final read for a connection failure or timeout. An explicit rate limit before an ID is issued can trigger one resubmission. A new execution can incur new charges. Task recovery does not span separate executions.

If the remote capture is unavailable, consistent local evidence can still establish a product match. Conflicting or insufficient evidence remains in review. Check **accessCheckIds** even when the product matches.
