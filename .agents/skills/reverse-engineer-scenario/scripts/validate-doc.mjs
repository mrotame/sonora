#!/usr/bin/env node
// Deterministic Markdown validator for scenario reverse-engineering docs.
// Zero dependencies (Node.js >= 24). Exits 0 on pass, 1 on any error.
// Usage: node .agents/skills/reverse-engineer-scenario/scripts/validate-doc.mjs <path-to-md>

import fs from 'node:fs';
import path from 'node:path';

const targetArg = process.argv[2];
if (!targetArg) {
  console.error('Usage: node validate-doc.mjs <markdown-file>');
  process.exit(1);
}

const docPath = path.resolve(targetArg);
if (!fs.existsSync(docPath)) {
  console.error(`[ERROR] File not found: ${docPath}`);
  process.exit(1);
}

const content = fs.readFileSync(docPath, 'utf8');
const lines = content.split(/\r?\n/);

const errors = [];
const warnings = [];

// 1. Check required sections (## 1. .. ## 7.)
for (let s = 1; s <= 7; s++) {
  const re = new RegExp(`^##\\s+${s}\\.\\s+`, 'm');
  if (!re.test(content)) {
    errors.push(`Missing required section header: "## ${s}. ..."`);
  }
}
if (!/^#\s+Engenharia Reversa:/m.test(content)) {
  warnings.push('Top title does not start with "# Engenharia Reversa:"');
}
if (!/`version:\s*\d+`/.test(content)) {
  errors.push('Missing scenario version badge in header (expected "`version: <number>`").');
}

// 2. Check leftover placeholders (ignoring KaTeX braces inside $$...$$ or $...$)
const strippedMath = content.replace(/\$\$[\s\S]*?\$\$/g, '').replace(/\$[^$\n]+\$/g, '');
for (const m of strippedMath.matchAll(/\bTODO\b|\bTBD\b|\{placeholder\}|\{valor exato\}|\{fórmula exata\}|\{Scenario Label\}/g)) {
  errors.push(`Leftover placeholder found: "${m[0]}"`);
}

// 3. Check Mermaid diagram presence & quoted labels
const mermaidBlocks = [...content.matchAll(/```mermaid\r?\n([\s\S]*?)```/g)];
if (mermaidBlocks.length === 0) {
  errors.push('Missing ```mermaid flowchart block in Section 1.');
} else {
  for (const [idx, block] of mermaidBlocks.entries()) {
    const body = block[1];
    if (!/flowchart\s+(TD|LR)/.test(body)) {
      errors.push(`Mermaid block #${idx + 1} must use "flowchart TD" or "flowchart LR".`);
    }
    const bodyLines = body.split(/\r?\n/);
    for (const [li, line] of bodyLines.entries()) {
      // Detect unquoted node label containing parentheses or brackets: e.g. A[Step (foo)]
      const unquotedNode = line.match(/\b[A-Za-z0-9_]+\[([^"\]]*[\(\)][^"\]]*)\]/);
      if (unquotedNode) {
        errors.push(`Mermaid block #${idx + 1} line ${li + 1}: unquoted label with parentheses -> wrap in ["..."].`);
      }
    }
  }
}

// 4. Check balanced $$ KaTeX blocks
const displayMathFences = lines.filter((l) => l.trim() === '$$' || /^\$\$[^$]+\$\$$/.test(l.trim()));
const standaloneDollarLines = lines.filter((l) => l.trim() === '$$').length;
if (standaloneDollarLines % 2 !== 0) {
  errors.push(`Unbalanced standalone "$$" KaTeX delimiter lines (count: ${standaloneDollarLines}).`);
}
if (displayMathFences.length === 0 && !/\$\$[\s\S]+?\$\$/.test(content)) {
  warnings.push('No display KaTeX equations ($$...$$) found.');
}

// 5. Check file:/// links: forward slashes, file exists on disk, line numbers in bounds
let linkCount = 0;
const lineCountCache = new Map();
const getFileLines = (p) => {
  if (!lineCountCache.has(p)) {
    lineCountCache.set(p, fs.readFileSync(p, 'utf8').split(/\r?\n/).length);
  }
  return lineCountCache.get(p);
};

for (const [lineIdx, line] of lines.entries()) {
  for (const m of line.matchAll(/\[([^\]]+)\]\((file:\/\/\/[^)]+)\)/g)) {
    linkCount++;
    const url = m[2];
    if (url.includes('\\')) {
      errors.push(`Line ${lineIdx + 1}: file:/// link contains backslash: ${url}`);
      continue;
    }
    const [rawFile, fragment] = url.slice('file:///'.length).split('#');
    const decoded = decodeURIComponent(rawFile);
    // On Windows paths like c:/Users/..., resolve works directly; on POSIX prepend /
    const fsPath = /^[A-Za-z]:\//.test(decoded) ? decoded : `/${decoded}`;
    if (!fs.existsSync(fsPath)) {
      errors.push(`Line ${lineIdx + 1}: linked file does not exist: ${fsPath}`);
      continue;
    }
    if (fragment) {
      const lm = fragment.match(/^L(\d+)(?:-L(\d+))?$/);
      if (!lm) {
        errors.push(`Line ${lineIdx + 1}: malformed line fragment "#${fragment}" in ${url}`);
      } else {
        const start = Number(lm[1]);
        const end = lm[2] ? Number(lm[2]) : start;
        const maxLines = getFileLines(fsPath);
        if (start < 1 || end < start || end > maxLines) {
          errors.push(`Line ${lineIdx + 1}: line range #${fragment} out of bounds for ${path.basename(fsPath)} (1..${maxLines}).`);
        }
      }
    }
  }
}

if (linkCount < 3) {
  errors.push(`Too few clickable file:/// links (${linkCount}); expected links to inspected source modules.`);
}

// 6. Structural quality checks (warnings)
const tableHeaderCount = (content.match(/^\|[\s:-]+\|/gm) || []).length;
if (tableHeaderCount < 3) {
  warnings.push(`Only ${tableHeaderCount} Markdown tables found (expected parameter, segment, interpret, and summary tables).`);
}
const calloutCount = (content.match(/^\s*>\s*\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]/gm) || []).length;
if (calloutCount === 0) {
  warnings.push('No GitHub callouts (> [!NOTE] / [!TIP] / [!IMPORTANT]) found.');
}

// Report
console.log(`Validated: ${docPath}`);
console.log(`Stats: ${lines.length} lines | ${Buffer.byteLength(content, 'utf8')} bytes | ${linkCount} file:/// links verified | ${tableHeaderCount} tables | ${calloutCount} callouts`);
for (const w of warnings) console.log(`[WARN] ${w}`);
for (const e of errors) console.error(`[ERROR] ${e}`);

if (errors.length > 0) {
  console.error(`FAILED with ${errors.length} error(s).`);
  process.exit(1);
}
console.log('PASSED.');
