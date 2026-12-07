/** Keyboard, D-pad, and board swipe bindings. */

export function bindInput(game) {
    const holds = new Set();
    game.holdStops = holds;

    const addHold = (btn, action, delay = 150) => {
        if (!btn) return;
        let interval = null;
        let timeout = null;
        let active = false;

        const stop = () => {
            active = false;
            btn.classList.remove('is-pressed');
            clearTimeout(timeout);
            clearInterval(interval);
            timeout = null;
            interval = null;
            holds.delete(stop);
            window.removeEventListener('blur', stop);
        };

        const start = (e) => {
            e.preventDefault();
            if (active) return;
            active = true;
            btn.classList.add('is-pressed');
            holds.add(stop);
            window.addEventListener('blur', stop);
            action();
            timeout = setTimeout(() => {
                interval = setInterval(action, 50);
            }, delay);
        };

        btn.addEventListener('touchstart', start, { passive: false });
        btn.addEventListener('touchend', stop);
        btn.addEventListener('touchcancel', stop);
        btn.addEventListener('mousedown', start);
        btn.addEventListener('mouseup', stop);
        btn.addEventListener('mouseleave', stop);
        btn.addEventListener('click', (e) => {
            if (e.detail === 0) action();
        });
    };

    const addHardDrop = (btn) => {
        if (!btn) return;
        let locked = false;
        const unlock = () => {
            locked = false;
            btn.classList.remove('is-pressed');
            holds.delete(unlock);
            window.removeEventListener('blur', unlock);
        };
        const fire = (e) => {
            e.preventDefault();
            if (locked) return;
            locked = true;
            btn.classList.add('is-pressed');
            holds.add(unlock);
            window.addEventListener('blur', unlock);
            game.hardDrop();
        };
        btn.addEventListener('touchstart', fire, { passive: false });
        btn.addEventListener('touchend', unlock);
        btn.addEventListener('touchcancel', unlock);
        btn.addEventListener('mousedown', fire);
        btn.addEventListener('mouseup', unlock);
        btn.addEventListener('mouseleave', unlock);
        btn.addEventListener('click', (e) => {
            if (e.detail === 0) game.hardDrop();
        });
    };

    addHold(document.getElementById('leftBtn'), () => game.move(-1));
    addHold(document.getElementById('rightBtn'), () => game.move(1));
    addHold(document.getElementById('downBtn'), () => game.softDrop(), 80);
    addHardDrop(document.getElementById('hardDropBtn'));

    const rotateBtn = document.getElementById('rotateBtn');
    if (rotateBtn) {
        let touchFired = false;
        const releaseRotate = () => rotateBtn.classList.remove('is-pressed');
        rotateBtn.addEventListener('touchstart', (e) => {
            e.preventDefault();
            touchFired = true;
            rotateBtn.classList.add('is-pressed');
            game.rotate();
        }, { passive: false });
        rotateBtn.addEventListener('touchend', releaseRotate);
        rotateBtn.addEventListener('touchcancel', releaseRotate);
        rotateBtn.addEventListener('mousedown', () => rotateBtn.classList.add('is-pressed'));
        rotateBtn.addEventListener('mouseup', releaseRotate);
        rotateBtn.addEventListener('mouseleave', releaseRotate);
        rotateBtn.addEventListener('click', () => {
            if (touchFired) {
                touchFired = false;
                return;
            }
            game.rotate();
        });
    }

    let hardDropLocked = false;
    const clearHardDropLock = () => {
        hardDropLocked = false;
    };
    window.addEventListener('blur', clearHardDropLock);

    document.addEventListener('keydown', (e) => {
        if (document.querySelector('.stand-sheet')) return;

        if (e.key === 'p' || e.key === 'P') {
            if (e.repeat) return;
            if (game.gameState === 'playing') game.pause();
            else if (game.gameState === 'paused') game.resume();
            return;
        }

        if (game.gameState !== 'playing') return;
        if (e.repeat && (e.key === ' ' || e.key === 'ArrowUp')) return;

        switch (e.key) {
            case 'ArrowLeft': e.preventDefault(); game.move(-1); break;
            case 'ArrowRight': e.preventDefault(); game.move(1); break;
            case 'ArrowDown': e.preventDefault(); game.softDrop(); break;
            case 'ArrowUp': e.preventDefault(); game.rotate(); break;
            case ' ':
                e.preventDefault();
                if (!hardDropLocked) {
                    hardDropLocked = true;
                    game.hardDrop();
                }
                break;
        }
    });
    document.addEventListener('keyup', (e) => {
        if (e.key === ' ') hardDropLocked = false;
    });

    /*
     * Stop the page scrolling while a run is in motion — but never swallow gestures
     * aimed at overlays, top bar, or the settings sheet.
     */
    document.addEventListener('touchmove', (e) => {
        if (game.gameState !== 'playing') return;
        const t = e.target;
        if (t && typeof t.closest === 'function'
            && t.closest('input, button, label, select, textarea, .overlay, .topbar, .stand-sheet')) {
            return;
        }
        e.preventDefault();
    }, { passive: false });

    bindBoardGestures(game);
}

