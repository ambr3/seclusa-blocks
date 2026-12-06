/*
 * Blocks — board, pieces, persistence, and audio unit tests against the real modules.
 */

import { afterEach, describe, expect, it } from './runner.js';

import {
    createEmptyBoard,
    findFullRows,
    collapseClearedRows,
    clearCells,
    placePiece,
    validPosition
} from '../js/board.js';
import {
    COLS, ROWS, RUN_KEY, RUN_SAVE_VERSION,
    BEST_SCORE_KEY, MUSIC_MUTE_KEY, SFX_MUTE_KEY, MASTER_SOUND_KEY,
    VAULT_METER_MAX
} from '../js/constants.js';
import {
    PIECE_CATALOG, clampDifficulty, rotateShapeCW, pieceFromIndex, newPieceAt, PieceBag
} from '../js/pieces.js';
import {
    saveRun, restoreRun, clearRun, loadBestScore, saveBestScore
} from '../js/storage.js';
import { AudioEngine } from '../js/audio.js';

function fillRow(board, r, color = 1) {
    for (let c = 0; c < COLS; c++) board[r][c] = color;
}

const TOUCHED_KEYS = [
    RUN_KEY, BEST_SCORE_KEY, MUSIC_MUTE_KEY, SFX_MUTE_KEY, MASTER_SOUND_KEY
];
const SAVED_STORAGE = Object.fromEntries(
    TOUCHED_KEYS.map((k) => [k, localStorage.getItem(k)])
);

function restoreStorage() {
    for (const k of TOUCHED_KEYS) {
        if (SAVED_STORAGE[k] === null) localStorage.removeItem(k);
        else localStorage.setItem(k, SAVED_STORAGE[k]);
    }
}

describe('Blocks board — full-row clear/collapse', () => {
    it('finds only completely filled playable rows', () => {
        const board = createEmptyBoard();
        fillRow(board, ROWS - 1, 2);
        board[ROWS - 2][0] = 3;
        const found = findFullRows(board);
        expect(found.fullRows).toBe(1);
        expect(found.fullRowIndices).toEqual([ROWS - 1]);
        expect(found.cells.size).toBe(COLS);
    });

    it('single bottom clear drops the stack with holes kept', () => {
        const board = createEmptyBoard();
        fillRow(board, ROWS - 1, 1);
        board[ROWS - 2] = [0, 2, 2, 2, 2, 2, 2, 2, 2];
        const found = findFullRows(board);
        clearCells(board, found.cells);
        collapseClearedRows(board, found.fullRowIndices);
        expect(board[ROWS - 1][0]).toBe(0);
        expect(board[ROWS - 1][1]).toBe(2);
        expect(board[ROWS - 2].every((c) => c === 0)).toBe(true);
    });

    it('double clear at the bottom preserves the row above (no empty floor)', () => {
        const board = createEmptyBoard();
        board[ROWS - 3] = [7, 7, 7, 7, 7, 7, 7, 7, 0];
        fillRow(board, ROWS - 2, 3);
        fillRow(board, ROWS - 1, 4);
        const found = findFullRows(board);
        expect(found.fullRows).toBe(2);
        clearCells(board, found.cells);
        collapseClearedRows(board, found.fullRowIndices);
        expect(board[ROWS - 1]).toEqual([7, 7, 7, 7, 7, 7, 7, 7, 0]);
        expect(board[ROWS - 2].every((c) => c === 0)).toBe(true);
        expect(board.length).toBe(ROWS);
    });

    it('triple clear pads empty rows at the top', () => {
        const board = createEmptyBoard();
        board[ROWS - 4] = [5, 0, 0, 0, 0, 0, 0, 0, 0];
        fillRow(board, ROWS - 3, 1);
        fillRow(board, ROWS - 2, 2);
        fillRow(board, ROWS - 1, 3);
        const found = findFullRows(board);
        expect(found.fullRows).toBe(3);
        collapseClearedRows(board, found.fullRowIndices);
        expect(board[ROWS - 1][0]).toBe(5);
        expect(board[0].every((c) => c === 0)).toBe(true);
        expect(board[1].every((c) => c === 0)).toBe(true);
        expect(board[2].every((c) => c === 0)).toBe(true);
    });

    it('placePiece rejects cells above, below, or outside horizontal bounds without mutating rows', () => {
        const cases = [
            { shape: [[1], [1]], color: 4, x: 0, y: -1 },
            { shape: [[1, 1, 1]], color: 4, x: COLS - 1, y: 5 },
            { shape: [[1, 1]], color: 4, x: -1, y: 5 },
            { shape: [[1], [1]], color: 4, x: 2, y: ROWS - 1 },
        ];
        for (const piece of cases) {
            const board = createEmptyBoard();
            expect(placePiece(board, piece)).toBe(-1);
            expect(board.every((row) => row.length === COLS && row.every((c) => c === 0))).toBe(true);
        }
    });
});

