# CCBHC-T Resource Library

## What to edit

| To change | Edit | With |
|---|---|---|
| A resource | `data\resources.csv` | Excel |
| The MN page links under a resource | `data\mn_pages.csv` | Excel |
| The clinic dropdown | `data\clinics.csv` | Excel |
| The "Last updated" date, the Google Analytics ID, or how long "New" shows | `settings.js` | Notepad |

Leave everything else alone. In every CSV, keep the headings in row 1 as they are.

**Saving in Excel:** press Ctrl+S, and keep the CSV format if Excel asks. If you ever use Save As, choose **CSV UTF-8 (Comma delimited)**.

## Add a resource

1. Add a row to `data\resources.csv`. The list shows resources in row order.
2. If it has MN pages, add a row for each one to `data\mn_pages.csv`.
3. Change `LAST_UPDATED` in `settings.js`.
4. Preview, then deploy (below).

| Column | What goes in it |
|---|---|
| id | R and a number for team-made, E and a number for outside resources. Next free: R15 and E03. Never reuse or change an id: reports group by it. |
| title | The name shown in the list. |
| description | One to three sentences. Anything starting with `[`, such as `[NEEDS DESCRIPTION]`, is not shown. |
| link | The public download link, or the outside web page. |
| link text | Usually empty. The button names itself from the link ("Download PDF", "Open web page"). Fill it in only to change that. |
| topics, roles, sessions | One or more, with a semicolon between: `1; 2`. Spell them exactly like the other rows, because each spelling makes its own filter switch. Sessions can be empty. |
| format | Exactly one, spelled like the other rows. |
| module | `Learning Series` or `Assessment, Design, and Development`. |
| added | The date added, for example 12/15/2026. It gives the resource a "New" label for 30 days. Empty means no label. |
| status | `live` shows it. `coming` shows it greyed out with no links. `hidden` doesn't show it. |

In `mn_pages.csv`, `resource id` matches the id in `resources.csv`, and `order` (1, 2, 3) sets which link comes first. A tracked link with `&to=mn` opens the first one.

## Change or hide a resource

- **Change:** edit its row.
- **Hide:** set its status to `hidden`. Don't delete the row, so its id is never reused by accident.

## Add a clinic

Add a row to `data\clinics.csv`, beside the others in its state and above the two "Other" rows. The code is short, lower case, with no spaces. Never change a code once links using it have been sent.

## Preview

1. Save and close the CSV files.
2. Double-click `index.html`.
3. Click **Choose Files**, open the `data` folder, select all three CSV files (Ctrl+A) and click Open.

The box at the top says if anything needs fixing, and which row. Visitors to the real site never see that box.

If you have Python, this one line in the site folder skips the file choosing; then open <http://localhost:8000>:

```
python -m http.server 8000
```

Previews count in Google Analytics, as they always have, so don't click around more than you need to.

## Deploy

Same as before: drag the whole site folder (the one with `index.html` in it, including `data` and `js`) onto the site's **Deploys** page in Netlify.

## Tracked links

Unchanged: `https://ccbhctresourcelibrary.netlify.app/?r=R03&c=trilogy&s=email`

- `r` is the resource id and `c` is the clinic code.
- `s` is where the link was sent: `email`, `mn`, `call` or `other`.
- Add `&to=mn` to open the resource's first MN page instead of the file.
