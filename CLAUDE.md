# CLAUDE.md

Notes for working on this repo. It is a static PWA for one kid: no build step, no package.json,
no server code. The site is served straight from the files on `main`.

## Layout

- `index.html`: the whole app in one big file (HTML, CSS and JS inline). Edit it in place.
- `money-monsters-rishi.html`: Money Monsters, loaded by `index.html` in an iframe. **Shared file**, see below.
- `money-monsters-config.js`: this kid's Money Monsters settings (the only per-repo part of it).
- `sw.js`: service worker. `manifest.json`: install manifest. `icons/`, `images/`: static assets.
- `scripts/`: checks (`check-sw-precache.js`, `check-money-monsters.sh`, `smoke-test.js`).
- `.github/workflows/check.yml`: runs the checks on every push and pull request.

## Rules

1. **Bump the service worker cache on every release.** Any change to a precached file (`index.html`,
   `money-monsters-rishi.html`, `money-monsters-config.js`, images, icons, manifest) needs the `CACHE` version in
   `sw.js` bumped, or installed copies can keep old files. A new file the app needs offline must be
   added to the precache list in `sw.js` (and must exist: `node scripts/check-sw-precache.js`).
   Images and icons are served cache-first, so give a changed picture a new file name.
2. **Never change saved-data keys or formats.** Kids' progress lives in this browser's storage and a
   renamed key looks like lost progress. Keep: `panda-poke-v1` (plus `panda-poke-v1-prev`) and the IndexedDB database `panda-poke-pictures` for the app, `money-monsters-rishi-v1` and `money-monsters-rishi-ledger-v1` for Money Monsters (set in `money-monsters-config.js`, along with `profile: 1`, which saved portfolio is Rishi's). The `PHOTOS` cache name in `sw.js` holds downloaded panda photos; leave it alone unless the photo caching changes.
   Money Monsters also uses `money-monsters-parent-pin-v2` (parent PIN, migrated from `-v1`) and
   `money-monsters-last-backup`; these names are the same in both kids' apps. If a format must change, read the old one and migrate; never just drop it.
3. **Money Monsters is one file shared byte-for-byte with River's Daily Doggo (`rivers-daily-doggo`)** (there it is `money-monsters.html`).
   Do not put kid-specific names, keys or behaviour in it: add a setting to `money-monsters-config.js`
   in BOTH repos instead (new settings need a safe default for the other kid). After editing it, copy
   it across and check, with both repos checked out side by side:
   ```sh
   bash scripts/check-money-monsters.sh --copy   # copies THIS repo's file over the other repo's copy
   bash scripts/check-money-monsters.sh          # confirms they are identical and kid-neutral
   ```
   Then bump the `sw.js` cache version and commit in both repos.

## Running the checks

```sh
node scripts/check-sw-precache.js      # every precached file exists
bash scripts/check-money-monsters.sh   # shared file is kid-neutral (and identical, if the other repo is next door)
node scripts/smoke-test.js             # Chromium: pages load with no errors, saved data still shows, works offline
```
`smoke-test.js` needs Playwright (`npm i --no-save playwright && npx playwright install chromium`).
It serves the repo on localhost, blocks outside websites, seeds Money Monsters data under the real keys
from `money-monsters-config.js`, and fails on any page error, console error or missing local file.
To look at the app by hand: `python3 -m http.server 8000` and open `http://localhost:8000/`.
