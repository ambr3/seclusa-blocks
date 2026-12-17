# Changelog

All notable changes to **Seclusa Blocks**.

## 0.2.1

### Fixed
- Orange look: lightened the drop shadow around the sheet so the ember frame matches Seclusa Word Puzzle's orange.

## 0.2.0

### Changed
- New sand and ember look shared with Seclusa Word Puzzle: ember ground with a ruled sand sheet, raised 3D cards, buttons and thumb pads, glossy brand mark, and a short animated start-up splash (`skin.css`).
- Replaced Light / Dark / System with two looks, **Orange** and **White**, chosen in Settings and stored as `blockfall-look` (default Orange). Shared `ssc.pref_key_*` theme keys are no longer read or written.
- Retuned the playfield canvas colours to sand and set `theme_color` / `background_color` to ember `#d4560b`.
- Nudged the tablet Rotate and arrow pads up.

### Removed
- Dark theme CSS and `mono.css`.

## 0.1.7

### Fixed
- Scoped master sound preference to `blockfall-sound-enabled` (with non-destructive migration from legacy `ssc.pref_key_sound_enabled`) and restricted **Clear local data** to `blockfall-*` keys so shared `ssc.pref_key_*` theme settings across Seclusa apps stay intact.
- Clicking topbar Music or Effects while **All sound** is muted now re-enables sound cleanly, and fixed inverted Effects tooltip copy.
- Hardened `sw.js`: enforced `self.registration.scope`, verified all `CORE_ASSETS` before retiring older caches, moved cache retirement off the blocking online navigation path, passed genuine online `404` responses through, and redirected uncached offline sub-paths cleanly to `./offline.html`.
- Matched `manifest.json` `theme_color` / `background_color` to `#0a0a0a`, tightened `offline.html` CSP (`manifest-src 'none'; worker-src 'none'`), and cached the `seclusa-sw` Trusted Types policy.
- Scoped short-landscape compact styles away from wide desktop windows (`1280×540`), aligned short-viewport overlays flush between topbar and footer, and enlarged touch targets on mobile/tablet controls.

### Changed
- Switched typography to system sans fonts with `font-src 'none'` CSP and replaced the 29.5 KB base64-PNG `icon.svg` with a pure-vector SVG.

### Removed
- Dead JS/CSS/HTML hooks, unused bundled DM Sans font files, and local dev/test harnesses (`scripts/`, `test/`, `test.sh`).

## 0.1.6

### Changed
- Redesigned playfield and Next preview tiles as crisp square outer outlines with solid circular pucks and geometric color-blind glyphs inside (matching ghost preview geometry).
- Rebuilt touch controls for tablet/iPad landscape ergonomics: large, generously spaced thumb pads lifted into the natural lower-bezel thumb arc, with an isolated **Drop** pad on the left thumb and **Rotate**, **← / →**, and **Soft drop** stacked on the right thumb (`Pad Left` / `Pad Right` swaps sides).
- Removed on-screen touch buttons in portrait and phone modes so the playfield uses full height, and upgraded board swipe gestures with cell-scaled horizontal drag, tap/swipe-up rotate, continuous soft-drop drag, and fast flick-down hard drop.

## 0.1.5

### Changed
- Redesigned the app shell, HUD, overlays, and touch controls in a Modern Arcade cabinet layout over the Seclusa orange-lines background in both Dark and Light themes.
- Replaced the floating top-right settings pill with an integrated SVG topbar, in-flow footer, and centered **App settings** dialog (Theme segmented control, audio toggles, Left/Right pad toggle, fullscreen, How to play, and Clear local data).
- Upgraded the playfield and Next preview to `devicePixelRatio`-scaled rendering with flat matte technical square tiles, bolder color-blind geometric glyphs, drop-column guide beam, hard-drop trail, lock-delay rim pulse, and animated clear sweeps/sparks.
- Improved responsive desktop 3-column rails, mobile portrait HUD, and touch landscape playfield height, plus reliable `.is-pressed` hardware keycap feedback.
- Reworded code comments, test suite description, and changelog wording to plain full-row clear terminology.

## 0.1.4

