import {
    COLS, ROWS, CELL_ROUND, cellKey,
    JUICE_FLASH_MS, CLEAR_ANIM_MS, HARD_DROP_TRAIL_MS, prefersReducedMotion
} from './constants.js';
import { COLORS, CANVAS } from './theme.js';
import { ghostY } from './board.js';

const NEXT_LOGICAL = 120;
const MAX_SPARKS = 44;

function roundRect(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
}

function mixHex(hex, toward, amount) {
    const h = hex.replace('#', '');
    if (!/^[0-9a-fA-F]{6}$/.test(h)) return hex;
    const tr = toward === 'white' ? 255 : 0;
    const tg = toward === 'white' ? 255 : 0;
    const tb = toward === 'white' ? 255 : 0;
    const r = parseInt(h.slice(0, 2), 16);
    const g = parseInt(h.slice(2, 4), 16);
    const b = parseInt(h.slice(4, 6), 16);
    return `rgb(${Math.round(r + (tr - r) * amount)},${Math.round(g + (tg - g) * amount)},${Math.round(b + (tb - b) * amount)})`;
}

/** Refined geometric inlay motifs centered inside each circular puck for colour-blind players. */
function drawTileMotif(ctx, cx, cy, circleR, colorIdx) {
    const size = circleR * 2;
    if (size < 13) return;
    const px = cx - circleR;
    const py = cy - circleR;
    const ink = CANVAS.ink;
    const inkSoft = CANVAS.inkSoft;
    const pattern = ((colorIdx - 1) % 9 + 9) % 9;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(1, circleR - 1), 0, Math.PI * 2);
    ctx.clip();
    ctx.strokeStyle = ink;
    ctx.fillStyle = ink;
    ctx.lineWidth = Math.max(1.2, size * 0.095);
    ctx.lineCap = 'round';
    switch (pattern) {
        case 0:
            ctx.beginPath();
            ctx.arc(cx, cy, size * 0.14, 0, Math.PI * 2);
            ctx.fill();
            break;
        case 1:
            ctx.fillStyle = inkSoft;
            ctx.fillRect(px + size * 0.25, py + size * 0.34, size * 0.5, Math.max(1.4, size * 0.1));
            ctx.fillRect(px + size * 0.25, py + size * 0.56, size * 0.5, Math.max(1.4, size * 0.1));
            break;
        case 2:
            ctx.fillStyle = inkSoft;
            ctx.fillRect(px + size * 0.34, py + size * 0.25, Math.max(1.4, size * 0.1), size * 0.5);
            ctx.fillRect(px + size * 0.56, py + size * 0.25, Math.max(1.4, size * 0.1), size * 0.5);
            break;
        case 3:
            ctx.beginPath();
            ctx.moveTo(px + size * 0.3, py + size * 0.7);
            ctx.lineTo(px + size * 0.7, py + size * 0.3);
            ctx.stroke();
            break;
        case 4:
            ctx.beginPath();
            ctx.moveTo(cx, py + size * 0.27);
            ctx.lineTo(cx, py + size * 0.73);
            ctx.moveTo(px + size * 0.27, cy);
            ctx.lineTo(px + size * 0.73, cy);
            ctx.stroke();
            break;
        case 5:
            ctx.beginPath();
            ctx.arc(cx, cy, size * 0.2, 0, Math.PI * 2);
            ctx.stroke();
            break;
        case 6: {
            const r = Math.max(1.1, size * 0.07);
            [[0.34, 0.34], [0.66, 0.34], [0.34, 0.66], [0.66, 0.66]].forEach(([u, v]) => {
                ctx.beginPath();
                ctx.arc(px + size * u, py + size * v, r, 0, Math.PI * 2);
                ctx.fill();
            });
            break;
        }
        case 7:
            ctx.beginPath();
            ctx.moveTo(px + size * 0.28, py + size * 0.41);
            ctx.lineTo(cx, py + size * 0.61);
            ctx.lineTo(px + size * 0.72, py + size * 0.41);
            ctx.stroke();
            break;
        default:
            ctx.beginPath();
            ctx.moveTo(cx, py + size * 0.28);
            ctx.lineTo(px + size * 0.72, cy);
            ctx.lineTo(cx, py + size * 0.72);
            ctx.lineTo(px + size * 0.28, cy);
            ctx.closePath();
            ctx.stroke();
            break;
    }
    ctx.restore();
}

