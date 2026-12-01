# Brief de Cenário Técnico — The Solar Loom (v3)

> **Documento-fonte de entrada (`scenario_brief_path`)** para o fluxo Spec-Kit do Sonora (`/speckit-specify` → `/speckit-plan` → `/speckit-tasks` → `/speckit-implement`).
>
> **Status de revisão:** V3 definitiva — pronta para entrada no `/speckit-specify`. Todas as decisões de arquitetura compartilhada, física vestibular, orçamento de GPU e contratos do Sonora estão alinhadas com a Constituição (v1.1.1) e o código atual.

---

## 1. Metadados e Escopo

* **Operação:** `create`
* **ID do cenário (`scenario_id`):** `solar-loom`
* **Nome exibido ao usuário:** The Solar Loom
* **Versão alvo:** `1`
* **Complexidade visual alvo:** `very_high` *(pipeline HDR otimizado de 5 estágios com espalhamento volumétrico em 1/4 res e geometria instanciada, respeitando 60 FPS @ 1080p em desktop e mobile, validado em 2 marcos visuais)*
* **Resumo da experiência (2–4 frases):**
  O usuário percorre uma travessia orbital 3D monumental diante de uma estrela viva em contínua transformação térmica, deslizando sobre uma pista híbrida — alternando entre uma fita quântica translúcida tecida por fios de indução e anéis vetoriais de confinamento — que serpenteia livremente pelo espaço em 12 direções com rolagens axiais suaves de 360°. Em calmas e antecipações, a pista ascende acumulando energia potencial; nos clímax, mergulha em um estilingue gravitacional de alta velocidade ao redor da coroa solar enquanto o universo inteiro gira sob transporte paralelo sem jamais perder a estrela de vista. Cada música gera deterministicamente sua própria classe estelar física (Anã Branca/Azul, Sol Amarelo ou Gigante Vermelha) e seleciona 2 macro-eventos astrofísicos exclusivos que preenchem toda a abóbada celeste 360° × 360°.
* **Referências visuais / inspirações:**
  * Ryoji Ikeda (*data-verse*) — precisão vetorial matemática, filamentos de dados e contraste de escala monumental.
  * Robert Henke (*Lumière*) — síntese vetorial pura e propagação coerente de feixes luminosos.
  * Astrofísica observacional — radiação de corpo negro em Kelvin, dispersão anisotrópica de Henyey-Greenstein e lente gravitacional relativística.
  * Cinematografia de ficção científica *hard* (*2001: Uma Odisseia no Espaço*, *Interestelar*).
* **Escopo específico:**
  * **O que entra nesta entrega:**
    * **Cenário `src/scenarios/solar-loom/`** (lógica pura/Worker-safe + cena Three.js/GLSL ES 3.00 + testes de invariantes em `node --test`).
    * **Extensão retrocompatível 1 (Câmera e Trajetória 3D):** Adicionar `poseAt?(t)` em `TrackPath` (`src/scenarios/types.ts`) e composição de olhar local (`baseQuat * localLookQuat`) em `Experience.updateCamera()` (`src/experience/controller/experience.ts`), preservando 100% do comportamento atual de `synthwave` e `voxel-dreamscape` quando `poseAt` estiver ausente.
    * **Extensão retrocompatível 2 (Centróide Espectral em Hz):** Adicionar a trilha `spectralCentroid` (`Float32Array`, Hz a 100 Hz) em `TimelineData` (`src/audio/intelligence/timeline.ts`) calculada dentro do loop FFT já existente em `src/audio/analysis/analyze.ts` (zero passe extra de FFT).
    * **Extensão retrocompatível 3 (Contexto de Cena):** Adicionar gancho opcional `attach?(ctx: { timeline: Timeline; worldSeed: Seed; path?: TrackPath })` em `ScenarioScene` (`src/scenarios/types.ts`) para que elementos celestes globais (`G1`, `G5`, `G6`, `G8`) consultem curvas pré-analisadas puras por tempo `t` sem sujar `interpret(features, seed)` nem embutir estado mutável por quadro.
    * **Motor de trajetória 3D orbital:** Splines de Kochanek–Bartels ($C^2$) em 12 direções discretizadas dentro de um corredor angular que mantém a estrela sempre visível à frente, com transporte paralelo (*Bishop Frame*), *roll* axial de 360° e limites angulares anti-tontura.
    * **Pista híbrida (Fita Quântica ↔ Anéis de Indução), Núcleo Estelar Dinâmico (`G1`), 4 Macro-Eventos Celestes (2 selecionados por faixa) e Abóbada 360° procedural (`G8`).**
    * **Atualização documental:** Promover `The Solar Loom` como 3º cenário oficial em `docs/PRODUCT_SPEC.md` (substituindo o espaço provisório `Cybernetic Corridor`) e documentar as 3 extensões opcionais de contrato em `docs/TECHNICAL_ARCHITECTURE.md`.
  * **O que fica explicitamente fora de escopo:**
    * Túneis, cavernas ou dutos fechados que ocluam o cosmos aberto.
    * Colisões, pilotagem manual ou desvio interativo da trajetória (a câmera segue estritamente o relógio da música).
    * Equalizadores em barras verticais ou piscamento estroboscópico desconectado de fontes físicas.
    * Alteração do comportamento visual ou da semântica de cores do `SpeedGraph` (`src/experience/hud/speedGraph.ts`).
* **Identidade na Tela Inicial (`src/home/scenarioArt.tsx`):**
  * **Ícone SVG do seletor:** Disco estelar central minimalista envolto por um anel toroidal inclinado a 45° e atravessado por uma fita vetorial curva em perspectiva tridimensional.
  * **Backdrop da tela inicial:** Enquadramento oblíquo (câmera com *bank* de 25°) mostrando a estrela em tom âmbar incandescente no quadrante superior direito, projetando arcos coronais sobre a fita quântica translúcida que mergulha em direção a um campo de cristais cintilantes. *(Usa placeholder SVG/gradiente documentado até captura real em navegador no marco final.)*

---

## 2. Regras Invioláveis do Cenário (O Que É, O Que Não É e Limites)

### 2.1 Pilares obrigatórios (o que este cenário DEVE ser)
1. **Espaço Orbital 3D Pleno Sem Chão:** A trajetória navega livremente no volume `(X, Y, Z)` em 12 direções com rotação axial contínua de 360° (*Bishop Frame*), mantendo avanço contínuo ao longo do eixo de viagem sem descontinuidades.
2. **Estrela Sempre à Vista como Âncora Física e Térmica:** O Sol (`G1`) permanece garantidamente dentro do campo de visão frontal em 100% da música, atuando como emissor unificado de luz, cor de corpo negro e referência espacial mesmo durante manobras de *roll* de 360°.
3. **Conforto Vestibular por Limites Angulares Rigorosos:** Toda curva, mergulho e rolagem obedece a tetos matemáticos verificáveis de velocidade angular ($\omega_{\text{turn}} \le 15^\circ/\text{s}$, $\omega_{\text{roll}} \le 60^\circ/\text{s}$) e aceleração angular ($\alpha_{\text{turn}} \le 25^\circ/\text{s}^2$, $\alpha_{\text{roll}} \le 60^\circ/\text{s}^2$) com continuidade $C^2$.
4. **Coesão do "Tear Solar" (*Loom*):** Filamentos luminosos de indução magnética e arcos coronais amarram visualmente a estrela à pista híbrida, e todos os macro-eventos compartilham a mesma gramática de silhuetas escuras precisas recortadas contra radiação de corpo negro.
5. **Determinismo e Singularidade Acústica:** A mesma faixa (SHA-256 dos bytes + `scenario_id` + `version` via `deriveSeed` / `createRng` / `rand` / `rand2` de `src/world/identity/seed.ts`) produz resultado bit-idêntico e reconstruível em qualquer tempo `t` sem estado acumulado entre quadros; faixas diferentes produzem classes estelares e combinações de macro-eventos distintas.

