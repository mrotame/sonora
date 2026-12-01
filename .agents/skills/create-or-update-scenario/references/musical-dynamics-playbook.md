# Playbook de Dinâmica Musical e Acabamento de Cenários

Guia técnico de referência para projetar cenários do Sonora que superem o nível de qualidade musical, visual e técnico dos cenários atuais. Todas as técnicas aqui descritas são puras, determinísticas, *time-addressable* e compatíveis com Web Worker e testes Node.

---

## 1. Biblioteca compartilhada `src/scenarios/dynamics.ts` (reutilizar antes de criar)

Antes de escrever matemática de normalização, suavização ou detecção de picos no cenário, **reutilize** os primitivos puros de `src/scenarios/dynamics.ts`:

| Função | O que resolve | Uso típico |
|---|---|---|
| `blur2(src, seconds, rate)` / `boxBlur(src, r)` | Suavização centrada *zero-lag* em $O(N)$ via soma de prefixos (núcleo triangular). | Criar múltiplas escalas temporais (`detail` ~0,75 s, `section` ~1,5 s, `mood`/contexto ~10 s) sem atraso de fase. |
| `meanCenteredNormalize(curve, energy, SILENCE_LEVEL, opts?)` | Normalização por partes em `[0, 1]` centrada na média ativa (`0.5`), descartando *outliers* (`lowQ=0.02`, `highQ=0.98`) e retornando `0.5` plano + `isSilent: true` em silêncio. | Impedir que músicas muito comprimidas (*loudness war*) fiquem visualmente chapadas ou que um único pico esmague o resto da faixa. |
| `sigmoidSlope(raw, maxDescent, maxClimb)` | Saturação suave $C^\infty$ via `tanh`, simétrica ou assimétrica ($C^1$ em 0 com derivada unitária). | Evitar platôs artificiais de `clamp` em inclinações, curvaturas ou deslocamentos estruturais. |
| `sigmoidResponse(x, steepness = 5.5)` | Curva S logística normalizada nos extremos (`f(0)=0`, `f(0.5)=0.5`, `f(1)=1`). | Dar contraste claro no `interpret()`: silencia ruído em trechos calmos e destaca picos sem estourar. |
| `boostSlopeContrast({ isSilent, minContrast, ... })` | Loop iterativo limitado (padrão até 6 passadas, `stepFactor=1.25`, `maxBoost=3.5`) que garante contraste robusto `P95 - P05 >= minContrast`, com curto-circuito imediato em silêncio. | Garantir que faixas suaves ainda tenham relevo/dinâmica perceptível sem amplificar silêncio. |
| `selectClimaxSpans(intensity, energy, SILENCE_LEVEL, rate, opts)` | Seleciona intervalos contíguos cobrindo os top `share` (ex.: `0.15`–`0.20`) quadros ativos mais intensos, fundindo lacunas curtas (`minGapS`) e descartando trechos menores que `minSpanS`. | Posicionar marcos arquiteturais ou estados exclusivos de clímax de forma determinística. |
| `valleyAndBuildupCurves(detail, energy, SILENCE_LEVEL, rate)` | Calcula em $O(N)$ duas curvas *zero-lag* em `[0, 1]`: `valley` (quedas sustentadas abaixo do contexto de ~14 s) e `buildup` (ascensão rápida na janela à frente vs. rastro anterior). Zeradas em silêncio. | Dar identidade visual própria a momentos de respiro (`valley`) e criar antecipação pré-clímax (`buildup`). |
| `quantile(values, q)` / `smoothstep(a, b, x)` | Percentis robustos e interpolação Hermite (suporta `a < b` e `a > b`). | Pivôs dinâmicos, transições suaves e rampas de entrada/saída. |

> **Regra de ouro:** se uma nova função matemática de sinal se mostrar útil para dois ou mais cenários, proponha promovê-la para `src/scenarios/dynamics.ts`. Não importe módulos de outro cenário.

---

## 2. Arquitetura em 4 escalas temporais

Cenários memoráveis não reagem à música em uma única escala de tempo. Ao projetar um cenário, distribua os grupos visuais entre **4 escalas complementares**:

1. **Escala Macro / Atmosfera (10–30 s+):**
   - Derivada de curvas longas (`blur2` de ~7–10 s) ou agendamentos globais com histerese (ex.: ciclos de iluminação, mudança de zonas/regimes, densidade climática, contraste contra o contexto da música).
   - Muda devagar; o usuário *sente* a jornada sem perceber trocas bruscas.
2. **Escala Meso / Assinatura e Fraseado (1–4 s):**
   - Derivada de `detail` (~0,75 s) e `section` (~1,5 s) normalizados por `meanCenteredNormalize`.
   - Governa a **assinatura estrutural** (caminho, velocidade, densidade arquitetural, abertura/estreitamento espacial, curvas `valley` e `buildup`, `climaxSpans`).
   - Sempre **baked** na geração (ou no `TrackPath`) e amostrada de forma *stateless* pela posição/tempo.
