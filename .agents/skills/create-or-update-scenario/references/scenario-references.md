# Contratos Reais e Cenários de Referência do Sonora

Snapshot verificado no código-fonte. **Sempre confirme os arquivos reais em `src/` antes de implementar** — o código prevalece sobre qualquer resumo.

---

## 1. Contratos compartilhados em `src/`

### 1.1 `src/scenarios/types.ts`
- **`ScenarioLogic<Params, Segment>`** (puro, sem Three.js nem DOM — roda no Web Worker e no Node):
  - `id: string` — identificador estável (kebab-case).
  - `version: number` — incrementar a cada mudança que altera o mundo gerado, com comentário de histórico acima.
  - `config: ScenarioConfig`:
    - `segmentLength`, `speed` (fallback quando não há `createPath`), `segmentsAhead`, `segmentsBehind`, `eyeHeight`.
    - `viewDistance?: number` (far plane da câmera; padrão `1500`; near plane fixo em `0.5`).
    - `pathTilt?: number` (fração da inclinação do caminho seguida pelo pitch da câmera; padrão `0.8`; `0` mantém o olhar nivelado).
    - `speedGraph?: boolean` (exibir HUD do perfil de velocidade/altura quando houver `createPath`; padrão `true`).
  - `createPath?(timeline: Timeline, worldSeed?: Seed): TrackPath`:
    - `distanceAt(t)` (monotônica crescente), `timeAt(d)` (inversa), `heightAt(t)`, `slopeAt(t)`, `fovAt?(t)` (FOV vertical em graus; ausente = `70°`).
  - `interpret(features: Features, seed: Seed): Params` — função pura (sem estado).
  - `generateSegment(input: SegmentInput): Segment` — recebe `index`, `startDistance`, `length`, `worldSeed`, `seed` (`deriveSeed(worldSeed, 'segment', index)`), `timeline`, `speed`, `path?`.
  - `farField?: { config: FarFieldConfig; generateSegment(input: SegmentInput): unknown }` — camada LOD opcional com janela própria (`deriveSeed(worldSeed, 'far-segment', index)`).

- **`ScenarioScene`** (thread principal, Three.js):
  - `readonly scene: THREE.Scene` e `readonly background: THREE.Color`.
  - `ready?(): Promise<void>` — aguardada antes do 1º frame (ex.: carregamento de texturas/atlas).
  - `addSegment(index, descriptor, startDistance)` / `removeSegment(index)`.
  - `addFarSegment?(index, descriptor, startDistance)` / `removeFarSegment?(index)`.
  - `update(params, cameraPosition, trackTime)` — `cameraPosition.z` avança negativamente (`d = -cameraPosition.z`).
  - `render?(renderer, camera)` — opcional; permite pipeline próprio (ex.: pós-processamento HDR) desenhando para o canvas. Ausente = `renderer.render(scene, camera)`.
  - `dispose()` — libera **todas** as geometrias, materiais, texturas e `WebGLRenderTarget`s.

### 1.2 Timeline e Identidade
- **`src/audio/intelligence/timeline.ts`:**
  - `TRACK_NAMES = ['energy', 'bass', 'mid', 'high', 'flux']` a `100 Hz`, cada faixa normalizada pelo seu 98º percentil em `[0, 1]`.
  - `SILENCE_LEVEL = 0.01` (~`-40 dB`).
  - `timeline.durationS`, `timeline.musicEndFrame`, `timeline.musicEndS`, `timeline.evaluate(t, out?)`.
- **`src/world/identity/seed.ts`:**
  - `createWorldSeed({ audioIdentity, scenarioId, scenarioVersion })` (onde `audioIdentity` é o SHA-256 dos bytes do arquivo entregue).
  - `deriveSeed(seed, ...path)` (caminhos nomeados independentes), `rand(seed, n)`, `rand2(seed, x, z)`.
- **`src/experience/controller/experience.ts`:**
  - Epílogo fixo de `EPILOGUE_S = 5` segundos após `musicEndS` com fade-out suave para preto.
  - Câmera controlada exclusivamente pelo `Experience` (`±65°` yaw, `+55°` up / `-30°` down, retorno lento ao centro).

### 1.3 Pontos de registro de um novo cenário
1. `src/scenarios/<slug>/...` — módulos puros (`logic.ts`, `path.ts`, etc.) + cena Three.js (`scene.ts` e helpers GPU).
2. `src/scenarios/logics.ts` — registrar `<slug>Logic` para o Web Worker.
3. `src/scenarios/registry.ts` — registrar `{ logic, label, createScene }` para a thread principal.
4. `src/home/scenarioArt.tsx` — registrar ícone SVG e imagem(ns) de backdrop da tela inicial (tem fallback genérico, mas cenários completos devem ter entrada própria).
5. `tests/<slug>.test.ts` — suíte dedicada de invariantes no `node --test`.