describe('Blocks pieces & persistence', () => {
    afterEach(restoreStorage);

    it('rotates 5-cell beam cleanly and clamps difficulty 1..100', () => {
        const beamIdx = PIECE_CATALOG.findIndex((s) => s.name === 'Beam');
        expect(beamIdx).toBeGreaterThanOrEqual(0);
        const vert = rotateShapeCW(PIECE_CATALOG[beamIdx].shape, 1);
        expect(vert.length).toBe(5);
        expect(vert[0].length).toBe(1);
        expect(clampDifficulty(-5)).toBe(1);
        expect(clampDifficulty(999)).toBe(100);
        expect(clampDifficulty('42')).toBe(42);
        expect(clampDifficulty('not-a-number')).toBe(1);

        const bag = new PieceBag();
        bag.setLevel(50);
        const p = bag.nextPiece();
        expect(p.pieceIdx).toBeGreaterThanOrEqual(0);
        expect(p.pieceIdx).toBeLessThan(PIECE_CATALOG.length);
    });

    it('saveRun/restoreRun preserves rotated beam at right edge and centers next piece', () => {
        const beamIdx = PIECE_CATALOG.findIndex((s) => s.name === 'Beam');
        const board = createEmptyBoard();
        const current = pieceFromIndex(beamIdx, COLS - 1, 4, 1);
        const next = newPieceAt(0);
        expect(validPosition(board, current)).toBe(true);

        saveRun({
            gameState: 'playing',
            isClearing: false,
            board,
            current,
            next,
            score: 320,
            level: 12,
            startLevel: 10,
            lines: 18,
            vaultMeter: 4,
            lineStreak: 3,
            easySpawnsLeft: 0,
            bag: [1, 2, 3],
            dealHistory: [0, 1],
            lastShapeIdx: beamIdx,
        });

        const restored = restoreRun();
        expect(restored).not.toBeNull();
        expect(restored.current.rot).toBe(1);
        expect(restored.current.shape.length).toBe(5);
        expect(restored.current.shape[0].length).toBe(1);
        expect(restored.current.x).toBe(COLS - 1);
        expect(validPosition(restored.board, restored.current)).toBe(true);
        expect(restored.next.x).toBe(Math.floor((COLS - restored.next.shape[0].length) / 2));

        clearRun();
        expect(restoreRun()).toBeNull();
    });

    it('restoreRun rejects corrupt, oversized, legacy-wall, out-of-bounds, and non-integer saves', () => {
        const beamIdx = PIECE_CATALOG.findIndex((s) => s.name === 'Beam');
        const base = () => ({
            v: RUN_SAVE_VERSION,
            board: createEmptyBoard(),
            current: { pieceIdx: beamIdx, x: 2, y: 2, rot: 0 },
            nextIdx: 0,
            score: 100,
            level: 5,
            startLevel: 5,
            lines: 4,
            vaultMeter: 2,
            lineStreak: 1,
            easySpawnsLeft: 0,
            bag: [],
            dealHistory: [],
            lastShapeIdx: null,
        });

        localStorage.setItem(RUN_KEY, '{not json');
        expect(restoreRun()).toBeNull();

        localStorage.setItem(RUN_KEY, ' '.repeat(20000));
        expect(restoreRun()).toBeNull();

        const badVersion = { ...base(), v: RUN_SAVE_VERSION + 1 };
        localStorage.setItem(RUN_KEY, JSON.stringify(badVersion));
        expect(restoreRun()).toBeNull();

        const wallBoard = base();
        wallBoard.board[0][0] = -1;
        localStorage.setItem(RUN_KEY, JSON.stringify(wallBoard));
        expect(restoreRun()).toBeNull();

        const badVault = { ...base(), vaultMeter: VAULT_METER_MAX };
        localStorage.setItem(RUN_KEY, JSON.stringify(badVault));
        expect(restoreRun()).toBeNull();

        const badFloat = { ...base(), score: 12.5 };
        localStorage.setItem(RUN_KEY, JSON.stringify(badFloat));
        expect(restoreRun()).toBeNull();

        const badRot = base();
        badRot.current.rot = 5;
        localStorage.setItem(RUN_KEY, JSON.stringify(badRot));
        expect(restoreRun()).toBeNull();

        const oobBeam = base();
        oobBeam.current = { pieceIdx: beamIdx, x: COLS - 1, y: 2, rot: 0 };
        localStorage.setItem(RUN_KEY, JSON.stringify(oobBeam));
        expect(restoreRun()).toBeNull();
    });

    it('clamps best score safely', () => {
        saveBestScore(1234);
        expect(loadBestScore()).toBe(1234);
        localStorage.setItem(BEST_SCORE_KEY, '999999999999999');
        expect(loadBestScore()).toBe(1e9);
        localStorage.setItem(BEST_SCORE_KEY, '-50');
        expect(loadBestScore()).toBe(0);
    });
});

describe('Blocks audio — guardrails', () => {
    afterEach(restoreStorage);

    it('ignores unknown sound types and does not start music while not playing', () => {
        localStorage.setItem(MUSIC_MUTE_KEY, 'true');
        localStorage.setItem(MASTER_SOUND_KEY, 'true');
        let playing = false;
        const audio = new AudioEngine(() => playing);
        audio.ctx = {
            state: 'running',
            currentTime: 0,
            resume: () => Promise.resolve(),
            destination: {},
            createOscillator: () => { throw new Error('should not allocate for unknown type'); },
            createGain: () => { throw new Error('should not allocate for unknown type'); },
        };
        audio.initialized = true;

        expect(() => audio.play('nonexistent')).not.toThrow();

        // Unmuting music while idle must not start the music interval.
        audio.toggleMusic();
        expect(audio.musicMuted).toBe(false);
        expect(audio.musicPlaying).toBe(false);
        expect(audio.musicTimer).toBeNull();

        // Once playing, startMusic starts cleanly and stopMusic cleans it up.
        playing = true;
        audio.startMusic();
        expect(audio.musicPlaying).toBe(true);
        audio.stopMusic();
        expect(audio.musicPlaying).toBe(false);
    });
});
