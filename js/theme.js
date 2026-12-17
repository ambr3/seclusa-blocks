/** Canvas colours from CSS custom properties. */

const COLOR_FALLBACKS = [
    '#000',
    '#ea580c', '#7c3aed', '#0284c7', '#e11d48', '#ca8a04',
    '#4f46e5', '#db2777', '#0891b2', '#9333ea', '#c2410c',
    '#059669', '#4338ca', '#b45309', '#0d9488'
];

const CANVAS_FALLBACKS = {
    wellTop: '#f0e3c8', wellMid: '#e8d9ba', wellBot: '#dfcca8',
    vignetteIn: 'rgba(232,89,12,0.04)',
    vignetteOut: 'rgba(90,55,15,0.2)',
    gridMajor: 'rgba(110,75,30,0.2)',
    gridMinor: 'rgba(110,75,30,0.09)',
    gridTick: 'rgba(185,69,0,0.45)',
    guide: 'rgba(185,69,0,0.09)',
    ink: 'rgba(255,255,255,0.56)',
    inkSoft: 'rgba(255,255,255,0.34)',
    rimClear: 'rgba(255,255,255,0.92)',
    juice: 'rgba(234,88,12,1)',
    flashHot: '#ffffff', flashMid: '#fb923c',
    ghost: '#2b1d12'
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
        gridTick: readVar(styles, '--bf-canvas-grid-tick', t.gridTick),
        guide: readVar(styles, '--bf-canvas-guide', t.guide),
        ink: readVar(styles, '--bf-canvas-ink', t.ink),
        inkSoft: readVar(styles, '--bf-canvas-ink-soft', t.inkSoft),
        rimClear: readVar(styles, '--bf-canvas-rim-clear', t.rimClear),
        juice: readVar(styles, '--bf-canvas-juice', t.juice),
        flashHot: readVar(styles, '--bf-canvas-flash-hot', t.flashHot),
        flashMid: readVar(styles, '--bf-canvas-flash-mid', t.flashMid),
        ghost: readVar(styles, '--bf-canvas-ghost', t.ghost)
    };
}
