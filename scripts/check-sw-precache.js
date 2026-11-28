#!/usr/bin/env node
// Checks that every file sw.js precaches really exists in the repo.
// One missing file makes cache.addAll() fail, and then the app silently stops installing for offline use.
// It runs sw.js in a sandbox with fake service-worker APIs and records what the install step asks to cache,
// so it works however the lists are written (spreads, .map(), several arrays).
// Usage: node scripts/check-sw-precache.js   (exit code 1 if anything is missing)
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.resolve(__dirname, '..');
const swPath = path.join(root, 'sw.js');
const code = fs.readFileSync(swPath, 'utf8');

const handlers = {};
const requested = [];
const cache = {
  addAll: async list => { requested.push(...list); },
  add: async item => { requested.push(item); },
  put: async () => {}, match: async () => undefined, keys: async () => [], delete: async () => true,
};
const sandbox = {
  self: { addEventListener: (type, fn) => { handlers[type] = fn; }, skipWaiting: async () => {}, clients: { claim: async () => {} } },
  caches: { open: async () => cache, keys: async () => [], delete: async () => true, match: async () => undefined },
  location: new URL('https://example.invalid/app/sw.js'),
  fetch: async () => { throw new Error('no network in check'); },
  URL, Request: class { constructor(u) { this.url = u; } }, Response: class {}, console,
};
sandbox.addEventListener = sandbox.self.addEventListener;
vm.runInNewContext(code, sandbox, { filename: 'sw.js' });

(async () => {
  if (!handlers.install) { console.error('sw.js has no install handler'); process.exit(1); }
  const waits = [];
  handlers.install({ waitUntil: p => waits.push(p) });
  await Promise.all(waits);
  if (!requested.length) { console.error('sw.js install step did not precache anything'); process.exit(1); }

  const missing = [];
  const seen = new Set();
  for (const item of requested) {
    const url = typeof item === 'string' ? item : item.url;
    const rel = decodeURIComponent(new URL(url, sandbox.location).pathname.replace(/^\/app\//, ''));
    const file = rel === '' || rel.endsWith('/') ? path.join(rel, 'index.html') : rel;
    if (seen.has(file)) continue;
    seen.add(file);
    if (!fs.existsSync(path.join(root, file))) missing.push(`${url} (looked for ${file})`);
  }
  if (missing.length) {
    console.error(`sw.js precaches ${missing.length} file(s) that do not exist:\n  ` + missing.join('\n  '));
    process.exit(1);
  }
  console.log(`sw.js precache OK: all ${seen.size} files exist.`);
})().catch(e => { console.error(e); process.exit(1); });