---

## 2. Referência A — Synthwave Dimension (`src/scenarios/synthwave/`, v18)

**Quando usar como modelo de referência:** cenários abertos/contínuos com terreno ou geometria analítica em shaders customizados, `farField` de longo alcance e custo enxuto de GPU (sem pós-processamento multi-passe).

### Arquitetura e Assinatura
- **Módulos:** apenas 3 arquivos (`logic.ts`, `path.ts`, `scene.ts`).
- **Assinatura:** estrada contínua que sobe, desce e varia velocidade (`100..600 km/h`, cruzeiro `280 km/h`, epílogo `50 km/h`) seguindo intensidade normalizada (`meanCenteredNormalize` sobre loudness em dB + `flux` com `blur2`), inclinação saturada por `sigmoidSlope` (`±0.75`), EMA assimétrica (`0.8 s` subida / `0.4 s` descida), `boostSlopeContrast` (contraste mínimo `0.30`, imune a silêncio), FOV vertical dinâmico (`60°..86°`, neutro `70°`), e nivelamento automático em finais calmos/epílogo.

### Grupos Visuais (v18)

| Grupo | Driver principal | Baked / Ao vivo | Vida independente |
|---|---|---|---|
| **Estrada** | Intensidade (loudness + flux) → velocidade, altura, inclinação | Baked (`TrackPath`) | — |
| **Montanhas** | `energy` (±2 s, altura) + `bass` (pulso) + distância (crescimento 150–600 m) | Baked + Ao vivo (`sigmoidResponse`) | Variação de escala por seed |
| **Chão e grade** | `bass` + `energy` (brilho nos picos) + `roadSlope` (`uSlopeTemp`) + `flux` (flash) | Baked (`roadSlope`) + Ao vivo | Brilho base estável no chão/estrada |
| **Arcos de clímax** | `synthwaveClimaxSpans` (top 18%, excluindo finais calmos) | Baked (stride-3 `archways`, 1 `InstancedMesh` cap. 128) | — |
| **Céu, sol e neblina** | `bass` (tamanho sol), `energy` (brilho), `flux` (flash), `valley`/`buildup`/`roadSlope` | Baked + Ao vivo | Gradiente e horizonte sincronizados |
| **Estrelas** | 3 populações independentes (`bass` ~40%, `mid` ~45%, `high` ~15%) + `valley` | Ao vivo | Distribuição por célula hash + `worldSalt` |
| **Brasas** | `energy` (densidade), `mid` + `flux` (brilho), `valley` (suaviza balanço) | Ao vivo (1 `Points`, 900 pts) | Queda/balanço contínuos em `trackTime` com paralaxe real |
| **Cidade (anel de horizonte)** | Estática (ancorada em `roadY` amostrado à frente; silhueta por `worldSalt`) | Estática / Ancorada | Janelas e fachadas estáveis (anti-aliased por `fwidth`) |

---

## 3. Referência B — Voxel Dreamscape (`src/scenarios/voxel/`, v36)

**Quando usar como modelo de referência:** cenários estruturalmente ricos com múltiplos regimes/zonas, geometria procedural densa/instanciada ou volumétrica, assets carregados via `ready()`, câmera nivelada (`pathTilt: 0`) ou pipeline HDR próprio (`render()`).

### Arquitetura e Assinatura
- **Módulos (24 arquivos bem separados):** planejamento musical (`path.ts`, `schedule.ts`, `beats.ts`, `caveMask.ts`, `cavePulse.ts`, `rails.ts`, `netherPosts.ts`), geração pura (`terrain.ts`, `road.ts`, `chunk.ts`, `nether.ts`, `light.ts`, `mesher.ts`, `far.ts`), renderização/GPU (`scene.ts`, `post.ts`, `atmosphere.ts`, `skyGlsl.ts`, `cloudNoise.ts`, `textures.ts`, `minecart.ts`).
- **Assinatura:** jornada em 3 regimes contínuos agendados por histerese sobre intensidade normalizada (`section`): **Estrada aberta (<50%) → Cavernas (50–69%) → Dimensão intensa/Nether (70–100%)**, com relógio solar calculado de trás para frente, velocidade `40..100 km/h`, FOV dinâmico (`84°..117.6°`, `+12%` no Nether), câmera nivelada (`pathTilt: 0`) e descidas em curva S assimétrica (`-45°` / `+15.6°`) com contraste mínimo por visita (`boostSlopeContrast`).

