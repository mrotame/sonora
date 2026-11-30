<!--
Sync Impact Report
- Version change: 1.1.0 -> 1.1.1 (PATCH: updated local supplementary references path to `docs/local_references/LOCAL_REFERENCES.md`)
- Modified principles: None
- Updated rules:
  - Local Supplementary References (`docs/local_references/LOCAL_REFERENCES.md` when present in the local workspace)
- Removed sections: None
- Follow-up TODOs: None
-->

# Sonora Constitution

## Core Principles

### I. World-First Musical Experience (NON-NEGOTIABLE)

Sonora MUST generate a procedural 3D world shaped by the music itself (geometry, architecture,
lighting, particles, atmosphere, and motion) rather than acting as an audio visualizer or
equalizer. Stylization MUST be preferred over photorealism whenever it preserves visual clarity
and efficiency. The experience MUST remain automatic: user-facing controls for DSP mappings,
procedural-generation parameters, or MVP transport actions (pause, resume, seek, rewind,
fast-forward, playback speed) MUST NOT be added; only the persistent audio volume control is
permitted. The first-person camera MUST advance continuously forward along the path with bounded,
independent look axes and automatic slow recentering; secondary entities MUST NOT become a
player-controlled protagonist or hijack the camera route.

**Rationale:** Sonora's portfolio identity depends on an uninterrupted, self-driving audiovisual
journey where musical structure visibly sculpts the environment.

### II. Strict Client-Side Processing & Ephemeral Acquisition Boundary (NON-NEGOTIABLE)

Audio decoding, music analysis, musical intelligence, deterministic world generation, and 3D
rendering MUST execute exclusively on the user's device. The auxiliary backend MUST be strictly
limited to asynchronous audio acquisition, temporary disk handling during active jobs, and file
delivery — it MUST NOT perform audio analysis, procedural generation, or rendering. The audio
source integration MUST remain isolated behind a replaceable adapter layer (supporting prioritized
fallback providers in production and local extraction in development) so the core pipeline is
never permanently coupled to YouTube or any single provider.

**Rationale:** Keeping compute on the client preserves zero-cost/free-tier hosting viability,
avoids server-side media processing liabilities, and isolates brittle third-party extraction logic.

### III. Deterministic World Identity & Stateless Reconstruction (NON-NEGOTIABLE)

Audio identity MUST be computed as the `SHA-256` hash of the exact delivered audio file bytes
before decoding — never from the source URL and never from decoded PCM samples. Leading and
trailing silence MUST be preserved without automatic trimming or volume normalization. World seeds
MUST derive deterministically from `(audioIdentity, scenarioId, scenarioVersion,
generationVersion)` using named, versioned sub-seed paths (`deriveSeed`) and stateless or scoped
seeded PRNGs; ambient `Math.random()` MUST NOT be used in procedural generation. Segment and
visual state MUST be reconstructible at any arbitrary timestamp `t` independently of frame
history, frame rate, or segment load order. Same-environment reproducibility is mandatory; minor
cross-browser decoder numeric variance is accepted.

**Rationale:** Byte-based identity and stateless time evaluation guarantee reproducible worlds,
seamless segment streaming, and debuggable procedural output without storing world state.

### IV. Modular Scenario & Renderer Isolation

Every visual scenario MUST separate pure, DOM-free deterministic generation logic (`logic.ts`,
`path.ts`, and supporting pure modules safe for Web Worker and Node execution) from main-thread
Three.js rendering (`scene.ts` and GPU helpers). Generic infrastructure (audio analysis,
`Timeline`, world seeding, `SegmentManager`, `Experience` controller) MUST remain agnostic of
scenario-specific visuals. Scenarios MUST NOT decode audio, own the playback clock, or import
from one another. Functionality SHOULD only be promoted from a scenario into shared infrastructure
when a second concrete scenario requires it.

**Rationale:** Strict separation allows scenarios to express completely distinct visual languages
and musical mappings without tangling or duplicating core infrastructure.

### V. Ephemeral Music Data & Privacy Discipline

Neither the client nor the backend MUST persist music catalogs, playback history, source URLs,
audio hashes/fingerprints, canonical PCM buffers, or music-analysis results. Temporary in-memory
or in-flight disk data MUST be discarded once its operational purpose is fulfilled. The sole
permitted persistent music storage is the size-bounded, browser-local IndexedDB audio-byte cache
(`sonora-audio-cache`, 500 MB LRU, treated as a cache miss on any error), and audio identity MUST
still be recomputed from bytes on every execution. Non-music UI preferences (such as `localStorage`
volume) and ephemeral operational server counters (egress limits) are outside this restriction.

**Rationale:** Avoiding persistent media catalogs and server-side user data keeps the prototype
simple, private, and legally/operationally minimal.

### VI. Lean Native Stack & Zero-Bloat Dependencies

TypeScript MUST remain the single primary language across frontend, Web Worker, shared contracts,
backend, and unit tests. React owns UI composition and application lifecycle; Three.js (WebGL 2
and GLSL ES 3.00) owns the 3D scene graph and render loop directly — React Three Fiber, SSR or
full-stack frameworks, and high-frequency React state updates in place of the render loop MUST NOT
be introduced. Native browser APIs (Web Audio API, Web Crypto, IndexedDB, Web Workers) and
Node.js `>=24` built-ins (`node:http`, `node:test`, native TypeScript type stripping with zero
runtime npm dependencies in `server/`) MUST be preferred over third-party packages. New
dependencies, post-processing libraries, or Rust/WebAssembly modules MUST NOT be adopted without
profiling evidence and an approved ADR in `docs/TECH_STACK.md`.

