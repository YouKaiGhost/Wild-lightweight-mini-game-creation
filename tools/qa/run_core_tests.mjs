#!/usr/bin/env node
// Run every tools/qa/core/test_*_core.js in a separate Node process.
//
// Usage:
//   node tools/qa/run_core_tests.mjs [--verbose] [--log FILE] [filter ...]
//   bash tools/qa/run_core_tests.sh            # same, via shell wrapper
//
// Each test file is a standalone CommonJS script that exits non-zero when an
// assertion fails. This runner aggregates per-file pass/fail counts, prints a
// summary, writes an optional full log, and exits 0 only when every file passes.
//
// Environment:
//   WILD_REPO_ROOT   Repository root containing docs/. The runner derives it
//                    from its own location (tools/qa -> ../..) when unset and
//                    exports it to every child test process.

import { spawnSync } from 'node:child_process';
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const QA_DIR = dirname(fileURLToPath(import.meta.url)); // tools/qa
const DEFAULT_REPO_ROOT = resolve(QA_DIR, '..', '..');
const REPO_ROOT = process.env.WILD_REPO_ROOT
  ? resolve(process.env.WILD_REPO_ROOT)
  : DEFAULT_REPO_ROOT;
const CORE_DIR = join(QA_DIR, 'core');

const args = process.argv.slice(2);
const verbose = args.includes('--verbose');
const logIndex = args.indexOf('--log');
const logPath = logIndex !== -1 ? args[logIndex + 1] : null;
const filters = args.filter((a, i) => !a.startsWith('--') && !(logIndex !== -1 && i === logIndex + 1));

let files = readdirSync(CORE_DIR)
  .filter((f) => /^test_.*_core\.js$/.test(f))
  .sort();
if (filters.length) {
  files = files.filter((f) => filters.some((q) => f.includes(q)));
}

const lines = [];
const emit = (s = '') => {
  console.log(s);
  lines.push(s);
};

emit(`Wild core test runner`);
emit(`  repo root : ${REPO_ROOT}`);
emit(`  core dir  : ${CORE_DIR}`);
emit(`  node      : ${process.version}`);
emit(`  files     : ${files.length}${filters.length ? ` (filter: ${filters.join(', ')})` : ''}`);
emit('');

if (files.length === 0) {
  emit('ERROR: no test_*_core.js files matched.');
  if (logPath) writeLog(logPath, lines.join('\n'));
  process.exit(2);
}

const childEnv = { ...process.env, WILD_REPO_ROOT: REPO_ROOT };
const results = [];
const started = Date.now();

for (const file of files) {
  const t0 = Date.now();
  const res = spawnSync(process.execPath, [join(CORE_DIR, file)], {
    cwd: REPO_ROOT,
    env: childEnv,
    encoding: 'utf8',
    timeout: 120_000,
    maxBuffer: 64 * 1024 * 1024,
  });
  const elapsed = ((Date.now() - t0) / 1000).toFixed(2);
  const output = `${res.stdout ?? ''}${res.stderr ?? ''}`;
  const okCount = (output.match(/^ok /gm) || []).length;
  const passed = res.status === 0 && !res.error;
  results.push({ file, passed, elapsed, okCount, status: res.status, error: res.error, output });

  if (passed) {
    emit(`PASS ${file} (${elapsed}s${okCount ? `, ${okCount} ok assertions` : ''})`);
    if (verbose) emit(output.trimEnd());
  } else {
    emit(`FAIL ${file} (${elapsed}s, exit=${res.status ?? 'n/a'}${res.error ? `, ${res.error.message}` : ''})`);
    const tail = output.trimEnd().split('\n').slice(-25).join('\n');
    emit(tail);
    emit('');
  }
}

const totalElapsed = ((Date.now() - started) / 1000).toFixed(1);
const passedFiles = results.filter((r) => r.passed).length;
const failedFiles = results.length - passedFiles;
const totalOkAssertions = results.reduce((n, r) => n + r.okCount, 0);

emit('');
emit('----------------------------------------');
emit(`SUMMARY files=${results.length} passed=${passedFiles} failed=${failedFiles} ` +
  `ok-lines=${totalOkAssertions} elapsed=${totalElapsed}s`);
if (failedFiles) {
  emit('Failed files:');
  for (const r of results.filter((x) => !x.passed)) emit(`  - ${r.file}`);
}
emit(`CORE TESTS: ${passedFiles}/${results.length} passed in ${totalElapsed}s`);

if (logPath) writeLog(logPath, lines.join('\n') + '\n');

process.exit(failedFiles === 0 ? 0 : 1);

function writeLog(path, text) {
  try {
    mkdirSync(dirname(resolve(path)), { recursive: true });
    writeFileSync(path, text);
  } catch (e) {
    console.error(`runner: could not write log ${path}: ${e.message}`);
  }
}
