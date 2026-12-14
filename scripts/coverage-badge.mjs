/* global console, process */
// Writes a shields.io endpoint badge for line coverage, from Vitest's
// json-summary report: `node scripts/coverage-badge.mjs <out.json>`.
// The Pages workflow publishes it next to the demo; the README's badge reads it.
import { readFileSync, writeFileSync } from 'node:fs';

const out = process.argv[2] ?? 'coverage/badge.json';
const summary = JSON.parse(readFileSync('coverage/coverage-summary.json', 'utf8'));
const pct = Math.floor(summary.total.lines.pct);
const color = pct >= 90 ? 'brightgreen' : pct >= 75 ? 'green' : pct >= 60 ? 'yellow' : 'red';
writeFileSync(out, JSON.stringify({ schemaVersion: 1, label: 'coverage', message: `${pct}%`, color }));
console.log(`coverage ${pct}% -> ${out}`);
