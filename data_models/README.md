# Data Model Explorer

Static HTML/JavaScript app powered by DataTables that joins:
- `data_model_documentation.csv`
- `table_documentation.csv`
- `field_documentation.csv`

Output rows are field-level, enriched with table and data model descriptions.

`embedded.html` also has a Credible links view (`view=links`) and a Credible Link Builder view
(`view=builder`), both reading `credible_links.csv`. See [Credible links view](#credible-links-view)
and [Credible Link Builder view](#credible-link-builder-view).

## Files
- `index.html`
- `embedded.html`
- `embed.html`
- `styles.css`
- `app.js`

All files are self-contained in `data_models/`.

## URL Parameters
- `data_model_name`: case-insensitive partial match
- `table_name`: case-insensitive partial match
- `field_name`: case-insensitive partial match
- `cols`: comma-separated visible columns
- `expand`: initial grouping expansion mode
- `measure` (`index.html` and `embedded.html`): shows one CCBHC measure's tables. See [`measure` values](#measure-values).
- `view` (`embedded.html` only): `links` shows the Credible links list and `builder` shows the
  Credible Link Builder instead of the field table. Any other value, or none, shows the field table.

### `cols` values
- `data_model_name`
- `table_name`
- `field_name`
- `data_model_description`
- `table_description`
- `field_description`

### `expand` values
- `all` (default): fully expanded
- `none`: all groups collapsed
- `model`: data models expanded, tables collapsed

### `measure` values
Case-insensitive. `measure` always reads the `_MDD_JCT_X_CCBHC` data model, so `data_model_name` is
not needed and is ignored. On `index.html`, `table_name` and `field_name` narrow the tables further;
`embedded.html` does not read them.

| `measure` | Line under the heading | Tables shown (table name contains) |
|---|---|---|
| `sdoh` | SDOH: Screening for Social Drivers of Health | `_M_SDOH` |
| `iserv` | I-SERV 1 and 2: Time to Initial Evaluation and First Clinical Service | `ISERV` |
| `crisis` | I-SERV 3: Time to Crisis Response | `_M_CRISIS` |
| `asc` | ASC: Alcohol Screening and Brief Counseling | `_M_ASC` |
| `cdf` | CDF: Screening for Clinical Depression and Follow-Up Plan | `_M_CDF` |
| `dep-rem-6` | DEP-REM-6: Depression Remission at Six Months | `_M_DEPREM` |
| `caseload` | Caseload Characteristics | `_CASELOAD_CHARACTERISTICS` |
| `all` | All measures | every table in the model |

Caseload Characteristics (`caseload`) is not a quality measure. It is on this list so its table can be
shown and embedded the same way as the measures.

Any other value shows no rows and a message listing the valid values. The list is `CCBHC_MEASURES`
in `app.js`.

With `measure`, both pages are headed `CCBHC Data Model Explorer`. `index.html` is headed the same way
with `data_model_name=_MDD_JCT_X_CCBHC`, and in both cases it hides `data_model_name` and
`data_model_description` unless `cols` asks for them.

To put a measure on another site, use `embedded.html?measure=<value>`. `Copy Embed Code` on
`index.html?measure=<value>` copies an iframe for that page. If `table_name` or `field_name` is also
in the address, it copies the current page's address instead, so the filter is kept.

### Page heading
On `index.html`, when `data_model_name` is the full name of one data model (any case), the page is
headed `<display name> Data Model Explorer`, for example `Credible Data Model Explorer` for
`_MDD_JCT_CREDIBLE`. The display names are the `MODEL_DISPLAY_NAMES` list in `app.js`; add a line
there for a new data model. A model that is not on the list, a partial name, or no name shows
`Data Model Explorer`. `_MDD_JCT` is not on the list because, as a partial match, it shows every
data model.

`embedded.html` uses the same list for its heading and browser tab title, as
`<display name> Data Model`, for example `Appointment Reminders Data Model` for
`_MDD_JCT_X_REMINDERS`. A model that is not on the list is headed with its full `data_model_name`.
The `view=links` and `view=builder` pages keep their own headings.

## Example URLs
```text
./index.html?measure=sdoh&expand=model
./embedded.html?measure=sdoh
./index.html?data_model_name=credible&table_name=patient&expand=all
./index.html?field_name=date&cols=data_model_name,table_name,field_name&expand=model
./index.html?expand=none
```

## Iframe Embed Example
```html
<iframe
  src="https://YOUR-HOST/data_models/embedded.html?data_model_name=credible"
  title="Credible data model"
  width="100%"
  height="720"
  style="border:0;border-radius:12px;"
  loading="lazy"
></iframe>
```

Use `embed.html` to pick a model and generate the iframe snippet automatically.

On `embedded.html`, the search box filters rows by table name, field name or field description (case-insensitive, matches anywhere in the text), and the row count shows the filtered total.
`Export CSV` downloads the rows matching the current search, in the current sort order, as `<data_model_name>.csv` (or `<data_model_name>_filtered.csv` while a search is active) with the columns `Table Name,Field Name,Field Description`. With `measure`, the file is `ccbhc_<measure>.csv`, for example `ccbhc_sdoh.csv` (or `ccbhc_sdoh_filtered.csv`).

The field table on `embedded.html` has set column widths, with about half the page for `Field Description`. Long table and field names wrap after an underscore; copied, searched and exported names are unchanged.

## Credible links view

`embedded.html?data_model_name=_MDD_JCT_CREDIBLE&view=links` lists every link into Credible
that Janet (JCT) builds, for the Credible area of the Community.

It reads `credible_links.csv` in this folder, in the reader's browser. That file is written by
`Setup/devops/PublicDocumentation/publish_documentation.py` in JCT, which `dev2prod.py` runs on
every release. It takes each URL pattern from the module SQL beside the semantic JSON (for
example `_MDD_JCT_CREDIBLE.sql`). Nobody edits the CSV by hand.

- Columns shown and exported: `Name`, `Link`, `Description`. The CSV's `JCT Field Name` and
  `JCT Tables` columns are not shown.
- Names are cleaned up at display time: the word `Link` is removed (`Client Link Allergies`
  shows as `Client Allergies`), and `Appointment` becomes `Service` in names and descriptions
  (`Appointment Link (Completed)` shows as `Service (Completed)`). The link URLs are shown
  exactly as they are in the CSV, with the record id as a placeholder such as `{client_id}`.
- The search box searches Name, Link and Description. `Export CSV` downloads the matching rows
  as `credible_links.csv` (or `credible_links_filtered.csv` while a search is active) with the
  columns `Name,Link,Description`.

```html
<iframe
  src="https://mission-driven-data.github.io/PUBLIC/data_models/embedded.html?data_model_name=_MDD_JCT_CREDIBLE&view=links"
  title="Credible links in Janet"
  width="100%"
  height="720"
  style="border:0;border-radius:12px;"
  loading="lazy"
></iframe>
```

To change what is on the list, change the link column in the module SQL (for example
`_MDD_JCT_CREDIBLE.sql`). The next release rewrites `credible_links.csv` and the view picks it
up on its next load.

## Credible Link Builder view

`https://mission-driven-data.github.io/PUBLIC/data_models/embedded.html?data_model_name=_MDD_JCT_CREDIBLE&view=builder`

The reader picks a link type from `credible_links.csv`, names their table and the field that holds
each `{placeholder}` id, and copies a SQL `SELECT` or a Power BI DAX calculated column that builds
that Credible link for every row.