### 2.2 Anti-padrões e proibições explícitas (o que este cenário NÃO PODE ser)
1. **Proibição 1 — Nada de Túneis, Cavernas ou Portas Fechadas:** Proibido qualquer confinamento opaco que bloqueie o cosmos 360° ou imite trocas de regime por túnel.
2. **Proibição 2 — Sem Gimbal Lock ou Inversões de Vetor *Up*:** Proibido usar referencial de Frenet-Serret cru ou ângulos de Euler que gerem saltos de 180° em pontos de inflexão.
3. **Proibição 3 — Sem Vazio Negro Monocromático em Qualquer Octante:** Com rotação 360° × 360°, nenhuma direção do olhar pode mostrar fundo preto liso sem nebulosa, poeira zodiacal e campo estelar em camadas.
4. **Proibição 4 — Sem Piscamento Tipo Boate nem "Pedras Cartoon":** Transientes rápidos (*flux*) nunca fazem o Sol ou o céu piscarem em estrobo; asteroides (`G4`) devem ser fragmentos cristalinos/obsidiana facetados em contraluz, nunca rochas genéricas desconectadas da estética vetorial.

### 2.3 Regras de espaço, câmera e movimento
* **Tipo de espaço:** Aberto monumental cósmico (360° × 360°).
* **Altura do olhar (`eyeHeight`):** `1,8 m` ao longo do vetor local `+Up` acima da superfície da Fita Quântica (ou centralizado no eixo geométrico dos Anéis de Indução).
* **Inclinação da câmera com o caminho (`pathTilt`):** `1,0` (a orientação base da câmera segue o *Bishop Frame* completo fornecido por `TrackPath.poseAt(t)`).
* **Exibir gráfico de velocidade (`speedGraph`):** `sim` — utiliza `src/experience/hud/speedGraph.ts` sem alterações, exibindo distância/progresso, velocidade em km/h e perfil de subida (verde) e descida (vermelho) via `heightAt(t) = pose.position.y` e `slopeAt(t) = dY/ds`.
* **Faixa de velocidade:**
  * Mínima (calmaria / vales / subidas): `60 km/h` (`16,67 m/s`)
  * Cruzeiro (média da música): `120 km/h` (`33,33 m/s`)
  * Máxima (mergulhos / clímax): `240 km/h` (`66,67 m/s`)
  * Epílogo (5 s após `musicEndS`): Desaceleração suave via curva sigmoide para `36 km/h` (`10,0 m/s`).
* **Comportamento de elevação e trajetória (12 Direções + Corredor Orbital Voltado ao Sol):**
  * A spline avança monotonicamente no eixo principal `-Z`, serpenteando livremente em `(X, Y, Z)` por meio de **12 vetores direcionais discretizados**:
    * 4 Direções Horizontais: Frente (`0°`), Curva Esquerda (`-22°`), Curva Direita (`+22°`) e Arco Amplo de Compensação.
    * 4 Direções Ascendentes (`+12°` a `+24°` de pitch): Ascensão Central, Ascensão Esquerda, Ascensão Direita e Rampa Orbital Alta.
    * 4 Direções Descendentes (`-12°` a `-24°` de pitch): Mergulho Central, Mergulho Esquerda, Mergulho Direita e Mergulho de Estilingue Solar.
  * **Alinhamento com `SpeedGraph`:** Trechos de calmaria, vales e antecipação (`buildup`) favorecem **subidas** (verde no gráfico, acumulando energia potencial e altitude sobre a coroa solar); trechos de alta energia e **clímax (`climaxSpans`)** favorecem **mergulhos acelerados** (vermelho no gráfico, até `240 km/h`, estilo estilingue gravitacional).
  * **Garantia matemática de "Sol sempre à vista":** O corredor limita o vetor tangente da spline a `yaw ∈ [-28°, +28°]` e `pitch ∈ [-24°, +24°]` em relação a `-Z`, enquanto o Sol (`G1`) permanece no hemisfério frontal com deslocamento oblíquo suave (`8°–18°` do eixo médio do corredor). Assim, o disco solar nunca sai do frustum frontal em nenhum segundo da faixa.
  * **Parafusos Axiais de 360° (*Corkscrew Roll*):** Autorizados exclusivamente em `climaxSpans` com duração `>= 8,0 s`, executando voltas inteiras (`k × 360°`) com perfil trapezoidal suavizado (rampa de `1,5 s` de entrada e `1,5 s` de saída, pico $\omega_{\text{roll}} \le 60^\circ/\text{s}$, $\alpha_{\text{roll}} \le 60^\circ/\text{s}^2$) que fecha exatamente em `0° mod 360°` antes do fim do clímax. Em `climaxSpans` mais curtos (`< 8,0 s`), executa um *banking* dramático simétrico de `±35°` a `±55°`.
* **Campo de visão dinâmico (`fovAt`):**
  * Neutro: `70°`
  * Vales (`valley`): `62°` (compressão telescópica do cosmos)
  * Antecipação (`buildup`): rampa `70° → 78°`
  * Clímax (`climaxSpans`): até `88°`
  * Epílogo: retorno amortecido para `70°`.
* **Zona livre obrigatória ao redor da câmera (anti-clipping):** Cilindro de raio livre mínimo `6,0 m` centrado na curva da câmera, rigorosamente livre de qualquer viga, anel, asteroide ou corpo sólido.
* **Olhar Livre em Espaço Local:** O envelope padrão do Sonora (`±65°` horizontal, `+55°` acima, `-30°` abaixo, retorno elástico de `LookState`) é aplicado como rotação local sobre o *Bishop Frame* da nave (`camera.quaternion = baseQuat * localLookQuat`), mantendo o controle de mouse/toque intuitivo em qualquer ângulo de *roll*.

### 2.4 Regras de determinismo e variação entre músicas
* **Identidade fixa invariante:**
  * Estética do *Tear Solar* (fios de urdidura magnética, silhuetas de titânio/grafite, dispersão de corpo negro).
  * Pista híbrida (Fita Quântica ↔ Anéis de Indução) e navegação 3D com *Bishop Frame*.
  * Estrela sempre visível no hemisfério frontal como fonte única de iluminação.
* **Variação determinística por música (`worldSeed` + análise acústica):**
  * **Classe Térmica Estelar:** Selecionada pelo centróide espectral global em Hz (`M10`).
  * **Par de Macro-Eventos Celestes:** 2 grandes estruturas selecionadas deterministicamente pela assinatura acústica (`M10`, `M11`, `M6`, faixa dinâmica), com posição e escala refinadas por `deriveSeed(worldSeed, ...)`.
  * **Topologia 3D e Cadência:** Sequência de nós nas 12 direções, posição das voltas de 360°, padrão de constelações/nebulosa (`G8`) e alternância Fita ↔ Anéis.

---

## 3. Direção de Arte, Paleta, Iluminação e Composição Espacial

### 3.1 Estilo visual e linguagem geométrica
* **Estética dominante:** Sublime cósmico de alta precisão geométrica (arquitetura vetorial minimalista fundida a astrofísica monumental).
* **Materiais e superfícies:** Plasma solar convectivo auto-emissivo, titânio/grafite escuro escovado com anisotropia sutil, vidro condutor com micro-circuito procedural (`fwidth`) e fios de indução luminosa, obsidiana/gelo cristalino com Fresnel agudo.
* **Modelo de iluminação e pós-processamento:**
  * **Pipeline HDR próprio via `render()` (5 estágios otimizados):**
    1. *Celestial Sky Pass (Plano 4, full-res, depth-write off):* Abóbada 360° procedural (`G8`, zero cubemap em VRAM) + malha do Núcleo Solar (`G1`) + visuais distantes de Buraco Negro (`G5`) e Cometa (`G6`).
    2. *Main World Pass (Planos 1–3, full-res `RGBA16F` com fallback automático `UnsignedByteType`):* Fita Quântica (`G2`), Anéis de Indução (`G3`), Asteroides Cristalinos (`G4`) e Poeira/Cristais em mundo 3D (`G7`).
    3. *Volumetric Corona & Scatter Pass (resolução 1/4):* Espalhamento radial analítico de Henyey-Greenstein ($g = 0{,}76$) + 6 passos de raios coronais com *blue-noise jitter* e ruído polar 2D (sem ruído 3D dentro do loop — custo `< 1,5 ms` em GPU integrada/mobile).
    4. *Dual-Stage Bloom (1/2 → 1/4 → 1/2):* Extração de altas luzes (`> 1,0`) para halo suave na coroa solar, estrias da fita e flashes de indução.
    5. *Composite + Lente Gravitacional Condicional + ACES Tonemap + Blue-Noise Dither (full-res):* Aplica distorção radial de Schwarzschild somente quando `G5` está ativo e à frente da câmera (`clipPos.w > 0`, com atenuação nas bordas da tela), compõe volumetria e bloom, comprime via ACES e aplica dither para eliminar *banding* no vácuo escuro.
  * **Justificativa do HDR:** A dinâmica de corpo negro (disco solar incandescente em contraste com silhuetas de titânio quase negras e dispersão volumétrica suave) exige faixa linear HDR com compressão ACES e bloom controlado para não estourar em branco chapado nem gerar *banding* em 8 bits.
  * **Controle de contraste e legibilidade:** Estruturas sólidas próximas (`G2`, `G3`, `G4`) permanecem em valores escuros (`#0c1018`–`#202736`) recortados em contraluz contra a estrela e a nebulosa; apenas o núcleo estelar, fios de indução e acentos nos anéis atingem luminância `> 1,0`.

