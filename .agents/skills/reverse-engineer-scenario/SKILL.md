---
name: reverse-engineer-scenario
description: >-
  Reverse-engineer one or more visual scenarios in Sonora and generate or update
  their technical Markdown documentation in `docs/local_references/<scenario_slug>_reverse_engineering.md`.
  Use whenever the user asks to document, reverse-engineer, audit, or refresh
  the technical architecture, formulas, shaders, or music-to-world mappings of
  Sonora's visual scenarios. Optimized for fast, accurate execution without
  context overload.
argument-hint: "[all | <scenario_id>] [create | update]"
disable-model-invocation: false
user-invocable: true
---

# Reverse-Engineer Sonora Scenario

Generate or update a deep, code-verified technical reverse-engineering document for each requested Sonora scenario in `docs/local_references/<scenario_slug>_reverse_engineering.md`.

---

## Hard Rules (Read First — Never Violate)

1. **Code beats comments and memory.** Every constant, formula, uniform name, data type, and line link MUST come directly from code you read in this run. Never guess a number or line range.
2. **Do NOT load unrelated repository docs.** Skip `docs/PRODUCT_SPEC.md`, `docs/TECHNICAL_ARCHITECTURE.md`, `docs/TECH_STACK.md`, and `docs/DEPLOYMENT.md` during extraction — they add >100 KB of context that slows generation and causes details to be dropped. The source code under `src/` is the ground truth.
3. **One scenario per context.** Never read source files of two different scenarios in the same context window.
   - If documenting **2 or more scenarios**, spawn **one parallel subagent (`invoke_subagent` with `TypeName: "self"`) per scenario** right after Step 1.
   - Each subagent reads only its own scenario + shared core files, writes its own Markdown file, and runs the validator script.
