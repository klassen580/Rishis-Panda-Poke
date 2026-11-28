# Rishi's Panda Poke

A kids' web app: a daily panda newspaper, games, art and colouring, virtual pandas to look after,
and **Money Monsters** (a savings game). It is plain HTML with no build step and no server code.

## Open it

- Open the website in Safari or Chrome. To install it, use **Share > Add to Home Screen** (iPad/iPhone)
  or the browser's **Install app** option.
- To try it on your computer, serve the folder and open the address it prints:
  `python3 -m http.server 8000` then go to `http://localhost:8000/`.
  (Offline mode only turns on over https or on localhost.)

## What's where

| File | What it is |
| --- | --- |
| `index.html` | The whole app (pages, styles and code in one file) |
| `money-monsters-rishi.html` | Money Monsters, shown inside the app's Bank. Shared with another app, see CLAUDE.md |
| `money-monsters-config.js` | Rishi's settings for Money Monsters (name, save keys, starting numbers) |
| `sw.js` | The offline helper (service worker) |
| `manifest.json` | App name, colours and icons for installing |
| `icons/`, `images/` | App icons and pictures |
| `scripts/` | Checks that run automatically on GitHub (see below) |

## Offline

The first visit saves the app, Money Monsters and all the pictures on the device (`sw.js`), so it
opens with no internet after that. The day's panda photos are kept too (the most recent 80). When
online, the app checks for a newer version each time it opens.

## Saved progress

Everything is saved in the browser on the device (localStorage, plus big pictures in IndexedDB). Nothing
is sent anywhere. Clearing the browser's website data erases it, so use the backup buttons in the
app now and then. Money Monsters controls for grown-ups are in the locked Parent corner.

## Checks

Every push runs `.github/workflows/check.yml`: it checks that every file the offline helper needs
exists, and opens the app and Money Monsters in a real browser to make sure there are no errors.
To run them yourself:

```sh
node scripts/check-sw-precache.js
bash scripts/check-money-monsters.sh
npm i --no-save playwright && npx playwright install chromium && node scripts/smoke-test.js
```
