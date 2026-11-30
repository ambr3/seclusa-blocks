/*
 * Seclusa Blocks — service worker.
 *
 * The browser re-installs a worker only when this file's own bytes change. A release
 * that bumps only manifest.json leaves this file identical, so `activate` does not
 * fire again. The cache version is therefore read from ./manifest.json, and when a
 * navigation sees a new version, ASSETS are precached into the new cache before
 * older `blockfall-*` caches are deleted.
 */

const MANIFEST_URL = new URL('./manifest.json', self.location);
const CACHE_PREFIX = 'blockfall-';
const FALLBACK_CACHE_NAME = 'blockfall-cache';
const MANIFEST_TIMEOUT_MS = 5000;

let cacheNamePromise = null;
let refreshPromise = null;

function versionedName(version) {
    return CACHE_PREFIX + 'v' + version;
}

function versionFromOwnCache() {
    return caches.keys().then((keys) => {
        const ours = keys.filter((key) => key.startsWith(CACHE_PREFIX));
        return Promise.all(ours.map((key) =>
            caches.open(key)
                .then((cache) => cache.match(MANIFEST_URL.pathname))
                .then((hit) => {
                    if (!hit) return null;
                    return hit.json().then((manifest) =>
                        manifest && typeof manifest.version === 'string' && manifest.version
                            ? manifest.version
                            : null
                    ).catch(() => null);
                })
                .catch(() => null)
        )).then((found) => found.filter(Boolean)[0] || null);
    }).catch(() => null);
}

function discoverExistingCache() {
    return caches.keys().then((keys) => {
        const ours = keys.filter((key) => key.startsWith(CACHE_PREFIX));
        const versioned = ours.filter((key) => /^blockfall-v/.test(key));
        const pool = versioned.length ? versioned : ours;
        return pool[pool.length - 1] || FALLBACK_CACHE_NAME;
    }).catch(() => FALLBACK_CACHE_NAME);
}

function fetchManifest() {
    const options = { cache: 'no-store' };
    if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') {
        options.signal = AbortSignal.timeout(MANIFEST_TIMEOUT_MS);
        return fetch(MANIFEST_URL, options);
    }
    if (typeof AbortController !== 'undefined') {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), MANIFEST_TIMEOUT_MS);
        options.signal = controller.signal;
        return fetch(MANIFEST_URL, options).finally(() => clearTimeout(timer));
    }
    return fetch(MANIFEST_URL, options);
}

function resolveCacheName() {
    return fetchManifest()
        .then((response) => {
            if (!response.ok) throw new Error('manifest ' + response.status);
            return response.json();
        })
        .then((manifest) => {
            if (!manifest || typeof manifest.version !== 'string' || !manifest.version) {
                throw new Error('manifest has no version');
            }
            return { name: versionedName(manifest.version), fromManifest: true };
        })
        .catch(() =>
            versionFromOwnCache().then((version) => {
                if (version) return { name: versionedName(version), fromManifest: false };
                return discoverExistingCache().then((name) => ({ name, fromManifest: false }));
            })
        );
}

function currentCacheName() {
    if (!cacheNamePromise) {
        cacheNamePromise = resolveCacheName();
    }
    return cacheNamePromise;
}

function forceRefreshCacheName() {
    if (refreshPromise) return refreshPromise;
    const run = () => {
        const next = resolveCacheName();
        cacheNamePromise = next;
        return next;
    };
    const nextRefresh = (cacheNamePromise ? cacheNamePromise.then(run, run) : run()).finally(() => {
        if (refreshPromise === nextRefresh) refreshPromise = null;
    });
    refreshPromise = nextRefresh;
    return nextRefresh;
}

function withCache() {
    return currentCacheName().then((resolved) => caches.open(resolved.name));
}

const CORE_ASSETS = [
    './',
    './index.html',
    './offline.html',
    './manifest.json',
    './style.css',
    './theme.css',
    './seclusa-base.css',
    './mono.css',
    './theme-game.js',
    './stand.css',
    './stand.js',
    './stand-help.js',
    './js/main.js',
    './js/game.js',
    './js/board.js',
    './js/pieces.js',
    './js/render.js',
    './js/audio.js',
    './js/input.js',
    './js/storage.js',
    './js/constants.js',
    './js/theme.js',
];

const EXTRA_ASSETS = [
    './LICENSE.txt',
    './icon.svg',
    './icon-192.png',
    './icon-512.png',
    './icon-maskable-192.png',
    './icon-maskable-512.png',
    './assets/fonts/dm-sans-latin-400-normal.woff2',
    './assets/fonts/dm-sans-latin-600-normal.woff2',
    './assets/fonts/dm-sans-latin-700-normal.woff2',
];

const ASSETS = CORE_ASSETS.concat(EXTRA_ASSETS);