4. **Never modify source code or committed docs.** Only create/update files inside `docs/local_references/` (which is gitignored).
5. **Portuguese technical prose** (matching the repo's reference docs), with English code identifiers in backticks, KaTeX math (`$$...$$`), Mermaid `flowchart TD`, GitHub callouts (`> [!NOTE]`, `> [!TIP]`, `> [!IMPORTANT]`), and clickable `file:///` links using forward slashes (`/`).

---

## Step 1 — Inventory Scenarios (1 Command)

Run the deterministic inventory script first (do NOT manually list or count files with shell one-liners):

```bash
node .agents/skills/reverse-engineer-scenario/scripts/inventory-scenarios.mjs
```

Read its JSON output. For each target scenario, note:
- `id`, `label`, `version`, `dir`
- `outputPath` (e.g. `docs/local_references/synthwave_dimension_reverse_engineering.md`)
- `existingDoc`: whether the Markdown already exists and which `documentedVersion` it currently has
- `sizeClass`: `"small"` (≤ 6 `.ts` files) or `"large"` (> 6 `.ts` files)
- `batches`: pre-grouped thematic file batches ready to read in parallel
- `sharedFiles`: the minimal shared infrastructure files to inspect

### Branching after Step 1

- **2+ target scenarios:** Call `invoke_subagent` (`TypeName: "self"`) **once per scenario in the same turn**. Give each subagent:
  - Its exact JSON entry from the inventory script
  - Whether it is in `create` or `update` mode
  - Instruction to follow Steps 2–5 of this `SKILL.md` verbatim and run `validate-doc.mjs` before replying
  Then stop calling tools and wait for all subagents to finish, then run Step 6.
- **1 target scenario (or inside a subagent):** Proceed directly to Step 2.

---

## Step 2 — Load Template, Checklist & Mode Check

Read these two compact skill files in parallel:
- [report-template.md](./resources/report-template.md) — mandatory 7-section layout and syntax rules.
- [extraction-checklist.md](./references/extraction-checklist.md) — exact symbols, formulas, GPU details, and subtle nuances to extract.

### Choosing Create vs. Update Mode

- **Create Mode** (`existingDoc.exists === false`, or user asks for full regeneration, or `version` increased by > 2):
  You will read all files of the scenario and write the full document using `write_file` (`Overwrite: true`).
- **Update Mode** (`existingDoc.exists === true` and user asks to update):
  1. Read the existing `outputPath` first.
  2. Still read the scenario's current `.ts` files in Step 3 to verify every constant, formula, uniform, and `#L...` line number against real code (never trust old numbers blindly).
  3. Update changed sections with `edit_file` (or `write_file` with `Overwrite: true` if > 40% of sections changed), updating the `version` header and all shifted `#L...` links.

---

## Step 3 — Read Source Files Without Context Overload

Always read the minimal shared files once (`analyze.ts`, `timeline.ts`, `dynamics.ts`, `seed.ts`, and optionally `experience.ts` / `world.worker.ts` only for camera/transfer details).

Then read the target scenario's `.ts` files according to `sizeClass`:

### If `sizeClass === "small"` (≤ 6 `.ts` files, e.g. Synthwave)
- Read **all** `.ts` files of the scenario in **1 parallel turn** (split any file > 700 lines into 2 parallel `read_file` calls, e.g. `1..600` and `601..end`).
- Go straight to Step 4.

### If `sizeClass === "large"` (> 6 `.ts` files, e.g. Voxel)
> **Critical for avoiding "lost in the middle":** Do NOT read 25 files and try to remember every number from memory. Process one thematic batch at a time and record a compact **Fact Sheet** as you go!

For each batch in `batches` (`planning`, `worldgen`, `rendering`):
1. Read all files in that batch in **1 parallel turn** (split any file > 700 lines across 2 calls in the same turn).
2. Immediately extract and note (in your working notes or a temporary scratch file in `<appDataDir>/brain/<conversation-id>/scratch/<scenario_id>_facts.md`) the exact constants, formulas, interfaces, shader uniforms, line ranges (`#L...`), and subtle nuances listed in [extraction-checklist.md](./references/extraction-checklist.md).
3. Repeat for the next batch. Only after all batches are extracted, write the final Markdown in Step 4 using those verified facts.

---

## Step 4 — Write or Update the Markdown Document

Follow [report-template.md](./resources/report-template.md) strictly. Every document MUST contain all 7 numbered sections:

1. **Header + Inspected Modules List** (exact `id`, `version`, and clickable `file:///` links to every inspected `.ts` file)
2. **`## 1. Visão Geral da Arquitetura do Pipeline`** (concise intro + `mermaid` `flowchart TD` with **all** node labels wrapped in double quotes `["..."]`)
3. **`## 2. Estágio 1 — Pré-análise de Áudio e Identidade Determinística`** (STFT/FFT params, KaTeX equations, P98 normalization, `SILENCE_LEVEL`, `cyrb128`/seed paths, local noise if any)
4. **`## 3. Estágio 2 — Construção do Caminho Musical e Dinâmica`** (exact parameter tables with values and `#L...` links) + **`## 3.5 Por Dentro da Alquimia Matemática`** (deep-dive subsections `A.`, `B.`, `C.`... with exact equations and `> [!IMPORTANT]` / `> [!TIP]` callouts)
5. **`## 4. Estágio 3 — Geração Procedural de Segmentos`** (Near vs. Far table, continuous fields, geometry/meshing/lighting algorithms, exact descriptor fields)
6. **`## 5. Estágio 4 — Interpretação Musical`** (`interpret()` formula table: param, exact formula, range, smoothing, visual target)
7. **`## 6. Estágio 5 e Tempo Real — Cena Three.js, Shaders GLSL ES 3.00 e Câmera`** (mesh/draw-call table, vertex/fragment GLSL mechanics, uniforms, post-processing stages if any, camera/FOV/tilt)
8. **`## 7. Resumo Técnico: Mapa Música → Mundo e Peculiaridades Descobertas`** (complete signal-to-world mapping table + non-obvious technical discoveries/nuances verified in code)

### Formatting Guardrails (Common Pitfalls to Avoid)
- **Mermaid:** ALWAYS quote labels: `A["1. Análise (analyze.ts)"]` — NEVER `A[1. Análise (analyze.ts)]`.
- **KaTeX:** Use `$$...$$` on its own line for block equations. Escape literal dollar signs in prose as `\$`.
- **Links:** Always use `file:///c:/...` with **forward slashes** (`/`), never backslashes (`\`). Only add `#L10-L20` if you verified those exact line numbers from `read_file`.
- **No placeholders:** Never leave `TODO`, `TBD`, `<...>`, or `"etc."` in place of real parameters or constants.

---

## Step 5 — Validate Deterministically (Mandatory)

Run the validator script on the written/updated file:

```bash
node .agents/skills/reverse-engineer-scenario/scripts/validate-doc.mjs <outputPath>
```

- If exit code is **non-zero**, read every reported `[ERROR]` (missing section, broken `file:///` path, out-of-range `#L...` line number, unquoted Mermaid label, unbalanced `$$`, leftover placeholder), fix them with `edit_file`, and re-run `validate-doc.mjs` until it exits with `0`.
- Also inspect any `[WARN]` lines and fix them if they indicate missing tables, callouts, or equations.

---

## Step 6 — Final Check & Concise Report

1. Run `git status --short` to confirm no tracked repository files were modified.
2. Report concisely:
   - Created/updated file paths (clickable `file:///` links) and scenario versions documented.
   - Validation script result (exit code `0`, link count verified).
   - Any notable technical discrepancies or nuances discovered in the code.