### Técnicas avançadas de destaque (reaproveitar o *método*, nunca copiar o tema)
- **Três curvas multi-escala** a partir do mesmo sinal bruto: `detail` (0,75 s), `section` (1,5 s, P10/P98) e `mood` (10 s).
- **Antecipação pré-transição (`voxelArcSignals`):** soma rampas de 4 s antes de entradas de caverna/portal sobre o `buildup` musical.
- **Pulso local adaptativo (`cavePulse.ts`):** normaliza energia local em $O(N)$ (piso médio + máximo deslizante em deque monotônica + `sigmoidResponse`), transferindo apenas a fatia temporal do segmento.
- **Alinhamento perceptual ao frustum (`netherPosts.ts` + `beats.ts`):** posiciona postes rítmicos sincronizados ao instante em que saem da borda da câmera (~115 ms de avanço perceptual).
- **Skip de camada ocluída (`logic.ts`):** pula geração de Overworld em segmentos inteiramente dentro do Nether (fora das margens de visibilidade de portal), cortando drasticamente o custo do Worker.
- **Pipeline HDR próprio (`post.ts`):** nuvens volumétricas 3D, *light shafts*, *bloom* e *tonemapping* ACES via `ScenarioScene.render()`, com `dispose()` completo de render targets.

---

## 4. Checklist de Acabamento Nível S (padrão mínimo para novos cenários)

Adapte cada item à identidade do cenário (usando-o como referência no `quickstart.md`, em `checklists/` e na revisão final do `/speckit-implement`). Um item só pode ser dispensado se conflitar com a proposta artística — e a dispensa deve ser justificada explicitamente no brief (`scenario_brief_path`), em `plan.md` / `quickstart.md` e no relatório final.

- [ ] **Assinatura inconfundível e anti-clichê:** reconhecível mesmo em silhueta/movimento, baked na pré-análise e genuinamente distinta dos cenários já existentes (sem repetir o mesmo arquétipo espacial com outra paleta).
- [ ] **Direção de arte, anatomia geométrica e riqueza de superfície:** ponto focal e hierarquia de contraste claros; formas compostas com proporções reais em metros (sem primitivos chapados genéricos); superfície detalhada (atlas/texturas, `DataTexture` procedural, micro-ruído/grade anti-aliased, AO/Fresnel ou sombreamento analítico).
- [ ] **Grupos visuais isolados (mínimo 5–7 grupos `G*`):** cada um com driver principal explícito e rastreável às regras `R*` do brief, sem colapsar tudo na mesma feature, organizados de forma simétrica entre `Params`, `interpret` e `scene.ts`.
- [ ] **4 escalas temporais presentes:** macro (atmosfera/regime), meso (assinatura/clímax/vale/buildup), micro (pulso/acentos com `sigmoidResponse`) e vida ambiental independente em `trackTime`.
- [ ] **Dramaturgia completa:** silêncio estável, vales com respiro visual, buildups com antecipação, marcos de clímax exclusivos nos top 15%–20% e epílogo coerente em `musicEndS`.
- [ ] **Dinâmica robusta a qualquer música:** `meanCenteredNormalize` (imune a compressão e *outliers*), saturação suave (`sigmoidSlope` / `sigmoidResponse`), contraste mínimo garantido (`boostSlopeContrast` quando aplicável) e suavização assimétrica.
- [ ] **Profundidade e visão 360° no envelope da câmera:** 4 planos coerentes sem cortes abruptos, testados em `±65°` lateral e `+55° / -30°` vertical, com neblina casada ao fundo.
- [ ] **Zero artefatos visuais e suavização *stateless*:** sem *flicker* em superfícies grandes (curvas suavizadas de 0,25–1,0 s pré-computadas via `blur2` e assadas nos segmentos, sem EMA com estado na *main thread*), sem *shimmer* procedural (`fwidth`), sem bits corrompidos em `varying` (`floor(v + 0.5)` ou `flat`), sem duplicação de instâncias entre segmentos (*origin-point ownership*).
- [ ] **Orçamento de GPU e memória limpo:** `WeakMap<Timeline>`, teto de *draw calls*/instâncias respeitado, `InstancedMesh`/geometria compartilhada, zero alocações pesadas por frame no `update()`, fallback de render target HDR (quando aplicável), skip de camadas ocluídas e `dispose()` integral.
- [ ] **Integração completa e Look-Dev:** `logics.ts`, `registry.ts`, `scenarioArt.tsx` (ícone SVG + backdrop real ou placeholder documentado até captura), comentário de `version`, suíte `tests/<slug>.test.ts` passando junto com `npm run typecheck`, `npm test` e `npm run build`, e ciclo de Look-Dev visual em navegador/GPU executado (ou pendência declarada explicitamente).