### 3.2 Paleta base e temperatura estrutural
A classe espectral base é determinada por `M10` (centróide espectral global em Hz), modulada continuamente em Kelvin pelo humor (`M2`), inclinação (`M12`) e estados musicais:
* **Classe 1 — Anã Branca / Azul (`M10 > 2400 Hz`):**
  * Estrela (`G1`): `#eef4ff` → `#8ebcff` (`12.000 K – 22.000 K`).
  * Fundo / Nebulosa (`G8`): `#02040d` → `#111030` (índigo profundo, cobalto, violeta frio).
  * Estruturas (`G2/G3/G4`): `#0d111a` → `#1e2636` (titânio frio).
  * Acentos / Fios do Tear: `#00e5ff` (ciano elétrico) e `#70a8ff`.
* **Classe 2 — Sequência Principal / Sol Amarelo (`1150 Hz <= M10 <= 2400 Hz`):**
  * Estrela (`G1`): `#fff4dc` → `#ffaa33` (`5.400 K – 7.200 K`).
  * Fundo / Nebulosa (`G8`): `#020810` → `#1a140a` (azul petróleo profundo e poeira âmbar escura).
  * Estruturas (`G2/G3/G4`): `#10131a` → `#242a34` (grafite escovado).
  * Acentos / Fios do Tear: `#ffb700` (ouro ionizado) e `#fff1cc`.
* **Classe 3 — Gigante Vermelha (`M10 < 1150 Hz`):**
  * Estrela (`G1`): `#ff441f` → `#9e1100` (`3.000 K – 4.200 K`).
  * Fundo / Nebulosa (`G8`): `#070204` → `#220912` (vácuo carmesim e filamentos de fuligem estelar).
  * Estruturas (`G2/G3/G4`): `#120d10` → `#281d22` (obsidiana fosca).
  * Acentos / Fios do Tear: `#ff551a` (laranja pirotécnico) e `#ffd29d`.
* **Regra de temperatura estrutural (sem amplitude crua):**
  * **Calmaria / Vale (`valley`):** Estrela contrai (`-20%` no raio angular), arrefece `15%` na saturação da coroa e limpa a névoa atmosférica revelando estrelas frias de fundo.
  * **Subida / Antecipação (`buildup`):** Aquecimento progressivo da coroa (`+15%` de brilho), arcos coronais do Tear se estendem em direção à pista e fios de urdidura acendem progressivamente.
  * **Descida / Alta Energia:** Aumento gradual de saturação quente nos feixes volumétricos e reflexo especular mais incisivo nas bordas metálicas.
  * **Clímax (`climaxSpans`):** Raio angular solar atinge `+40%`, núcleo irradia branco-incandescente controlado (ACES) com espalhamento volumétrico dourado/azulado (conforme a classe) sem jamais piscar em estrobo.

### 3.3 Composição nos 4 Planos de Profundidade (360° × 360°)
* **Plano 1 — Primeiro plano (0–40 m):** Pista híbrida (`G2` Fita Quântica ou `G3` Anéis de Indução) + partículas de poeira/cristais de gelo (`G7`) com paralaxe real 3D e fade suave perto da lente.
* **Plano 2 — Plano médio (40–400 m):** Curvatura 3D serpenteante da pista, cadência dos anéis toroidais, fios luminosos longitudinais e fragmentos próximos do macro-evento ativo (`G4` ou passagem oblíqua de `G6`).
* **Plano 3 — Profundidade Monumental (400 m – 2.400 m):**
  * **Usa `farField`?** `não` — justificativa: com `segmentLength = 120 m` e `segmentsAhead = 7` (`840 m` de geometria carregada à frente), todas as malhas segmentadas (`G2`, `G3`, `G4`) usam fade-in determinístico suave em shader entre `560 m` e `820 m` (zero *pop-in*), enquanto os corpos monumentais dos Planos 3 e 4 (`G1`, `G5`, `G6`, `G8`) são globais/analíticos e não dependem de fatiamento em segmentos.
  * **Fusão de horizonte sem corte:** A ponta distal da pista dissolve-se suavemente em luminosidade/transparência contra o brilho da coroa solar e da nebulosa antes de atingir o limite de `840 m`.
* **Plano 4 — Horizonte, Estrela e Abóbada Cósmica (Celestial Pass, Infinito):**
  * Núcleo e coroa do Sol (`G1`) renderizados sem escrita de *depth* com paralaxe orbital sutil (nunca cortados por `viewDistance`), envoltos pela abóbada esférica 360° (`G8`) com nebulosa fractal multi-camada e estrelas em 3 escalas de magnitude.

### 3.4 Integridade no Envelope de Olhar Amplo Local (`±65°` / `+55°` / `-30°`)
* **Olhando para a esquerda / direita (`±65°` local):** Filamentos laterais da nebulosa, arcos coronais do Tear, fragmentos orbitais (`G4`) e a própria pista serpenteando em perspectiva 3D no horizonte.
* **Olhando para cima (`+55°` local):** Abóbada estelar profunda com constelações determinísticas, véus de nebulosa e a cauda iônica do Cometa (`G6`) ou a cúpula da coroa solar.
* **Olhando para baixo (`-30°` local):** Estrutura inferior chanfrada da Fita Quântica, vigas inferiores dos Anéis de Indução, reflexos da estrela no vidro condutor e o abismo cósmico preenchido por estrelas e poeira.

### 3.5 Direção de Fotografia, Hierarquia de Contraste e Storyboard (4 Keyframes de Portfólio)
* **Ponto focal principal (`0°` central):** O vetor tangente da pista convergindo para o ponto de fuga diante da estrela (`G1`), que ocupa de `16,8°` a `29,4°` de diâmetro angular no quadrante frontal-oblíquo.
* **Hierarquia de luminância e contraste:**
  * *Massas escuras (0,02–0,12 linear):* Vácuo profundo, corpo de titânio dos anéis (`G3`), fragmentos de obsidiana (`G4`) e núcleo central da fita (`G2`).
  * *Valores médios (0,15–0,65 linear):* Nebulosa volumétrica (`G8`), dispersão atmosférica suave e reflexos Fresnel no vidro condutor.
  * *Picos de luz (1,2–4,0 HDR → ACES):* Fotosfera do Sol (`G1`), fios de urdidura nas bordas da fita, ranhuras internas dos anéis em pulso e borda Doppler do disco de acreção (`G5`).
* **Escala humana e proporções de referência:** Largura da Fita Quântica `8,0 m`; diâmetro interno livre dos Anéis de Indução `14,0 m` (diâmetro externo `16,4 m`, tubo `1,2 m`); raio livre mínimo de câmera `6,0 m`; diâmetro angular aparente do Sol `21°` neutro (`16,8°` em vale, `29,4°` em clímax — equivalente a `2.360–4.200 m` de diâmetro a `8.000 m` de referência).

