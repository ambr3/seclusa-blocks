/*
 * Settings modal for Seclusa Blocks.
 *
 * Binds to #settingsBtn inside the top bar (falls back to creating a trigger
 * only if absent). Manages Theme, Sound, Handedness, Fullscreen, How to play,
 * About, and Clear local data using DOM APIs only (Trusted Types safe).
 */
(function () {
    "use strict";

    var copy = window.STAND_COPY || {};
    var SVG_NS = "http://www.w3.org/2000/svg";
    var KEY_SOUND = "blockfall-sound-enabled";
    var LEGACY_KEY_SOUND = "ssc.pref_key_sound_enabled";
    var KEY_NIGHT = "ssc.pref_key_night_mode";
    var KEY_HAND = "blockfall-hand";
    var NIGHTS = ["system", "light", "dark"];
    /* Only app-owned keys — never delete shared ssc.pref_key_* keys used by sibling Seclusa apps. */
    var APP_KEYS = [
        "blockfall-difficulty",
        KEY_HAND,
        "blockfall-best-score",
        "blockfall-game-state",
        "blockfall-music-muted",
        "blockfall-sfx-muted",
        KEY_SOUND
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
        if (key === KEY_NIGHT
            && window.SeclusaGameTheme && typeof window.SeclusaGameTheme.apply === "function") {
            window.SeclusaGameTheme.apply();
        }
        if (key === KEY_HAND) {
            try {
                window.dispatchEvent(new CustomEvent("blocks-hand", { detail: value }));
            } catch (err) {
                /* ignore */
            }
        }
    }

    function soundSpecs() {
        if (copy.sounds && copy.sounds.length) return copy.sounds;
        return [{ label: "All sound", key: KEY_SOUND, legacyKey: LEGACY_KEY_SOUND }];
    }

    function soundIsOn(spec) {
        var raw = read(spec.key, null);
        if (raw === null && spec.legacyKey) {
            var legacy = read(spec.legacyKey, null);
            if (legacy !== null) raw = legacy;
        }
        if (spec.on) {
            if (raw === null) return spec.defaultOn !== false;
            return raw === spec.on;
        }
        return raw !== "false";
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
            if (spec.key && spec.key.indexOf("ssc.") !== 0 && keys.indexOf(spec.key) < 0) {
                keys.push(spec.key);
            }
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
        if (text !== undefined && text !== null) node.textContent = text;
        return node;
    }

    function closeIcon() {
        var svg = document.createElementNS(SVG_NS, "svg");
        svg.setAttribute("viewBox", "0 0 24 24");
        svg.setAttribute("aria-hidden", "true");
        svg.setAttribute("class", "stand-close-ico");
        var path = document.createElementNS(SVG_NS, "path");
        path.setAttribute("d", "M6 6l12 12M18 6L6 18");
        svg.appendChild(path);
        return svg;
    }

    function choice(label, pressed, onClick, extraClass) {
        var button = el("button", extraClass || "stand-pill", label);
        button.type = "button";
        button.setAttribute("aria-pressed", pressed ? "true" : "false");
        button.addEventListener("click", onClick);
        return button;
    }

    function section(titleText) {
        var sec = el("section", "stand-section");
        sec.appendChild(el("h3", "stand-section-title", titleText));
        return sec;
    }

    var sheet = null;
    var scrim = null;
    var triggerBtn = null;

    function focusables(root) {
        return Array.prototype.slice.call(
            root.querySelectorAll('button:not([disabled]), a[href], input:not([disabled]), [tabindex]:not([tabindex="-1"])')
        );
    }

    function onKeydown(event) {
        if (!sheet) return;
        if (event.key === "Escape") {
            event.preventDefault();
            close();
            return;
        }
        if (event.key === "Tab") {
            var list = focusables(sheet);
            if (!list.length) return;
            var first = list[0];
            var last = list[list.length - 1];
            if (event.shiftKey && document.activeElement === first) {
                event.preventDefault();
                last.focus();
            } else if (!event.shiftKey && document.activeElement === last) {
                event.preventDefault();
                first.focus();
            }
        }
    }

    function close() {
        var wasOpen = !!sheet;
        if (sheet) sheet.remove();
        if (scrim) scrim.remove();
        sheet = null;
        scrim = null;
        if (triggerBtn) triggerBtn.setAttribute("aria-expanded", "false");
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
        sheet.setAttribute("aria-labelledby", "standSheetTitle");

        var head = el("div", "stand-head");
        var titleWrap = el("div", "stand-title-wrap");
        titleWrap.appendChild(el("span", "stand-kicker", "Seclusa Blocks"));
        var heading = el("h2", "stand-title", "Settings");
        heading.id = "standSheetTitle";
        titleWrap.appendChild(heading);

        var closeBtn = el("button", "stand-close");
        closeBtn.type = "button";
        closeBtn.setAttribute("aria-label", "Close settings");
        closeBtn.appendChild(closeIcon());
        closeBtn.addEventListener("click", close);

        head.appendChild(titleWrap);
        head.appendChild(closeBtn);
        sheet.appendChild(head);

        var body = el("div", "stand-body");

        /* Theme mode */
        var themeSec = section("Appearance");
        var nightSeg = el("div", "stand-seg");
        nightSeg.setAttribute("role", "group");
        nightSeg.setAttribute("aria-label", "Theme mode");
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
            }, "stand-seg-btn");
            nightButtons.push({ mode: mode, btn: btn });
            nightSeg.appendChild(btn);
        });
        syncNightButtons(read(KEY_NIGHT, "system"));
        themeSec.appendChild(nightSeg);
        body.appendChild(themeSec);

        /* Audio */
        var soundSec = section("Audio");
        var soundRow = el("div", "stand-row");
        soundSpecs().forEach(function (spec) {
            var btn = choice("", false, function () {
                var next = !soundIsOn(spec);
                write(spec.key, soundStored(spec, next));
                btn.textContent = spec.label + (next ? " · On" : " · Off");
                btn.setAttribute("aria-pressed", next ? "true" : "false");
            });
            var initial = soundIsOn(spec);
            btn.textContent = spec.label + (initial ? " · On" : " · Off");
            btn.setAttribute("aria-pressed", initial ? "true" : "false");
            soundRow.appendChild(btn);
        });
        soundSec.appendChild(soundRow);
        body.appendChild(soundSec);

        /* Controls & display */
        var ctrlSec = section("Controls & Display");
        var handSeg = el("div", "stand-seg");
        handSeg.setAttribute("role", "group");
        handSeg.setAttribute("aria-label", "Tablet thumb layout");
        var handMode = read(KEY_HAND, "right") === "left" ? "left" : "right";
        var handButtons = [];
        var syncHandButtons = function (activeHand) {
            handButtons.forEach(function (entry) {
                entry.btn.setAttribute("aria-pressed", entry.mode === activeHand ? "true" : "false");
            });
        };
        [["left", "Pad Left"], ["right", "Pad Right"]].forEach(function (pair) {
            var btn = choice(pair[1], false, function () {
                write(KEY_HAND, pair[0]);
                syncHandButtons(pair[0]);
            }, "stand-seg-btn");
            handButtons.push({ mode: pair[0], btn: btn });
            handSeg.appendChild(btn);
        });
        syncHandButtons(handMode);
        ctrlSec.appendChild(handSeg);

        var fullRow = el("div", "stand-row");
        var fullOn = !!(document.fullscreenElement || document.webkitFullscreenElement);
        fullRow.appendChild(choice(fullOn ? "Exit fullscreen" : "Enter fullscreen", fullOn, function () {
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
        ctrlSec.appendChild(fullRow);
        body.appendChild(ctrlSec);

        /* How to play */
        var rulesSec = section("How to play");
        if (copy.keys && copy.keys.length) {
            var keyGrid = el("div", "stand-keys");
            copy.keys.forEach(function (item) {
                var chip = el("div", "stand-key-chip");
                var caps = el("span", "stand-key-caps");
                (item.caps || []).forEach(function (cap) {
                    caps.appendChild(el("kbd", null, cap));
                });
                chip.appendChild(caps);
                chip.appendChild(el("span", "stand-key-action", item.action));
                keyGrid.appendChild(chip);
            });
            rulesSec.appendChild(keyGrid);
        }
        var ruleList = el("ul", "stand-rules");
        (copy.rules || []).forEach(function (line) {
            ruleList.appendChild(el("li", null, line));
        });
        rulesSec.appendChild(ruleList);
        body.appendChild(rulesSec);

        /* About & Data */
        var aboutSec = section("About & Data");
        (copy.about || []).forEach(function (line) {
            aboutSec.appendChild(el("p", "stand-copy", line));
        });
        var dataRow = el("div", "stand-row");
        dataRow.appendChild(choice("Clear local data", false, function () {
            if (!window.confirm("Clear scores and settings stored in this browser?")) return;
            clearAppData();
        }, "stand-pill stand-pill-danger"));
        aboutSec.appendChild(dataRow);
        body.appendChild(aboutSec);

        sheet.appendChild(body);
        document.body.appendChild(scrim);
        document.body.appendChild(sheet);
        if (triggerBtn) triggerBtn.setAttribute("aria-expanded", "true");
        closeBtn.focus();
    }

    function boot() {
        triggerBtn = document.getElementById("settingsBtn");
        if (!triggerBtn) return;
        triggerBtn.setAttribute("aria-expanded", "false");
        triggerBtn.addEventListener("click", open);
        document.addEventListener("keydown", onKeydown);
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", boot);
    } else {
        boot();
    }
})();