3. **Escala Micro / Pulso e Impacto (0,05–1 s):**
   - Derivada de `interpret(features, seed)` com `sigmoidResponse`, ou de curvas locais pré-computadas.
   - Para **superfícies pequenas / acentos** (faíscas, flashes de `flux`, partículas, acentos pontuais): resposta rápida direta via `interpret()` é bem-vinda.
   - Para **superfícies grandes** (céu, nuvens, neblina, paredes amplas, piso): suavize por tempo da faixa (0,25–1,0 s) para evitar cintilação (*flicker*). **Regra *stateless* (Princípio III):** como `interpret(features, seed)` recebe apenas o quadro instantâneo `t` (sem acesso à `Timeline`), **não** acumule EMA com estado frame a frame em `scene.update()` — pré-compute a curva suavizada com `blur2` na pré-análise (`WeakMap<Timeline>`) e asse-a por amostra nos segmentos *near* (como `roadSlope`, `valley`, `buildup` ou `cavePulse`) para amostragem 100% *stateless* via `-cameraPosition.z`.
   - Quando precisar de pulso forte sem depender de um beat tracker global, use o padrão de **pulso local adaptativo** em $O(N)$: piso local (média centrada de ~0,5 s via prefix sum) + pico local (máximo deslizante de ~1,0 s via deque monotônica) + `sigmoidResponse`.
4. **Vida Ambiental Independente (`trackTime`):**
   - Movimento e comportamento que existem mesmo com `features = 0` (deriva de partículas, rotação lenta, maquinário cíclico, nuvens, luzes de orientação).
   - Sempre função pura de `trackTime` e `seed`/`worldSalt`, nunca acumulada frame a frame. A música *modula* um mundo já vivo.

---

## 3. Princípios de "sensação musical" (para superar os cenários atuais)

### 3.1 Dinâmica assimétrica (ataque rápido, recuperação orgânica)
- Respostas musicais naturais raramente são simétricas: entrar em um pico, descida ou sobrecarga deve ter constante de tempo menor (`tau` rápido, ex.: `0.2–0.4 s`) do que retornar à calmaria ou subir (`tau` lento, ex.: `0.8–1.2 s`).
- Em perfis contínuos (`TrackPath` ou envelopes estruturais), combine nível absoluto contra o pivô da faixa (`x - pivot`) com contraste local contra o contexto (`x - context`) e escale ganho positivo/negativo separadamente.

### 3.2 Percepção de velocidade e movimento em camadas
- **Velocidade no espaço logarítmico:** mapear intensidade e inclinação em `ln(speed)` produz acelerações proporcionais e suaves sem saltos bruscos, com limites explícitos `[minKmh, maxKmh]`.
- **FOV dinâmico (`TrackPath.fovAt`):** variar sutilmente o campo de visão vertical com velocidade/inclinação/regime (suavizado por EMA e retornando ao neutro em finais calmos/epílogo) multiplica a sensação de velocidade sem exigir velocidades absurdas que estressam o streaming de segmentos.
- **Cadência periférica:** elementos repetidos com ritmo espacial próximo às bordas da visão (postes, nervuras, pilares, cabos, arcos, partículas com paralaxe real) comunicam velocidade muito melhor do que o horizonte distante.
- **Alinhamento perceptual (frustum lead):** quando um cenário posicionar marcos espaciais sincronizados a batidas/transientes, lembre que o impacto visual é percebido quando o objeto atravessa/sai do campo de visão (geralmente com pequeno avanço perceptual de ~80–150 ms), não apenas quando a câmera cruza sua coordenada `z`.

### 3.3 Cor e atmosfera dirigidas por estado estrutural (não só amplitude crua)
- Evite dirigir a cor global do cenário apenas pela energia instantânea (efeito "luz de boate").
- Prefira ligar **temperatura de cor, saturação, névoa e iluminação ambiente** a grandezas estruturais contínuas e suaves:
  - Derivada da assinatura (ex.: inclinação `slope`: mais frio/contemplativo ao desacelerar/subir, mais quente/energético ao acelerar/descer).
  - Estado dramático (`valley` → atmosfera mais aberta/serena/limpa; `buildup` → tensão, condensação ou acendimento progressivo; `climax` → energia máxima com acentos focalizados).
  - Regime/zona espacial (com transições suaves ou histerese para impedir alternância rápida).

### 3.4 Dramaturgia completa: Vale → Buildup → Clímax → Epílogo
Todo novo cenário deve responder explicitamente às cinco fases da música:

