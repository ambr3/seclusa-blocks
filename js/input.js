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
    const board = document.getElementById('gameBoard');
    if (!board) return;
    let activeId = null;
    let startX = 0;
    let startY = 0;
    let startT = 0;
    let moved = false;
    const THRESH = 28;

    const findTouch = (list, id) => {
        for (let i = 0; i < list.length; i++) {
            if (list[i].identifier === id) return list[i];
        }
        return null;
    };

    board.addEventListener('touchstart', (e) => {
        if (activeId !== null || e.touches.length !== 1) return;
        const t = e.touches[0];
        activeId = t.identifier;
        startX = t.clientX;
        startY = t.clientY;
        startT = performance.now();
        moved = false;
    }, { passive: true });

    board.addEventListener('touchmove', (e) => {
        if (activeId === null || game.gameState !== 'playing') return;
        const t = findTouch(e.touches, activeId);
        if (!t) return;
        const dx = t.clientX - startX;
        const dy = t.clientY - startY;
        if (Math.abs(dx) < THRESH && Math.abs(dy) < THRESH) return;
        if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) >= THRESH) {
            e.preventDefault();
            game.move(dx > 0 ? 1 : -1);
            startX = t.clientX;
            startY = t.clientY;
            moved = true;
        }
    }, { passive: false });

    const endGesture = (e, cancelled) => {
        if (activeId === null) return;
        const t = findTouch(e.changedTouches, activeId);
        if (!t) return;
        activeId = null;
        if (cancelled || game.gameState !== 'playing' || moved) return;
        const dx = t.clientX - startX;
        const dy = t.clientY - startY;
        const dt = performance.now() - startT;
        if (Math.abs(dy) > Math.abs(dx) && Math.abs(dy) >= THRESH) {
            if (dy < 0) game.rotate();
            else game.softDrop();
        } else if (Math.abs(dx) < 12 && Math.abs(dy) < 12 && dt < 220) {
            game.rotate();
        }
    };

    board.addEventListener('touchend', (e) => endGesture(e, false), { passive: true });
    board.addEventListener('touchcancel', (e) => endGesture(e, true), { passive: true });
}