/** Distinctive Seclusa tile: crisp square outer outline with solid circular disc inside. */
function drawBlockAt(ctx, px, py, size, colorIdx, opts = {}) {
    const color = COLORS[colorIdx] || '#888';
    const radius = Math.max(2, size * CELL_ROUND);
    const active = opts.active === true;
    const clearing = opts.clearing === true;
    const clearT = opts.clearT || 0;
    const lockRatio = opts.lockRatio || 0;
    const cx = px + size * 0.5;
    const cy = py + size * 0.5;
    const strokeW = size >= 24 ? 1.5 : 1.1;

    ctx.save();

    if (clearing) {
        const pulse = Math.sin(clearT * Math.PI);
        const scale = 1 - Math.max(0, (clearT - 0.55) / 0.45) * 0.32;
        const inset = (size * (1 - scale)) * 0.5;
        const sx = px + inset;
        const sy = py + inset;
        const ss = size * scale;
        const sr = Math.max(1.5, ss * CELL_ROUND);

        ctx.strokeStyle = CANVAS.rimClear;
        ctx.lineWidth = strokeW;
        roundRect(ctx, sx + 0.5, sy + 0.5, ss - 1, ss - 1, sr);
        ctx.stroke();

        ctx.fillStyle = pulse > 0.45 ? CANVAS.flashHot : CANVAS.flashMid;
        ctx.beginPath();
        ctx.arc(cx, cy, Math.max(1.5, ss * 0.36), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        return;
    }

    /* Subtle tinted square socket fill keeps multi-cell shapes unified */
    ctx.save();
    ctx.globalAlpha = active ? 0.18 : 0.12;
    ctx.fillStyle = color;
    roundRect(ctx, px, py, size, size, radius);
    ctx.fill();
    ctx.restore();

    /* Crisp square outer frame */
    ctx.save();
    if (active && lockRatio > 0) {
        ctx.strokeStyle = `rgba(255,255,255,${(0.55 + lockRatio * 0.42).toFixed(2)})`;
        ctx.lineWidth = Math.max(1.75, strokeW + 0.4);
    } else if (active) {
        ctx.strokeStyle = color;
        ctx.lineWidth = strokeW + 0.25;
        ctx.globalAlpha = 0.98;
    } else {
        ctx.strokeStyle = color;
        ctx.lineWidth = strokeW;
        ctx.globalAlpha = 0.78;
    }
    const half = ctx.lineWidth * 0.5;
    roundRect(ctx, px + half, py + half, size - ctx.lineWidth, size - ctx.lineWidth, radius);
    ctx.stroke();
    ctx.restore();

    /* Solid circular puck seated cleanly inside the square outline */
    const circleR = Math.max(2, size * 0.36);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(cx, cy, circleR, 0, Math.PI * 2);
    ctx.fill();

    /* Crisp tonal rim around the inner circular disc */
    ctx.strokeStyle = active && lockRatio > 0
        ? `rgba(255,255,255,${(0.45 + lockRatio * 0.45).toFixed(2)})`
        : mixHex(color, 'black', 0.28);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, circleR - 0.5, 0, Math.PI * 2);
    ctx.stroke();

    drawTileMotif(ctx, cx, cy, circleR, colorIdx);

    ctx.restore();
}

function drawBlock(ctx, block, x, y, colorIdx, opts = {}) {
    const pad = Math.max(1.25, block * 0.055);
    const px = x * block + pad;
    const py = y * block + pad;
    const size = block - pad * 2;
    drawBlockAt(ctx, px, py, size, colorIdx, opts);
}

/** Crisp wireframe ghost cell echoing the square-outline + inner-circle geometry. */
function drawGhost(ctx, block, x, y, colorIdx) {
    const color = COLORS[colorIdx] || CANVAS.ghost;
    const pad = Math.max(1.75, block * 0.08);
    const px = x * block + pad;
    const py = y * block + pad;
    const size = block - pad * 2;
    const radius = Math.max(2, size * CELL_ROUND);
    const cx = px + size * 0.5;
    const cy = py + size * 0.5;

    ctx.save();
    ctx.globalAlpha = 0.08;
    ctx.fillStyle = color;
    roundRect(ctx, px, py, size, size, radius);
    ctx.fill();

    ctx.globalAlpha = 0.68;
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.25;
    roundRect(ctx, px + 0.6, py + 0.6, size - 1.2, size - 1.2, radius);
    ctx.stroke();

    ctx.globalAlpha = 0.42;
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(2, size * 0.34), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
}

