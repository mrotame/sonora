# Sonora - Technology Stack Decisions

> **Document purpose:** consolidate the approved technology Architecture Decision Records (ADRs) for the Sonora project.
>
> **Status convention:** every ADR below records an approved technology decision (`DECIDED`). Proposals and unresolved implementation details remain in `TECHNICAL_ARCHITECTURE.md` and must not be treated as approved merely because they appear in a diagram or example.
>
> **Important distinction:** approved ADRs are the selected technology baseline. Architecture patterns labeled `RECOMMENDED` in `TECHNICAL_ARCHITECTURE.md` are non-mandatory guidance. An implementation agent may replace those recommendations when it identifies a concrete technical improvement, while preserving approved product requirements and ADR decisions or explicitly proposing a revision to an ADR if evidence warrants it. The execution model (Main Thread / one Worker / no AudioWorklet) is `DECIDED` in `TECHNICAL_ARCHITECTURE.md` Section 12, not merely recommended.

## Decision summary

| ADR | Decision | Status |
|---|---|---|
| 0001 | TypeScript as primary language | DECIDED |
| 0002 | React as application framework | DECIDED |
| 0003 | Vite as build system | DECIDED |
| 0004 | npm as package manager | DECIDED |
| 0005 | Three.js + WebGL 2 + GLSL ES 3.00 | DECIDED |
| 0006 | Web Audio API for decoding and canonical PCM conversion | DECIDED |
| 0007 | In-house TypeScript audio analysis | DECIDED |
| 0008 | Acquisition backend: Node.js + TypeScript with yt-dlp | DECIDED |
| 0009 | Audio identity from the delivered file bytes (amends 0006) | DECIDED |
| 0010 | Local audio cache in IndexedDB | DECIDED |
| 0011 | Hosting: GitHub Pages (frontend) and Cloud Run (backend), deployed by GitHub Actions | DECIDED |
| 0012 | Audio acquisition through third-party RapidAPI APIs with fallback (amends 0008) | DECIDED |
| 0013 | Opt-in version-independent song signature seeding for scenarios | DECIDED |

---

# ADR 0001 - TypeScript as Primary Language

- **Status:** DECIDED
- **Decision date:** 2026-11-13

## Context

Sonora is composed of multiple cooperating systems: audio acquisition and processing, music intelligence, deterministic world identity, procedural generation, scenario-specific interpretation, 3D rendering, and experience orchestration. These systems exchange structured data such as audio features, timeline events, seeds, scenario configuration, segment descriptors, and world state.

The project benefits from explicit contracts between modules and reliable refactoring as the architecture evolves.

## Decision

**TypeScript is the primary programming language for the Sonora application.**

## Rationale

- Static types help define and maintain contracts between the project's systems.
- TypeScript integrates directly with the browser and the JavaScript ecosystem used by React, Vite, and Three.js.
- Types improve editor assistance, navigation, refactoring, and early detection of inconsistent interfaces.
- It allows the project to remain within one primary language while its audio, procedural, and rendering subsystems mature.

## Consequences

- Shared interfaces and domain types should be explicit and owned by appropriate modules.
- Runtime validation is still required at untrusted boundaries; TypeScript types do not validate runtime data.
- TypeScript's types do not inherently make JavaScript execution faster.
- Rust/WebAssembly is not part of the initial baseline. It may be reconsidered only if profiling identifies a workload where it provides a justified benefit.
- Node.js `>=24` runs server, test, and dev-tool `.ts` files directly via native type stripping (`erasableSyntaxOnly` in `tsconfig.server.json`), requiring no server build step; unit tests use Node's built-in test runner (`node --test`).

---

# ADR 0002 - React as Application Framework

- **Status:** DECIDED
- **Decision date:** 2026-11-14

## Context

Sonora needs an application layer for URL input, scenario selection, loading/preparation states, experience lifecycle, and user interaction. The 3D rendering engine has separate requirements and should not be coupled to the UI framework's rendering lifecycle.

The product is client-side and does not currently require server-side rendering, server components, or a full-stack application framework.

## Decision

**React is the application UI framework.** Three.js remains an independent rendering system and will be integrated directly. React Three Fiber is not part of the initial baseline.

## Rationale

