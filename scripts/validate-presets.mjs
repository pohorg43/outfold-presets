#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = process.cwd();
const args = process.argv.slice(2);
const outfoldIdx = args.indexOf('--outfold-dir');
const outfoldDir = outfoldIdx >= 0 && args[outfoldIdx + 1] ? path.resolve(args[outfoldIdx + 1]) : '';

function walkPresetFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  const files = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const abs = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...walkPresetFiles(abs));
    else if (entry.isFile() && entry.name.endsWith('.json')) files.push(abs);
  }
  return files;
}

// Always validate repo metadata JSON syntax
JSON.parse(fs.readFileSync(path.join(ROOT, 'schema/preset-v1.schema.json'), 'utf8'));
const lifecycle = JSON.parse(fs.readFileSync(path.join(ROOT, 'lifecycle.json'), 'utf8'));
if (lifecycle?.schemaVersion !== 1 || typeof lifecycle.overrides !== 'object' || Array.isArray(lifecycle.overrides)) {
  throw new Error('Invalid lifecycle.json: expected schemaVersion: 1 and overrides object');
}

const files = walkPresetFiles(path.join(ROOT, 'presets'));
if (files.length === 0) {
  console.log('[OK] 0 presets found in presets/ — nothing to validate.');
  process.exit(0);
}

if (!outfoldDir) {
  throw new Error('Missing --outfold-dir <path> to load outfold preset verifier');
}
const storeMod = await import(pathToFileURL(path.join(outfoldDir, 'src/presets/store.mjs')).href);
const seenIds = new Set();
let failed = 0;

for (const file of files) {
  const rel = path.relative(ROOT, file).replace(/\\/g, '/');
  const res = storeMod.verifyPresetFile(file, { allowOutdatedCompat: true });
  if (!res.ok) {
    failed++;
    console.error(`[FAIL] ${rel}`);
    for (const err of res.errors) console.error(`  - ${err}`);
    continue;
  }
  if (seenIds.has(res.preset.id)) {
    failed++;
    console.error(`[FAIL] ${rel}: duplicate preset id "${res.preset.id}"`);
    continue;
  }
  seenIds.add(res.preset.id);
  const compatNote = res.compat && !res.compat.ok ? ` [WARN compat: ${res.compat.issues.join('; ')}]` : '';
  console.log(`[OK] ${rel} (${res.summary.passed}/${res.summary.total} tests, median ${res.summary.medianTokenSavingsPct}%)${compatNote}`);
}

if (failed > 0) {
  console.error(`\nValidation failed for ${failed}/${files.length} preset(s).`);
  process.exit(1);
}
console.log(`\n[OK] All ${files.length} preset(s) passed validation.`);
