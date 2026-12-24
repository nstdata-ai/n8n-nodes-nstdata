# Import and test the B2B lead qualification workflow

**English** · [简体中文](IMPORT.zh-CN.md)

[Workflow overview](README.md) · [Workflow JSON](nstdata-b2b-google-sheets-v8.json) · [Check sheet access](leads-check.csv) · [Sample companies](leads-test.csv) · [Blank template](leads-template.csv)

Start in a private spreadsheet. First verify that n8n can update two rows without calling Crawl or the model. Then run a batch of five real websites to check enrichment and scoring.

## 1. Get the files and install Nstdata Crawl

On GitHub, open each file below and select **Download raw file**. If you downloaded a ZIP, extract it first.

| File | Destination |
| --- | --- |
| [nstdata-b2b-google-sheets-v8.json](nstdata-b2b-google-sheets-v8.json) | Import this one file into n8n. |
| [leads-check.csv](leads-check.csv) | Google Sheets tab named `Check` for the write test. |
| [leads-test.csv](leads-test.csv) | Tab named `Sample` for the live website test. |
| [leads-template.csv](leads-template.csv) | Tab named `Leads` for your own URLs. It has 100 unused IDs. |

In n8n, open the node picker with **+**, search for **Nstdata Crawl** and install the [verified node](https://n8n.io/integrations/nstdata-crawl/) if missing. An owner or administrator can [enable and install verified nodes](https://docs.n8n.io/integrations/community-nodes/installation/verified-install/). The npm package is `@nstdata-ai/n8n-nodes-nstdata`. The canvas was checked in n8n 2.47.4 with package 0.4.0.

## 2. Import the workflow

1. Create a **blank workflow** in the project that will own the credentials.
2. In the upper-right **…** menu, choose **Import from File** or **Import JSON**, depending on the editor version. Select the workflow JSON. [n8n import instructions](https://docs.n8n.io/workflows/export-import/)
3. Start with the yellow setup note at the top left. Seven white notes group the 34 executable nodes (42 items in total). Section 1 contains **Start a batch** and **Sheet settings**. Section 6 verifies writes and section 7 shows the batch summary. An unknown Crawl node usually means the package is missing.
4. Keep the workflow unpublished for testing. Leave node names and expressions intact. Other nodes refer to them by name.

## 3. Set up Google Sheets

Create a [blank spreadsheet](https://sheets.new) for testing. In **File → Import → Upload**, select `leads-check.csv`. Choose **Insert new sheet(s)** and rename the imported tab `Check`. Repeat with the other two CSVs using the names in step 1. [Google’s import guide](https://support.google.com/docs/answer/40608?hl=en)

Check that row 1 spans **A through U**. The first three headers must be `lead_id`, `website` and `status`. The last one is `run_id`. If everything appears in column A, import again with **Comma** as the separator.

Open **Sheet settings** in n8n. Edit only the three values under **Fields to Set**.

| Field | First test | How to find it |
| --- | --- | --- |
| `spreadsheetId` | Your file ID | Copy the part of the spreadsheet URL between `/d/` and `/edit`. Omit `gid` and the rest of the URL. |
| `tabName` | `Check` | The label on the tab at the bottom of the spreadsheet. Match case and spaces. |
| `limit` | `10` | Maximum eligible rows per submission, from 1 to 50. Duplicate and invalid rows count toward this limit. |

For example, in `https://docs.google.com/spreadsheets/d/YOUR_SHEET_ID/edit#gid=123` the ID is `YOUR_SHEET_ID`. Replace the placeholder with your own ID. The four Sheets nodes read these settings automatically.

## 4. Connect three credentials to eight nodes

Create or select credentials in n8n. Keep keys out of the form, sheet, workflow JSON and screenshots.

| Credential | Select it in every node listed |
| --- | --- |
| Google Sheets · 4 nodes | **Read lead rows**, **Refresh before write**, **Update matching leads**, **Read back saved rows** |
| Nstdata Crawl API · 3 nodes | **Read page and discover links**, **Retry entry once**, **Read selected pages** |
| OpenAI · 1 node | **Enrich and assess with OpenAI** |

### Google Sheets

Choose **one** method for all four nodes. The account must be able to edit the spreadsheet.

**Service account** is the template default. If you already have a working credential, share the test file with its service account email as **Editor**, then select that credential in all four nodes.

If you need a new [Google service account](https://docs.n8n.io/integrations/builtin/credentials/google/service-account/), complete these steps.

1. In the same Google Cloud project, enable the [Sheets API](https://console.cloud.google.com/apis/library/sheets.googleapis.com) and [Drive API](https://console.cloud.google.com/apis/library/drive.googleapis.com). Create a dedicated [service account](https://console.cloud.google.com/iam-admin/serviceaccounts). It needs no project-wide editor role.
2. If your organization allows service account keys, use **Keys → Add key → Create new key → JSON**. Store that file privately. Only the workflow JSON belongs in the import menu.
3. In n8n, create a **Google Service Account API** credential. Map `client_email` to **Service Account Email** and the full `private_key` value to **Private Key**. Preserve both boundary lines and line breaks. Omit the surrounding JSON quotes and comma. Save.
4. In Google Sheets, use **Share** to give that email **Editor** access to the test file. Keep link sharing restricted. If access to My Drive is restricted, use an approved shared drive or OAuth2.

**OAuth2** is an alternative. Change **Authentication** to OAuth2 in all four nodes. On n8n Cloud, use **Sign in with Google** when available. For self-hosted n8n, follow the [Google OAuth2 setup](https://docs.n8n.io/integrations/builtin/credentials/google/oauth-single-service/) and copy n8n’s redirect URL exactly into your Google web client. Select the same authorized account throughout.

### Nstdata Crawl and OpenAI

- Create **Nstdata Crawl API** with the API key from your [Nstdata dashboard](https://app.nstdata.io/). Assign it to all three Crawl nodes, including the retry node.
- Create an [OpenAI credential](https://docs.n8n.io/integrations/builtin/credentials/openai/) and choose a model your account can use. The template supplies `gpt-4.1-mini` as an example. Keep **Output Content as JSON** on and **Simplify Output** off. The validator reads a full chat response containing JSON.
- For a compatible provider, enter its base URL in the credential and its exact model ID in the node. Confirm that the endpoint accepts JSON output and returns `choices[0].message.content`. Save the workflow.

## 5. Check Google Sheets access

With `tabName` set to `Check`, select **Execute workflow**. Running only the trigger stops after form submission. A form titled **Which companies meet your requirements?** opens. Use the same two answers for both tests.

**Your product or service**

> We provide an API for collecting public product prices, inventory levels and search results for monitoring and client reports.

**Ideal customer profile**

> B2B software vendors and digital agencies that regularly track prices, inventory or search results for customers. Exclude consumer food brands and restaurant chains.

For the first sample, leave the last two fields blank. In your own run use the following controls.

**Hard requirements · one per line** is optional. Enter one independently verifiable condition per line, for example “Must provide B2B software” on the first line and “Exclude restaurant chains” on the second. Avoid compound rules. Conditions with explicit markers in the profile may also be detected. Use the dedicated fields for anything that must be checked.

**Required operating markets · all must match** is optional. Enter `Spain` or a comma-separated list such as `Spain, Canada`. Each market is required. Use separate batches for alternatives. A market is a place where the company operates or supplies customers. Use a separate rule for headquarters or registration. The workflow recognizes a limited set of English and Chinese statements and place aliases. Supply the name used on the site for uncommon locations. Keep the total at ten conditions or fewer. If evidence is inconclusive, the result is `Review` with no score unless another condition explicitly excludes the lead.

Click **Enrich pending rows** once. Keep the tab open. [How n8n form testing works](https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.formtrigger/)

| Row | Expected result in the Check tab |
| --- | --- |
| C01 | `Done` and `KEEP EXISTING ROW` stay unchanged. |
| C02 | `Duplicate` with `duplicate_url`. The first row already covers this site. |
| C03 | `Invalid` with `invalid_url`. |

The summary should show **Confirmed writes 2 / 2**, **Scored 0**, **Skipped 1**. Both pending rows bypass Crawl and AI. This checks Google access only. A second submission should report **No pending websites**.

## 6. Run the five-company sample

In **Sheet settings**, change `tabName` to `Sample` and keep `limit` at `10`. Save, execute the whole workflow and submit the same answers. This step uses live websites and can incur provider charges. Allow several minutes.

- **T01–T05** are real companies. Look for `Done`, an industry, a score, a cited excerpt and a next step. Inspect `issue` if a row is unscored.
- **T06** should be `Duplicate`, **T07** should be `Invalid` and **T08** should retain `KEEP EXISTING ROW`.
- Expect **7 confirmed writes** if all updates verify. The number scored can be lower. Use the [status guide](README.md) to review the source evidence and any unscored rows.

## 7. Switch to your own list

Set `tabName` to `Leads`. Add one public website beside each unused ID, starting with `L001`. Leave `status` blank. Begin with `limit` set to `1` and check the first result before increasing it. Submit again for any **Remaining** rows. To reassess a completed row, preserve its old results if needed, set its status to `Retry` and submit again.

The form triggers each batch. Editing the sheet alone does not start a run. Before sharing a production form, protect **Start a batch** with authentication, limit access to trusted users, save and publish, then use its **Production URL**. The imported form has no authentication by default. Choose a unique form path if you import multiple copies. Anyone able to submit it could trigger paid requests and sheet updates.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| Unknown node or missing action | Verify the scoped Nstdata package and its version. Reopen the workflow after installation. |
| Test form returns HTTP 401 in a headless browser | Open **Execute** in the n8n editor in a regular browser and use the test form it opens. **Start a batch** ignores automated clients by default. |
| The batch says it could not read the sheet | Inspect **Read lead rows**. If the connection closed before any rows were read, confirm the run has stopped and retry. For a later failure, check the saved rows before submitting again. |
| RS256 or invalid key error | Use `private_key` from the service account file, including the boundary lines and real line breaks. `private_key_id` is only an identifier. |
| 403, 404 or read failure | Check the file ID, exact tab name, both Google APIs, file sharing and the identity used by all four nodes. |
| Read succeeds but writes fail | Confirm Editor access and check protected ranges. Keep the 21 headers, `lead_id` match and field mapping intact. |
| No pending websites | Check the selected tab and statuses. Blank website cells are ignored. Completed rows need `Retry` for another run. |
| `Review` or `Waiting` | Inspect `issue` and the [status guide](README.md). Resolve the cause before retrying selected rows. |
| Row changed or write unconfirmed | Stop concurrent runs. Check the original row, `run_id` and `checked_at` first. Some writes may already have succeeded. |
| Form closed or timed out | Check n8n executions and the destination tab before submitting again. Reduce the batch size for slow sites. |
