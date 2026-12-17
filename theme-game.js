/*
 * Seclusa Blocks — look bootstrap.
 *
 * Sets data-look (orange | white) on <html> before first paint from the
 * app-scoped key `blockfall-look`, syncs <meta name="theme-color">, and keeps
 * the page in step with storage writes. Shared ssc.pref_key_* keys are never
 * read or written here.
 */

(function () {
    "use strict";

    var KEY_LOOK = "blockfall-look";
    var DEFAULT_LOOK = "orange";
    var LOOKS = ["orange", "white"];
    var BAR_COLOURS = { orange: "#d4560b", white: "#dccaa7" };

    var root = document.documentElement;
    var listeners = [];
    var bound = false;

    function readLook() {
        try {
            var value = window.localStorage.getItem(KEY_LOOK);
            return LOOKS.indexOf(value) >= 0 ? value : DEFAULT_LOOK;
        } catch (err) {
            return DEFAULT_LOOK;
        }
    }

    function syncThemeColorMeta(look) {
        var metas = document.querySelectorAll('meta[name="theme-color"]');
        for (var i = 0; i < metas.length; i++) {
            metas[i].setAttribute("content", BAR_COLOURS[look]);
        }
    }

    function notify(look) {
        for (var i = 0; i < listeners.length; i++) {
            try {
                listeners[i](look);
            } catch (err) {
                if (window.console && console.error) console.error(err);
            }
        }
    }

    function apply() {
        var look = readLook();
        if (root.getAttribute("data-theme") !== "light") root.setAttribute("data-theme", "light");
        if (root.getAttribute("data-look") !== look) root.setAttribute("data-look", look);
        syncThemeColorMeta(look);
        notify(look);
    }

    function onChange(callback) {
        if (typeof callback !== "function") return function () {};
        listeners.push(callback);
        return function off() {
            var i = listeners.indexOf(callback);
            if (i >= 0) listeners.splice(i, 1);
        };
    }

    function bind() {
        if (bound) return;
        bound = true;
        window.addEventListener("storage", function (event) {
            if (event.key === null || event.key === KEY_LOOK) apply();
        });
        if (document.readyState !== "complete") {
            window.addEventListener("load", function () {
                syncThemeColorMeta(readLook());
            }, { once: true });
        }
    }

    window.SeclusaGameTheme = {
        apply: apply,
        onChange: onChange,
        currentLook: readLook,
        LOOKS: LOOKS.slice(),
        KEY_LOOK: KEY_LOOK
    };

    bind();
    apply();
})();
