#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');

const METRICS = ['statements', 'branches', 'functions', 'lines'];

/**
 * Derive a logical module bucket name from an absolute or relative file path.
 * - `src/modules/<name>/...` -> `modules/<name>`
 * - `src/<dir>/...`          -> `<dir>`
 * - `src/<file>`             -> `root`
 * - `libs/<name>/...`        -> `libs/<name>`
 */
function resolveModuleName(filePath, cwd = process.cwd()) {
  const normalized = path.relative(cwd, filePath).split(path.sep).join('/');
  const clean = normalized.startsWith('..')
    ? filePath.split(path.sep).join('/')
    : normalized;

  const moduleMatch = clean.match(/(?:^|\/)src\/modules\/([^/]+)\//);
  if (moduleMatch) {
    return `modules/${moduleMatch[1]}`;
  }

  const srcDirMatch = clean.match(/(?:^|\/)src\/([^/]+)\//);
  if (srcDirMatch) {
    return srcDirMatch[1];
  }

  const libMatch = clean.match(/(?:^|\/)libs\/([^/]+)\//);
  if (libMatch) {
    return `libs/${libMatch[1]}`;
  }

  return 'root';
}

function createEmptyTotals() {
  return {
    files: 0,
    statements: { covered: 0, total: 0 },
    branches: { covered: 0, total: 0 },
    functions: { covered: 0, total: 0 },
    lines: { covered: 0, total: 0 },
  };
}

function toPct(covered, total) {
  if (total === 0) return 100;
  return Math.round((covered / total) * 10000) / 100;
}

/**
 * Aggregate Jest's `coverage-summary.json` object into per-module percentages.
 */
function aggregateByModule(summary, cwd = process.cwd()) {
  const buckets = new Map();

  for (const [filePath, data] of Object.entries(summary)) {
    if (filePath === 'total') continue;
    const mod = resolveModuleName(filePath, cwd);
    if (!buckets.has(mod)) {
      buckets.set(mod, createEmptyTotals());
    }
    const bucket = buckets.get(mod);
    bucket.files += 1;
    for (const metric of METRICS) {
      if (data[metric]) {
        bucket[metric].covered += data[metric].covered || 0;
        bucket[metric].total += data[metric].total || 0;
      }
    }
  }

  const rows = Array.from(buckets.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([name, counts]) => ({
      name,
      files: counts.files,
      statements: toPct(counts.statements.covered, counts.statements.total),
      branches: toPct(counts.branches.covered, counts.branches.total),
      functions: toPct(counts.functions.covered, counts.functions.total),
      lines: toPct(counts.lines.covered, counts.lines.total),
    }));

  const totalRaw = summary.total || {};
  const total = {
    name: 'TOTAL',
    files: rows.reduce((acc, r) => acc + r.files, 0),
    statements: totalRaw.statements ? totalRaw.statements.pct : 0,
    branches: totalRaw.branches ? totalRaw.branches.pct : 0,
    functions: totalRaw.functions ? totalRaw.functions.pct : 0,
    lines: totalRaw.lines ? totalRaw.lines.pct : 0,
  };

  return { rows, total };
}

function formatPct(value) {
  return `${Number(value).toFixed(2)}%`;
}

function formatMarkdownTable({ rows, total }) {
  const header = [
    '### Per-Module Test Coverage Summary',
    '',
    '| Module | Files | Statements | Branches | Functions | Lines |',
    '| --- | ---: | ---: | ---: | ---: | ---: |',
  ];

  const body = rows.map(
    (r) =>
      `| \`${r.name}\` | ${r.files} | ${formatPct(r.statements)} | ${formatPct(r.branches)} | ${formatPct(r.functions)} | ${formatPct(r.lines)} |`,
  );

  const footer = `| **${total.name}** | **${total.files}** | **${formatPct(total.statements)}** | **${formatPct(total.branches)}** | **${formatPct(total.functions)}** | **${formatPct(total.lines)}** |`;

  return [...header, ...body, footer, ''].join('\n');
}

function formatConsoleTable({ rows, total }) {
  const nameWidth = Math.max(
    'Module'.length,
    ...rows.map((r) => r.name.length),
    total.name.length,
  );
  const sep = '-'.repeat(nameWidth + 48);
  const fmtRow = (r) =>
    `${r.name.padEnd(nameWidth)}  ${String(r.files).padStart(5)}  ${formatPct(r.statements).padStart(8)}  ${formatPct(r.branches).padStart(8)}  ${formatPct(r.functions).padStart(8)}  ${formatPct(r.lines).padStart(8)}`;

  const header = `${'Module'.padEnd(nameWidth)}  ${'Files'.padStart(5)}  ${'Stmts'.padStart(8)}  ${'Branch'.padStart(8)}  ${'Funcs'.padStart(8)}  ${'Lines'.padStart(8)}`;

  return [
    header,
    sep,
    ...rows.map(fmtRow),
    sep,
    fmtRow(total),
  ].join('\n');
}

function main() {
  const summaryPath =
    process.argv[2] ||
    path.resolve(process.cwd(), 'coverage', 'coverage-summary.json');

  if (!fs.existsSync(summaryPath)) {
    console.error(`Coverage summary not found at ${summaryPath}`);
    process.exit(1);
  }

  const summary = JSON.parse(fs.readFileSync(summaryPath, 'utf8'));
  const aggregated = aggregateByModule(summary, process.cwd());

  process.stdout.write(`${formatConsoleTable(aggregated)}\n`);

  if (process.env.GITHUB_STEP_SUMMARY) {
    fs.appendFileSync(
      process.env.GITHUB_STEP_SUMMARY,
      `${formatMarkdownTable(aggregated)}\n`,
      'utf8',
    );
  }
}

if (require.main === module) {
  main();
}

module.exports = {
  resolveModuleName,
  aggregateByModule,
  formatMarkdownTable,
  formatConsoleTable,
};