| Keyframe | Composição no quadro (centro, laterais, teto/céu, piso) | Luz, cor e contraste dominantes | O que o espectador sente imediatamente |
| :--- | :--- | :--- | :--- |
| **1. Vale / Respiro (Quietude Orbital)** | Pista em Fita Quântica subindo suavemente em arco longo e limpo; Sol compacto (`16,8°`) no quadrante superior direito; céu límpido repleto de estrelas nítidas nos 360°. | Temperatura arrefecida da classe estelar; contraste sereno; linhas finas da fita em brilho baixo estável. | Contemplação cósmica, amplitude silenciosa e leveza orbital. |
| **2. Cruzeiro (Navegação Ativa)** | Pista ondulando em curva 3D suave; transição limpa entre fita e anéis espaçados; nebulosa preenchendo as diagonais laterais; partículas fluindo em paralaxe real. | Iluminação térmica equilibrada; reflexos Fresnel claros no vidro condutor e nos chanfros de titânio dos anéis. | Fluxo constante, precisão arquitetural e sensação de velocidade limpa. |
| **3. Antecipação (`buildup` Ascendente)** | Pista em subida firme com início de inclinação lateral (*bank* de `20°–30°`), fragmentando-se nos primeiros Anéis de Indução; arcos coronais do Sol intensificam-se à frente. | Aquecimento progressivo da coroa solar; feixes crepusculares rasgando o espaço; fios de indução carregando energia. | Acúmulo de energia potencial, tensão gravitacional e expectativa iminente. |
| **4. Clímax (`climaxSpans` — Mergulho & Parafuso 360°)** | Mergulho acelerado a `240 km/h` em parafuso axial de 360° com a estrela gigante (`29,4°`) orbitando o campo de visão; anéis disparam flashes nos transientes; macro-evento principal em ápice. | Clarão incandescente comprimido em ACES com coroa volumétrica e bloom cinematográfico; silhuetas negras dramáticas recortadas contra o plasma. | Êxtase cinético, grandiosidade astrofísica e libertação total. |

---

## 4. Assinatura Estrutural do Cenário

* **Assinatura única:** A **Navegação Orbital 3D em 12 Direções com *Corkscrew Roll* de 360° (*Bishop Frame*) sobre Pista Híbrida (Fita Quântica ↔ Anéis de Indução) ancorada por uma Estrela Viva sempre à vista**, onde o próprio cosmos gira ao redor da trajetória enquanto fios de luz tecem a ligação entre a pista e o Sol.
* **Como é moldada pela música (pré-análise / *baked*):**
  * `M1` (intensidade normalizada) + `M11` (índice percussivo) governam a velocidade, o raio de curvatura e a alternância com histerese entre Fita Quântica (trechos melódicos/sustentados) e Anéis de Indução (trechos percussivos/energéticos).
  * `M3` (vales) e `M4` (antecipações) elevam suavemente a pista (verde no `SpeedGraph`), enquanto alta energia e `M5` (`climaxSpans`) disparam mergulhos acelerados (vermelho no `SpeedGraph`) e voltas completas de 360° quando `duração >= 8,0 s`.
  * `M10` (centróide espectral real em Hz) define a classe física do Sol e sua paleta de corpo negro; a assinatura global seleciona exatamente 2 macro-eventos por faixa.
* **Diferenciação explícita dos cenários existentes:**
  * Frente a *Synthwave Dimension*: substitui a estrada reta 2D com montanhas laterais e sol parado no horizonte por trajetória 3D livre em `(X, Y, Z)` com *roll* de 360° e macro-eventos astrofísicos.
  * Frente a *Voxel Dreamscape*: elimina blocos, terreno terrestre e alternância por cavernas/túneis fechados, mantendo o cosmos 100% aberto e contínuo.

### 4.1 Anti-Clichê: O Que Adapta vs. O Que Rejeita das Referências
* **Técnicas matemáticas / de GPU adaptadas:**
  * Normalização centrada na média (`meanCenteredNormalize`), filtros simétricos sem defasagem (`blur2`), detecção de vales/antecipações (`valleyAndBuildupCurves`) e seleção de clímax por percentis (`selectClimaxSpans`) de `src/scenarios/dynamics.ts`.
  * Transporte paralelo (*Bishop Frame*) sobre splines $C^2$, espalhamento anisotrópico de Henyey-Greenstein com *blue-noise jitter*, compressão ACES e partículas em mundo 3D com wrap modular e tamanho *perspective-correct*.
* **Arquétipos espaciais e clichês explicitamente rejeitados:**
  * REJEITADO: Túneis fechados, portas íris ou tubos opacos para mascarar o fundo.
  * REJEITADO: Efeito "warp drive" genérico com linhas esticadas em túnel cilíndrico.
  * REJEITADO: Grades wireframe ou equalizadores de barras flutuando no espaço.
  * REJEITADO: Partículas travadas no espaço da câmera (overlay 2D sem paralaxe).

---

## 5. Catálogo de Elementos do Cenário (8 Grupos Isolados)

| ID | Grupo / Elemento | Plano (1–4) | Aparência, escala e posição espacial | Estado base (silêncio / repouso) | Vida ambiental independente (`trackTime`) | Baked vs. Ao vivo | Limites rígidos / proteção |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`G1`** | Sol Dinâmico (Núcleo, Coroa e Arcos do Tear) | 4 | Esfera convectiva no *Celestial Pass* com diâmetro angular de `21°` neutro (`16,8°–29,4°`), coroa volumétrica e arcos coronais luminosos no quadrante frontal-oblíquo. | Raio mínimo (`16,8°`), temperatura serena da classe, coroa contida. | Convecção de plasma 3D e rotação lenta dos arcos coronais em `trackTime`. | Híbrido (classe, raio base e temperatura baked; micro-pulso `±3%` na coroa ao vivo). | Sempre no frustum frontal; nunca sofre clipping de far plane nem estrobo. |
| **`G2`** | Pista Híbrida: Fita Quântica | 1–2 | Malha paramétrica contínua de `8,0 m` de largura por `0,24 m` de espessura acompanhando o *Bishop Frame*, com bordas chanfradas de titânio e fios de urdidura emissivos. | Vidro condutor grafite semi-translúcido com fios de borda em emissão baixa estável. | Fluxo longitudinal suave de micro-corrente ao longo do eixo UV `V`. | Baked (malha nos segmentos + fade distal `560–820 m`; shader ao vivo). | Continuidade $C^2$ nas emendas entre segmentos; `eyeHeight = 1,8 m` sempre livre. |
| **`G3`** | Pista Híbrida: Anéis de Indução | 1–2 | Anéis toroidais compostos instanciados (`14,0 m` interno livre, `16,4 m` externo, `1,2 m` seção) alinhados ao *Bishop Frame*, espaçados a `24–30 m`. | Carcaça escura de titânio escovado com ranhura emissiva interna em repouso baixo. | Rotação giroscópica lenta da sub-argola externa em `trackTime`. | Baked (posições/orientações por segmento; flash via envelope `M9` stateless). | Raio interno livre `7,0 m` (`>= 6,0 m` obrigatório ao redor da câmera). |
| **`G4`** | Macro-Evento: Cinturão Cristalino / Asteroides | 2–3 | Nuvem instanciada (`<= 384` instâncias ativas) de fragmentos facetados de obsidiana e gelo (`2,5 m` a `26 m`) com reflexo especular solar. | Ausente se não selecionado; em silêncio, deriva lenta e esparsa. | Rotação inercial contínua em eixos derivados de `worldSeed` em vertex shader. | Baked (seleção e distribuição determinísticas por segmento/seed). | Exclusão rígida dentro do cilindro de raio `10,0 m` ao redor da trajetória (`> 6,0 m`). |
| **`G5`** | Macro-Evento: Buraco Negro de Kerr | 3–4 | Sombra esférica negra envolta por disco de acreção inclinado com gradiente Doppler relativístico + distorção de lente condicional no passe final. | Ausente se não selecionado pela árvore acústica. | Rotação relativística contínua do disco de acreção em `trackTime`. | Baked (posição orbital ancorada ao maior `climaxSpan` + seed). | Mantido a distância mínima equivalente a `>= 900 m`; lente desativada se `clipPos.w <= 0`. |
| **`G6`** | Macro-Evento: Cometa Iônico | 2–4 | Núcleo facetado luminoso (`60 m`) com dupla cauda translúcida de plasma ionizado (`1.800 m`) apontada para longe do Sol. | Ausente se não selecionado pela árvore acústica. | Ondulação contínua de vento solar na cauda via shader em `trackTime`. | Baked (trajetória balística determinística cruzando obliquamente o corredor). | Distância mínima `>= 300 m` de qualquer ponto da spline. |
| **`G7`** | Poeira Estelar e Cristais de Gelo | 1 | `2.048` partículas (`Points`) com posições fixas em **mundo 3D** fazendo *wrap* modular em um cubo de `80 m` ao redor da câmera. | Cristais sutis com baixa opacidade flutuando serenamente. | Deriva browniana lenta pura de `(trackTime, seed)`. | Ao vivo / Stateless (vertex shader puro, tamanho *perspective-correct* via `projection`). | Fade suave nas bordas do cubo (`> 32 m`) e perto da lente (`< 3,5 m`); nunca vira overlay 2D. |
| **`G8`** | Abóbada Cósmica 360° & Fenda de Nebulosa | 4 | Shader esférico analítico cobrindo 100% dos 8 octantes (nebulosa fractal multi-camada + 3 populações de estrelas por hash esférico + reforço volumétrico se Fenda for selecionada). | Nebulosa em contraste sereno e estrelas nítidas sem buracos negros vazios. | Deriva galáctica ultra-lenta (`1 volta / 25 min`) em `trackTime`. | Baked por `worldSeed` + modulação térmica/claridade pura em `t`. | 0 MB de VRAM de cubemap; zero linhas de emenda nos polos esféricos. |