- React provides a mature component model for the application's screens and lifecycle states.
- It integrates well with TypeScript and Vite.
- Keeping Three.js independent preserves control over the render loop, scene lifecycle, camera, and GPU resources.
- There is no current product requirement that justifies introducing a server-oriented full-stack framework.

## Consequences

- React owns UI composition, DOM interaction, and application-level state.
- Three.js owns the 3D scene, camera/rendering objects, and frame-by-frame rendering.
- React state should not be updated as a substitute for a high-frequency render loop.
- Communication between the application and renderer must use explicit interfaces and lifecycle boundaries.
- Server-side rendering and full-stack framework features are not part of the initial architecture unless a future requirement justifies them.

---

# ADR 0003 - Vite as Build System

- **Status:** DECIDED
- **Decision date:** 2026-11-14

## Context

The application is a browser-based React experience. Its main workloads—audio processing, music analysis, procedural generation, and 3D rendering—run on the user's device. The project does not currently need a server-rendering build pipeline or a framework-provided application server.

The development workflow should support fast startup and feedback while producing optimized client-side assets for deployment.

## Decision

**Vite is the development server and build system for Sonora.** It will be used with React and TypeScript.

## Rationale

- Vite provides a lightweight client-side development/build workflow suited to a browser application.
- It offers fast development startup and hot module replacement.
- It produces production assets without requiring a full-stack framework.
- It integrates with React and TypeScript.

## Consequences

- Vite is a build/development tool, not a replacement for React.
- The project must include an explicit TypeScript type-checking step (`npm run typecheck`, which runs `tsc --noEmit` on both `tsconfig.json` and `tsconfig.server.json`) because Vite transpiles TypeScript but does not perform full type checking by itself.
- Current setup: Vite 8.3 with `@vitejs/plugin-react` 6.3 (`vite.config.ts`), `npm run build` runs `npm run typecheck && vite build`, and the dev server proxies `/api` to `http://127.0.0.1:8787`.
- The initial application is client-rendered; server-side rendering is not required by this decision.

---

# ADR 0004 - npm as Package Manager

- **Status:** DECIDED
- **Decision date:** 2026-11-14

## Context

The project needs a package manager for installing, updating, and locking JavaScript/TypeScript dependencies. pnpm was considered for its package-store efficiency and strict dependency layout. The user has existing familiarity with npm and Yarn and prefers to use a familiar tool unless the alternative provides a compelling project-specific advantage.

## Decision

**npm is the package manager for Sonora.**

## Rationale

- npm is familiar to the project owner and is broadly supported across the JavaScript ecosystem.
- It is sufficient for the current application architecture and expected dependency structure.
- The additional storage and workspace benefits of pnpm do not justify introducing a less familiar workflow at this stage.

## Consequences

- Commit and maintain `package-lock.json` to make dependency installation reproducible.
- Use npm consistently for project scripts and dependency management.
- Do not mix package managers or commit competing lockfiles.
- Reconsider the choice only if future repository/workspace requirements demonstrate a concrete need.

---

# ADR 0005 - Three.js, WebGL 2, and GLSL ES 3.00

- **Status:** DECIDED
- **Decision date:** 2026-11-14

## Context

Sonora requires procedural 3D environments, camera control, custom geometry and materials, instancing, shader-driven visual effects, and dynamic segment management. The project's visual systems should remain under application-level control rather than depending on a game-engine-style framework that owns the complete experience.

The project owner also identified documentation quality and precision as a key selection criterion, particularly to reduce unsupported assumptions and incorrect API usage during AI-assisted development.

## Decision

The initial 3D rendering stack is:

- **3D library:** Three.js.
- **Graphics API:** WebGL 2.
- **Shader language:** GLSL ES 3.00.
- **Integration:** direct Three.js integration, independent from React's component/render cycle; React Three Fiber is not part of the initial baseline.
- **WebGPU:** not part of the initial implementation baseline; it may be evaluated later.

## Rationale

