#!/usr/bin/env node
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = process.cwd();
const args = process.argv.slice(2);
const checkOnly = args.includes('--check');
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

const lifecycle = JSON.parse(fs.readFileSync(path.join(ROOT, 'lifecycle.json'), 'utf8'));
const overrides = lifecycle?.overrides || {};
const indexFile = path.join(ROOT, 'index.json');
const existing = fs.existsSync(indexFile) ? JSON.parse(fs.readFileSync(indexFile, 'utf8')) : null;
const existingById = new Map(Array.isArray(existing?.presets) ? existing.presets.map((p) => [p.id, p]) : []);

let verifyPresetObject = null;
if (outfoldDir && fs.existsSync(path.join(outfoldDir, 'src/presets/store.mjs'))) {
  ({ verifyPresetObject } = await import(pathToFileURL(path.join(outfoldDir, 'src/presets/store.mjs')).href));
}

const files = walkPresetFiles(path.join(ROOT, 'presets'));
const presets = [];
for (const file of files) {
  const rel = path.relative(ROOT, file).replace(/\\/g, '/');
  const buf = fs.readFileSync(file);
  const sha256 = crypto.createHash('sha256').update(buf).digest('hex');
  const obj = JSON.parse(buf.toString('utf8'));
  const ov = overrides[obj.id] || {};
  let stats = { fixtures: Array.isArray(obj.tests) ? obj.tests.length : 0, medianTokenSavingsPct: 0 };
  if (verifyPresetObject) {
    const v = verifyPresetObject(obj, { rawBytes: buf.length, allowOutdatedCompat: true });
    stats = { fixtures: v.summary.total, medianTokenSavingsPct: v.summary.medianTokenSavingsPct };
  } else if (existingById.get(obj.id)?.sha256 === sha256 && existingById.get(obj.id)?.stats) {
    stats = existingById.get(obj.id).stats;
  }
  presets.push({
    id: obj.id,
    version: obj.version,
    path: rel,
    sha256,
    title: obj.title || obj.id,
    description: obj.description || '',
    details: typeof obj.details === 'string' ? obj.details : '',
    tags: Array.isArray(obj.tags) ? obj.tags : [],
    author: obj.author || '',
    compat: obj.compat || {},
    status: ov.status || 'active',
    supersededBy: ov.supersededBy || null,
    stats
  });
}

presets.sort((a, b) => a.id.localeCompare(b.id));
const samePresets = existing && JSON.stringify(existing.presets) === JSON.stringify(presets);
const next = {
  schemaVersion: 1,
  generatedAt: samePresets ? existing.generatedAt : new Date().toISOString(),
  presets
};
const rendered = JSON.stringify(next, null, 2) + '\n';

if (checkOnly) {
  const cur = fs.existsSync(indexFile) ? fs.readFileSync(indexFile, 'utf8') : '';
  if (!samePresets || cur !== rendered) {
    console.error('[FAIL] index.json is out of date. Run `node scripts/build-index.mjs`.');
    process.exit(1);
  }
  console.log(`[OK] index.json is up to date (${presets.length} preset(s)).`);
  process.exit(0);
}

fs.writeFileSync(indexFile, rendered, 'utf8');
console.log(`[OK] Wrote index.json (${presets.length} preset(s)).`);