### 5.1 Anatomia Geométrica e Receita de Superfície/Shader (Obrigatório para `G1..G8`)

* **`G1` — Sol Dinâmico (Núcleo, Coroa e Arcos do Tear):**
  * *Construção geométrica composta:* Esfera icosaédrica subdividida (nível 4, `2.560` faces) no *Celestial Pass* + 3 fitas finas de arcos coronais paramétricos em torno da borda estelar + passe volumétrico de coroa em 1/4 res.
  * *Proporções:* Raio angular `8,4°–14,7°` (diâmetro aparente `16,8°–29,4°`).
  * *Receita de superfície/shader:* Ruído 3D Simplex multi-oitava (3 oitavas) avaliado uma única vez por pixel na superfície da fotosfera para granulação convectiva; escurecimento de bordo físico (*limb darkening*) por `pow(ndotv, 0.65)`; cor da fotosfera convertida de Kelvin para RGB linear; coroa volumétrica em 1/4 res usando dispersão analítica de Henyey-Greenstein ($g = 0{,}76$) + 6 passos com *blue-noise jitter* e ruído polar 2D.
* **`G2` — Pista Híbrida: Fita Quântica Translúcida:**
  * *Construção geométrica composta:* Malha contínua gerada no Web Worker ao longo do *Bishop Frame* com perfil transversal de 5 facetas: núcleo central rebaixado de vidro condutor (`6,4 m`), 2 trilhos laterais chanfrados de titânio (`0,8 m` cada, altura `0,24 m`) e quilha estrutural inferior fina para leitura ao olhar para baixo (`-30°`).
  * *Proporções:* Largura total `8,0 m`, espessura `0,24 m`, `<= 4.200` vértices por segmento de `120 m`.
  * *Receita de superfície/shader:* Grade longitudinal/transversal anti-aliased por `fwidth(uv)` simulando fios de urdidura do Tear, reflexão Fresnel nas bordas (`pow(1 - ndotv, 3.0)`), sombreamento direcional ancorado ao vetor do Sol (`G1`) e *alpha fade* suave de distância (`560 m – 820 m`) e na transição para anéis.
* **`G3` — Pista Híbrida: Anéis de Indução Magnética (`InstancedMesh`):**
  * *Construção geométrica composta:* Malha única fundida por instância composta por 3 peças coaxiais: carcaça estrutural chanfrada octogonal/toroidal externa (`16,4 m`), 4 aletas radiais de ancoragem de campo e ranhura emissiva interna contínua (`14,0 m` de diâmetro livre).
  * *Proporções:* Raio interno livre `7,0 m`, seção `1,2 m`, capacidade fixa de `128` instâncias no `InstancedMesh` compartilhado.
  * *Receita de superfície/shader:* Sombreamento metálico escuro com rugosidade anisotrópica cilíndrica procedural, AO analítico nos recuos das aletas, borda especular iluminada diretamente por `G1` e ranhura interna dirigida pelo envelope pré-computado de `M9` (sem acumulação de estado).
* **`G4` — Cinturão Cristalino / Asteroides (`InstancedMesh`):**
  * *Construção geométrica composta:* 2 variações de poliedros deslocados deterministicamente (facetas afiadas estilo obsidiana/cristal orbital, `~96` triângulos por variação) em `InstancedMesh` compartilhado (`<= 384` instâncias visíveis).
  * *Proporções:* Diâmetro `2,5 m – 26 m`; sempre fora do cilindro de raio `10,0 m` da trajetória.
  * *Receita de superfície/shader:* Normais facetadas com iluminação direcional forte de `G1`, *rim-light* Fresnel na cor térmica da estrela e micro-veios de gelo/mineral por ruído procedural de posição de objeto, garantindo leitura imediata em silhueta escura.
* **`G5` — Buraco Negro de Kerr:**
  * *Construção geométrica composta:* Esfera negra de horizonte de eventos + anel cônico duplo de disco de acreção com espessura decrescente + deformação radial de tela condicional no passe de composição.
  * *Proporções:* Raio do disco aparente de `7°–11°` no pico de aproximação (equivalente a `>= 900 m` de distância).
  * *Receita de superfície/shader:* Disco com espirais de ruído polar animado em `trackTime`, efeito *Doppler beaming* (lado que se aproxima mais quente/brilhante, lado que se afasta avermelhado/suave) e aproximação analítica da deflexão de Schwarzschild ($\Delta \theta \propto \frac{r_s}{r}$) atenuada suavemente até `0` fora de `2,5×` o raio aparente e desligada quando atrás da câmera.
* **`G6` — Cometa Iônico:**
  * *Construção geométrica composta:* Núcleo icosaédrico facetado (`60 m`) + 2 planos cruzados em faixa curva (*ribbon billboards*) formando a cauda de plasma estreita e a cauda de poeira mais larga (`1.800 m`).
  * *Proporções:* Passagem oblíqua com distância mínima `>= 300 m` da spline.
  * *Receita de superfície/shader:* Gradiente longitudinal suave com ruído de filamento em `trackTime`, blending aditivo suave e decaimento Fresnel nas bordas da fita para eliminar qualquer silhueta de plano rígido.
* **`G7` — Poeira Estelar e Cristais de Gelo (`Points`):**
  * *Construção geométrica composta:* Buffer estático de `2.048` vértices com atributos `(basePos xyz, seedPhase, sizeScale)`.
  * *Proporções:* Volume de wrap cúbico `80 m × 80 m × 80 m` no espaço de mundo ao redor da câmera; diâmetro físico `0,08 m – 0,22 m`.
  * *Receita de superfície/shader:* Posição em mundo via `mod(basePos + drift(trackTime) - camPos + 40.0, 80.0) - 40.0 + camPos`; `gl_PointSize` *perspective-correct* a partir da matriz de projeção e altura do buffer; disco macio com núcleo especular modulado por `M8` e fade perto da lente (`< 3,5 m`), perto das bordas do cubo (`> 32 m`) e sub-pixel.
* **`G8` — Abóbada Cósmica 360° & Fenda de Nebulosa:**
  * *Construção geométrica composta:* *Fullscreen triangle* (ou esfera unitária sem depth-write) avaliado pela direção do raio de visão `normalize(vRayDir)` em espaço de mundo.
  * *Proporções:* Infinito (cobre 100% dos 8 octantes sem costura polar).
  * *Receita de superfície/shader:* 3 oitavas de *domain-warped FBM* em coordenadas cartesianas 3D da direção do raio (sem singularidade nos polos!) para filamentos de gás + grade esférica *cube-projected* com hash determinístico para 3 camadas de estrelas com cintilação sutil + reforço de densidade/filamentos quando o macro-evento *Fenda de Nebulosa Densa* estiver ativo.

---

## 6. Catálogo de Elementos da Música

> **Sinais disponíveis na `Timeline` (100 Hz):** `energy`, `bass`, `mid`, `high`, `flux`, **`spectralCentroid` (nova extensão compartilhada em Hz)**, `SILENCE_LEVEL`, `musicEndS`, `durationS`.
> **Primitivos usados de `src/scenarios/dynamics.ts`:** `blur2`, `meanCenteredNormalize`, `sigmoidResponse`, `selectClimaxSpans`, `valleyAndBuildupCurves`, `quantile`, `smoothstep`.

