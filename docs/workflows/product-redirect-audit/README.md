# Check product redirects after a store migration

[Import guide](IMPORT.md) · [简体中文](README.zh-CN.md) · [Download workflow JSON](https://raw.githubusercontent.com/nstdata-ai/n8n-nodes-nstdata/main/docs/workflows/product-redirect-audit/audit-product-redirects.json)

An old product link can return HTTP 200 and still sell the wrong item. This n8n workflow compares the product at the end of each redirect with a store’s migration map. It gives the ecommerce team a list of routes to fix, links to protect and cases that need evidence.

![Product redirect audit with five sections, from the migration map to the CSV report](workflow.png)

## See a wrong redirect in the demo

Two old links open the same page. Both return 200. The page sells A103 and recommends A102 in a separate section.

| Old link | Expected SKU | Main SKU | Action |
| --- | --- | --- | --- |
| A02 | A102 | A103 | FIX · Change only the route for A02 |
| A03 | A103 | A103 | PASS · Keep this route and retest it after the fix |

After installing [Nstdata Crawl](https://n8n.io/integrations/nstdata-crawl/), import the [workflow](audit-product-redirects.json) and run the offline demo without keys. In **Review findings**, open **repairPlan**. Set **repairDemo** to true and **onlyIds** to `A02,A03`. Run again. Both rows should pass.

## Audit a live store

1. Paste up to 20 old public URLs and their original product codes into **Audit settings**. Include any replacements already approved by the merchant.
2. n8n checks each redirect against your list of approved hosts. Nstdata Crawl reads the eligible destination pages, sharing a capture across links that land on the same URL.
3. The workflow checks the main product, its selected variant and supporting evidence. It flags conflicts and uncertain results.
4. Download the CSV. **repairPlan** groups links by destination. Check **accessCheckIds** for local access problems even when the product matches.

This is a read-only audit. It never edits store redirects. Live requests can consume credits. Tested on self-hosted n8n 2.47.4 with Nstdata Crawl 0.4.0. The demo uses fictional data. See the [setup guide](IMPORT.md) for scope and limitations.