export class Renderer {
    constructor(canvas, nextCanvas) {
        this.canvas = canvas;
        this.ctx = canvas ? canvas.getContext('2d') : null;
        this.nextCanvas = nextCanvas;
        this.nextCtx = nextCanvas ? nextCanvas.getContext('2d') : null;
        this.block = 24;
        this.dpr = 1;
        this.wellKey = '';
        this.wellGrad = null;
        this.vignetteGrad = null;
        this.sparks = [];
        this.lastSparkTime = 0;
    }

    getDpr() {
        try {
            return Math.min(Math.max(window.devicePixelRatio || 1, 1), 3);
        } catch (_) {
            return 1;
        }
    }

    setBlock(size) {
        this.block = size;
        this.dpr = this.getDpr();
        if (this.canvas) {
            const cssW = COLS * size;
            const cssH = ROWS * size;
            this.canvas.width = Math.round(cssW * this.dpr);
            this.canvas.height = Math.round(cssH * this.dpr);
            this.canvas.style.width = `${cssW}px`;
            this.canvas.style.height = `${cssH}px`;
        }
        this.wellKey = '';
    }

    spawnClearSparks(rowIndices) {
        if (prefersReducedMotion() || !rowIndices || !rowIndices.length) return;
        const block = this.block;
        const perRow = Math.max(4, Math.min(12, Math.floor(MAX_SPARKS / rowIndices.length)));
        for (let i = 0; i < rowIndices.length; i++) {
            const rowY = (rowIndices[i] + 0.5) * block;
            for (let j = 0; j < perRow; j++) {
                if (this.sparks.length >= MAX_SPARKS) this.sparks.shift();
                const colX = ((j + 0.5) / perRow) * COLS * block;
                this.sparks.push({
                    x: colX,
                    y: rowY + (Math.random() - 0.5) * block * 0.5,
                    vx: (Math.random() - 0.5) * block * 4.5,
                    vy: -(Math.random() * 2.2 + 0.6) * block,
                    life: 1,
                    size: Math.max(2, block * (0.09 + Math.random() * 0.08)),
                    hot: Math.random() > 0.35
                });
            }
        }
        this.lastSparkTime = performance.now();
    }

    clearEffects() {
        this.sparks = [];
    }