- Three.js provides a practical abstraction over low-level graphics APIs while retaining control over geometry, materials, shaders, camera, instancing, and rendering.
- WebGL 2 is a well-established browser graphics baseline with formal Khronos specifications and complementary MDN documentation.
- GLSL ES 3.00 matches the WebGL 2 / OpenGL ES 3.0 shader baseline and avoids ambiguity between desktop GLSL and different GLSL ES versions.
- Three.js, WebGL 2, and GLSL ES 3.00 have substantial official documentation, API references, examples, and formal specifications.
- Babylon.js and direct WebGL 2 were considered. Babylon.js offers a broader integrated engine; direct WebGL 2 offers maximum low-level control but requires implementing more rendering infrastructure. Three.js is the selected balance for Sonora's procedural visual workload.

## Documentation and implementation policy

- Use the official Three.js documentation and examples corresponding to the exact installed version.
- Use Khronos specifications and reference pages as the authoritative source for WebGL 2 and GLSL ES 3.00 behavior.
- Use MDN as complementary documentation for browser APIs and compatibility.
- Do not assume that a class, method, property, shader feature, or behavior exists without confirming it against the applicable version and reference.
- Pin dependency versions through the npm lockfile and verify compatibility before adopting examples found online.

## Consequences

- Three.js owns the scene graph and 3D render loop; React owns the UI and application lifecycle.
- Custom shaders must target GLSL ES 3.00 for the WebGL 2 baseline.
- WebGPU-specific renderer behavior, TSL migration, and WebGPU compatibility are future evaluation topics, not current implementation requirements.
- Browser/device support and WebGL 2 context availability must be validated as part of the MVP's compatibility and performance work.
- Installed version (2026-11-18): Three.js 0.187, pinned by `package-lock.json`. No post-processing library is used: Voxel Dreamscape's post-processing is written in-house (`voxel/post.ts`).

---

# ADR 0006 - Web Audio API for Decoding and Canonical PCM Conversion

- **Status:** DECIDED
- **Decision date:** 2026-11-15
- **Amended:** 2026-11-15 by ADR 0009 (the identity hash is no longer computed over the PCM)

## Context

The client receives the m4a/AAC audio file from the acquisition backend and must obtain canonical PCM (44.1 kHz, stereo, Float32, kept as two separate channels) for analysis and playback. Cross-browser byte-identical decoding is not required (see `docs/PRODUCT_SPEC.md` Section 6.6).

## Decision

**Decode with the browser's Web Audio API** (`decodeAudioData` on an `OfflineAudioContext` created at 44,100 Hz), then keep the canonical PCM as two separate Float32 channels (no manual interleaving). The SHA-256 identity is computed over the delivered file bytes, not over this PCM (ADR 0009). No third-party decoding or resampling library is used.

## Rationale

- Native decoding is fast, dependency-free, and available in all target browsers.
- `decodeAudioData` resamples to the context's sample rate, so no separate resampler is needed.
- Output is already Float32 and planar, so no conversion is needed.

## Consequences

- `decodeAudioData` runs on the main thread; `workerClient.ts` copies the channel arrays (`.slice()`) before transferring them to the Worker so the main thread's `AudioBuffer` remains intact for playback.
- Mono sources are converted to stereo by reusing the single channel view for both `left` and `right` (`src/audio/processing/decode.ts`).
- Encoder delay/padding handling and decoder numerics may differ between browsers, and some browsers perturb the decoded samples between sessions (measured in Brave); the resulting analysis differences are accepted, and identity is unaffected (ADR 0009).
- `crypto.subtle` (used for the file hash) requires a secure context (HTTPS or localhost).
- `decodeAudioData` detaches its input buffer, so the file must be hashed before decoding (or copied).
- Measured on a desktop (Brave, 10-minute synthetic track): decode about 0.75 to 1.3 s; canonical PCM 202 MiB; process memory growth about 560 to 600 MiB. Mobile not yet measured.
- Little-endian byte order is assumed (big-endian platforms are unsupported; no runtime endianness assertion is currently implemented).

---

# ADR 0007 - In-house TypeScript Audio Analysis

- **Status:** DECIDED
- **Decision date:** 2026-11-15

## Context

Sonora needs reactive features (RMS, bands, spectrum, transients), and eventually rhythmic data (BPM, beats) and practical structural estimates with confidence. Cross-browser determinism of the analysis is not required.

## Decision