| ID | Elemento Musical | Origem (Timeline / Derivado / Tempo) | Escala Temporal | Status | Papel conceitual no cenário |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`M1`** | Intensidade de Seção Normalizada | Derivado: `0.65·energy + 0.35·flux` + `blur2(1,5 s)` + `meanCenteredNormalize` | Meso | **Usado** | Governa velocidade, seleção dos 12 vetores, raio solar base e abertura de FOV. |
| **`M2`** | Tendência de Humor Térmico (*Mood*) | Derivado: `blur2(12,0 s)` sobre `energy` e `spectralCentroid` normalizado | Macro | **Usado** | Evolução lenta da temperatura Kelvin da estrela e riqueza cromática da nebulosa. |
| **`M3`** | Curva de Vale (`valley`) | Derivado: `valleyAndBuildupCurves` (`dynamics.ts`) | Meso | **Usado** | Retifica/eleva suavemente a pista, contrai a coroa solar, fecha FOV e limpa o céu estelar. |
| **`M4`** | Curva de Antecipação (`buildup`) | Derivado: `valleyAndBuildupCurves` (`dynamics.ts`) | Meso | **Usado** | Conduz a subida preparatória, início de *banking* e pré-aquecimento da coroa solar. |
| **`M5`** | Intervalos de Clímax (`climaxSpans`) | Derivado: `selectClimaxSpans` (top 15%–20%, exclui finais calmos) | Meso | **Usado** | Dispara mergulhos acelerados, parafusos de 360° (em spans `>= 8 s`) e ápice dos macro-eventos. |
| **`M6`** | Graves (`bass`, 20–150 Hz) | `Timeline` 100 Hz | Micro | **Usado** | Micro-pulsação elástica sutil (`±3%`) na coroa externa solar e critério para Buraco Negro (`G5`). |
| **`M7`** | Médios (`mid`, 150–2000 Hz) | `Timeline` 100 Hz | Micro | **Usado** | Ondulação harmônica dos fios de urdidura em `G2` e dos arcos coronais periféricos de `G1`. |
| **`M8`** | Agudos (`high`, 2000–12000 Hz) | `Timeline` 100 Hz | Micro | **Usado** | Cintilação especular Fresnel nos cristais de gelo de `G7`. |
| **`M9`** | Envelope de Transientes (`flux`) | Derivado pré-computado em `WeakMap<Timeline>`: pico causal com decaimento `τ = 0,15 s` sobre `flux` | Micro | **Usado** | Dispara flashes emissivos 100% *stateless* nas ranhuras dos Anéis (`G3`) e pulsos nas guias de `G2`. |
| **`M10`** | Centróide Espectral Global (Hz) | Nova trilha `spectralCentroid` em `analyze.ts` / `TimelineData` (média ponderada por `energy`) | Global | **Usado** | Define deterministicamente a classe espectral do Sol (Anã Branca / Amarelo / Gigante Vermelha). |
| **`M11`** | Índice Percussivo Global | Derivado global: `clamp(quantile(flux, 0.90) / (quantile(energy, 0.50) + 0.15), 0, 1)` | Global | **Usado** | Define equilíbrio Fita ↔ Anéis e alimenta a árvore de seleção dos 2 macro-eventos. |
| **`M12`** | Derivada Estrutural do Caminho | Derivado de `TrackPath.slopeAt(t)` e curvatura 3D | Meso | **Usado** | Modula sutilmente temperatura e tensão visual entre subidas (frias/ascendentes) e mergulhos (quentes/rápidos). |
| **`M13`** | Perfil de Final & Epílogo | `Timeline` (`musicEndS` + contraste nos últimos 10 s: final calmo vs. intenso) | Macro | **Usado** | Diferencia encerramento calmo vs. intenso e governa os 5 s de epílogo. |
| **`M14`** | Tempo Contínuo (`trackTime`) | Relógio do áudio | Independente | **Usado** | Mantém convecção solar, rotação galáctica, disco de acreção, asteroides e poeira vivos mesmo em silêncio. |
| **`M15`** | Grade Metronômica / DP Beat-Tracking | — | Micro | **Ignorado** | **Ignorado intencionalmente:** a gramática orbital flui por energia contínua, seções e envelope `M9`, evitando rigidez metronômica em faixas ambientais/orquestrais e evitando promover `voxel/beats.ts` sem necessidade. |

---

## 7. Conexão Música → Cenário (Matriz Definitiva de Regras)

| Regra | Driver Principal | Modulador Sec. | Elemento Alvo | Propriedade Visual Afetada | Tipo | Escala | Curva, suavização e assimetria | Limites (Neutro / Min / Max) | Fallback (Silêncio) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`R1`** | `M1` | `M3` | Câmera | Velocidade linear na spline | `Baked` | Meso | Log-speed com `blur2` simétrico `1,5 s` (zero-lag) | `120 / 60 / 240 km/h` | `60 km/h` estável |
| **`R2`** | `M1` | `M4` / `M5` | Trajetória 3D | Seleção dos 12 vetores, subida em calmaria/buildup e mergulho em clímax | `Baked` | Meso | Spline Kochanek–Bartels $C^2$; tetos $\omega_{\text{turn}} \le 15^\circ/\text{s}$, $\alpha_{\text{turn}} \le 25^\circ/\text{s}^2$; corredor `±28°` yaw / `±24°` pitch | Arco suave / Retilíneo / Mergulho orbital | Rumo retilíneo nivelado |
| **`R3`** | `M5` | `M1` | Câmera / Pista | Rolagem axial (*roll* 360° ou *bank*) | `Baked` | Meso | `span >= 8,0 s`: `k×360°` trapezoidal (`1,5 s` ramp, $\omega \le 60^\circ/\text{s}$); `span < 8,0 s`: *bank* simétrico `±35°–55°` | `0° / -55° / 360°` | `0°` (sem rolagem) |
| **`R4`** | `M1` | `M3` / `M5` | Câmera | Campo de visão vertical (`fovAt`) | `Baked` | Meso | `blur2(1,2 s)` + `smoothstep` em vales e clímax | `70° / 62° / 88°` | `70°` neutro |
| **`R5`** | `M10` | `M2` | `G1` + Luz Global | Classe espectral base e deriva térmica em Kelvin | `Baked` | Global/Macro | Mapeamento físico corpo negro → RGB linear (zero flicker) | `5.800 K / 3.000 K / 22.000 K` | `5.800 K` (Sol Amarelo) |
| **`R6`** | `M1` | `M6` | `G1` (Sol) | Raio angular da estrela e micro-pulso da coroa | `Híbrido` | Meso/Micro | Base baked (`blur2 1,5 s`); pulso `M6` via `sigmoidResponse(5.0)` restrito a `±3%` só na coroa externa | `10,5° / 8,4° / 14,7°` (raio angular) | `8,4°` sereno |
| **`R7`** | `M11` | `M1` | `G2` / `G3` | Alternância híbrida Fita Quântica ↔ Anéis de Indução | `Baked` | Meso | Histerese rígida (`>= 12 s` por modo) + crossfade geométrico sobreposto de `2,0 s` | Fita (calmo/melódico) ↔ Anéis (alta energia/percussão) | Fita contínua estável |
| **`R8`** | `M9` | — | `G3` + guias `G2` | Flash emissivo nos anéis e guias de indução | `Baked` (consultado em `t`) | Micro | Envelope pré-computado `τ = 0,15 s` + `sigmoidResponse(5.5)` (100% *stateless*) | `0,15 / 0,10 / 1,0` (emissão HDR) | `0,10` base passiva |
| **`R9`** | `M7` | `M1` | `G2` + arcos `G1` | Ondulação harmônica dos fios de urdidura e arcos coronais | `Ao vivo` | Micro | `sigmoidResponse(4.0)` moderado sobre amplitude de filamento | `0,25 / 0,10 / 0,85` | `0,10` fluxo calmo |
| **`R10`** | `M8` | — | `G7` (Cristais) | Cintilação especular das partículas próximas | `Ao vivo` | Micro | Modulação de brilho especular Fresnel e opacidade sutil | `0,30 / 0,12 / 1,0` | `0,12` sutil |
| **`R11`** | `M3` | `M12` | `G8` + Coroa `G1` | Claridade estelar em vales e viés térmico de subida vs. mergulho | `Baked` | Meso | `smoothstep` suave; subida arrefece levemente, mergulho aquece saturação | `0,50 / 0,0 / 1,0` | Claridade serena (`0,8`) |
| **`R12`** | `M11` | `M10` / `M6` | `G4 / G5 / G6 / G8` | Seleção e posicionamento dos 2 Macro-Eventos exclusivos | `Baked` | Global | Árvore de decisão acústica determinística (Seção 8.2) | `2 eventos / 0 / 2` | `0` intrusivos (apenas `G8` base) |
| **`R13`** | `M13` | — | Todos | Encerramento calmo vs. intenso e Epílogo (`5 s`) | `Baked` | Macro | Rampa sigmoide nos `5 s` pós-`musicEndS`: `speed → 36 km/h`, `roll → 0°`, `slope → 0`, `fov → 70°` | Nivelado a `36 km/h` | Desaceleração limpa |
| **`R14`** | `M14` | — | `G1/G4/G5/G6/G7/G8` | Vida ambiental autônoma contínua | `Ao vivo` | Independente | Funções puras periódicas de `trackTime` + `worldSeed` | Contínuo | Mantido em silêncio |