    draw(game) {
        const ctx = this.ctx;
        if (!ctx || !this.canvas) return;
        const block = this.block;
        const w = COLS * block;
        const h = ROWS * block;
        const dpr = this.dpr || 1;
        const now = performance.now();

        ctx.save();
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        /* Recessed arcade well background + ambient vignette */
        const wellKey = w + 'x' + h + CANVAS.wellTop + CANVAS.wellMid + CANVAS.wellBot
            + CANVAS.vignetteIn + CANVAS.vignetteOut;
        if (this.wellKey !== wellKey) {
            this.wellKey = wellKey;
            this.wellGrad = ctx.createLinearGradient(0, 0, 0, h);
            this.wellGrad.addColorStop(0, CANVAS.wellTop);
            this.wellGrad.addColorStop(0.55, CANVAS.wellMid);
            this.wellGrad.addColorStop(1, CANVAS.wellBot);
            this.vignetteGrad = ctx.createRadialGradient(
                w * 0.5, h * 0.35, h * 0.12,
                w * 0.5, h * 0.5, h * 0.78
            );
            this.vignetteGrad.addColorStop(0, CANVAS.vignetteIn);
            this.vignetteGrad.addColorStop(1, CANVAS.vignetteOut);
        }
        ctx.fillStyle = this.wellGrad;
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = this.vignetteGrad;
        ctx.fillRect(0, 0, w, h);

        /* Precision playfield grid */
        ctx.lineWidth = 1;
        ctx.strokeStyle = CANVAS.gridMinor;
        ctx.beginPath();
        for (let r = 1; r < ROWS; r++) {
            if (r % 2 === 0) continue;
            const y = r * block + 0.5;
            ctx.moveTo(0, y);
            ctx.lineTo(w, y);
        }
        for (let c = 1; c < COLS; c++) {
            if (c % 2 === 0) continue;
            const x = c * block + 0.5;
            ctx.moveTo(x, 0);
            ctx.lineTo(x, h);
        }
        ctx.stroke();

        ctx.strokeStyle = CANVAS.gridMajor;
        ctx.beginPath();
        for (let r = 2; r < ROWS; r += 2) {
            const y = r * block + 0.5;
            ctx.moveTo(0, y);
            ctx.lineTo(w, y);
        }
        for (let c = 2; c < COLS; c += 2) {
            const x = c * block + 0.5;
            ctx.moveTo(x, 0);
            ctx.lineTo(x, h);
        }
        ctx.stroke();

        /* Subtle amber crosshair ticks on major 2-cell intersections */
        if (block >= 18) {
            const tick = Math.max(2, block * 0.085);
            ctx.strokeStyle = CANVAS.gridTick;
            ctx.lineWidth = 1;
            ctx.beginPath();
            for (let r = 2; r < ROWS; r += 2) {
                const y = r * block + 0.5;
                for (let c = 2; c < COLS; c += 2) {
                    const x = c * block + 0.5;
                    ctx.moveTo(x - tick, y);
                    ctx.lineTo(x + tick, y);
                    ctx.moveTo(x, y - tick);
                    ctx.lineTo(x, y + tick);
                }
            }
            ctx.stroke();
        }

        /* Subtle vertical drop-column guide behind active falling piece */
        let gy = 0;
        if (game.current && game.gameState === 'playing' && !game.isClearing) {
            gy = ghostY(game.board, game.current);
            let minCol = COLS;
            let maxCol = -1;
            let pieceBottom = 0;
            for (let r = 0; r < game.current.shape.length; r++) {
                for (let c = 0; c < game.current.shape[r].length; c++) {
                    if (!game.current.shape[r][c]) continue;
                    const gx = game.current.x + c;
                    if (gx < minCol) minCol = gx;
                    if (gx > maxCol) maxCol = gx;
                    if (r + 1 > pieceBottom) pieceBottom = r + 1;
                }
            }
            if (maxCol >= minCol && gy > game.current.y) {
                const guideTop = Math.max(0, game.current.y * block);
                const guideBot = (gy + pieceBottom) * block;
                ctx.fillStyle = CANVAS.guide;
                ctx.fillRect(minCol * block, guideTop, (maxCol - minCol + 1) * block, Math.max(0, guideBot - guideTop));
            }
        }

        /* Hard-drop kinetic vertical trail */
        if (game.dropTrail && game.dropTrail.until > now && game.gameState === 'playing') {
            const tr = game.dropTrail;
            const alpha = Math.max(0, Math.min(1, (tr.until - now) / HARD_DROP_TRAIL_MS));
            const color = COLORS[tr.color] || CANVAS.juice;
            const topY = Math.max(0, tr.fromY * block);
            const botY = (tr.toY + tr.rows) * block;
            if (botY > topY) {
                const grad = ctx.createLinearGradient(0, topY, 0, botY);
                grad.addColorStop(0, 'transparent');
                grad.addColorStop(1, color);
                ctx.save();
                ctx.globalAlpha = 0.24 * alpha;
                ctx.fillStyle = grad;
                ctx.fillRect(tr.minCol * block + 1, topY, (tr.maxCol - tr.minCol + 1) * block - 2, botY - topY);
                ctx.restore();
            }
        }

        /* Compute smooth clear progress 0..1 */
        let clearT = 0;
        if (game.isClearing && game.clearAnimUntil > 0) {
            clearT = Math.max(0, Math.min(1, 1 - (game.clearAnimUntil - now) / CLEAR_ANIM_MS));
        }

        /* Locked board tiles */
        for (let r = 0; r < ROWS; r++) {
            for (let c = 0; c < COLS; c++) {
                const v = game.board[r][c];
                if (v <= 0) continue;
                const clearing = game.isClearing
                    && game.clearingCells
                    && game.clearingCells.has(cellKey(r, c));
                drawBlock(ctx, block, c, r, v, { clearing, clearT });
            }
        }

        /* Clear row horizontal energy sweep */
        if (game.isClearing && game.pendingClear && game.pendingClear.fullRowIndices) {
            const sweepAlpha = Math.sin(clearT * Math.PI);
            const rows = game.pendingClear.fullRowIndices;
            ctx.save();
            ctx.fillStyle = CANVAS.flashHot;
            ctx.globalAlpha = 0.42 * sweepAlpha;
            for (let i = 0; i < rows.length; i++) {
                const ry = rows[i] * block;
                const bandH = Math.max(2, block * (0.28 + 0.52 * (1 - clearT)));
                ctx.fillRect(0, ry + (block - bandH) * 0.5, w, bandH);
            }
            ctx.restore();
        }

        /* Ghost landing preview + active falling piece */
        if (game.current && game.gameState === 'playing' && !game.isClearing) {
            if (gy !== game.current.y) {
                for (let r = 0; r < game.current.shape.length; r++) {
                    for (let c = 0; c < game.current.shape[r].length; c++) {
                        if (game.current.shape[r][c]) {
                            drawGhost(ctx, block, game.current.x + c, gy + r, game.current.color);
                        }
                    }
                }
            }

            let lockRatio = 0;
            if (game.onGround && typeof game.lockDelayForLevel === 'function') {
                const limit = Math.max(1, game.lockDelayForLevel(game.level));
                lockRatio = Math.max(0, Math.min(1, game.groundTime / limit));
            }

            for (let r = 0; r < game.current.shape.length; r++) {
                for (let c = 0; c < game.current.shape[r].length; c++) {
                    if (game.current.shape[r][c]) {
                        drawBlock(ctx, block, game.current.x + c, game.current.y + r, game.current.color, {
                            active: true,
                            lockRatio
                        });
                    }
                }
            }
        }

        /* Lightweight clear sparks */
        if (this.sparks.length && game.gameState === 'playing') {
            const dt = Math.min(0.05, Math.max(0.008, (now - (this.lastSparkTime || now)) / 1000));
            this.lastSparkTime = now;
            ctx.save();
            for (let i = this.sparks.length - 1; i >= 0; i--) {
                const s = this.sparks[i];
                s.x += s.vx * dt;
                s.y += s.vy * dt;
                s.vy += block * 11 * dt;
                s.life -= dt * 2.5;
                if (s.life <= 0) {
                    this.sparks.splice(i, 1);
                    continue;
                }
                ctx.globalAlpha = Math.max(0, s.life);
                ctx.fillStyle = s.hot ? CANVAS.flashHot : CANVAS.flashMid;
                ctx.fillRect(s.x - s.size * 0.5, s.y - s.size * 0.5, s.size, s.size);
            }
            ctx.restore();
        }

        /* Subtle board clear juice wash */
        if (game.juiceFlashUntil > now && game.gameState === 'playing') {
            const t = (game.juiceFlashUntil - now) / JUICE_FLASH_MS;
            const a = Math.max(0, Math.min(1, 0.16 * game.juiceFlashStrength * t));
            ctx.save();
            ctx.globalAlpha = a;
            ctx.fillStyle = CANVAS.juice;
            ctx.fillRect(0, 0, w, h);
            ctx.restore();
        }

        ctx.restore();
    }

