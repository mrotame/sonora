#!/usr/bin/env node
// Deterministic scenario inventory for the `reverse-engineer-scenario` skill.
// Zero dependencies (Node.js >= 24). Prints JSON describing all registered scenarios,
// their files, line counts, pre-grouped reading batches, and target doc status.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '../../../..');
const scenariosDir = path.join(repoRoot, 'src', 'scenarios');
const registryPath = path.join(scenariosDir, 'registry.ts');
const localRefDir = path.join(repoRoot, 'docs', 'local_references');

const toForward = (p) => p.replaceAll('\\', '/');
const countLines = (filePath) => fs.readFileSync(filePath, 'utf8').split(/\r?\n/).length;

function slugify(label) {
  return label
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

function classifyBatch(fileName) {
  const lower = fileName.toLowerCase();
  if (/^(logic|path|schedule|beats|cavemask|cavepulse|rails|netherposts|dynamics)\.ts$/.test(lower)) {
    return 'planning';
  }
  if (/^(scene|post|atmosphere|skyglsl|cloudnoise|textures|minecart)\.ts$/.test(lower)) {
    return 'rendering';
  }
  return 'worldgen';
}

function parseRegistry() {
  const src = fs.readFileSync(registryPath, 'utf8');
  // Map imported logic identifier -> scenario subdirectory
  const logicImports = new Map();
  for (const m of src.matchAll(/import\s*\{\s*(\w+)\s*\}\s*from\s*['"]\.\/([^/'"]+)\/logic\.ts['"]/g)) {
    logicImports.set(m[1], m[2]);
  }
  // Extract each scenario entry { logic: X ..., label: 'Y' }
  const entries = [];
  for (const m of src.matchAll(/\{\s*logic:\s*(\w+)[^}]*?label:\s*['"]([^'"]+)['"][^}]*?\}/gs)) {
    const logicVar = m[1];
    const label = m[2];
    const dir = logicImports.get(logicVar);
    if (dir) entries.push({ dir, label, logicVar });
  }
  return entries;
}

function parseLogicMeta(logicPath) {
  const src = fs.readFileSync(logicPath, 'utf8');
  const idMatch = src.match(/\bid\s*:\s*['"]([^'"]+)['"]/);
  const versionMatch = src.match(/\bversion\s*:\s*(\d+)/);
  return {
    id: idMatch ? idMatch[1] : null,
    version: versionMatch ? Number(versionMatch[1]) : null,
  };
}

function inspectExistingDoc(docPath) {
  if (!fs.existsSync(docPath)) {
    return { exists: false, documentedVersion: null, bytes: 0, lines: 0 };
  }
  const content = fs.readFileSync(docPath, 'utf8');
  const verMatch = content.match(/`version:\s*(\d+)`/);
  return {
    exists: true,
    documentedVersion: verMatch ? Number(verMatch[1]) : null,
    bytes: Buffer.byteLength(content, 'utf8'),
    lines: content.split(/\r?\n/).length,
  };
}

function listTsFiles(dirPath) {
  const results = [];
  const walk = (cur) => {
    for (const entry of fs.readdirSync(cur, { withFileTypes: true })) {
      const full = path.join(cur, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile() && entry.name.endsWith('.ts')) results.push(full);
    }
  };
  walk(dirPath);
  results.sort((a, b) => a.localeCompare(b));
  return results.map((full) => ({
    name: path.relative(dirPath, full).replaceAll('\\', '/'),
    path: toForward(full),
    lines: countLines(full),
  }));
}

const sharedPaths = [
  'src/audio/analysis/analyze.ts',
  'src/audio/intelligence/timeline.ts',
  'src/scenarios/dynamics.ts',
  'src/world/identity/seed.ts',
  'src/world/generation/world.worker.ts',
  'src/experience/controller/experience.ts',
  'src/experience/hud/speedGraph.ts',
  'src/experience/camera/lookState.ts',
].filter((rel) => fs.existsSync(path.join(repoRoot, rel)));

const sharedFiles = sharedPaths.map((rel) => {
  const full = path.join(repoRoot, rel);
  return { rel, path: toForward(full), lines: countLines(full) };
});

const scenarios = parseRegistry().map(({ dir, label }) => {
  const fullDir = path.join(scenariosDir, dir);
  const logicPath = path.join(fullDir, 'logic.ts');
  const meta = parseLogicMeta(logicPath);
  const files = listTsFiles(fullDir);
  const slug = slugify(label);
  const outputPath = path.join(localRefDir, `${slug}_reverse_engineering.md`);
  const existingDoc = inspectExistingDoc(outputPath);

  const batches = { planning: [], worldgen: [], rendering: [] };
  for (const f of files) {
    batches[classifyBatch(path.basename(f.name))].push(f);
  }
  const nonEmptyBatches = Object.fromEntries(Object.entries(batches).filter(([, list]) => list.length > 0));

  return {
    id: meta.id,
    label,
    dir,
    version: meta.version,
    fileCount: files.length,
    totalLines: files.reduce((s, f) => s + f.lines, 0),
    sizeClass: files.length <= 6 ? 'small' : 'large',
    outputPath: toForward(outputPath),
    existingDoc,
    recommendedMode:
      !existingDoc.exists || (meta.version !== null && existingDoc.documentedVersion !== null && meta.version - existingDoc.documentedVersion > 2)
        ? 'create'
        : 'update',
    batches: nonEmptyBatches,
  };
});

const output = {
  repoRoot: toForward(repoRoot),
  scenarioCount: scenarios.length,
  parallelSubagentsRecommended: scenarios.length >= 2,
  sharedFiles,
  scenarios,
};

console.log(JSON.stringify(output, null, 2));