| Fase | Papel visual esperado | Cuidados obrigatórios |
|---|---|---|
| **Silêncio / Faixa plana** | Mundo estável, calmo, com vida ambiental própria e geometria neutra. | Sem divisão por zero, sem `boostSlopeContrast` amplificando ruído, `valley = buildup = 0`, `climaxSpans = []`. |
| **Vale (`valley`)** | Espaço de respiro: abre a composição, reduz ruído visual, realça detalhes sutis (céu, profundidade, calma). | Sem vales visíveis, os clímax perdem contraste e cansam o olhar. |
| **Antecipação (`buildup`)** | Anuncia a chegada de um pico ou mudança de zona 2–4 s antes (tensão luminosa, partículas convergindo, alinhamento arquitetural). | Combinar `valleyAndBuildupCurves` com rampas *zero-lag* antes de transições estruturais agendadas, se existirem. |
| **Clímax (`climaxSpans`)** | Introduz **marcos geométricos ou estados exclusivos** nos top 15%–20% da faixa — algo que só aparece quando a música explode. | Usar **posse por ponto de origem** (`d ∈ [startDistance, startDistance + length)`) para nunca duplicar instâncias entre segmentos; excluir finais calmos. |
| **Final & Epílogo (`musicEndS` + 5 s)** | Desaceleração graciosa para velocidade de epílogo e enquadramento limpo durante o fade-out de 5 s do `Experience`. | Detectar finais calmos vs. intensos quando aplicável; nunca terminar no meio de uma transição quebrada ou de parede fechando na câmera. |

### 3.5 Profundidade em 4 planos e visão ampla (`±65°` / `+55°` / `-30°`)
O usuário pode olhar **65° para os lados, 55° para cima e 30° para baixo**. Projete o cenário para parecer completo em todo esse envelope visual:

- **Plano 1 — Primeiro plano (0–40 m):** paralaxe rápida, cadência de velocidade, partículas/detalhes com tamanho em perspectiva correta (`projection`), sem *clipping* com o `near = 0.5`.
- **Plano 2 — Plano médio (40–400 m):** assinatura arquitetural/estrutural, elementos secundários e marcos de clímax; crescimento ou revelação progressiva por distância para evitar *pop-in*.
- **Plano 3 — Profundidade / LOD (400 m+):**
  - *Cenários abertos:* usar `farField` (camada LOD mais grossa com *dither* complementar sem emenda) + neblina na exata função de cor do céu.
  - *Cenários fechados / interiores (corredores, túneis, megastruturas):* se o campo de visão for confinado por paredes/teto, a profundidade contínua pode ser resolvida por neblina atmosférica calibrada ao alcance dos segmentos + aberturas/vistas estruturais coerentes, **sem** obrigar um `farField` de terreno aberto que ficaria invisível. Registre essa justificativa no brief (`scenario_brief_path`) e em `research.md` / `plan.md`.
- **Plano 4 — Horizonte / Fundo / Teto:** silhueta ou fundo ancorado de forma coerente (nunca flutuando quando a câmera sobe/desce) e livre de bordas duras no limite de carregamento.

---

## 4. Diretrizes de desempenho e arquitetura para 60 FPS @ 1080p

- **Memoização por `WeakMap<Timeline, ...>`:** curvas de intensidade, `climaxSpans`, `arcSignals` e agendamentos globais são calculados uma única vez por `Timeline` (tanto no Worker quanto na *main thread*) e nunca recalculados a cada segmento.
- **Amostragem *stateless* na cena:** grave curvas leves por linha/amostra nos segmentos *near* (`roadY`, `roadSlope`, `valley`, `buildup`) e amostre na `scene.ts` a partir de `-cameraPosition.z` sem estado acumulado entre frames.
- **Não gerar geometria ocluída:** se um regime/zona esconde completamente outra camada (ex.: interior totalmente fechado), pule a geração dessa camada no Worker fora das margens de visibilidade de transição.
- **Orçamento quantitativo de GPU explícito:**
  - Declarar no brief e no `plan.md` um **teto alvo de *draw calls*** (referência saudável: `<= 30–50` *draw calls* na cena base), orçamento de vértices/instâncias por segmento e limite de buffers transferidos pelo Worker.
  - Preferir 1 `InstancedMesh` de cena (ou por família de objeto) a dezenas de meshes por segmento.
  - Reutilizar geometrias, `ShaderMaterial`s e texturas compartilhadas entre segmentos.
  - Se adotar pós-processamento próprio via `ScenarioScene.render(renderer, camera)`, justifique o número de passes, use alvos de resolução reduzida para *bloom*/efeitos difusos, garanta **fallback WebGL 2** (`HalfFloatType` → `UnsignedByteType` quando extensões float não estiverem presentes) e trate redimensionamento e `dispose()` de todos os `WebGLRenderTarget`s.
  - Para cenários de complexidade `very_high`, planeje um **marco visual verificável no navegador** (cena base + iluminação + assinatura) antes de empilhar passes HDR complexos.
  - Manter zero alocações de `Vector3`/`Matrix4`/arrays grandes dentro do `update()` por frame.