**Implement the analysis pipeline in TypeScript** without adopting an external analysis library. Currently implemented in the shared pipeline (`src/audio/analysis/analyze.ts`, `src/audio/intelligence/timeline.ts`): STFT with a small FFT producing 5 continuous 100 Hz tracks (`energy`, `bass`, `mid`, `high`, `flux`). Tempo estimation and dynamic-programming beat tracking (Ellis 2007) are currently implemented scenario-locally in `src/scenarios/voxel/beats.ts`; shared rhythmic and structural novelty extraction remain future work.

## Rationale

- Keeps the dependency footprint small and avoids licensing questions.
- Gives full control over confidence modeling and scenario-facing outputs.
- WASM is not part of the baseline (ADR 0001).

## Consequences

- Shared beat-tracking and structural novelty remain to be promoted/validated on a varied set of tracks before expanding the shared `Timeline` contract.
- If shared rhythmic/structural analysis fails systematically, a library such as Essentia.js (WASM; license and ADR 0001 implications to be verified) may be proposed, but would require a new explicit approval.
- No quantization of outputs for cross-browser stability is required.

---

# ADR 0008 - Acquisition Backend: Node.js + TypeScript with yt-dlp

- **Status:** DECIDED
- **Decision date:** 2026-11-15
- **Amended:** 2026-11-16 by ADR 0012 (production acquisition goes through RapidAPI providers; yt-dlp remains the local and fallback extractor)

## Context

The browser cannot fetch YouTube audio directly: YouTube pages and media servers do not allow cross-origin access from arbitrary sites, stream URL resolution requires frequently changing extraction logic, and resolved stream URLs are commonly bound to the requester's IP. A small Sonora-owned backend is therefore required for acquisition and delivery only. This is an experimental, non-commercial, unpublished prototype; the decision does not imply platform approval or long-term reliability.

## Decision

- **Extractor:** yt-dlp, a third-party executable invoked as a subprocess behind the replaceable source adapter (`server/ytdlp.ts`).
- **Runtime:** Node.js `>=24` + TypeScript (consistent with ADR 0001), using only Node built-ins (`node:http`, no runtime npm dependencies, no build step) and sharing HTTP contract types (`shared/contract.ts`, `shared/youtubeUrl.ts`) with the frontend.
- **Format:** deliver the `m4a` audio stream (`-f ba[ext=m4a]`) without re-encoding; no `ffmpeg` or MP3 fallback is installed or invoked in the backend (`ffmpeg` is used only in the local dev tool `tools/track-preview.ts`).
- **State:** asynchronous jobs identified by `job_id`, held in memory only; temporary files are deleted after the first completed download, with a safety TTL and cleanup at startup. Operational egress counters are persisted to a local state file (`STATE_FILE`, `/tmp/sonora-state.json` by default).

## Rationale

- yt-dlp is the most actively maintained extractor and is corrected quickly when YouTube changes.
- Keeping the backend in TypeScript avoids a second application language.
- Skipping conversion removes the ffmpeg dependency from the backend and avoids a second lossy encoding step.
- In-memory job state matches the no-music-persistence rule.

## Consequences

- yt-dlp must be kept up to date; extractor breakage and datacenter-IP blocking are accepted operational risks.
- Datacenter-IP blocking on Cloud Run was hit in production and addressed by ADR 0012; yt-dlp remains active for local development and when `RAPIDAPI_KEY` is unset.
- Hosting requirements are long-running processes, an installable yt-dlp, and temporary disk; the provider is chosen in ADR 0011.
- Restarting the service loses in-flight jobs.
- Operational limit values (TTL, concurrency, file size, timeout) are configurable via environment variables in `server/config.ts`.

---

# ADR 0009 - Audio Identity from the Delivered File Bytes

- **Status:** DECIDED
- **Decision date:** 2026-11-15
- **Amends:** ADR 0006, `docs/PRODUCT_SPEC.md` Sections 6.1 and 6.3 to 6.6.

## Context

The identity was defined as SHA-256 over canonical PCM produced by `decodeAudioData`. The acquisition spike measured, for the same m4a file:

