# Armadilhas Conhecidas, Lições Aprendidas e Suíte de Testes Obrigatória

Consulte este catálogo no **`/speckit-plan`** (`research.md` e `contracts/`), no **`/speckit-tasks`** (para incluir todos os testes obrigatórios), no **`/speckit-implement`** e durante toda **revisão/depuração**. Ao corrigir um novo bug recorrente em qualquer cenário, registre-o aqui no mesmo formato.

---

## 1. Bugs conhecidos e regras preventivas

### 1.1 Flags inteiros em `varying` interpolado (Voxel Dreamscape)
- **Sintoma:** materiais específicos (emissivos, água, portal) piscam em manchas que mudam conforme a câmera anda, sem relação com a música; blocos com flag `0` não são afetados.
- **Causa:** empacotar flags discretos num `float` interpolado em `varying` sofre erro de precisão na correção de perspectiva (`8.0` chega como `7.9999995`). `floor(flags / bit)` sem folga zera o bit e `mod` dá o valor máximo.
- **Regra para qualquer cenário:**
  - Nunca aplicar `floor`, `mod` ou comparação exata em `varying` interpolado representando valor discreto (id, flag, layer, face). Usar `floor(v + 0.5)` ou `flat` (WebGL 2).
  - Limiares sobre interpolados devem ter folga `>= 0.5` (ex.: `tint > 2.5`).
  - Espelhar a decodificação de bits em TypeScript para cobrir exatamente a mesma regra em testes unitários.

### 1.2 Feature crua em superfície grande e padrão procedural subpixel (Voxel Dreamscape)
- **Sintoma:** superfícies extensas (nuvens, céu, planos grandes, fachadas distantes) cintilam ou "fervem".
- **Causas:** (1) feature crua a 100 Hz ligada direto ao brilho de uma área grande; (2) bordas duras procedurais no fragment shader (`floor`/`step` + `discard`) sem anti-aliasing ficam subpixel ao longe e o MSAA não as suaviza.
- **Regra para qualquer cenário:**
  - Features cruas de `interpret(features, seed)` só vão direto ao uniform em detalhes pequenos ou percussivos (faíscas, flashes de onset). Superfícies grandes exigem suavização por tempo da faixa (~0,25–1,0 s).
  - **Preservar reconstrução *stateless* (Princípio III):** como `interpret()` recebe apenas o instante `t` (sem a `Timeline`), pré-compute sinais suavizados de superfícies grandes com `blur2` na pré-análise (`WeakMap<Timeline>`) e asse-os por amostra nos segmentos *near* para leitura *stateless* em `scene.ts` — evite EMA acumulada por frame em `scene.update()`.
  - Padrões procedurais com bordas duras precisam medir `fwidth` (antes de qualquer `discard`) para suavizar ou fundir para a média quando o detalhe ficar menor que alguns pixels.
  - Diagnóstico rápido: música parada + câmera andando pisca → serrilhado; câmera parada + música tocando pisca → driver sem suavização.

### 1.3 Partículas presas à câmera ou com piso fixo em rampas (Synthwave Dimension)
- **Sintoma:** partículas parecem um *overlay* 2D sem paralaxe, somem abruptamente ao mudar densidade, ou nascem de dentro do chão em subidas/descidas.
- **Causa:** posicionar partículas relativas à câmera a cada frame mata a paralaxe; tamanho em pixels fixos quebra entre resoluções/DPR/FOV; `step` seco de densidade faz a contagem saltar; usar só `cameraPosition.y` como piso ignora a elevação do caminho à frente.
- **Regra para qualquer cenário:**
  - Usar posições fixas em mundo (envolvidas deterministicamente em uma caixa ao redor/à frente da câmera) com tamanho em perspectiva correta (`projection`), fade suave nas bordas/distância e piso amostrado na coordenada `z` de cada partícula.

### 1.4 Horizonte flutuante em descidas longas (Synthwave Dimension)
- **Sintoma:** silhueta pintada no skybox/infinito flutua acima do fim do terreno quando a câmera está muito alta.
- **Regra para qualquer cenário:** elementos de horizonte próximos ao chão devem ser ancorados na elevação do terreno/caminho amostrada à frente (não desenhados como silhueta fixa no infinito), com neblina na mesma função de cor do céu.

### 1.5 Duplicação ou perda de instâncias nas bordas de segmentos
- **Sintoma:** arcos, postes ou estruturas somem em certos saltos ou aparecem dobrados na emenda entre dois segmentos.
- **Regra para qualquer cenário:** aplicar **posse por ponto de origem** (*origin-point ownership*): um objeto posicionado em `d` pertence exclusivamente ao segmento que satisfaz `d >= startDistance && d < startDistance + length` (semi-aberto `[start, end)`), usando grade/coordenada global em mundo (nunca índice local do segmento).

### 1.6 Amplificação de silêncio ou faixas planas
- **Sintoma:** uma faixa silenciosa ou de volume constante gera montanhas/inclinações erráticas, `NaN`, ou arcos de clímax espalhados aleatoriamente.
- **Regra para qualquer cenário:** toda normalização e todo `boostSlopeContrast` / `selectClimaxSpans` / `valleyAndBuildupCurves` precisa respeitar `SILENCE_LEVEL` e verificar spread mínimo (`isSilent`, `activeSpread < eps`), retornando estado plano/neutro e zero `NaN`/`Infinity`.

