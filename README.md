# Bill Clock

Follow bills through Parliament and compare elapsed days between readings and royal assent by session and bill type. [Open Bill Clock](https://coolcode.ca/billclock/) · [Saved results](https://coolcode.ca/billclock/results/)

<!-- coolcode:guide -->
Coverage starts in 2001. Each reintroduced bill has a separate record in its parliamentary session. Elapsed times use calendar days and require both stage dates. For completed sessions, the share receiving royal assent uses all bills in the selected group as its denominator.
<!-- /coolcode:guide -->

## Data and interpretation

Session records and reading dates from Parliament of Canada’s LEGISinfo. Each result identifies the edition. Published landing pages contain actual rows and summaries in HTML. The browser downloads the selected group and filters it locally. No search terms are sent to providers. Choosing an official source link opens the provider website.

- [Parliament of Canada · LEGISinfo](https://www.parl.ca/legisinfo/en/bills)
- [Legislative stages and open data](https://www.parl.ca/legisinfo/en/help)

## Expand or customize

Edit `web/config.json` to set the default group, add a saved search to `pages`, or update a source under `inputs`. Search accepts terms beyond the examples. A saved search must match a real record before publication. The source adapter in `scripts/refresh.py` defines units and reporting periods. The optional `COOLCODE_SOURCE_CACHE` directory can contain previously downloaded original inputs under the filenames used by the adapter. An identical offline replay keeps its original verification time. Changed offline output has no live verification time.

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
