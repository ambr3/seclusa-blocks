/** Canvas colours from CSS custom properties. */

const COLOR_FALLBACKS = [
    '#000',
    '#f97316', '#a78bfa', '#38bdf8', '#f43f5e', '#eab308',
    '#6366f1', '#f472b6', '#22d3ee', '#c084fc', '#fb923c',
    '#34d399', '#818cf8', '#fbbf24', '#2dd4bf'
];

const CANVAS_FALLBACKS = {
    wellTop: '#0c0c14', wellMid: '#09090f', wellBot: '#07070c',
    vignetteIn: 'rgba(249,115,22,0.04)',
    vignetteOut: 'rgba(0,0,0,0.35)',
    gridMajor: 'rgba(249,115,22,0.06)', gridMinor: 'rgba(255,255,255,0.028)',
    ink: 'rgba(255,255,255,0.42)', inkSoft: 'rgba(255,255,255,0.22)',
    rim: 'rgba(255,255,255,0.12)', rimClear: 'rgba(255,255,255,0.65)',
    juice: 'rgba(249, 115, 22, 1)',
    flashHot: '#fff7ed', flashMid: '#fdba74', flashCool: '#fb923c',
    ghost: '#e8e8f0',
    nextWellTop: '#1e1e2c', nextWellBot: '#15151f'
};

export let COLORS = COLOR_FALLBACKS.slice();
export let CANVAS = Object.assign({}, CANVAS_FALLBACKS);

function readVar(styles, name, fallback) {
    if (!styles) return fallback;
    try {
        const value = styles.getPropertyValue(name).trim();
        return value || fallback;
    } catch (_) {
        return fallback;
    }
}

export function refreshThemeColors() {
    let styles = null;
    try {
        styles = getComputedStyle(document.documentElement);
    } catch (_) {
        styles = null;
    }

    const next = [COLOR_FALLBACKS[0]];
    for (let i = 1; i < COLOR_FALLBACKS.length; i++) {
        next.push(readVar(styles, '--bf-piece-' + i, COLOR_FALLBACKS[i]));
    }
    COLORS = next;

    const t = CANVAS_FALLBACKS;
    CANVAS = {
        wellTop: readVar(styles, '--bf-canvas-well-top', t.wellTop),
        wellMid: readVar(styles, '--bf-canvas-well-mid', t.wellMid),
        wellBot: readVar(styles, '--bf-canvas-well-bot', t.wellBot),
        vignetteIn: readVar(styles, '--bf-canvas-vignette-in', t.vignetteIn),
        vignetteOut: readVar(styles, '--bf-canvas-vignette-out', t.vignetteOut),
        gridMajor: readVar(styles, '--bf-canvas-grid-major', t.gridMajor),
        gridMinor: readVar(styles, '--bf-canvas-grid-minor', t.gridMinor),
        ink: readVar(styles, '--bf-canvas-ink', t.ink),
        inkSoft: readVar(styles, '--bf-canvas-ink-soft', t.inkSoft),
        rim: readVar(styles, '--bf-canvas-rim', t.rim),
        rimClear: readVar(styles, '--bf-canvas-rim-clear', t.rimClear),
        juice: readVar(styles, '--bf-canvas-juice', t.juice),
        flashHot: readVar(styles, '--bf-canvas-flash-hot', t.flashHot),
        flashMid: readVar(styles, '--bf-canvas-flash-mid', t.flashMid),
        flashCool: readVar(styles, '--bf-canvas-flash-cool', t.flashCool),
        ghost: readVar(styles, '--bf-canvas-ghost', t.ghost),
        nextWellTop: readVar(styles, '--bf-canvas-next-well-top', t.nextWellTop),
        nextWellBot: readVar(styles, '--bf-canvas-next-well-bot', t.nextWellBot)
    };
}
