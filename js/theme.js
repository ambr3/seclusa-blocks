/** Canvas colours from CSS custom properties. */

const COLOR_FALLBACKS = [
    '#000',
    '#fb923c', '#a78bfa', '#38bdf8', '#fb7185', '#facc15',
    '#818cf8', '#f472b6', '#22d3ee', '#c084fc', '#f97316',
    '#34d399', '#60a5fa', '#fbbf24', '#2dd4bf'
];

const CANVAS_FALLBACKS = {
    wellTop: '#0d0f15', wellMid: '#0a0b10', wellBot: '#07080c',
    vignetteIn: 'rgba(230,138,56,0.045)',
    vignetteOut: 'rgba(0,0,0,0.42)',
    gridMajor: 'rgba(255,255,255,0.065)',
    gridMinor: 'rgba(255,255,255,0.025)',
    gridTick: 'rgba(230,138,56,0.34)',
    guide: 'rgba(255,255,255,0.038)',
    ink: 'rgba(255,255,255,0.44)',
    inkSoft: 'rgba(255,255,255,0.24)',
    rim: 'rgba(0,0,0,0.36)',
    rimClear: 'rgba(255,255,255,0.92)',
    juice: 'rgba(240,154,69,1)',
    flashHot: '#fff7ed', flashMid: '#fdba74', flashCool: '#f97316',
    ghost: '#f5f5f5',
    nextWellTop: '#101219', nextWellBot: '#0a0b10'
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