### 7.1 Resolução de conflitos e prioridades
1. **Precedência Absoluta de Conforto Vestibular e Corredor Solar (`R2`/`R3`):** Nenhum vetor direcional pode exceder $\omega_{\text{turn}} \le 15^\circ/\text{s}$, $\omega_{\text{roll}} \le 60^\circ/\text{s}$ ou sair do cone `±28° yaw / ±24° pitch`. Quando um salto de intensidade pedir curva mais brusca, o planejador amortiza o ângulo garantindo a suavidade e mantendo o Sol dentro do frustum.
2. **Precedência do Epílogo (`R13`):** Após `musicEndS`, todas as manobras de *roll* e mergulho são substituídas por nivelamento suave (`roll → 0°`, `slope → 0`, `speed → 36 km/h`, `fov → 70°`) durante os 5 s de fade-out.
3. **Isolamento *Stateless* de Superfícies Grandes:** `G1` (disco solar), `G8` (abóbada) e o corpo principal de `G2` usam exclusivamente drivers pré-computados via `blur2` (100% *stateless*, zero EMA acumulada em `scene.update()`). Drivers micro (`M6`, `M7`, `M8`, `M9`) atuam apenas em coroa periférica, filamentos finos, ranhuras de `G3` e cristais `G7`.

### 7.2 Âncoras visuais estáveis (o que NÃO reage diretamente ao pulso)
* O núcleo sólido da fotosfera de `G1` nunca pisca nem varia em micro-frequência (apenas convecção lenta contínua e escala meso).
* O campo de estrelas distantes e o plano galáctico de `G8` nunca oscilam em alta frequência.
* A carcaça escura de titânio de `G3` e as silhuetas de `G4` mantêm geometria rígida e monumental sem pulsar em escala.

---

## 8. Evolução Temporal e Dramaturgia do Cenário

### 8.1 Arco obrigatório dos 5 estados musicais

| Estado | Quando acontece | Movimento / Câmera 3D | Pista Híbrida (`G2`/`G3`) | Sol (`G1`) e Atmosfera (`G8`) | Partículas e Macro-Eventos |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **1. Silêncio / Faixa plana** | Energia `<= SILENCE_LEVEL` ou faixa estática | Velocidade constante `60 km/h`, trajetória retilínea nivelada, `roll = 0°`, FOV `70°`. | Fita Quântica contínua estável em emissão base baixa. | Sol em raio mínimo (`16,8°`), temperatura serena da classe (fallback `5.800 K`), sem erupções. | Apenas poeira (`G7`) em deriva calma por `trackTime`; macro-eventos inativos. |
| **2. Vale (`valley`)** | Queda sustentada abaixo do contexto (~12–14 s) | Desaceleração para `65–80 km/h`, subida suave (verde no `SpeedGraph`), curvas abertas, FOV fecha para `62°`. | Fita Quântica em arcos longos e límpidos. | Sol contrai (`-20%`), atmosfera limpa revelando nebulosa profunda e estrelas nítidas. | Cristais suaves; revelação contemplativa ao longe do macro-evento secundário. |
| **3. Antecipação (`buildup`)** | Crescendo sustentado antes de pico (2–5 s) | Aceleração progressiva, subida preparatória com *bank* crescente (`15°–30°`), FOV abre `70° → 78°`. | Transição sobreposta suave da Fita para os Anéis de Indução quando o trecho é percussivo. | Coroa aquece rapidamente; arcos coronais do Tear se alongam em direção à proa. | Partículas ganham paralaxe; cometa (`G6`) ou borda do campo cristalino anuncia o ápice. |
| **4. Clímax (`climaxSpans`)** | Top 15%–20% mais intensos (exclui finais calmos) | Mergulho acelerado (vermelho no `SpeedGraph`) até `240 km/h`, parafuso completo de 360° (em spans `>= 8 s`) ou *bank* `±45°`, FOV até `88°`. | Anéis em alta cadência disparando flashes *stateless* (`M9`) ou Fita em brilho máximo dos fios. | Sol no diâmetro máximo (`29,4°`), dispersão volumétrica intensa em ACES sem estrobo. | Macro-evento principal em ápice de enquadramento (ex.: Buraco Negro `G5` ou Cinturão `G4`). |
| **5. Final & Epílogo (`musicEndS` + 5 s)** | Últimos ~10 s + 5 s de fade-out | **Final calmo:** nivela antes de `musicEndS` em cruzeiro sereno. **Final intenso:** sustenta o mergulho até `musicEndS` e desenrola `roll → 0°` + `slope → 0` + `36 km/h` + FOV `70°` no epílogo. | Transição final suave de volta à Fita Quântica dissolvendo-se no horizonte. | Estabilização térmica suave para o estado sereno de repouso. | Desaceleração graciosa das partículas sem nenhuma geometria fechando na câmera. |

### 8.2 Modelo de evolução e Árvore de Seleção Acústica de Macro-Eventos
* **Modelo de evolução:** `Regime único contínuo` (cosmos 100% aberto, sem túneis ou trocas abruptas de bioma) enriquecido por **2 macro-eventos astrofísicos exclusivos selecionados deterministicamente por música**.
* **Árvore de seleção determinística (2 eventos por faixa com energia não-silenciosa):**
  Calculam-se 4 pontuações determinísticas no `[0, 1]` a partir do `Timeline` (+ desempate mínimo `±0,03` via `rand(worldSeed, 'macro')`):
  1. **Score Cinturão Cristalino (`G4`):** `0.70 · M11 + 0.30 · mean(flux)` → posicionado no primeiro bloco energético relevante (primeira metade da faixa).
  2. **Score Buraco Negro de Kerr (`G5`):** `0.60 · quantile(bass, 0.85) + 0.40 · mean(energy)` → ancorado ao principal `climaxSpan` (segunda metade / ápice).
  3. **Score Cometa Iônico (`G6`):** `0.65 · dynamicRange(energy) + 0.35 · max(buildup)` → cruza obliquamente a transição de vale para clímax.
  4. **Score Fenda de Nebulosa Densa (`G8` reforçado):** `0.60 · (1 - M11) + 0.40 · mean(valley)` → envolve a trajetória em filamentos volumétricos coloridos para faixas harmônicas/contemplativas.
  * Os **2 maiores scores** são ativados para a música (garantindo sempre variedade real entre gêneros sem nunca sobrecarregar o quadro com os 4 simultaneamente).

### 8.3 Comportamento em áudios atípicos
* **Faixa hiper-comprimida (*loudness war*):** `meanCenteredNormalize` redistribui a dinâmica relativa ao desvio local, impedindo que o Sol fique travado em clímax permanente e preservando variação real de curvatura e velocidade.
* **Faixa muito curta (`< 25 s`):** O espaçamento entre nós direcionais adapta-se para `48–64 m` (respeitando os mesmos tetos angulares $\omega_{\text{turn}}$) e *climaxSpans* curtos usam *banking* elegante em vez de forçar 360° incompleto.
* **Faixa ambiental / sem batida clara:** `M11` baixo favorece Fita Quântica contínua + Fenda de Nebulosa Densa (`G8`) com flutuação serena dirigida por `energy`, `mid` e `spectralCentroid`, sem flashes percussivos artificiais.
* **Silêncio inicial ou final prolongado:** O áudio nunca é aparado; o cenário desliza serenamente em estado 1 até o início real da música e inicia o epílogo exatamente em `musicEndS`.

---

## 9. Requisitos Técnicos, Desempenho e Critérios de Aceite

### 9.1 Restrições, orçamento quantitativo e decisões técnicas
* **Segmentação e visão (`ScenarioConfig`):**
  * `segmentLength = 120 m`
  * `segmentsAhead = 7` (`840 m` à frente)
  * `segmentsBehind = 2` (`240 m` atrás)
  * `viewDistance = 2400 m` *(Planos 1–3; Plano 4 renderizado em Celestial Pass sem clipping)*
  * `farField`: `não` (fade-in suave de distância `560–820 m` nos shaders segmentados).
