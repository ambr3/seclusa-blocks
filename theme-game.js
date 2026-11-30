/*
 * Seclusa Blocks — theme bootstrap.
 *
 * Sets data-palette / data-theme on <html> before first paint, syncs
 * <meta name="theme-color">, and keeps the page in step with storage writes
 * and OS colour-scheme changes.
 */

(function () {
    "use strict";

    var PREF_PREFIX = "ssc.";
    var KEY_THEME_COLOR = PREF_PREFIX + "pref_key_theme_color";
    var KEY_NIGHT_MODE = PREF_PREFIX + "pref_key_night_mode";

    var DEFAULT_THEME_COLOR = "navy";
    var DEFAULT_NIGHT_MODE = "system";
    var PALETTES = [
        "orange", "green", "blue", "purple",
        "rose", "teal", "amber", "slate",
        "navy", "indigo", "lime", "crimson"
    ];
    var NIGHT_MODES = ["system", "light", "dark"];

    var root = document.documentElement;
    var listeners = [];
    var systemQuery = null;
    var bound = false;

    function readPref(key, fallback) {
        try {
            var value = window.localStorage.getItem(key);
            return value === null ? fallback : value;
        } catch (err) {
            return fallback;
        }
    }

    function currentPalette() {
        return readPref(KEY_THEME_COLOR, DEFAULT_THEME_COLOR);
    }

    function currentNightMode() {
        return readPref(KEY_NIGHT_MODE, DEFAULT_NIGHT_MODE);
    }

    function prefersDark() {
        try {
            return !!(window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches);
        } catch (err) {
            return false;
        }
    }

    function resolveIsDark(nightMode) {
        if (nightMode === "dark") return true;
        if (nightMode === "light") return false;
        return prefersDark();
    }

    function syncThemeColorMeta(dark) {
        var metas = document.querySelectorAll('meta[name="theme-color"]');
        if (!metas.length) return;
        var anchor = "";
        try {
            anchor = window.getComputedStyle(root)
                .getPropertyValue("--theme-game-select-background").trim();
        } catch (err) {
            anchor = "";
        }
        var color = anchor || (dark ? "#0a0a0a" : "#ffffff");
        for (var i = 0; i < metas.length; i++) {
            metas[i].setAttribute("content", color);
        }
    }

    function applyTheme(palette, nightMode) {
        if (PALETTES.indexOf(palette) < 0) palette = DEFAULT_THEME_COLOR;
        if (NIGHT_MODES.indexOf(nightMode) < 0) nightMode = DEFAULT_NIGHT_MODE;

        var dark = resolveIsDark(nightMode);
        var theme = dark ? "dark" : "light";

        if (root.getAttribute("data-palette") !== palette) {
            root.setAttribute("data-palette", palette);
        }
        if (root.getAttribute("data-theme") !== theme) {
            root.setAttribute("data-theme", theme);
        }

        syncThemeColorMeta(dark);
        notify(palette, nightMode);
    }

    function apply() {
        applyTheme(currentPalette(), currentNightMode());
    }

    function notify(palette, nightMode) {
        for (var i = 0; i < listeners.length; i++) {
            try {
                listeners[i](palette, nightMode);
            } catch (err) {
                if (window.console && console.error) console.error(err);
            }
        }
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
            if (event.key === null) {
                apply();
                return;
            }
            if (event.key === KEY_THEME_COLOR || event.key === KEY_NIGHT_MODE) {
                apply();
            }
        });

        try {
            if (window.matchMedia) {
                systemQuery = window.matchMedia("(prefers-color-scheme: dark)");
                var listener = function () {
                    if (currentNightMode() === "system") {
                        applyTheme(currentPalette(), "system");
                    }
                };
                if (systemQuery.addEventListener) systemQuery.addEventListener("change", listener);
                else if (systemQuery.addListener) systemQuery.addListener(listener);
            }
        } catch (err) {
            /* ignore unsupported matchMedia */
        }

        var settle = function () {
            if (currentNightMode() === "system") {
                var wanted = prefersDark() ? "dark" : "light";
                if (root.getAttribute("data-theme") !== wanted) {
                    applyTheme(currentPalette(), "system");
                    return;
                }
            }
            syncThemeColorMeta(root.getAttribute("data-theme") === "dark");
        };
        if (document.readyState === "complete") {
            settle();
        } else {
            window.addEventListener("load", settle, { once: true });
        }
    }

    window.SeclusaGameTheme = {
        apply: apply,
        applyTheme: applyTheme,
        onChange: onChange,
        readPref: readPref,
        currentPalette: currentPalette,
        currentNightMode: currentNightMode,
        resolveIsDark: resolveIsDark,
        PALETTES: PALETTES.slice(),
        NIGHT_MODES: NIGHT_MODES.slice(),
        PREF_KEY_THEME_COLOR: KEY_THEME_COLOR,
        PREF_KEY_NIGHT_MODE: KEY_NIGHT_MODE,
    };

    bind();
    apply();
})();
