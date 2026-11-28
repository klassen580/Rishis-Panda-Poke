#!/usr/bin/env node
// Browser smoke test: serves this repo on localhost, opens the app and Money Monsters in Chromium,
// and fails on any uncaught page error, console error, or missing same-origin file.
// It also seeds saved Money Monsters data under this repo's real storage keys and checks it still shows,
// checks the service worker installs, and checks both pages open offline afterwards.
// Needs Playwright with Chromium:  npm i --no-save playwright && npx playwright install --with-deps chromium
// Usage: node scripts/smoke-test.js
const fs = require('fs');
const path = require('path');
const http = require('http');
const vm = require('vm');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '..');
const mmPage = fs.readdirSync(root).find(f => /^money-monsters.*\.html$/.test(f));
const cfgBox = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(root, 'money-monsters-config.js'), 'utf8'), cfgBox);
const cfg = cfgBox.window.MONEY_MONSTERS_CONFIG;

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.webmanifest': 'application/manifest+json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.css': 'text/css' };
const server = http.createServer((req, res) => {
  let rel = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (rel.endsWith('/')) rel += 'index.html';
  const file = path.join(root, path.normalize(rel));
  if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end('not found'); return; }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
  fs.createReadStream(file).pipe(res);
});

const problems = [];
const fail = msg => { problems.push(msg); console.error('  FAIL ' + msg); };
const ok = msg => console.log('  ok   ' + msg);

function watch(page, base, label) {
  const local = u => u.startsWith(base);
  page.on('pageerror', e => fail(`${label}: uncaught error: ${e.message}`));
  page.on('console', m => {
    if (m.type() !== 'error') return;
    const where = (m.location() && m.location().url) || '';
    // Outside the repo (fonts, photo sites) we block the network on purpose; those load failures are expected.
    if (/Failed to load resource/.test(m.text()) && !local(where)) return;
    if (/Failed to load resource|net::ERR_/.test(m.text()) && !local(where)) return;
    fail(`${label}: console error: ${m.text()} ${where}`);
  });
  page.on('response', r => { if (local(r.url()) && r.status() >= 400) fail(`${label}: ${r.status()} for ${r.url()}`); });
}

(async () => {
  await new Promise(r => server.listen(0, 'localhost', r));
  const base = `http://localhost:${server.address().port}/`;
  console.log(`Serving ${root} at ${base} (Money Monsters page: ${mmPage}, kid: ${cfg.name})`);
  const browser = await chromium.launch();
  const settle = page => page.waitForTimeout(2500);
  // Only the local server is reachable, so the test never depends on outside websites.
  const offline = route => route.request().url().startsWith(base) ? route.continue() : route.abort();

  try {
    // 1. Pages load with no errors (service worker off so every request is seen).
    {
      const ctx = await browser.newContext({ serviceWorkers: 'block' });
      await ctx.route('**/*', offline);
      const page = await ctx.newPage();
      watch(page, base, 'index.html');
      await page.goto(base + 'index.html', { waitUntil: 'load' });
      await settle(page);
      ok('index.html loaded');

      const mm = await ctx.newPage();
      watch(mm, base, mmPage);
      await mm.goto(base + mmPage, { waitUntil: 'load' });
      await settle(mm);
      const tag = (await mm.textContent('#mm-kid-tag') || '').trim();
      tag === cfg.name.toUpperCase() ? ok(`${mmPage} loaded, shows ${tag}`) : fail(`${mmPage}: name tag is "${tag}", expected ${cfg.name.toUpperCase()}`);

      const pz = await ctx.newPage();
      watch(pz, base, mmPage + '#parent');
      await pz.goto(base + mmPage + '#parent', { waitUntil: 'load' });
      await settle(pz);
      ok(`${mmPage}#parent loaded`);
      await ctx.close();
    }

    // 2. Saved data from before still shows up (seeded under this kid's existing storage keys).
    {
      const ctx = await browser.newContext({ serviceWorkers: 'block' });
      await ctx.route('**/*', offline);
      const page = await ctx.newPage();
      watch(page, base, mmPage + ' (saved data)');
      await page.goto(base + 'manifest' + (fs.existsSync(path.join(root, 'manifest.json')) ? '.json' : '.webmanifest'));
      const kids = cfg.defaults.map(k => ({ ...k }));
      kids[cfg.profile] = { ...kids[cfg.profile], name: 'Seeded Saver', value: 7777, deposits: 6000, recurring: 5, etfs: 'VFV:100', lastParentReviewYear: 2099 };
      const ledger = [[], [], []];
      await page.evaluate(([dk, lk, kids, ledger]) => {
        localStorage.setItem(dk, JSON.stringify(kids));
        localStorage.setItem(lk, JSON.stringify(ledger));
      }, [cfg.dataKey, cfg.ledgerKey, kids, ledger]);
      await page.goto(base + mmPage, { waitUntil: 'load' });
      await settle(page);
      const text = await page.innerText('body');
      text.includes('$7,777') ? ok('seeded portfolio value $7,777 is shown') : fail('seeded portfolio value $7,777 is not shown');
      const after = await page.evaluate(k => JSON.parse(localStorage.getItem(k)), cfg.dataKey);
      const mine = after && after[cfg.profile];
      mine && mine.value === 7777 && mine.name === 'Seeded Saver'
        ? ok(`saved data under "${cfg.dataKey}" kept after load`)
        : fail(`saved data under "${cfg.dataKey}" changed after load: ${JSON.stringify(mine)}`);

      // Inside the app's iframe, the Parent Zone button follows hideParentZoneInFrame.
      await page.goto(base + 'index.html', { waitUntil: 'load' });
      await page.evaluate(src => { const f = document.createElement('iframe'); f.id = 'mm-test'; f.src = src; f.style.cssText = 'width:400px;height:800px'; document.body.appendChild(f); }, mmPage);
      await settle(page);
      const frame = page.frame({ url: u => String(u).includes(mmPage) });
      const visible = await frame.locator('#open-parent').isVisible();
      visible === !cfg.hideParentZoneInFrame
        ? ok(`Parent Zone button ${visible ? 'shown' : 'hidden'} inside the app, as configured`)
        : fail(`Parent Zone button visible=${visible} inside the app, but hideParentZoneInFrame=${cfg.hideParentZoneInFrame}`);
      await ctx.close();
    }

    // 3. The service worker installs (every precached file downloads), then both pages open offline.
    {
      const ctx = await browser.newContext();
      const page = await ctx.newPage();
      watch(page, base, 'index.html (service worker)');
      await page.goto(base, { waitUntil: 'load' });
      const ready = await page.evaluate(() => Promise.race([
        navigator.serviceWorker.ready.then(() => true),
        new Promise(r => setTimeout(() => r(false), 30000)),
      ]));
      if (!ready) fail('service worker did not install within 30s');
      else {
        ok('service worker installed');
        await page.waitForTimeout(500);
        await ctx.setOffline(true);
        for (const p of ['', 'index.html', mmPage]) {
          const res = await page.goto(base + p, { waitUntil: 'load' }).catch(e => e);
          if (res instanceof Error || !res.ok()) fail(`offline: ${p || './'} did not open (${res instanceof Error ? res.message : res.status()})`);
          else ok(`offline: ${p || './'} opens`);
        }
      }
      await ctx.close();
    }
  } finally {
    await browser.close();
    server.close();
  }
  if (problems.length) { console.error(`\n${problems.length} problem(s) found.`); process.exit(1); }
  console.log('\nAll browser checks passed.');
})().catch(e => { console.error(e); process.exit(1); });
