/*
 * Menu for a standalone Seclusa game.
 *
 * Theme, Sound, How to play, About, Data, and Fullscreen live here.
 * Copy text comes from stand-help.js (window.STAND_COPY). Preferences stay
 * on the shared ssc./blockfall- keys, and a storage event is dispatched in
 * this document so listeners hear same-document writes too.
 */
(function () {
    "use strict";

    var copy = window.STAND_COPY || {};
    var KEY_SOUND = "ssc.pref_key_sound_enabled";
    var KEY_NIGHT = "ssc.pref_key_night_mode";
    var KEY_PALETTE = "ssc.pref_key_theme_color";
    var NIGHTS = ["system", "light", "dark"];
    var APP_KEYS = [
        "blockfall-difficulty",
        "blockfall-hand",
        "blockfall-best-score",
        "blockfall-game-state",
        "blockfall-music-muted",
        "blockfall-sfx-muted",
        KEY_SOUND,
        KEY_NIGHT,
        KEY_PALETTE
    ];

    function read(key, fallback) {
        try {
            var value = localStorage.getItem(key);
            return value === null ? fallback : value;
        } catch (err) {
            return fallback;
        }
    }

    function write(key, value) {
        try {
            localStorage.setItem(key, value);
        } catch (err) {
            return;
        }
        try {
            window.dispatchEvent(new StorageEvent("storage", {
                key: key,
                newValue: value,
                storageArea: localStorage
            }));
        } catch (err) {
            /* older browsers */
        }
        if ((key === KEY_NIGHT || key === KEY_PALETTE)
            && window.SeclusaGameTheme && typeof window.SeclusaGameTheme.apply === "function") {
            window.SeclusaGameTheme.apply();
        }
    }

    function soundSpecs() {
        if (copy.sounds && copy.sounds.length) return copy.sounds;
        return [{ label: "All sound", key: KEY_SOUND }];
    }

    function soundIsOn(spec) {
        var raw = read(spec.key, null);
        if (spec.on) {
            if (raw === null) return spec.defaultOn !== false;
            return raw === spec.on;
        }
        return read(spec.key, "true") !== "false";
    }

    function soundStored(spec, turnOn) {
        if (spec.on) return turnOn ? spec.on : (spec.off || "true");
        return turnOn ? "true" : "false";
    }

    function clearAppData() {
        try {
            window.dispatchEvent(new Event("blocks-clear-data"));
        } catch (err) {
            /* ignore */
        }
        var keys = APP_KEYS.slice();
        soundSpecs().forEach(function (spec) {
            if (spec.key && keys.indexOf(spec.key) < 0) keys.push(spec.key);
        });
        keys.forEach(function (key) {
            try {
                localStorage.removeItem(key);
            } catch (err) {
                /* private mode */
            }
        });
        window.location.reload();
    }

    function el(tag, className, text) {
        var node = document.createElement(tag);
        if (className) node.className = className;
        if (text) node.textContent = text;
        return node;
    }

    function choice(label, pressed, onClick) {
        var button = el("button", null, label);
        button.type = "button";
        button.setAttribute("aria-pressed", pressed ? "true" : "false");
        button.addEventListener("click", onClick);
        return button;
    }

    var sheet = null;
    var scrim = null;
    var triggerBtn = null;

    function close() {
        var wasOpen = !!sheet;
        if (sheet) sheet.remove();
        if (scrim) scrim.remove();
        sheet = null;
        scrim = null;
        if (wasOpen && triggerBtn && typeof triggerBtn.focus === "function") {
            triggerBtn.focus();
        }
    }

    function open() {
        if (sheet) {
            close();
            return;
        }
        try {
            window.dispatchEvent(new Event("blocks-menu-open"));
        } catch (err) {
            /* ignore */
        }

        scrim = el("div", "stand-scrim");
        scrim.addEventListener("click", close);
        sheet = el("div", "stand-sheet");
        sheet.setAttribute("role", "dialog");
        sheet.setAttribute("aria-modal", "true");
        sheet.setAttribute("aria-label", "App settings");

        var closeBtn = el("button", "stand-close", "Close");
        closeBtn.type = "button";
        closeBtn.addEventListener("click", close);
        sheet.appendChild(closeBtn);

        sheet.appendChild(el("h2", null, "Sounds"));
        var soundRow = el("div", "stand-row");
        soundSpecs().forEach(function (spec) {
            var btn = choice("", false, function () {
                var next = !soundIsOn(spec);
                write(spec.key, soundStored(spec, next));
                btn.textContent = spec.label + (next ? " on" : " off");
                btn.setAttribute("aria-pressed", next ? "true" : "false");
            });
            var initial = soundIsOn(spec);
            btn.textContent = spec.label + (initial ? " on" : " off");
            btn.setAttribute("aria-pressed", initial ? "true" : "false");
            soundRow.appendChild(btn);
        });
        sheet.appendChild(soundRow);

        sheet.appendChild(el("h2", null, "Theme"));
        var nightRow = el("div", "stand-row");
        var nightButtons = [];
        var syncNightButtons = function (activeMode) {
            nightButtons.forEach(function (entry) {
                entry.btn.setAttribute("aria-pressed", entry.mode === activeMode ? "true" : "false");
            });
        };
        NIGHTS.forEach(function (mode) {
            var label = mode.charAt(0).toUpperCase() + mode.slice(1);
            var btn = choice(label, false, function () {
                write(KEY_NIGHT, mode);
                syncNightButtons(mode);
            });
            nightButtons.push({ mode: mode, btn: btn });
            nightRow.appendChild(btn);
        });
        syncNightButtons(read(KEY_NIGHT, "system"));
        sheet.appendChild(nightRow);

        sheet.appendChild(el("h2", null, "How to play"));
        (copy.rules || []).forEach(function (line) {
            sheet.appendChild(el("p", null, line));
        });

        sheet.appendChild(el("h2", null, "About"));
        (copy.about || []).forEach(function (line) {
            sheet.appendChild(el("p", null, line));
        });

        sheet.appendChild(el("h2", null, "Data"));
        var dataRow = el("div", "stand-row");
        dataRow.appendChild(choice("Clear local data", false, function () {
            if (!window.confirm("Clear scores and settings stored in this browser?")) return;
            clearAppData();
        }));
        sheet.appendChild(dataRow);

        sheet.appendChild(el("h2", null, "Fullscreen"));
        var full = el("div", "stand-row");
        var fullOn = !!(document.fullscreenElement || document.webkitFullscreenElement);
        full.appendChild(choice(fullOn ? "Fullscreen on" : "Fullscreen off", fullOn, function () {
            var node = document.documentElement;
            var active = document.fullscreenElement || document.webkitFullscreenElement;
            var done = active
                ? (document.exitFullscreen || document.webkitExitFullscreen)
                : (node.requestFullscreen || node.webkitRequestFullscreen);
            if (done) {
                Promise.resolve(done.call(active ? document : node)).catch(function () {});
            }
            close();
        }));
        sheet.appendChild(full);

        document.body.appendChild(scrim);
        document.body.appendChild(sheet);
        closeBtn.focus();
    }

    function boot() {
        triggerBtn = el("button", "stand-more", "App settings");
        triggerBtn.type = "button";
        triggerBtn.setAttribute("aria-label", "App settings");
        if (copy.corner) triggerBtn.setAttribute("data-corner", copy.corner);
        triggerBtn.addEventListener("click", open);
        document.body.appendChild(triggerBtn);
        document.addEventListener("keydown", function (event) {
            if (event.key === "Escape") close();
        });
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", boot);
    } else {
        boot();
    }
})();