* **Orçamento quantitativo alvo (60 FPS @ 1080p em desktop e mobile):**
  * **Teto de *draw calls*:** `<= 32` *draw calls* totais por quadro (incluindo os 5 passes de pós-processamento).
  * **Orçamento por segmento (Worker → Main Thread, apenas `Float32Array` transferíveis):**
    * `G2` (Fita Quântica): `<= 4.200` vértices/segmento (`stride 8`: `pos xyz`, `normal xyz`, `uv`), transferível em 1 buffer único.
    * `G3` (Anéis de Indução): `InstancedMesh` compartilhado (capacidade fixa `128`, atualização por matrizes).
    * `G4` (Asteroides Cristalinos): `InstancedMesh` compartilhado (capacidade fixa `384`, rotação contínua em vertex shader).
  * **Memória e GC:** Zero alocações de objetos Three.js (`Vector3`, `Matrix4`, `Quaternion`) dentro de `update()` / `render()` / `frame()`.
  * **Fallback WebGL 2:** Render targets HDR em `THREE.HalfFloatType` (`RGBA16F`) com detecção automática de suporte (`EXT_color_buffer_float` / `HalfFloatType`) e fallback transparente para `THREE.UnsignedByteType`.
  * **Estratégia de marcos (`very_high` obrigatório):**
    * **Marco 1 (Cena Base Validada):** Extensões compartilhadas (`poseAt?`, `spectralCentroid`, `attach?`) + spline 3D + Bishop Frame + olhar local + Sol base + Fita/Anéis + Macro-Eventos + testes automatizados + validação visual em navegador com **0 erros GL/console** antes de ligar passes HDR.
    * **Marco 2 (Pipeline HDR & Polimento):** Passes de coroa volumétrica em 1/4 res + Dual-Stage Bloom + lente gravitacional condicional + ACES/dither + calibração de 60 FPS @ 1080p.
* **Superfícies, texturas e assets:** `100% shader procedural com micro-detalhe` (sem dependência de download externo ou `ready()` bloqueante; *blue-noise* `64×64` gerado deterministicamente em CPU via `DataTexture`).
* **Itens do Checklist Nível S com dispensa justificada:** Nenhum.

### 9.2 Critérios de aceitação específicos deste cenário
Além de todos os invariantes padrão de `known-pitfalls-and-tests.md` (determinismo, ordem-independência, fronteiras, `timeAt` inverso de `distanceAt`, contraste em faixas variadas, silêncio e isolamento de `interpret`), este cenário só é considerado pronto quando:
1. **Conforto Vestibular Verificado:** Em bateria automatizada de faixas sintéticas (calma, percussiva, hiper-comprimida, curta, longa), a spline 3D mantém $\omega_{\text{turn}} \le 15^\circ/\text{s}$, $\alpha_{\text{turn}} \le 25^\circ/\text{s}^2$, $\omega_{\text{roll}} \le 60^\circ/\text{s}$ e $\alpha_{\text{roll}} \le 60^\circ/\text{s}^2$ em 100% das amostras.
2. **Estrela Sempre no Campo Visual:** Em qualquer `t ∈ [0, durationS + 5]`, o ângulo entre o vetor `forward` do `TrackPath.poseAt(t)` e a direção da estrela `G1` permanece `<= 42°` (garantindo o disco solar dentro do frustum frontal mesmo em FOV mínimo de `62°`).
3. **Continuidade de Bishop Frame e Fechamento de Roll:** Ao longo de múltiplas voltas de 360° acumuladas, o produto escalar entre vetores `up` consecutivos nunca inverte sinal (`dot > 0.98` por passo de `0,05 s`), e todo `climaxSpan >= 8 s` fecha o *roll* em múltiplo exato de `360°` (`|sin(roll)| < 1e-3`), zerando no epílogo.
4. **Zona Livre Anti-Clipping:** Nenhum anel (`G3`), asteroide (`G4`), buraco negro (`G5`) ou cometa (`G6`) invade o cilindro livre de raio `6,0 m` ao redor da câmera em qualquer `t` ou `worldSeed`.
5. **Reconstrução 100% Stateless:** Avaliar a cena em tempos arbitrários fora de ordem (`t = 90 s → 12 s → 90 s`) produz exatamente os mesmos parâmetros visuais (incluindo flashes de `M9`, raio de `G1` e orientação de câmera).
6. **Zero Regressão nos Cenários Existentes:** Todos os testes existentes de `synthwave`, `voxel-dreamscape`, `Experience`, `Timeline` e `SpeedGraph` continuam passando 100% sem alteração de comportamento.
7. **Verificação em Navegador (GPU real):** `npm run typecheck`, `npm test` e `npm run build` verdes + inspeção visual nos 4 keyframes e no olhar livre local (`±65° / +55° / -30°`) sem erros de WebGL/console.

### 9.3 Decisões fechadas (`DECIDED`), propostas (`PROPOSED`) e em aberto (`OPEN`)
* **`DECIDED`:**
  * Nome e ID: `The Solar Loom` (`solar-loom`), versão `1`, substituindo o espaço provisório `Cybernetic Corridor` em `docs/PRODUCT_SPEC.md`.
  * Extensões compartilhadas retrocompatíveis aprovadas: `TrackPath.poseAt?(t)` + olhar local em `Experience`, trilha `spectralCentroid` (Hz) em `analyze.ts` / `TimelineData`, e gancho opcional `ScenarioScene.attach?`.
  * Estrela (`G1`) sempre visível no hemisfério frontal ao longo de toda a faixa.
  * `SpeedGraph` mantido exatamente como nos outros cenários (subidas = verde / calmo-antecipação; descidas = vermelho / rápido-clímax).
  * Pista híbrida (Fita Quântica ↔ Anéis de Indução), 2 macro-eventos acústicos por faixa, cosmos 100% aberto (sem túneis) e 100% *stateless*.
* **`PROPOSED`:**
  * Faixas de corte do centróide espectral (`1150 Hz` e `2400 Hz`) — calibrar no `/speckit-plan` ou em testes com músicas reais variadas para equilibrar a frequência das 3 classes estelares.
  * Duração mínima de `8,0 s` para volta completa de 360° e `12 s` de histerese Fita ↔ Anéis.
  * Resolução de `1/4` com `6` passos para a coroa volumétrica (ajustável para `1/2` em desktop se sobrar margem folgada de frame time).
* **`OPEN`:**
  * Nenhum bloqueador aberto para entrada no `/speckit-specify`. (Calibração fina de intensidade da lente gravitacional em mobile será validada no Marco 2.)

---

## 10. Checklist de Prontidão do Brief (antes de rodar `/speckit-specify`)

* [x] A **assinatura estrutural** está clara, é inconfundível frente a Synthwave Dimension e Voxel Dreamscape, e a **Seção 4.1 (Anti-Clichê)** separa técnicas adaptadas de arquétipos espaciais rejeitados.
* [x] A **direção de fotografia (Seção 3.5)** define ponto focal, hierarquia de contraste/luminância, escala humana coerente e os **4 keyframes de portfólio**.
* [x] Existem **8 grupos visuais isolados (`G1..G8`)** cobrindo os **4 planos de profundidade** e o envelope **`±65°` / `+55°` / `-30°`** em espaço local, todos com **anatomia geométrica composta, proporções em metros e receita de superfície/shader** na **Seção 5.1**.
* [x] Todos os **elementos musicais (`M1..M15`)** usados e ignorados estão listados explicitamente, incluindo a extensão `spectralCentroid` no `Timeline`.
* [x] Cada grupo visual tem conexão explícita na **Matriz Música → Cenário (`R1..R14`)** com curva, limites, fallback e **suavização 100% *stateless***.
* [x] A **evolução temporal** cobre explicitamente os **5 estados** (incluindo final calmo vs. intenso + epílogo) e a árvore determinística de macro-eventos.
* [x] O **orçamento quantitativo de GPU** (teto de *draw calls*, segmentação, `farField = não`, fallback WebGL 2 e marcos `very_high`) está definido na **Seção 9.1**.
* [x] Não há contradições com a **Constituição do Sonora** nem com o código atual, e o texto está **100% sanitizado na fonte**.