- Edge: decoded samples bit-identical across separate sessions.
- Brave: decoded samples differ in about 99.65% of values between sessions (maximum absolute difference 1.7e-4, RMS difference 3.4e-5, about 76 dB below the signal RMS of 0.214). The PCM hash therefore changes at every session, which breaks same-environment reproducibility (`docs/PRODUCT_SPEC.md` Section 6.6). The cause is probably a browser privacy feature that perturbs Web Audio output; this was not confirmed.
- The m4a file bytes were identical across repeated downloads of 3 videos with the same yt-dlp version.

## Decision

**The audio identity is the SHA-256 of the exact bytes of the audio file as delivered by the backend**, computed before decoding. The canonical PCM remains the input of analysis and playback but is not hashed. The world seed formula is otherwise unchanged.

## Rationale

- The file hash is stable in every browser, including those that perturb decoded audio.
- It removes the interleave-and-hash step from the identity path (less memory and time on mobile) and makes the identity available before decoding.
- It requires no dependency and no change to the acquisition design.

## Consequences

- The identity is only as stable as the acquired bytes. yt-dlp applies a container fixup (`FixupM4a`), and different RapidAPI providers (ADR 0012) deliver different containers or re-encoded streams; a different extractor or provider may produce different bytes for the same video.
- Container and metadata bytes are part of the identity.
- Stability of the bytes over days and from other IPs or hosts has not been verified (3 videos, one machine, one day).
- Analysis still runs on decoded PCM, which may vary slightly in browsers that perturb it. The effect on analysis output is not measured and remains accepted.
- The product's "preserve silence" and "same canonical audio" rules now apply to the delivered file as a whole.

---

# ADR 0010 - Local Audio Cache in IndexedDB

- **Status:** DECIDED
- **Revises:** the earlier no-persistence rule, for the audio file only.

## Context

Every submitted URL triggered a full backend download, even for a video already processed. The project owner authorized persisting the downloaded audio locally to avoid repeated waits.

## Decision

The client stores the delivered audio bytes in IndexedDB (`sonora-audio-cache`), keyed by YouTube video id, with a 500 MB limit and least-recently-used eviction. The backend stores no music data. No new dependency is used (native IndexedDB API).

## Rationale

- Removes repeated download time for the same video.
- Keeping the cache in the client leaves the server unchanged and avoids server-side storage and privacy concerns.
- Video-id keys make different URL forms of the same video hit the same entry.

## Consequences

- Cache is per browser and can be cleared by the browser or the user; a failure is just a miss.
- The audio identity is still computed from the bytes on each execution; cached bytes make it stable for that browser.
- Catalog, history, and identity/analysis caches remain prohibited. (Non-music UI preferences such as `localStorage` volume in `src/App.tsx` and ephemeral server operational egress counters are outside the music-data restriction.)
- No UI to inspect or clear the cache yet (not in scope).

---

# ADR 0011 - Hosting: GitHub Pages and Cloud Run, Deployed by GitHub Actions

- **Status:** DECIDED
- **Decision date:** 2026-11-16
- **Resolves:** the OPEN hosting provider in `docs/TECHNICAL_ARCHITECTURE.md` Section 5.1 and ADR 0008.

## Context

The project owner chose to host the backend on Google Cloud Run within the free tier and the static frontend on GitHub Pages, with deployment on every push to `main`.

## Decision

- Frontend: `vite build` output published to GitHub Pages (`.github/workflows/deploy-frontend.yml`), served under `/<repo-lowercase>/` (`BASE_PATH`). The workflow lowercases the repository name because GitHub Pages normalizes project-site paths that way. The backend origin is injected at build time as `VITE_API_BASE_URL` from the `BACKEND_URL` repository variable; empty means same origin (development proxy).
- Backend: Docker image built by Cloud Build and deployed to Cloud Run in `vars.GCP_REGION` (e.g. `us-central1`), `max-instances=1` (`.github/workflows/deploy-backend.yml`). Authentication uses Workload Identity Federation, with no stored keys. `ALLOWED_ORIGIN` restricts browser reads (CORS) to the Pages origin.
- Each workflow runs only when its side changes (path filters). Free-tier guards are in `deploy/gcp-free-tier-guards.sh`. Operational details are in `docs/DEPLOYMENT.md`.

## Rationale

- Both are free at personal-project scale and need no server administration.
- The backend stays a plain Node service in a container, so the architecture remains portable.

## Consequences