### Fixed
- Starting a new game after adjusting the **Pressure** slider with a saved run now starts at the chosen Pressure instead of resetting to the saved run's level.
- **Clear local data** while mid-game no longer saves the active run back into `localStorage` on page unload.
- Opening **App settings** pauses an active run, keeps focus inside the dialog, updates sound/theme toggles in place, and allows touch scrolling inside the sheet.
- Saving and restoring rotated pieces (including the 5-cell **Beam** against the right wall) preserves orientation, validates position, rejects corrupt/oversized/out-of-range saves, and centers the **Next** piece.
- `placePiece()` validates horizontal and vertical bounds before mutating the board, and rotating 5-cell pieces centers around the bounding box with extended kicks.
- Service worker manifest-only version bumps precache assets before deleting older caches, subresource offline misses return `503` instead of `offline.html`, and failed installs/offline navigations keep the existing cache intact.
- **App settings** button no longer overlaps the HUD action buttons on phones, tablets, or narrow windows.
- Phone landscape overlays (`844×390` and similar short viewports) expand cleanly over the viewport so **Start**, **Continue**, **Resume**, and **Play Again** stay centered and clickable.
- `offline.html` now renders centered with the Seclusa theme and orange-lines sky; dark-mode `<meta name="theme-color">` resolves to `#0a0a0a` instead of `#ffffff`; muted HUD audio buttons show clear off state; keyboard arrows/Space work properly on overlays and the Pressure slider; Game Over **New best!** only appears when strictly beating the prior best; Streak HUD/toast show the actual `×1.2`–`×2.0` multiplier.
- Added the missing SIL OFL 1.1 licence for bundled DM Sans (`assets/fonts/OFL-DM-SANS.txt`).

### Removed
- Dead code, unused CSS tokens/selectors (trimmed `theme.css`, `mono.css`, `style.css`, `stand.css`), unused `WALL` / cascade remnants, duplicate SW registration, ignored `<meta http-equiv="Permissions-Policy">` tags, and the unused Sora font files.

## 0.1.3

### Changed
- Simplified README in plain English and added hobbyist/AI disclaimer.

## 0.1.2

### Fixed
- iOS home-screen status bar uses `black` instead of `black-translucent`

## 0.1.1

### Changed
- No `_headers` or `.htaccess` in this app. GitHub Pages does not apply them. CSP, referrer, and permissions stay on the document; `frame-ancestors` is not valid in a meta tag

### Fixed
- A long line streak is kept. The meter stops at 6 (×2.0), which is also the highest value a saved run will accept
- Opening another page no longer replaces the cached game. `/` and `index.html` update together, and only when that navigation is the game
- A new service worker reloads this app’s own `sw.js`
- The GPL link is `LICENSE.txt`, so the browser shows the licence instead of downloading it
- App settings lists music and effects from `stand-help.js`, and **Clear local data** wipes the saved run, best score, and the prefs this game stores
- Music and effect buttons show off while the master mute is off
- A pressure-up toast names the new pressure
- The dev server binds `127.0.0.1` and `::1` only

## 0.1.0

### Added
- Board clear/collapse + `placePiece` coverage in the hub `blockfall.test.js` suite
- Continue / New game on the start screen (saved runs no longer auto-start)
- Preferred Pressure stored separately from a resumed run’s level

### Changed
- **Full-row board rules:** full rows collapse in one pass; SEAL / column-pack removed; Vault tracks lines; `RUN_SAVE_VERSION = 2`; modules under `js/`
- Pause **Restart** label is **New game** (returns to start so Pressure can be set)

### Fixed
- Multi-line clears no longer wipe the wrong rows (one-pass filter + top pad)
- `placePiece` validates all cells before writing (no partial lock above the board)
- Document `touchmove` no longer blocks the Pressure range control

### Added (prior)
- **The board now survives a reload.** Score, level, the board, the falling piece and the piece queue are written to `localStorage` on every placement and on pause / tab-hide / page-hide, and the game resumes by itself on the next load. Previously a reload lost the entire run and put you back at score 0. *Starting a fresh game, reaching game over, or Clear local data all discard the snapshot.*
- About → Clear local data (prefs / best / Daily / Pressure / hand)
- Left / Right hand play modes (pad on preferred side; hard drop opposite)
- Pressure start slider (1 Easy → 100 Hard) on the start screen
- Vault clear rules: color clusters (SEAL ≥5), classic full rows (LINE), QUAD bonus for 4 rows
- Open 9×16 vault board + stronger vault frame
- Retuned tool catalog (13): Spike, Gate, Key, Seal special, rare Spark & Vault
- Vault meter (Classic) + Daily seal objective (local); Pressure replaces Level label
- Name-led toasts (`SEAL`, `LINE`, `QUAD`) + seal/line/quad SFX
- Animated line clears (row flash before board collapse) + toast/board pop juice
- Mid-run “NEW BEST!” toast when beating a prior personal best
- Streak meter fill + About blurb for streak / scoring
- Daily mode: local date-seeded bag RNG (offline, Classic toggle)
- Color-blind tile patterns per piece color (board, next, About gallery)
- Local best score (device-only), game-over recap, level progress hint
- Clear / level-up board toasts, orange flash juice, streak HUD pulse
- Gentler opening: first two pieces drawn from Spark / Bolt / Knee only
- Start overlay rules + keyboard / pad control hints
- In-game About pill (privacy, controls, GPL + independent-game disclaimer)
- Separate hard-drop button above the pad (▼ soft-drops only)
- `offline.html` fallback page
- `.gitignore` for editor junk
- Standalone project under `~/dev/projects/blockfall` (own app tile on the Seclusa site)

