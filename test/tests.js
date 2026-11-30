/*
 * Seclusa Blocks — test page controller.
 *
 * Registers every suite, renders results, and puts the summary in document.title.
 */

import { runAll } from './runner.js';

const SUITES = [
    './blockfall.test.js',
    './themeGame.test.js',
];

const loadFailures = [];

for (const path of SUITES) {
    try {
        await import(path);
    } catch (err) {
        loadFailures.push({ path, message: (err && err.message) || String(err) });
    }
}

const summary = document.getElementById('summary');
const results = document.getElementById('results');
const filterBox = document.getElementById('filter');
let activeRun = 0;

function render(report) {
    results.textContent = '';
    let suite = null;

    for (const r of report.results) {
        if (r.suite !== suite) {
            suite = r.suite;
            const h = document.createElement('div');
            h.className = 'suite';
            h.textContent = suite;
            results.append(h);
        }

        const row = document.createElement('div');
        row.className = `test ${r.ok ? 'ok' : 'bad'}`;

        const mark = document.createElement('span');
        mark.className = 'mark';
        mark.textContent = r.ok ? '✓' : '✗';
        const name = document.createElement('span');
        name.className = 'name';
        name.textContent = r.name;
        const ms = document.createElement('span');
        ms.className = 'ms';
        ms.textContent = `${r.ms.toFixed(1)}ms`;

        row.append(mark, name, ms);
        results.append(row);

        if (!r.ok) {
            const err = document.createElement('div');
            err.className = 'err';
            err.textContent = r.error;
            results.append(err);
        }
    }

    summary.textContent = '';
    const pass = document.createElement('span');
    pass.className = 'count pass';
    pass.textContent = `${report.passed} passed`;
    const fail = document.createElement('span');
    fail.className = `count ${report.failed ? 'fail' : ''}`;
    fail.textContent = `${report.failed} failed`;
    const total = document.createElement('span');
    total.className = 'total';
    total.textContent = `of ${report.total}`;
    summary.append(pass, fail, total);

    document.title = report.failed
        ? `FAILED — ${report.passed}/${report.total} passed (${report.failed} failed)`
        : `PASSED — ${report.passed}/${report.total} passed`;
}

async function run() {
    const runId = ++activeRun;
    const filter = filterBox.value.trim();
    summary.textContent = 'Running…';

    if (loadFailures.length) {
        results.textContent = '';
        for (const f of loadFailures) {
            const h = document.createElement('div');
            h.className = 'suite';
            h.textContent = f.path;
            const e = document.createElement('div');
            e.className = 'err';
            e.textContent = 'Suite failed to load: ' + f.message;
            results.append(h, e);
        }
        summary.textContent = '';
        const fail = document.createElement('span');
        fail.className = 'count fail';
        fail.textContent = `${loadFailures.length} suite(s) failed to load`;
        summary.append(fail);
        document.title = 'FAILED — suite load error';
        window.__results = loadFailures.map((f) => ({
            suite: f.path,
            name: 'suite load',
            ok: false,
            error: f.message,
        }));
        return;
    }

    const report = await runAll(filter);
    if (runId !== activeRun) return;
    render(report);
    window.__results = report.results;
}

filterBox.addEventListener('input', run);
document.getElementById('rerun').addEventListener('click', run);

run();
