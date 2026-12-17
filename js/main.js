import { boot } from './game.js';

function sameWorker(scriptURL) {
    try {
        const got = new URL(scriptURL);
        const own = new URL('./sw.js', window.location.href);
        return got.origin === own.origin && got.pathname === own.pathname;
    } catch (_) {
        return false;
    }
}

let swPolicy = null;

function trustedSwUrl() {
    if (window.trustedTypes && typeof window.trustedTypes.createPolicy === 'function') {
        try {
            if (!swPolicy) {
                swPolicy = window.trustedTypes.createPolicy('seclusa-sw', {
                    createScriptURL: (url) => (url === './sw.js' ? url : '')
                });
            }
            return swPolicy.createScriptURL('./sw.js');
        } catch (_) {
            /* fall through */
        }
    }
    return './sw.js';
}

/** Start-up screen: stays at least ~1.8s from page start so the animation can play. */
function hideBoot() {
    const el = document.getElementById('boot');
    if (!el) return;
    let reduce = false;
    try {
        reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch (_) { /* ignore */ }
    const remove = () => { if (el.parentNode) el.parentNode.removeChild(el); };
    if (reduce) { remove(); return; }
    const wait = Math.max(0, 1800 - (window.performance && performance.now ? performance.now() : 0));
    window.setTimeout(() => {
        el.classList.add('leaving');
        window.setTimeout(remove, 520);
    }, wait);
}

boot();
hideBoot();

if ('serviceWorker' in navigator) {
    const ctrl = navigator.serviceWorker.controller;
    const hadOwnController = !!(ctrl && sameWorker(ctrl.scriptURL));
    if (hadOwnController) {
        let refreshing = false;
        navigator.serviceWorker.addEventListener('controllerchange', () => {
            if (refreshing) return;
            refreshing = true;
            window.location.reload();
        });
    }
    window.addEventListener('load', () => {
        navigator.serviceWorker.register(trustedSwUrl()).then((reg) => {
            if (reg) reg.update().catch(() => {});
        }).catch(() => {});
    });
}