### Changed (prior)
- Clears: SEAL at ≥5 same color (≥4 with Seal tool); classic full rows only; QUAD (4 rows) is the only line bonus
- Removed partial-row / column BIND
- Landscape uses side pads via body.landscape (taller board); portrait bottom dock
- Hard drop opposite the pad (landscape side pillar / portrait bottom pill)
- Control pad is in-flow (no fixed overlay on privacy footer)
- Pressure 1–100 curve retuned (slow/easy → fast/hard drop + lock grace)
- Piece bag is difficulty-weighted with recent-deal history (fairer randomiser)
- Top HUD replaces bulky left chrome (stats + actions stay on-screen)
- Renamed display name to **Seclusa Blocks** (was Blockfall)
- Clear language is Seclusa-only; Seclusa tool set; vault frame identity
- Orange accent theme; rounder cells; neon polish
- Compact portrait / landscape chrome
- First visit: music muted until toggled (no prior mute pref)
- SW cache `blockfall-v51`
- Gate rotates normally (removed morph reshape)
- Clears: same-color MATCH at ≥7 only + full rows; match and lines clear in separate waves
- Single game mode — Classic / Daily toggle removed (Vault meter only)
- About control is a circular `?` help pill
- UI polish: overlay panels, Match/Line rule chips, HUD depth, help-button hover

### Fixed
- Service worker no longer hands a proxy / captive-portal error page to the page as if it were the game — it now falls back to the cache. Reverses nothing; the earlier "query-string cache key strip" entry below is unaffected.
- Shared `../../theme.css` and `../../theme-game.js` are now cached, so the game keeps its theme offline instead of rendering unstyled.
- Every `?v=` cache-buster is gone and this game no longer carries its own version literal or `<meta name="version">`. **One version for the whole app**: it lives in exactly two files (the app's `index.html` and `manifest.json`) and this game's service worker names its cache from `manifest.json` at install time, so a version bump retires the cache automatically instead of relying on a hand-edited literal. This **reverses** the earlier entry "Service worker update check uses standalone `/blockfall/sw.js` (not hub `/games/…`)" — the update check matches the real `/games/blockfall/sw.js` path again, which is where the game lives inside the hub.
- `X-Frame-Options: SAMEORIGIN` instead of `DENY` (in both `_headers` and `.htaccess`). `DENY` made the game impossible to frame by the Seclusa Games launcher in production while looking fine under a plain file server. **Reverses** "Standalone PWA (no longer embedded in Seclusa Games hub)".
- `frame-ancestors` removed from the `<meta>` CSP: browsers ignore that directive in a `<meta>` tag and logged an error on every load. It stays in the headers. **Reverses** "CSP meta includes `frame-ancestors 'none'` (parity with headers)".
- `frame-src 'self'` in the header CSP, so the game is still framed while remaining unable to frame anything off-origin.
- Color match no longer wipes other colors in the same clear wave
- Landing a multi-cell tool no longer self-matches; needs an existing board cell
- About + start screen: Match 7 · Full row only
- CSP meta includes `frame-ancestors 'none'` (parity with headers)
- Line counter tracks full rows cleared (not cellCount/4)
- Privacy footer hidden whenever the touch pad is shown (no hard-drop overlap)
- About sheet can scroll on touch (document touchmove no longer blocks it)
- Install prompt null-guards the install button
- Portrait/landscape layout no longer clips left menu off the bottom
- Install button keeps icon (hint via title, not text swap)
- Pad position now applied in JS so lifts aren’t ignored by layout code
- Service worker allowlists assets only (no arbitrary same-origin cache); query-string cache key strip; offline.html fallback
- CSP/Permissions-Policy parity across meta, `.htaccess`, `_headers` (`connect-src 'none'`, `worker-src`/`manifest-src`)
- Pause stops music; auto-pause on tab hide
- README: scores are session-only (only mute prefs in localStorage)
- Service worker update check uses standalone `/blockfall/sw.js` (not hub `/games/…`)
- Standalone PWA (no longer embedded in Seclusa Games hub)
- Board stays within the viewport (no blocks clipped at the bottom)