### 1.7 Custo invisível no Worker (recomputação e camadas ocluídas)
- **Sintoma:** engasgos no carregamento de segmentos à frente durante velocidades altas.
- **Regra para qualquer cenário:**
  - Memoizar curvas de faixa inteira em `WeakMap<Timeline, ...>`.
  - Pular geração de geometria/volumes de camadas totalmente ocluídas fora das margens de transição.
  - Em `scene.ts`, evitar criar `Geometry`/`Material` descartáveis dentro de `update()` e garantir que `removeSegment()` e `dispose()` liberem todos os buffers e render targets.

### 1.8 Divergência entre API assumida e versão instalada do Three.js / WebGL 2
- **Regra da Constituição:** nunca assumir assinaturas do Three.js ou recursos GLSL ES 3.00 de memória. Verificar contra a versão instalada em `package.json` / `node_modules/three` (e lembrar que shaders customizados devem ser válidos em GLSL ES 3.00 / WebGL 2).

---

## 2. Suíte de testes de invariantes obrigatória (`tests/<slug>.test.ts`)

No Sonora, **testes de invariantes não são opcionais** (Constituição, Princípio VII). Todo cenário novo (e toda atualização estrutural) deve ter tarefas explícitas em `tasks.md` e suíte pura em `node --test` cobrindo **todos** os invariantes aplicáveis:

1. **Determinismo e independência de ordem:**
   - Gerar segmento `i`, gerar outros segmentos fora de ordem, regenerar `i` → saída bit-idêntica (`assert.deepEqual`).
   - Mundos com `audioIdentity` diferentes produzem variação real; mesmo `worldSeed` + mesmo `t` reproduz o mesmo estado.
2. **Continuidade de fronteira (sem emendas):**
   - Segmento `i` e segmento `i + 1` coincidem exatamente na linha de fronteira para campos contínuos (alturas, `roadY`, curvas assadas).
   - Objetos discretos (clímax, postes, estruturas) respeitam `[startDistance, startDistance + length)` sem duplicatas nem lacunas entre segmentos consecutivos.
3. **Invariantes do `TrackPath` (quando existir):**
   - `distanceAt(t)` é estritamente monotônica crescente.
   - `timeAt(distanceAt(t)) ≈ t` em toda a faixa (reconstrução em timestamp arbitrário).
   - Velocidade instantânea permanece dentro de `[minKmh, maxKmh]` (e desacelera para `endKmh` após `musicEndS`).
   - `fovAt(t)` (quando existir) permanece dentro dos limites configurados e assenta no neutro no epílogo/calmaria.
4. **Dramaturgia musical real:**
   - Em timeline sintética com trecho calmo vs. trecho intenso (e em faixa comprimida): a assinatura produz contraste mensurável entre regimes.
   - Em faixa silenciosa ou completamente plana: sem `NaN`/`Infinity`, caminho plano/estável, `climaxSpans` vazio, `valley`/`buildup` zerados.
   - Finais calmos vs. intensos e epílogo após `musicEndS` se comportam conforme especificado.
5. **Isolamento de grupos em `interpret()`:**
   - `interpret` é pura (mesmas entradas → mesma saída).
   - Alterar uma banda isolada (`bass`, `mid`, `high`, `flux`, `energy`) altera apenas os campos dos grupos cujo driver depende dessa banda, dentro dos limites esperados.
6. **Contratos específicos de empacotamento/shader (quando aplicável):**
   - Qualquer bit-packing de vértice/atributo ou decodificação compartilhada com GLSL tem teste de simulação em `Float32` garantindo zero corrupção por interpolação.

### Portões finais de verificação (Constitution — Quality Gates & Look-Dev)
Antes de declarar pronto, executar e reportar o resultado real de:
1. `npm run typecheck`
2. `npm test`
3. `npm run build`

**Ciclo de Look-Dev & Calibração Visual (v1 → v2 em navegador/GPU real):**
Nenhum shader procedural ou cena 3D atinge acabamento Nível S apenas com testes Node. Quando houver acesso a navegador/GPU real, executar antes do fechamento:
- Confirmar **zero erros de compilação GLSL/WebGL** e zero warnings críticos no console.
- Inspecionar visualmente (ou capturar frames) os **5 estados de dramaturgia** (silêncio, vale, buildup, clímax, epílogo) e o **envelope de olhar** (`±65°`, `+55°`, `-30°`), calibrando exposição, neblina, contraste e proporções.
- Aferir `fps`, `frameMs`, `drawCalls` e `triangles` via `onStats` contra o orçamento do `plan.md`.
- Capturar o(s) backdrop(s) reais (`.webp`) para `src/home/scenarioArt.tsx`.

Caso a execução em navegador/GPU real não tenha sido feita nesta sessão, declarar explicitamente no relatório final que compilação de shaders em GPU real, calibração visual (Look-Dev), 60 FPS e captura do backdrop real ficam **pendentes de verificação em navegador/GPU**.