    drawNext(piece) {
        const ctx = this.nextCtx;
        const nameEl = document.getElementById('nextPieceName');
        if (!ctx || !this.nextCanvas) {
            if (nameEl) nameEl.textContent = piece && piece.name ? piece.name : '—';
            return;
        }
        const dpr = this.getDpr();
        const target = Math.round(NEXT_LOGICAL * dpr);
        if (this.nextCanvas.width !== target || this.nextCanvas.height !== target) {
            this.nextCanvas.width = target;
            this.nextCanvas.height = target;
        }

        ctx.save();
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, NEXT_LOGICAL, NEXT_LOGICAL);

        if (!piece) {
            if (nameEl) nameEl.textContent = '—';
            ctx.restore();
            return;
        }
        if (nameEl) nameEl.textContent = piece.name || '—';

        const shape = piece.shape;
        const rows = shape.length;
        const cols = shape[0].length;
        const blockSize = Math.min(24, Math.floor(96 / Math.max(cols, rows)));
        const offsetX = (NEXT_LOGICAL - cols * blockSize) / 2;
        const offsetY = (NEXT_LOGICAL - rows * blockSize) / 2;
        const pad = Math.max(1.25, blockSize * 0.06);
        const tileSize = blockSize - pad * 2;

        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
                if (!shape[r][c]) continue;
                drawBlockAt(
                    ctx,
                    offsetX + c * blockSize + pad,
                    offsetY + r * blockSize + pad,
                    tileSize,
                    piece.color,
                    { active: false }
                );
            }
        }
        ctx.restore();
    }
}
