/**
 * The physical-direction rule for MedSol screens.
 *
 * A style object or stylesheet that positions things by physical side breaks the Arabic
 * (dir="rtl") surface: marginLeft pads the wrong edge, text-align:"right" right-aligns LTR
 * copy, left:"-10000px" hides the field off the wrong edge. The logical equivalents below
 * flip with the document direction, so a screen that uses them needs no [dir=rtl] override.
 *
 * This module is the only implementation of the rule. The test
 * (apps/web/src/lib/direction.test.ts) and the CLI (apps/web/scripts/direction-check.mjs)
 * both import it, so the gate and the baseline cannot drift apart.
 *
 * Out of scope on purpose, and why:
 *  - background-position / background-position-x: CSS has no logical equivalent, so the
 *    sanctioned pattern is an explicit [dir=rtl] override (design-system.css does this).
 *  - transform: translateX(), scaleX(), rotate(): no logical form in CSS.
 *  - margin/padding/border-radius shorthands with side-specific values: the logical
 *    shorthand has a different value order (block first), so a mechanical rewrite is a
 *    silent bug. Reviewers catch those; the rule does not guess.
 *  - quoted kebab keys in a React style object ({"margin-left": 4}): React ignores those,
 *    so the fix is to write the camelCase logical key, which the rule does check.
 */
import {readdirSync} from 'node:fs';
import {join} from 'node:path';

/** Physical stylesheet property -> the logical property to write instead. */
export const CSS_PROPERTY_RULES = new Map([
  ['margin-left', 'margin-inline-start'],
  ['margin-right', 'margin-inline-end'],
  ['padding-left', 'padding-inline-start'],
  ['padding-right', 'padding-inline-end'],
  ['border-left', 'border-inline-start'],
  ['border-right', 'border-inline-end'],
  ['border-left-width', 'border-inline-start-width'],
  ['border-right-width', 'border-inline-end-width'],
  ['border-left-color', 'border-inline-start-color'],
  ['border-right-color', 'border-inline-end-color'],
  ['border-left-style', 'border-inline-start-style'],
  ['border-right-style', 'border-inline-end-style'],
  ['border-top-left-radius', 'border-start-start-radius'],
  ['border-top-right-radius', 'border-start-end-radius'],
  ['border-bottom-left-radius', 'border-end-start-radius'],
  ['border-bottom-right-radius', 'border-end-end-radius'],
  ['left', 'inset-inline-start'],
  ['right', 'inset-inline-end'],
]);

/** Physical style-object key -> the logical key to write instead. */
export const CAMEL_PROPERTY_RULES = new Map([
  ['marginLeft', 'marginInlineStart'],
  ['marginRight', 'marginInlineEnd'],
  ['paddingLeft', 'paddingInlineStart'],
  ['paddingRight', 'paddingInlineEnd'],
  ['borderLeft', 'borderInlineStart'],
  ['borderRight', 'borderInlineEnd'],
  ['borderLeftWidth', 'borderInlineStartWidth'],
  ['borderRightWidth', 'borderInlineEndWidth'],
  ['borderLeftColor', 'borderInlineStartColor'],
  ['borderRightColor', 'borderInlineEndColor'],
  ['borderLeftStyle', 'borderInlineStartStyle'],
  ['borderRightStyle', 'borderInlineEndStyle'],
  ['borderTopLeftRadius', 'borderStartStartRadius'],
  ['borderTopRightRadius', 'borderStartEndRadius'],
  ['borderBottomLeftRadius', 'borderEndStartRadius'],
  ['borderBottomRightRadius', 'borderEndEndRadius'],
]);

/** Stylesheet keywords whose physical value flips with direction. */
export const CSS_KEYWORD_RULES = new Map([
  ['text-align', { left: 'start', right: 'end' }],
  ['float', { left: 'inline-start', right: 'inline-end' }],
  ['clear', { left: 'inline-start', right: 'inline-end' }],
]);

/** Style-object keywords whose physical value flips with direction. */
export const CAMEL_KEYWORD_RULES = new Map([
  ['textAlign', { left: 'start', right: 'end' }],
  ['float', { left: 'inline-start', right: 'inline-end' }],
  ['clear', { left: 'inline-start', right: 'inline-end' }],
]);