- Cross-origin calls depend on CORS and on `ALLOWED_ORIGIN` matching the Pages origin.
- Cloud Run throttles CPU outside requests and keeps `/tmp` in memory: background acquisition jobs (RapidAPI in production, or yt-dlp if `RAPIDAPI_KEY` is unset) may stall between polls, and daily/monthly egress counters reset on cold start.
- yt-dlp on a datacenter IP is blocked by YouTube (see ADR 0012).

---

# ADR 0012 - Audio Acquisition Through Third-Party RapidAPI APIs, With Fallback

- **Status:** DECIDED
- **Decision date:** 2026-11-16
- **Amends:** ADR 0008 (extractor) and the "original m4a without re-encoding" delivery rule.

## Context

On Cloud Run, YouTube rejects yt-dlp with its bot check ("Sign in to confirm you're not a bot"), so every job fails with `BLOCKED`. The project owner ruled out a residential host, PO-token providers, paid proxies, account cookies, and file upload, and adopted third-party RapidAPI audio extraction APIs on their free plans. The project is expected to run only a few times a year.

## Decision

- When `RAPIDAPI_KEY` is set, the backend acquires audio through a prioritized chain of RapidAPI adapters (`downloadWithFallback` in `server/sources.ts`, ordered by `PROVIDERS` in `server/jobs.ts`) instead of yt-dlp. The rest of the pipeline (Sonora jobs, limits, delivery, HTTP contract) is unchanged.
- **Providers, in priority order** (`server/jobs.ts`):
  1. "YouTube MP3 M4A Converter" (`server/ytMp3M4a.ts`): `GET /audio?id=<videoId>` returns JSON with `lengthSeconds`, `isLiveContent` and `linkDownload`, a plain URL that serves the m4a (observed: AAC 128 kbps, duration matching the video). The provider's documented `/download` and `/stream` endpoints did not work when tested; `/audio` did, so it is undocumented and may change. Free plan: 100 requests per month (observed in response headers).
  2. "YouTube to MP3 Converter API" (GatiMan, `server/ytToMp3.ts`): `POST /output.php` with multipart `url` returns JSON `medias[]` with relay links to YouTube's own streams; the m4a/AAC audio (YouTube format 140, the stream yt-dlp downloads) is picked and fetched from the relay. Free plan: 4 requests per month (observed in response headers).
  3. "YouTube Audio Downloader & Converter" (nbdy0, `server/rapidapi.ts`, host `api-youtubemp3.paulius.pro`, overridable via `RAPIDAPI_HOST`): `POST /api/v2/jobs` (`format=m4a`, `quality=128`, fresh `Idempotency-Key` via `randomUUID()` per attempt), long-poll `GET /api/v2/jobs/{id}?waitSeconds=25`, then stream `GET /api/v2/jobs/{id}/download` to the temp dir. Free plan: 25 conversions and 300 requests per month (hard limits).
- **Fallback chain** (`server/sources.ts`): provider failures (generic, quota, blocked) move to the next provider; outcomes about the video itself (unavailable, live, too long, too large) stop the chain. One RapidAPI key is shared by all providers. The job timeout covers the whole chain.
- The key is stored in GCP Secret Manager (`rapidapi-key`) and exposed to Cloud Run as `RAPIDAPI_KEY`. It never passes through GitHub and is never sent to the frontend.
- Local development uses yt-dlp (no key set, residential IP); only the Cloud Run deployment uses the API chain.
- Provider errors map to existing codes: 413 `TOO_LONG`, 422 `UNAVAILABLE`, 429 `QUOTA_EXCEEDED`, others `DOWNLOAD_FAILED`, including provider #3's job error `SERVICE_TEMPORARILY_UNAVAILABLE` (retried with a fresh `randomUUID()` idempotency key, because the provider returns the original failed job for a repeated key; failed provider jobs did not spend a conversion when observed).

## Rationale