**Rationale:** A minimal, native-first stack reduces maintenance overhead, keeps the backend build-
free and portable, and preserves direct control over audio and GPU pipelines.

### VII. Invariant-Driven Testing & Execution Discipline

Automated unit tests (`npm test` via `node --test`) MUST validate architectural invariants on pure
modules — including deterministic seeding, segment reproducibility, seam continuity, arbitrary-time
reconstruction (`timeAt`), order-independence, and backend acquisition/rate-limit contracts — not
merely isolated helpers. The baseline execution model MUST consist of the main thread plus one
dedicated Web Worker (`src/world/generation/world.worker.ts`) communicating via typed messages;
Worker failures MUST be treated as fatal errors that return the user to the initial screen. GPU
and audio resources MUST be disposed deliberately when segments leave the retention window or when
an experience ends.

**Rationale:** Testing structural invariants in pure Node tests catches determinism and seam
regressions early, while a single-Worker model and explicit disposal keep memory bounded.

## Technology & Operational Constraints

- **Approved Baseline (`docs/TECH_STACK.md`):** TypeScript, React, Vite, `npm` with a single
  committed `package-lock.json` (no competing package managers or lockfiles), Three.js targeting
  WebGL 2 and GLSL ES 3.00, Web Audio API (`44,100 Hz` stereo Float32 planar non-interleaved PCM),
  in-house TypeScript audio analysis, and Node.js `>=24` with native type stripping for `server/`,
  `tests/`, and `tools/`.
- **Version-Verified Graphics Policy:** Three.js classes, WebGL 2 capabilities, and GLSL ES 3.00
  features MUST be verified against the exact installed Three.js version and Khronos/MDN
  specifications rather than assumed from memory or external snippets.
- **Performance Target:** 60 FPS at 1080p across desktop and mobile devices. Prefer instancing,
  reusable geometry, and restrained shader complexity; profile before introducing optimization
  complexity (such as additional Workers, dynamic resolution, or WASM).
- **Public-Repository & Free-Tier Guardrails (`docs/DEPLOYMENT.md`):** Real GCP project IDs,
  numbers, billing accounts, service emails, service URLs, and API keys MUST NEVER be committed to
  the repository. CI/CD MUST authenticate via keyless OIDC (Workload Identity Federation) and
  inject runtime secrets from GCP Secret Manager. Backend deployments MUST preserve single-origin
  CORS (`ALLOWED_ORIGIN`) and free-tier Cloud Run bounds (`--max-instances=1`, `--cpu=1`,
  `--memory=512Mi`); `--no-cpu-throttling` and `--min-instances` MUST NOT be added without an
  explicit cost review.

## Development Workflow & Quality Gates

- **Mandatory Verification Gates:** `npm run typecheck` (covering both `tsconfig.json` and
  `tsconfig.server.json`), `npm test`, and `npm run build` MUST pass before merging or deploying.
  Never claim tests, builds, or visual/GPU verification succeeded unless actually executed.
- **Scenario & Generation Versioning:** Any change to deterministic world-generation logic that
  alters generated output for the same audio MUST increment the affected `scenarioVersion` (or
  `generationVersion`).
- **Documentation Authority & Synchronization:** Preserve the distinction between `DECIDED`,
  `RECOMMENDED`, `PROPOSED`, and `OPEN` across `docs/PRODUCT_SPEC.md`,
  `docs/TECHNICAL_ARCHITECTURE.md`, `docs/TECH_STACK.md`, and `docs/DEPLOYMENT.md`. Do not
  silently promote proposals to decisions. Consolidate all significant approved stack/architecture
  decisions as ADRs in `docs/TECH_STACK.md` rather than creating separate ADR files.
- **Local Supplementary References:** When `docs/local_references/LOCAL_REFERENCES.md` is present
  in the local workspace (inside the gitignored `docs/local_references/` directory, not committed to
  the public repository), agents MUST read and consult the references, prompts, and inputs listed
  there before designing, creating, or modifying visual scenarios or music-to-world mappings.
  Concepts drawn from local references MUST be adapted independently and MUST remain strictly
  compliant with Core Principles I–VII.
- **Focused Scope:** Avoid unrelated refactors during focused tasks and do not expand MVP scope
  without discussing trade-offs first.

## Governance

This constitution supersedes ad-hoc conventions and `RECOMMENDED` guidance whenever a conflict
arises. Runtime agent instructions in `AGENTS.md` complement this constitution for day-to-day
execution rules.

- **Amendment Procedure:** Any change that adds, removes, or redefines a Core Principle or
  constraint MUST be explicitly approved by the project owner, recorded in this file with an
  updated semantic version and `Last Amended` date, and synchronized with the relevant documents
  under `docs/` (`PRODUCT_SPEC.md`, `TECHNICAL_ARCHITECTURE.md`, `TECH_STACK.md`, `DEPLOYMENT.md`).
- **Versioning Policy:**
  - `MAJOR`: Backward-incompatible removal or redefinition of a Core Principle or non-negotiable
    constraint.
  - `MINOR`: Addition of a new Core Principle, section, or materially expanded governance rule.
  - `PATCH`: Clarifications, wording refinements, or non-semantic corrections.
- **Compliance Review:** Every `/speckit-specify`, `/speckit-plan`, and `/speckit-tasks` artifact
  and every code review MUST verify alignment with Principles I–VII and the Technology &
  Operational Constraints above. Any justified exception MUST be documented explicitly in the
  plan/ADR before implementation.

**Version**: 1.1.1 | **Ratified**: 2026-11-29 | **Last Amended**: 2026-11-29