function toCacheKey(request) {
    try {
        const url = new URL(request.url);
        if (url.origin !== self.location.origin) return null;
        url.search = '';
        url.hash = '';
        return new Request(url.toString());
    } catch {
        return null;
    }
}

function assetRel(requestUrl) {
    try {
        const url = new URL(requestUrl);
        if (url.origin !== self.location.origin) return null;
        const base = new URL('./', self.location.href);
        if (!url.pathname.startsWith(base.pathname)) return null;
        const rel = url.pathname.slice(base.pathname.length);
        if (rel === '' || rel === '/') return './';
        return './' + rel;
    } catch {
        return null;
    }
}

function isRealDocument(response) {
    return !!response && response.status >= 200 && response.status < 300 &&
        (response.type === 'basic' || response.type === 'default');
}

function precacheAssets(cacheName) {
    return caches.open(cacheName).then((cache) => {
        const core = Promise.all(CORE_ASSETS.map((url) =>
            fetch(url, { cache: 'no-store' }).then((res) => {
                if (!isRealDocument(res)) throw new Error('precache failed: ' + url);
                return cache.put(url, res);
            })
        ));
        const extra = Promise.allSettled(EXTRA_ASSETS.map((url) =>
            fetch(url, { cache: 'no-store' })
                .then((res) => (isRealDocument(res) ? cache.put(url, res) : null))
                .catch(() => null)
        ));
        return Promise.all([core, extra]).then(() => cache);
    });
}

function retireStaleCaches() {
    return forceRefreshCacheName().then((resolved) => {
        if (!resolved.fromManifest) return null;
        return caches.keys().then((keys) => {
            const stale = keys.filter((key) => key.startsWith(CACHE_PREFIX) && key !== resolved.name);
            return caches.open(resolved.name)
                .then((cache) => cache.match('./manifest.json'))
                .then((hasManifest) => (hasManifest ? null : precacheAssets(resolved.name)))
                .then(() => Promise.all(stale.map((key) => caches.delete(key))));
        });
    }).catch(() => null);
}

function serveFromCache(request) {
    return withCache()
        .then((cache) => cache.match(request).then((cached) =>
            cached || cache.match('./index.html').then((c) => c || cache.match('./offline.html'))
        ))
        .catch(() =>
            new Response('Offline', {
                status: 503,
                statusText: 'Service Unavailable',
                headers: { 'Content-Type': 'text/plain' }
            })
        );
}

self.addEventListener('install', (e) => {
    e.waitUntil(
        currentCacheName()
            .then((resolved) => precacheAssets(resolved.name))
            .then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', (e) => {
    e.waitUntil(
        retireStaleCaches().catch(() => {}).then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', (e) => {
    if (e.request.method !== 'GET') return;

    let url;
    try {
        url = new URL(e.request.url);
    } catch {
        return;
    }
    if (url.origin !== self.location.origin) return;

    const cacheKey = toCacheKey(e.request);
    const rel = assetRel(e.request.url);
    const allowed = rel != null && ASSETS.indexOf(rel) !== -1;

    if (e.request.mode === 'navigate') {
        e.respondWith(
            fetch(e.request.url, { cache: 'no-store' })
                .then((res) => {
                    if (!isRealDocument(res)) return serveFromCache(e.request);
                    const indexCopy = rel === './' || rel === './index.html' ? res.clone() : null;
                    const rootCopy = rel === './' || rel === './index.html' ? res.clone() : null;
                    return retireStaleCaches()
                        .catch(() => {})
                        .then(() => {
                            if (indexCopy && rootCopy) {
                                e.waitUntil(withCache().then((cache) => Promise.all([
                                    cache.put('./index.html', indexCopy),
                                    cache.put('./', rootCopy)
                                ])).catch(() => {}));
                            }
                            return res;
                        });
                })
                .catch(() => serveFromCache(e.request))
        );
        return;
    }

    if (!allowed) return;

    const isLocal =
        self.location.hostname === 'localhost' ||
        self.location.hostname === '127.0.0.1' ||
        self.location.hostname === '[::1]';

    e.respondWith(
        withCache()
            .then((cache) => cache.match(cacheKey || e.request))
            .catch(() => null)
            .then((cached) => {
                if (cached && !isLocal) return cached;
                const reqFetch = isLocal
                    ? fetch(e.request.url, { cache: 'no-store' })
                    : fetch(e.request);
                return reqFetch
                    .then((response) => {
                        if (!isRealDocument(response)) return cached || response;
                        if (cacheKey) {
                            const clone = response.clone();
                            e.waitUntil(withCache().then((c) => c.put(cacheKey, clone)).catch(() => {}));
                        }
                        return response;
                    })
                    .catch(() => cached || new Response('', {
                        status: 503,
                        statusText: 'Service Unavailable'
                    }));
            })
    );
});
