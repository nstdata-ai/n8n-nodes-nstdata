# Audit product redirects and SKU changes after migration with Nstdata Crawl

## Who this helps

Ecommerce and SEO teams can verify old product links before signing off a store migration. A redirect can end at a working page for the wrong product. Searching the entire page for the expected SKU can miss this when the original item appears in a recommendation.

## How it works

The workflow follows server redirects across approved hosts and compares the main product on each landing page with a migration map. It checks selected variants and replacements approved by the merchant. Nstdata Crawl collects each distinct eligible destination. The CSV separates product identity from local reachability.

The repair plan groups old links by their final page. It shows which routes to change, which to keep and which require more evidence. Retest the whole group after changing a rule.

## Try it without API keys

1. Ask an instance administrator to [install the community node](https://docs.n8n.io/integrations/community-nodes/installation/verified-install/). Tested on self-hosted n8n 2.47.4 with [Nstdata Crawl](https://n8n.io/integrations/nstdata-crawl/) 0.4.0.
2. Run the workflow in **demo**. The nine fictional examples should produce 3 PASS, 4 FIX and 2 REVIEW.
3. In **Review findings**, inspect **repairPlan**. A02 and A03 both return HTTP 200 for a page selling A103. Only A02 needs a different destination. Its expected SKU appears in the recommendations.
4. In **Audit settings**, enable **repairDemo** and set **onlyIds** to `A02,A03`. Run again and check that both links pass. Reset both fields.

## Set up a live audit

1. Select the same Nstdata Crawl API credential on **Read product pages** and **Resume Crawl tasks**.
2. Enter the exact trusted public hostnames in **approvedHosts**. Paste one to twenty CSV rows in **catalogCsv** with the header `id,old_url,expected_id,approved_id`. Keep the last comma if no replacement is approved. Use public HTTPS URLs and comparable product codes.
3. Select **live**. Try one ID first. Enable **renderJS** for dynamic product pages if required. Clear **onlyIds** to check the full batch.
4. Open **Download audit CSV** and download the binary output. Check **accessCheckIds** separately. Review replacements before editing any redirects in your store.

Live use can consume credits. Use trusted public links only. The workflow targets server redirects and mostly English product labels. Ambiguous evidence goes to REVIEW. It never changes your store.