- Providers download from their own infrastructure and host/relay the result, so the YouTube block on the Cloud Run IP no longer applies, and the file is fetched from the provider (not from a YouTube URL bound to the provider's IP).
- The free plans' limits are hard limits, so they cannot generate charges.
- The change is confined to the source adapter layer, as ADR 0008 intended.

## Consequences

- Provider #1 (`ytMp3M4a`) and provider #3 (`audioDownloaderConverter`) deliver re-encoded AAC 128 kbps in m4a; provider #2 (`ytToMp3`) delivers YouTube's format 140 stream in its DASH container (without yt-dlp's `FixupM4a`). Identity stays the SHA-256 of the delivered bytes (ADR 0009), so the same video may hash differently across providers or compared to a yt-dlp download. The project owner accepted this.
- The video URL is sent to third parties. Provider error codes and long-term availability are not guaranteed; job-error classification is a best guess.
- Provider #2's relay is run by unknown third parties (a Cloudflare Worker in front of another proxy service). Free plans: 100 req/mo (#1), 4 req/mo (#2), and 25 conversions / 300 req/mo (#3). The local audio cache (ADR 0010) avoids spending quota on repeated videos.
- Processing third-party content through these services is outside YouTube's Terms of Service, as with yt-dlp.

---

# ADR 0013 - Opt-In Version-Independent Song Signature Seeding

- **Status:** DECIDED
- **Decision date:** 2026-12-03
- **Amends:** `docs/TECHNICAL_ARCHITECTURE.md` Section 7.1 (opt-in extension; default `createWorldSeed` unchanged)

## Context

Sonora's default world seed (`createWorldSeed`) hashes `audioIdentity + scenarioId + scenarioVersion + generationVersion`. While that guarantees clean isolation whenever a scenario's procedural grammar changes, incrementing `scenarioVersion` to ship shader, visual-polish, or bug-fix updates re-rolls every downstream procedural seed for a song — flipping a song's star placement, orbital trajectory, galaxy arrangement, and macro-landmark identity even when the audio file is unchanged.

For **The Solar Loom**, the project owner explicitly requested that each song's cosmic signature (orbital route, sky/star layout, galaxy schedule, and exclusive signature landmark) remain permanently tied to the song itself across future scenario updates, while keeping `Voxel Dreamscape` and `Synthwave Dimension` completely untouched.

## Decision

- Add `createSongSignatureSeed(audioIdentity, scenarioId)` (`cyrb128("song-signature|${audioIdentity}|${scenarioId}")`) and `createScenarioSeed(id, options?)` in `src/world/identity/seed.ts`.
- Preserve `createWorldSeed(id, generationVersion)` bit-for-bit unchanged as the default path for all scenarios that do not opt in.
- Add an optional `readonly stableSongSeed?: boolean` flag on `ScenarioLogic` (`src/scenarios/types.ts`), resolved once at startup in `src/App.tsx` via `createScenarioSeed`.
- Enable `stableSongSeed: true` on `solarLoomLogic` (`version: 8`); omit it on `voxelLogic` and `synthwaveLogic`.
- Pair this seed stability with purely musical, quantized landmark selection (`selectMacroEvents`, zero `worldSeed` tie-breaking) so minor floating-point or visual updates never flip a song's signature landmark.

## Rationale

- Preserves Constitution Principle III (Determinism & Reproducibility): same audio bytes + same scenario remain 100% deterministic, stateless, and arbitrary-time reconstructible, with zero URL caching or persistent identity storage.
- Zero blast radius on sibling scenarios (`Voxel Dreamscape`, `Synthwave Dimension`) or the Web Worker protocol (`world.worker.ts` already receives the resolved `worldSeed` from `App.tsx`).
- Cleanly separates scenario code versioning (`logic.version`, still bumped for cache/contract hygiene) from per-song procedural identity when a scenario intentionally wants permanent song signatures.

## Consequences

- Future `solarLoomLogic.version` increments (`8 → 9 → 10 ...`) will preserve every song's `Seed`, star bearing, orbital trajectory, stationary galaxy layout, and exclusive cosmic landmark automatically.
- Scenarios that want generation-breaking changes to intentionally re-roll worlds continue omitting `stableSongSeed` and retain the exact `createWorldSeed` behavior.

---

## Related project documents

- `AGENTS.md` — agent working rules and documentation authority.
- `docs/PRODUCT_SPEC.md` — product behavior and MVP requirements.
- `docs/TECHNICAL_ARCHITECTURE.md` — system boundaries, data flow, execution strategy, and unresolved architecture questions.
- `docs/DEPLOYMENT.md` — hosting, CI/CD workflows, and operations.
