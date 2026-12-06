# Bill Clock

Compare the journeys of eight familiar Canadian laws, then search all recorded sessions or rank bills by time to royal assent. [Open Bill Clock](https://coolcode.ca/billclock/) · [Saved results](https://coolcode.ca/billclock/results/)

<!-- coolcode:guide -->
Try the whale captivity bill and the same-day COVID-19 response bill on the comparison chart. Search C-11 to see how Parliament reuses numbers, or choose a session to follow one bill. Open the reading intervals and Parliament’s original history from the result.
<!-- /coolcode:guide -->

## Data and interpretation

Session records and reading dates from Parliament of Canada’s LEGISinfo. Each result identifies the edition. Published landing pages contain actual rows and summaries in HTML. The browser loads all session files and filters them locally. Search terms and filters appear in shareable URLs. No search terms are sent to Parliament by the search form. Choosing an official source link opens the provider website.

The [comparison chart](https://coolcode.ca/billclock/results/compare-laws/) measures elapsed calendar days between the recorded first reading in the originating chamber and royal assent, including breaks. A dot marks zero days. Timing of provisions coming into force can differ. Each bar opens the exact bill number in its session. The underlying dates and links to LEGISinfo are also printed in the chart guide. The example set is illustrative and visitors can rank the full collection instead.

Each reintroduction counts separately. Session selector years describe the range of available first reading and assent dates. The result summary counts dated assents among all matches. It omits the percentage when the newest covered session is included. Filters such as “Became law” change the denominator. The median and duration bars use only rows with both dates and a nonnegative interval. The longest measured match sets the scale across all result pages. Missing intervals sort last. Stage intervals are measured separately and may omit procedural steps such as further amendments. A recorded status can describe a closed session. Missing assent alone does not establish defeat.

- [Parliament of Canada · LEGISinfo](https://www.parl.ca/legisinfo/en/bills)
- [Legislative stages and open data](https://www.parl.ca/legisinfo/en/help)

## Expand or customize

Edit `web/config.json` to set the default group, add a saved search to `pages`, or update a source under `inputs`. Leave `defaultGroup` empty to search every session initially. Set `sessions` newest first. Add question shortcuts to `examples` as a label and query parameters (`group`, `facet`, `q`, `outcome`, `sort`). Add chart rows to `comparison` as session, exact bill number and display name. The build validates both dates and the elapsed days for each. Add specific reading links to `connections` by session and bill number. Keep the Vote Record connection scoped to 45-1 C-5. Search accepts terms beyond the examples. A saved search must match a real record before publication. The source adapter in `scripts/refresh.py` defines units and reporting periods. The optional `COOLCODE_SOURCE_CACHE` directory can contain previously downloaded original inputs under the filenames used by the adapter. An identical offline replay keeps its original verification time. Changed offline output has no live verification time.

## Refresh and publish

Use Python 3.12 and Node 22 or later. Run from the repository root.

```sh
python3 scripts/refresh.py
node --test tests/*.test.mjs
python3 -m unittest discover -s tests -v
python3 scripts/build.py
python3 -m http.server 8000 --directory dist
```

Install `tests/browser-requirements.txt` and Playwright Chromium to run `python3 tests/browser_smoke.py`. Set `CHROMIUM_PATH` to use an installed Chromium. Enable GitHub Pages with **GitHub Actions** as the publishing source. The Pages workflow builds the checked-in capture on pushes to main. Scheduled and manual runs fetch the sources, validate the records, test the site, save the good capture and publish it. The refresh schedule is `37 8 * * 1-5` UTC. A successful online refresh records its verification time in `data/index.json`, including repeat checks of identical bills on the same day. A failed fetch or validation stops publication. No API key is required.

The opening search checks all sessions. If the same bill number appears in multiple results, choose a session and title to open that individual bill. The detailed filters and elapsed-time chart remain below the search.
