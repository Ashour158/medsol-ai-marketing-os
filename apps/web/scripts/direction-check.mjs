#!/usr/bin/env node
/**
 * Gate for the physical-direction rule. See README-direction.md.
 *
 *   node apps/web/scripts/direction-check.mjs                 # whole tree against the baseline
 *   node apps/web/scripts/direction-check.mjs --changed       # only lines added vs origin/main
 *   node apps/web/scripts/direction-check.mjs --changed HEAD  # only lines added vs HEAD
 *   node apps/web/scripts/direction-check.mjs --write-baseline
 *   node apps/web/scripts/direction-check.mjs --json
 *
 * Exit 0 clean, 1 new physical directional declaration, 2 bad usage.
 * Every mode prints the baseline count: a baseline nobody can see is not a gate.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  addedLinesFromDiff,
  compareBaseline,
  formatViolation,
  isScannable,
  scanSource,
  sourceFiles,
  tally,
} from './direction-scan.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, '../../..');
const srcRoot = resolve(here, '../src');
const baselinePath = resolve(here, 'direction-baseline.json');
const toRepoPath = (abs) => relative(repoRoot, abs).split(sep).join('/');
const baselineTotal = (baseline) =>
  Object.values(baseline.files ?? {}).reduce((sum, tokens) => sum + Object.values(tokens).reduce((a, b) => a + b, 0), 0);

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const valueOf = (name, fallback) => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] && !args[i + 1].startsWith('-') ? args[i + 1] : fallback;
};

function readBaseline() {
  try {
    return JSON.parse(readFileSync(baselinePath, 'utf8'));
  } catch {
    return { note: 'No baseline recorded yet.', files: {} };
  }
}

function scanTree() {
  const violations = [];
  for (const abs of sourceFiles(srcRoot)) {
    violations.push(...scanSource(toRepoPath(abs), readFileSync(abs, 'utf8')));
  }
  return violations;
}

const git = (...gitArgs) =>
  execFileSync('git', ['-C', repoRoot, ...gitArgs], { encoding: 'utf8' });

/** Declarations on lines this branch added, plus every declaration in files it created. */
function scanChanged(ref) {
  const added = addedLinesFromDiff(git('diff', '-U0', '--no-color', '--no-ext-diff', ref, '--', toRepoPath(srcRoot)));
  const untracked = git('ls-files', '--others', '--exclude-standard', '--', toRepoPath(srcRoot))
    .split('\n')
    .filter(Boolean)
    .filter(isScannable);
  const violations = [];
  for (const [file, lines] of added) {
    if (!isScannable(file)) continue;
    for (const v of scanSource(file, readFileSync(resolve(repoRoot, file), 'utf8'))) {
      if (lines.has(v.line)) violations.push(v);
    }
  }
  for (const file of untracked) {
    violations.push(...scanSource(file, readFileSync(resolve(repoRoot, file), 'utf8')));
  }
  return violations;
}

if (flag('--write-baseline')) {
  const violations = scanTree();
  const counts = tally(violations);
  const files = Object.fromEntries(
    Object.keys(counts).sort().map((file) => [file, Object.fromEntries(Object.entries(counts[file]).sort())]),
  );
  writeFileSync(
    baselinePath,
    JSON.stringify(
      {
        note:
          'Physical directional declarations that already existed when the rule landed. The gate fails ' +
          'when a file holds more than its count here. Fix one and run --write-baseline in the same change. ' +
          'See README-direction.md.',
        total: violations.length,
        files,
      },
      null,
      2,
    ) + '\n',
  );
  console.log(
    'wrote ' + toRepoPath(baselinePath) + ' with ' + violations.length + ' baseline violation(s) across ' +
      Object.keys(files).length + ' file(s)',
  );
  process.exit(0);
}

const baseline = readBaseline();
const recorded = baselineTotal(baseline);
const changedMode = flag('--changed');
const ref = changedMode ? valueOf('--changed', 'origin/main') : null;
const violations = changedMode ? scanChanged(ref) : scanTree();
const lines = [];
let failed;

if (changedMode) {
  // On a line you wrote, any physical declaration is yours: a file's baseline does not buy it.
  failed = violations;
  lines.push('direction baseline: ' + recorded + ' physical declaration(s) accepted across ' +
    Object.keys(baseline.files ?? {}).length + ' file(s)');
  lines.push('direction scope:    lines added vs ' + ref + ', ' + violations.length + ' new physical declaration(s)');
} else {
  const result = compareBaseline(violations, baseline);
  failed = result.added;
  lines.push('direction baseline: ' + recorded + ' physical declaration(s) accepted across ' +
    Object.keys(baseline.files ?? {}).length + ' file(s)');
  lines.push('direction current:  ' + result.actualTotal + ' physical declaration(s) across ' +
    Object.keys(result.actual).length + ' file(s)');
  if (result.slack > 0) {
    lines.push('direction slack:    ' + result.slack + ' fixed since the baseline was recorded; run --write-baseline to tighten it');
  }
  if (failed.length) {
    for (const entry of failed) {
      lines.push('  ' + entry.file + '  ' + entry.token + '  baseline ' + entry.budget + ', found ' + entry.count);
    }
  }
}

if (failed.length) {
  lines.push('');
  lines.push('FAIL: new physical directional declaration(s):');
  for (const v of violations) lines.push('  ' + formatViolation(v));
  lines.push('');
  lines.push('Write the logical property on the right. See apps/web/scripts/README-direction.md.');
}

if (flag('--json')) {
  console.log(JSON.stringify({ mode: changedMode ? 'changed' : 'tree', ref, ok: failed.length === 0, baselineTotal: recorded, violations }, null, 2));
} else {
  for (const line of lines) console.log(line);
}
process.exit(failed.length ? 1 : 0);