const byLengthDesc = (names) => [...names].sort((a, b) => b.length - a.length);
const escape = (name) => name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const CSS_PROPERTY_RE = new RegExp(
  '(?:^|[;{}\\s])(' + byLengthDesc(CSS_PROPERTY_RULES.keys()).map(escape).join('|') + ')\\s*:',
  'g',
);
const CSS_KEYWORD_RE = new RegExp(
  '(?:^|[;{}\\s])(' + [...CSS_KEYWORD_RULES.keys()].map(escape).join('|') + ')\\s*:\\s*(left|right)\\b',
  'g',
);
const CAMEL_PROPERTY_RE = new RegExp(
  '\\b(' + byLengthDesc(CAMEL_PROPERTY_RULES.keys()).map(escape).join('|') + ')\\s*[?]?\\s*:',
  'g',
);
const CAMEL_KEYWORD_RE = new RegExp(
  '\\b(' + [...CAMEL_KEYWORD_RULES.keys()].map(escape).join('|') + ')\\s*:\\s*["\'](left|right)["\']',
  'g',
);
/** Position keys are only CSS inside a style object; `{left: "a"}` elsewhere is data. */
const SIDE_KEY_RE = /(?:^|[\s,{])["']?(left|right)["']?\s*[?]?\s*:/g;
/** Openers that start a style object literal: style={{...}}, style: {...}, : CSSProperties = {...}. */
const STYLE_OBJECT_OPEN_RE = /(?:\bstyle\s*[=:]\s*\{|\b\w*[Ss]tyle\s*=\s*\{|:\s*(?:React\.)?CSSProperties\s*=\s*\{)/g;

/**
 * Replace comment bodies with spaces, keeping every index and line break where it was, so a
 * match found in the masked text reports the position it has in the real file.
 *
 * Two masks, because the rule needs both answers: a key is only a key outside strings
 * ("marginLeft: 4" in a message is copy, not a style), while a value is only a value inside
 * one (textAlign: "left"). `blankStrings` picks which.
 */
/**
 * A quote only opens a string where a string can start. Without this, an apostrophe in JSX
 * prose (Don't, it's) opens a string that never closes and blanks the rest of the file.
 */
const STRING_OPENER = /[=(\[{,:?;!&|+\-*/%<>]/;

function mask(source, blankStrings) {
  const out = source.split('');
  const n = source.length;
  let state = 'code';
  let i = 0;
  while (i < n) {
    const c = source[i];
    const next = source[i + 1];
    if (state === 'code') {
      if (c === '/' && next === '/') { out[i] = ' '; out[i + 1] = ' '; i += 2; state = 'line'; continue; }
      if (c === '/' && next === '*') { out[i] = ' '; out[i + 1] = ' '; i += 2; state = 'block'; continue; }
      if (c === '"' || c === "'" || c === '`') {
        let back = i - 1;
        while (back >= 0 && /\s/.test(source[back])) back -= 1;
        if (back < 0 || STRING_OPENER.test(source[back])) { state = c; i += 1; continue; }
      }
      i += 1; continue;
    }
    if (state === 'line') { if (c === '\n') state = 'code'; else out[i] = ' '; i += 1; continue; }
    if (state === 'block') {
      if (c === '*' && next === '/') { out[i] = ' '; out[i + 1] = ' '; i += 2; state = 'code'; continue; }
      if (c !== '\n') out[i] = ' ';
      i += 1; continue;
    }
    if (c === '\\') { if (blankStrings && source[i + 1] !== '\n') out[i + 1] = ' '; i += 2; continue; }
    if (c === state) { state = 'code'; i += 1; continue; }
    if (blankStrings && c !== '\n') out[i] = ' ';
    i += 1;
  }
  return out.join('');
}

/** Comments blanked, strings intact: for matching string values such as textAlign: "left". */
export const maskComments = (source) => mask(source, false);
/** Comments and string bodies blanked: for matching keys, where a string is never a key. */
const maskStrings = (source) => mask(source, true);

function lineStarts(source) {
  const starts = [0];
  for (let i = 0; i < source.length; i += 1) if (source[i] === '\n') starts.push(i + 1);
  return starts;
}

function position(starts, index) {
  let lo = 0;
  let hi = starts.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (starts[mid] <= index) lo = mid; else hi = mid - 1;
  }
  return { line: lo + 1, column: index - starts[lo] + 1 };
}

/** Index just past the brace that closes the one at `open`, or source.length. */
function closeOf(masked, open) {
  let depth = 0;
  for (let i = open; i < masked.length; i += 1) {
    if (masked[i] === '{') depth += 1;
    else if (masked[i] === '}') {
      depth -= 1;
      if (depth === 0) return i + 1;
    }
  }
  return masked.length;
}

function scanStylesheet(file, source, violations, starts) {
  const keys = maskStrings(source);
  const values = maskComments(source);
  const push = (index, token, logical) => {
    const { line, column } = position(starts, index);
    violations.push({ file, line, column, token, logical, kind: 'stylesheet' });
  };
  for (const match of keys.matchAll(CSS_PROPERTY_RE)) {
    const name = match[1];
    push(match.index + match[0].indexOf(name), name, CSS_PROPERTY_RULES.get(name));
  }
  for (const match of values.matchAll(CSS_KEYWORD_RE)) {
    const name = match[1];
    const value = match[2];
    push(match.index + match[0].indexOf(name), name + ':' + value, CSS_KEYWORD_RULES.get(name)[value]);
  }
}

function scanScript(file, source, violations, starts) {
  const keys = maskStrings(source);
  const values = maskComments(source);
  const push = (index, token, logical, kind) => {
    const { line, column } = position(starts, index);
    violations.push({ file, line, column, token, logical, kind });
  };
  for (const match of keys.matchAll(CAMEL_PROPERTY_RE)) {
    const name = match[1];
    push(match.index + match[0].indexOf(name), name, CAMEL_PROPERTY_RULES.get(name), 'style-object');
  }
  for (const match of values.matchAll(CAMEL_KEYWORD_RE)) {
    const name = match[1];
    const value = match[2];
    push(
      match.index + match[0].indexOf(name),
      name + ':"' + value + '"',
      name + ':"' + CAMEL_KEYWORD_RULES.get(name)[value] + '"',
      'style-object',
    );
  }
  for (const open of keys.matchAll(STYLE_OBJECT_OPEN_RE)) {
    const brace = keys.indexOf('{', open.index);
    const end = closeOf(keys, brace);
    const body = keys.slice(brace, end);
    for (const match of body.matchAll(SIDE_KEY_RE)) {
      const name = match[1];
      push(brace + match.index + match[0].indexOf(name), name, name === 'left' ? 'insetInlineStart' : 'insetInlineEnd', 'style-object');
    }
  }
}

/** Scan one file's source. `file` is the repo-relative path used in reports and the baseline. */
export function scanSource(file, source) {
  const starts = lineStarts(source);
  const violations = [];
  if (/\.(css|scss)$/i.test(file)) scanStylesheet(file, source, violations, starts);
  else scanScript(file, source, violations, starts);
  const seen = new Set();
  return violations
    .filter((v) => {
      const key = v.line + ':' + v.column + ':' + v.token;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .sort((a, b) => a.line - b.line || a.column - b.column);
}

export const formatViolation = (v) =>
  v.file + ':' + v.line + ':' + v.column + '  ' + v.token + '  ->  ' + v.logical;

/** Group violations as file -> token -> count, which is the shape the baseline stores. */
export function tally(violations) {
  const files = {};
  for (const v of violations) {
    const tokens = (files[v.file] ??= {});
    tokens[v.token] = (tokens[v.token] ?? 0) + 1;
  }
  return files;
}

/**
 * Compare the tree against the baseline. A violation is only allowed if the baseline already
 * counts it in that file. Fixing one leaves slack; the CLI prints it so the baseline can be
 * tightened. Adding one above the baseline count fails.
 */
export function compareBaseline(violations, baseline) {
  const actual = tally(violations);
  const allowed = baseline.files ?? {};
  const added = [];
  let allowedTotal = 0;
  let actualTotal = 0;
  for (const [file, tokens] of Object.entries(actual)) {
    for (const [token, count] of Object.entries(tokens)) {
      actualTotal += count;
      const budget = allowed[file]?.[token] ?? 0;
      if (count > budget) added.push({ file, token, count, budget });
    }
  }
  for (const [file, tokens] of Object.entries(allowed)) {
    for (const count of Object.values(tokens)) allowedTotal += count;
  }
  return { added, actual, allowed, actualTotal, allowedTotal, slack: allowedTotal - actualTotal };
}

/** Files the rule applies to: shipped web source, not tests, not fixtures. */
export const isScannable = (file) =>
  /\.(ts|tsx|css)$/.test(file) && !/\.test\.(ts|tsx)$/.test(file) && !/\.d\.ts$/.test(file);

/** Every scannable file under `root`, absolute paths. node_modules and .next are skipped. */
export function sourceFiles(root) {
  const out = [];
  const walk = (dir) => {
    for (const entry of readdirSync(dir, {withFileTypes: true})) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) {
        if (entry.name !== 'node_modules' && entry.name !== '.next') walk(full);
      } else if (isScannable(entry.name)) out.push(full);
    }
  };
  walk(root);
  return out.sort();
}

/**
 * Parse `git diff -U0` output into file -> Set of added line numbers. Only added lines are
 * returned: an unchanged violation is the baseline's business, a new one is the author's.
 */
export function addedLinesFromDiff(diffText) {
  const added = new Map();
  let file = null;
  for (const line of diffText.split('\n')) {
    if (line.startsWith('+++ ')) {
      const name = line.slice(4).trim();
      file = name === '/dev/null' ? null : name.replace(/^b\//, '');
      if (file) added.set(file, new Set());
      continue;
    }
    const hunk = /^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/.exec(line);
    if (hunk && file) {
      const start = Number(hunk[1]);
      const count = hunk[2] === undefined ? 1 : Number(hunk[2]);
      for (let i = 0; i < count; i += 1) added.get(file).add(start + i);
    }
  }
  return added;
}
