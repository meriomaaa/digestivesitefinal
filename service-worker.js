/* =====================================================================
   service-worker.js – Phase 7 (offline)
   - Pre-caches the whole app (own files + CDN assets + the font files they pull in).
   - Serves everything cache-first and refreshes it in the background (stale-while-revalidate),
     so the site opens instantly and works with no connection.
   - The page can ask for a full (re)download with progress:
        postMessage({type:'CACHE_ALL'})  ->  {type:'PROGRESS',done,total} ... {type:'DONE',ok,failed}
        postMessage({type:'GET_STATUS'}) ->  {type:'STATUS',ready}
   - To publish an update: change VERSION. Old caches are deleted on activate.
   ===================================================================== */
'use strict';

const VERSION = 'dsu-v7.0.0';
const CACHE = VERSION;
const READY_KEY = new URL('__offline_ready__', self.registration.scope).href;
const abs = p => new URL(p, self.registration.scope).href;

// Own files (all required: if one is missing the install fails, so a broken deploy is noticed).
const CORE = [
  'index.html', 'styles.css', 'app.js', 'translations.js',
  'data-anatomy.js', 'data-histology.js', 'data-physiology.js', 'data-biochemistry.js',
  'manifest.json',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png'
].map(abs);
const ROOT = abs('./');            // "/" – best effort only

// CDN assets: must match the URLs used in index.html exactly.
const CSS_PARSED = [               // stylesheets whose url(...) font files are cached too
  'https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;800&family=Poppins:wght@400;600;700&display=swap',
  'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.1/css/all.min.css'
];
const CDN_SCRIPTS = [
  'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js'
];

const sameOrigin = u => new URL(u).origin === self.location.origin;

async function fetchAndStore(cache, url) {
  const res = await fetch(new Request(url, {
    mode: sameOrigin(url) ? 'same-origin' : 'cors', credentials: 'omit', cache: 'reload'
  }));
  if (!res.ok) throw new Error(url + ' -> ' + res.status);
  await cache.put(url, res.clone());
  return res;
}

// font files referenced by a stylesheet (woff2 only: every browser that can run this SW supports it)
function fontUrls(css, base) {
  const out = new Set();
  for (const m of css.matchAll(/url\(\s*['"]?([^'")]+?)['"]?\s*\)/g)) {
    if (m[1].startsWith('data:')) continue;
    const u = new URL(m[1], base).href;
    if (/\.woff2(\?|$)/.test(u) || base.includes('fonts.googleapis.com')) out.add(u);
  }
  return [...out];
}

// Run tasks with limited parallelism; never throws, returns the list of failed urls.
async function pool(tasks, limit, onStep) {
  const failed = []; let i = 0;
  const worker = async () => {
    while (i < tasks.length) {
      const t = tasks[i++];
      try { await t.run(); } catch (e) { failed.push(t.url); }
      onStep();
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, tasks.length) }, worker));
  return failed;
}

async function downloadAll(onProgress) {
  const cache = await caches.open(CACHE);
  let done = 0, total = CORE.length + CDN_SCRIPTS.length + CSS_PARSED.length + 1;
  const step = () => { done++; onProgress && onProgress(done, total); };
  onProgress && onProgress(0, total);

  const failed = [];
  const tasks = [
    { url: ROOT, run: () => fetchAndStore(cache, ROOT).catch(() => {}) },   // best effort
    ...CORE.map(url => ({ url, run: () => fetchAndStore(cache, url) })),
    ...CDN_SCRIPTS.map(url => ({ url, run: () => fetchAndStore(cache, url) }))
  ];
  failed.push(...await pool(tasks, 6, step));

  // stylesheets first, then the font files they point to (the total grows once we know how many)
  const fonts = [];
  for (const cssUrl of CSS_PARSED) {
    try {
      const res = await fetchAndStore(cache, cssUrl);
      fonts.push(...fontUrls(await res.clone().text(), cssUrl));
    } catch (e) { failed.push(cssUrl); }
    step();
  }
  const uniq = [...new Set(fonts)];
  total += uniq.length;
  onProgress && onProgress(done, total);
  failed.push(...await pool(uniq.map(url => ({ url, run: () => fetchAndStore(cache, url) })), 6, step));

  const ok = failed.length === 0;
  if (ok) {
    await cache.put(READY_KEY, new Response(JSON.stringify({ version: VERSION, at: Date.now() }),
      { headers: { 'Content-Type': 'application/json' } }));
  }
  return { ok, failed };
}

const broadcast = async msg => {
  for (const c of await self.clients.matchAll({ includeUncontrolled: true })) c.postMessage(msg);
};

// ---------------------------------------------------------------- lifecycle
self.addEventListener('install', e => {
  // Own files are essential; CDN assets are best effort here (the offline button re-checks them).
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await Promise.all(CORE.map(u => fetchAndStore(cache, u)));
    await downloadAll().catch(() => {});
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== CACHE && k.startsWith('dsu-')) await caches.delete(k);
    await self.clients.claim();
    await broadcast({ type: 'ACTIVATED', version: VERSION });
  })());
});

// ---------------------------------------------------------------- page <-> worker
self.addEventListener('message', e => {
  const d = e.data || {};
  if (d.type === 'CACHE_ALL') {
    e.waitUntil((async () => {
      const r = await downloadAll((done, total) => broadcast({ type: 'PROGRESS', done, total }));
      await broadcast({ type: 'DONE', ok: r.ok, failed: r.failed });
    })());
  } else if (d.type === 'GET_STATUS') {
    e.waitUntil((async () => {
      const cache = await caches.open(CACHE);
      const hit = await cache.match(READY_KEY);
      (e.source || { postMessage() {} }).postMessage({ type: 'STATUS', ready: !!hit, version: VERSION });
    })());
  }
});

// ---------------------------------------------------------------- fetch
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || !/^https?:/.test(req.url)) return;
  const url = new URL(req.url);
  const own = url.origin === self.location.origin;

  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    // same-origin: ignore ?query / #hash so  index.html?x  still hits;  CDN urls keep their query (Google Fonts)
    let hit = await cache.match(req, { ignoreSearch: own });
    if (!hit && req.mode === 'navigate') hit = await cache.match(abs('index.html'));

    const refresh = fetch(req).then(res => {
      if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone()).catch(() => {});
      return res;
    });

    if (hit) { e.waitUntil(refresh.catch(() => {})); return hit; }   // cache first, update in background
    try { return await refresh; }                                    // not cached yet: go to the network
    catch (err) {
      if (req.mode === 'navigate') { const idx = await cache.match(abs('index.html')); if (idx) return idx; }
      return Response.error();
    }
  })());
});
