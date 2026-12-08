/*
 * Seclusa Blocks — service worker.
 *
 * Scoped strictly to `self.registration.scope` and cache prefix `blockfall-`
 * for shared-origin isolation across Seclusa PWAs. Cache version is read from
 * ./manifest.json so manifest-only version bumps precache every CORE_ASSET
 * into the new cache before retiring older `blockfall-*` caches.
 */

const CACHE_PREFIX = 'blockfall-';
const FALLBACK_CACHE_NAME = 'blockfall-cache';
const MANIFEST_TIMEOUT_MS = 5000;

function scopeUrl() {
    const raw = (self.registration && self.registration.scope) || self.location.href;
    const base = new URL('./', raw);
    return base;
}

const MANIFEST_URL = new URL('./manifest.json', scopeUrl());

let cacheNamePromise = null;
let refreshPromise = null;

function versionedName(version) {
    return CACHE_PREFIX + 'v' + version;
}

function compareCacheVersions(a, b) {
    const parse = (name) => name.replace(/^blockfall-v/, '').split('.').map((n) => parseInt(n, 10) || 0);
    const pa = parse(a);
    const pb = parse(b);
    const len = Math.max(pa.length, pb.length);
    for (let i = 0; i < len; i++) {
        const diff = (pa[i] || 0) - (pb[i] || 0);
        if (diff !== 0) return diff;
    }
    return a.localeCompare(b);
}

function discoverExistingCache() {
    return caches.keys().then((keys) => {
        const ours = keys.filter((key) => key.startsWith(CACHE_PREFIX));
        const versioned = ours.filter((key) => /^blockfall-v/.test(key)).sort(compareCacheVersions);
        const pool = versioned.length ? versioned : ours.sort();
        return pool[pool.length - 1] || FALLBACK_CACHE_NAME;
    }).catch(() => FALLBACK_CACHE_NAME);
}

function versionFromOwnCache() {
    return discoverExistingCache().then((key) => {
        if (key === FALLBACK_CACHE_NAME) return null;
        return caches.open(key)
            .then((cache) => cache.match(MANIFEST_URL.pathname))
            .then((hit) => {
                if (!hit) return null;
                return hit.json().then((manifest) =>
                    manifest && typeof manifest.version === 'string' && manifest.version
                        ? manifest.version
                        : null
                ).catch(() => null);
            })
            .catch(() => null);
    }).catch(() => null);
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
];

const ASSETS = CORE_ASSETS.concat(EXTRA_ASSETS);

function isInScope(url) {
    const base = scopeUrl();
    if (url.origin !== base.origin) return false;
    return url.pathname.startsWith(base.pathname)
        || (url.pathname + '/') === base.pathname;
}

function toCacheKey(request) {
    try {
        const url = new URL(request.url);
        if (!isInScope(url)) return null;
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
        if (!isInScope(url)) return null;
        const basePath = scopeUrl().pathname;
        if ((url.pathname + '/') === basePath || url.pathname === basePath) return './';
        const rel = url.pathname.slice(basePath.length);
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

function isServerOrProxyFailure(response) {
    return !response || response.status >= 500 ||
        (response.type !== 'basic' && response.type !== 'default');
}

function hasAllCoreAssets(cache) {
    return Promise.all(CORE_ASSETS.map((url) => cache.match(url)))
        .then((hits) => hits.every(Boolean));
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
                .then((cache) => hasAllCoreAssets(cache))
                .then((complete) => (complete ? null : precacheAssets(resolved.name)))
                .then(() => Promise.all(stale.map((key) => caches.delete(key))));
        });
    }).catch(() => null);
}

function serveFromCache(request, rel, cacheKey) {
    const offlineResponse = () => new Response('Offline', {
        status: 503,
        statusText: 'Service Unavailable',
        headers: { 'Content-Type': 'text/plain' }
    });

    if (rel === './' || rel === './index.html') {
        return withCache()
            .then((cache) => cache.match('./index.html')
                .then((c) => c || cache.match('./'))
                .then((c) => c || cache.match('./offline.html'))
                .then((c) => c || offlineResponse()))
            .catch(offlineResponse);
    }

    return withCache()
        .then((cache) => cache.match(cacheKey || request).then((cached) => {
            if (cached) return cached;
            if (rel && rel.slice(2).indexOf('/') !== -1) {
                return Response.redirect(new URL('./offline.html', scopeUrl()).href, 302);
            }
            return cache.match('./offline.html').then((off) => off || offlineResponse());
        }))
        .catch(offlineResponse);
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
    if (!isInScope(url)) return;

    const cacheKey = toCacheKey(e.request);
    const rel = assetRel(e.request.url);
    const allowed = rel != null && ASSETS.indexOf(rel) !== -1;

    if (e.request.mode === 'navigate') {
        e.respondWith(
            fetch(e.request.url, { cache: 'no-store' })
                .then((res) => {
                    if (isServerOrProxyFailure(res)) return serveFromCache(e.request, rel, cacheKey);
                    const isEntry = rel === './' || rel === './index.html';
                    const indexCopy = isEntry && isRealDocument(res) ? res.clone() : null;
                    const rootCopy = isEntry && isRealDocument(res) ? res.clone() : null;
                    e.waitUntil(
                        retireStaleCaches()
                            .catch(() => {})
                            .then(() => {
                                if (!indexCopy || !rootCopy) return null;
                                return withCache().then((cache) => Promise.all([
                                    cache.put('./index.html', indexCopy),
                                    cache.put('./', rootCopy)
                                ]));
                            })
                            .catch(() => {})
                    );
                    return res;
                })
                .catch(() => serveFromCache(e.request, rel, cacheKey))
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