function bindBoardGestures(game) {
    const surface = document.querySelector('.board-panel') || document.getElementById('gameBoard');
    if (!surface) return;
    let activeId = null;
    let originX = 0;
    let originY = 0;
    let stepX = 0;
    let stepY = 0;
    let startT = 0;
    let lastY = 0;
    let lastT = 0;
    let peakVy = 0;
    let movedX = false;
    let softDropped = 0;

    const findTouch = (list, id) => {
        for (let i = 0; i < list.length; i++) {
            if (list[i].identifier === id) return list[i];
        }
        return null;
    };

    const horizontalStep = () => Math.max(20, Math.min(34, Math.round((game.block || 28) * 0.82)));
    const verticalStep = () => Math.max(20, Math.min(32, Math.round((game.block || 28) * 0.78)));

    surface.addEventListener('touchstart', (e) => {
        if (activeId !== null || e.touches.length !== 1 || game.gameState !== 'playing') return;
        const target = e.target;
        if (target && typeof target.closest === 'function'
            && target.closest('button, input, label, select, a, .overlay, .stand-sheet')) {
            return;
        }
        const t = e.touches[0];
        const now = performance.now();
        activeId = t.identifier;
        originX = t.clientX;
        originY = t.clientY;
        stepX = t.clientX;
        stepY = t.clientY;
        startT = now;
        lastY = t.clientY;
        lastT = now;
        peakVy = 0;
        movedX = false;
        softDropped = 0;
    }, { passive: true });

    surface.addEventListener('touchmove', (e) => {
        if (activeId === null || game.gameState !== 'playing') return;
        const t = findTouch(e.touches, activeId);
        if (!t) return;

        const now = performance.now();
        const dtMove = Math.max(1, now - lastT);
        const vy = (t.clientY - lastY) / dtMove;
        if (vy > peakVy) peakVy = vy;
        lastY = t.clientY;
        lastT = now;

        const dx = t.clientX - stepX;
        const dy = t.clientY - stepY;
        const hx = horizontalStep();
        const vyStep = verticalStep();

        if (Math.abs(dx) >= hx && Math.abs(dx) >= Math.abs(dy) * 1.1) {
            e.preventDefault();
            const dir = dx > 0 ? 1 : -1;
            const steps = Math.min(4, Math.floor(Math.abs(dx) / hx));
            for (let i = 0; i < steps; i++) game.move(dir);
            stepX += dir * steps * hx;
            stepY = t.clientY;
            movedX = true;
            return;
        }

        if (!movedX && dy >= vyStep && dy > Math.abs(dx) * 1.25
            && (now - startT >= 115 || dy >= vyStep * 2)) {
            e.preventDefault();
            const steps = Math.min(3, Math.floor(dy / vyStep));
            for (let i = 0; i < steps; i++) game.softDrop();
            stepY += steps * vyStep;
            softDropped += steps;
        }
    }, { passive: false });

    const endGesture = (e, cancelled) => {
        if (activeId === null) return;
        const t = findTouch(e.changedTouches, activeId);
        if (!t) return;
        activeId = null;
        if (cancelled || game.gameState !== 'playing') return;

        const totalDx = t.clientX - originX;
        const totalDy = t.clientY - originY;
        const dt = Math.max(1, performance.now() - startT);

        if (movedX) return;

        /* Fast downward flick -> hard drop */
        if (totalDy >= 48 && totalDy > Math.abs(totalDx) * 1.5
            && dt < 220 && softDropped <= 2
            && (peakVy >= 0.45 || totalDy / dt >= 0.35)) {
            game.hardDrop();
            return;
        }

        if (softDropped > 0) return;

        /* Tap or upward swipe -> rotate; short downward nudge -> single soft drop */
        if (Math.abs(totalDx) < 14 && Math.abs(totalDy) < 14 && dt < 260) {
            game.rotate();
        } else if (totalDy <= -30 && Math.abs(totalDy) > Math.abs(totalDx) * 1.35) {
            game.rotate();
        } else if (totalDy >= 28 && totalDy > Math.abs(totalDx) * 1.35) {
            game.softDrop();
        }
    };

    surface.addEventListener('touchend', (e) => endGesture(e, false), { passive: true });
    surface.addEventListener('touchcancel', (e) => endGesture(e, true), { passive: true });
}
