# Template de Brief de Cenário — Sonora

> **Para que serve este arquivo:** este é o **documento-fonte de entrada (`scenario_brief_path`)** passado para a skill `/create-or-update-scenario` ao longo do fluxo Spec-Kit (`/speckit-specify` → `/speckit-plan` → `/speckit-tasks` → `/speckit-implement`).
>
> **Como preencher:** substitua todos os blocos `[...]` com definições concretas. Quanto menos campos ficarem vagos, menor a margem para adivinhação do agente.
>
> **Convenção de status:** marque decisões firmes como `DECIDED`, sugestões abertas a ajuste como `PROPOSED`, e dúvidas que você quer discutir no `/speckit-specify` ou `/speckit-clarify` como `OPEN`.
>
> **Privacidade e sanitização na fonte (obrigatório):** se este brief for preenchido (por humano ou por IA) com apoio de referências locais privadas (`docs/local_references/`), **traduza desde já** todos os conceitos, fórmulas e padrões para o vocabulário próprio do Sonora. **Nunca** escreva nomes de arquivos privados, caminhos de `docs/local_references/` ou termos proprietários no texto do brief — e nunca os propague para artefatos versionados (`specs/`, `src/`, `tests/`, `docs/`).

---

## 1. Metadados e Escopo

- **Operação:** `create` | `update`
- **ID do cenário (`scenario_id`):** `[kebab-case-estavel, ex.: cybernetic-corridor]`
- **Nome exibido ao usuário:** `[Nome Legível, ex.: Cybernetic Corridor]`
- **Versão alvo:** `[1 para create | N -> N+1 para update + motivo do bump se alterar o mundo gerado]`
- **Complexidade visual alvo:** `low` | `medium` | `high` | `very_high` *(sempre respeitando 60 FPS @ 1080p em desktop e mobile)*
- **Resumo da experiência (2–4 frases):**
  [Descreva em linguagem direta o que o usuário vê, sente e atravessa do início ao fim da música.]
- **Referências visuais / inspirações (opcional):**
  - `[Caminho, URL ou descrição textual — inspiração artística, nunca licença para violar a arquitetura do Sonora]`
- **Escopo específico (preencher especialmente em `update`):**
  - **O que entra nesta entrega:** `[...]`
  - **O que fica explicitamente fora de escopo:** `[...]`
- **Identidade na Tela Inicial (`src/home/scenarioArt.tsx`):**
  - **Ícone SVG do seletor:** `[Descreva o símbolo/silhueta minimalista que representa o cenário]`
  - **Backdrop da tela inicial:** `[Descreva a cena/enquadramento representativo ou indique se usará placeholder documentado até captura real]`

---

## 2. Regras Invioláveis do Cenário (O Que É, O Que Não É e Limites)

### 2.1 Pilares obrigatórios (o que este cenário DEVE ser)
1. `[Regra fundamental 1 — ex.: espaço industrial fechado/semi-aberto com sensação de escala monumental]`
2. `[Regra fundamental 2 — ex.: toda iluminação deve parecer física/arquitetural (fontes embutidas, dutos, fendas), nunca luz flutuante sem origem]`
3. `[Regra fundamental 3 — ...]`

### 2.2 Anti-padrões e proibições explícitas (o que este cenário NÃO PODE ser)
1. `[Proibição 1 — ex.: não parecer um equalizador de barras nem "luz de boate" piscando no escuro]`
2. `[Proibição 2 — ex.: não copiar a estrada com montanhas de Synthwave Dimension nem o terreno em blocos de Voxel Dreamscape]`
3. `[Proibição 3 — ex.: não usar cores neon pastel fora da paleta aprovada]`
4. `[Proibição 4 — ...]`

### 2.3 Regras de espaço, câmera e movimento
*(Lembrete fixo da Constituição: a câmera sempre avança continuamente em linha reta pelo eixo de viagem, com olhar independente limitado a `±65°` horizontal, `+55°` acima e `-30°` abaixo com retorno lento ao centro; entidades secundárias nunca assumem o controle da câmera.)*

- **Tipo de espaço:** `aberto` | `semi-aberto` | `fechado / corredor / túnel`
- **Altura do olhar (`eyeHeight`):** `[valor aproximado em metros acima do piso/eixo de referência]`
- **Inclinação da câmera com o caminho (`pathTilt`):** `[ex.: 0 para olhar sempre nivelado | ~0.6–0.8 para acompanhar subidas/descidas]`
- **Exibir gráfico de velocidade (`speedGraph`):** `sim` | `não`
- **Faixa de velocidade:**
  - Mínima (calmaria): `[X km/h]`
  - Cruzeiro (média da música): `[Y km/h]`
  - Máxima (picos/clímax): `[Z km/h]`
  - Epílogo (5 s após `musicEndS`): `[W km/h]`
- **Comportamento de elevação / trajetória:** `[ex.: plano | subidas e descidas suaves | mergulhos íngremes em clímax | nivelamento em finais calmos]`
- **Campo de visão dinâmico (`fovAt`):** `[ex.: neutro 70°, varia entre 64° em vales e 88° em clímax, assenta em 70° no epílogo | ou fixo em 70°]`
- **Zona livre obrigatória ao redor da câmera (anti-clipping):** `[raio/largura mínima livre de geometria sólida ao redor do caminho para nunca haver invasão da câmera]`

### 2.4 Regras de determinismo e variação entre músicas
- **O que DEVE permanecer constante em qualquer música (identidade fixa):** `[ex.: arquitetura base, família de materiais, regras de paleta]`
- **O que DEVE variar deterministicamente por música (`worldSeed`):** `[ex.: sementes de layout modular, proporções de torres/arcos, padrão de silhuetas, pequenas variações tonais dentro da paleta, distribuição de partículas]`

---

## 3. Direção de Arte, Paleta, Iluminação e Composição Espacial

### 3.1 Estilo visual e linguagem geométrica
- **Estética dominante:** `[ex.: brutalismo cibernético estilizado, geometria chanfrada limpa, leitura clara por silhueta]`
- **Materiais e superfícies:** `[ex.: metais escovados escuros, painéis foscos, linhas emissivas finas, vidro/névoa volumétrica]`
- **Modelo de iluminação e pós-processamento:**
  - `shader direto (custo enxuto, sem multi-passe)` | `pipeline HDR próprio via render() (justificar abaixo)`
  - **Justificativa (se HDR/multi-passe):** `[Por que shaders diretos não bastam e quais passes são necessários]`
  - **Controle de contraste e legibilidade:** `[Como separar primeiro plano, estrutura principal e fundo sem estourar brilho nem virar breu total]`

### 3.2 Paleta base e temperatura estrutural
- **Cor de fundo / céu / névoa base:** `[hex ou descrição + papel]`
- **Cores estruturais (arquitetura / terreno):** `[hex ou descrição]`
- **Cores de acento / emissivos primários:** `[hex ou descrição]`
- **Cores de acento secundários / clímax:** `[hex ou descrição]`
- **Regra de temperatura/cor estrutural (obrigatório — evitar amplitude crua):**
  - Em **calmaria / vale (`valley`)**: `[como paleta, saturação e névoa se comportam]`
  - Em **subida / desaceleração ou tensão (`buildup`)**: `[como a temperatura/iluminação responde]`
  - Em **descida / aceleração ou alta energia**: `[como a temperatura/iluminação responde]`
  - Em **clímax (`climaxSpans`)**: `[qual transformação cromática/luminosa ocorre sem virar estrobo]`

### 3.3 Composição nos 4 Planos de Profundidade
- **Plano 1 — Primeiro plano (0–40 m):** `[elementos de cadência periférica, paralaxe forte, partículas próximas, bordas da pista/corredor]`
- **Plano 2 — Plano médio (40–400 m):** `[assinatura estrutural, módulos principais, marcos de clímax, estratégia de revelação suave sem pop-in]`
- **Plano 3 — Profundidade / LOD (400 m+):**
  - **Usa `farField`?** `sim` | `não (justificar: ex. espaço confinado com névoa calibrada ao alcance dos segmentos)`
  - **Como o horizonte/fundo se funde sem corte abrupto:** `[casamento exato entre névoa, distância de visão e fundo]`
- **Plano 4 — Horizonte / Fundo / Teto:** `[silhueta distante, céu ou teto estrutural e como fica ancorado à elevação do caminho sem flutuar]`

### 3.4 Integridade no Envelope de Olhar Amplo (`±65°` / `+55°` / `-30°`)
Descreva explicitamente o que o usuário enxerga ao explorar o olhar:
- **Olhando para a esquerda / direita (`±65°`):** `[o que preenche as laterais em profundidade para nunca expor vazio/borda de mundo]`
- **Olhando para cima (`+55°`):** `[céu, teto, vigas, dutos, estrelas, nuvens ou aberturas — nunca corte seco]`
- **Olhando para baixo (`-30°`):** `[piso, trilhos, abismo, reflexos, profundidade abaixo da pista]`

### 3.5 Direção de Fotografia, Hierarquia de Contraste e Storyboard (4 Keyframes de Portfólio)
*(Obrigatório — impede que o cenário satisfaça todas as regras matemáticas mas resulte numa imagem sem foco, lavada ou sem impacto visual.)*

- **Ponto focal principal (`0°` central):** `[Para onde o olho do usuário converge nos primeiros 3 segundos e ao longo do trajeto]`
- **Hierarquia de luminância e contraste:** `[O que atua como massa escura/silhueta de apoio, o que fica em valor médio e quais pequenos acentos concentram o pico de luz/brilho]`
- **Escala humana e proporções de referência:** `[Referências concretas em metros — ex.: largura livre de X m, altura de torres/arcos próximos Y m, escala de marcos distantes Z m]`
- **4 Keyframes de Portfólio (descreva como capturas de tela paradas de capa):**

| Keyframe | Composição no quadro (centro, laterais, teto/céu, piso) | Luz, cor e contraste dominantes | O que o espectador sente imediatamente |
|---|---|---|---|
| **1. Vale / Respiro** | `[...]` | `[...]` | `[...]` |
| **2. Cruzeiro (média)** | `[...]` | `[...]` | `[...]` |
| **3. Antecipação (`buildup`)** | `[...]` | `[...]` | `[...]` |
| **4. Clímax (`climaxSpans`)** | `[...]` | `[...]` | `[...]` |

---

## 4. Assinatura Estrutural do Cenário

- **Qual é a assinatura única (1 característica estrutural central):**
  [Descreva o mecanismo/arquitetura/fenômeno principal que identifica este cenário imediatamente, mesmo sem cor — apenas em silhueta e movimento.]
- **Como ela é moldada pela música (pré-análise / *baked*):**
  [Explique exatamente como a pré-análise da faixa esculpe essa assinatura ao longo da distância/tempo.]
- **Diferenciação explícita dos cenários existentes:**
  [Explique por que ela é inconfundível frente a Synthwave Dimension e Voxel Dreamscape.]

### 4.1 Anti-Clichê: O Que Adapta vs. O Que Rejeita das Referências
*(Obrigatório quando o brief se apoia nos estudos técnicos existentes — separa reutilização de engenharia matemática/GPU de cópia estrutural.)*

- **Técnicas matemáticas / de GPU adaptadas (reutilizar o método, não o tema):** `[ex.: normalização centrada na média, curvas multi-escala, pulso local em deque monotônica, dither complementar, horizonte ancorado]`
- **Arquétipos espaciais e clichês explicitamente rejeitados:** `[ex.: NÃO usar pista plana com montanhas laterais nem repetir arcos octogonais/portais enfileirados no clímax — explicar qual novo arquétipo espacial substitui isso]`

---

## 5. Catálogo de Elementos do Cenário (Mínimo 5–7 Grupos Isolados)

Liste **todos** os grupos visuais do mundo com IDs estáveis (`G1`, `G2`, ...). Cada grupo terá isolamento próprio em código (`Params`, `interpret`, materiais/uniforms).

| ID | Grupo / Elemento | Plano (1–4) | Aparência, escala e posição espacial | Estado base (silêncio / repouso) | Vida ambiental independente (`trackTime`) | Baked vs. Ao vivo | Limites rígidos / proteção |
|---|---|---|---|---|---|---|---|
| `G1` | `[Ex.: Assinatura / Arquitetura Principal]` | `[1–2]` | `[...]` | `[...]` | `[...]` | `[Baked / Híbrido]` | `[Nunca invadir zona da câmera]` |
| `G2` | `[Ex.: Plano de Condução / Base Espacial]` | `[1–2]` | `[...]` | `[...]` | `[...]` | `[...]` | `[...]` |
| `G3` | `[Ex.: Estruturas Secundárias / Enquadramento]` | `[1–2]` | `[...]` | `[...]` | `[...]` | `[...]` | `[...]` |
| `G4` | `[Ex.: Marcos ou Eventos Exclusivos de Clímax]` | `[2]` | `[...]` | `[Ausentes fora do clímax]` | `[...]` | `[Baked (posse por origem)]` | `[Sem duplicação em emendas]` |
| `G5` | `[Ex.: Iluminação Arquitetural / Acentos]` | `[1–3]` | `[...]` | `[...]` | `[...]` | `[...]` | `[Superfícies grandes suavizadas]` |
| `G6` | `[Ex.: Partículas / Atmosfera Próxima]` | `[1–2]` | `[...]` | `[...]` | `[Deriva contínua em trackTime]` | `[Ao vivo / Stateless]` | `[Posição em mundo + piso amostrado]` |
| `G7` | `[Ex.: Fundo / Teto / Horizonte]` | `[3–4]` | `[...]` | `[...]` | `[...]` | `[...]` | `[Ancorado sem flutuar]` |

### 5.1 Anatomia Geométrica e Receita de Superfície/Shader (obrigatório para `G1..G4` e elementos heroicos)
*(Proibido usar descrições genéricas como "caixas emissivas" ou "paredes brilhantes". Especifique como cada forma ganha silhueta composta e textura/material que não pareçam plástico liso.)*

- **`G1` — [Nome]:**
  - **Construção geométrica composta:** `[ex.: peças fundidas em InstancedMesh (base + recuo + coroa/chanfro) ou malha paramétrica contínua — nunca caixa solta]`
  - **Proporções em metros:** `[largura, altura, espessura, espaçamento, folga até a câmera]`
  - **Receita de superfície e sombreamento:** `[ex.: DataTexture procedural de micro-detalhe / atlas / fwidth grid + AO analítico + Fresnel + especular controlado + variação por seed]`
- **`G2` — [Nome]:**
  - **Construção geométrica composta:** `[...]`
  - **Proporções em metros:** `[...]`
  - **Receita de superfície e sombreamento:** `[...]`
- **`G3` — [Nome]:**
  - **Construção geométrica composta:** `[...]`
  - **Proporções em metros:** `[...]`
  - **Receita de superfície e sombreamento:** `[...]`
- **`G4` — [Marcos / Eventos de Clímax]:**
  - **Construção geométrica composta e comportamento ao se aproximar:** `[forma exata, espaçamento mínimo, presença exclusiva em climaxSpans]`
  - **Proporções em metros e receita de superfície/shader:** `[...]`
- **Entidades secundárias (se houver):** `[descrever drones/veículos/mecanismos, proporções, receita de material e confirmar que não dirigem a câmera]`

---

## 6. Catálogo de Elementos da Música

Defina explicitamente **quais sinais musicais este cenário consome** e **quais ele ignora intencionalmente**. Nenhum mapeamento é universal — só use sinais que façam sentido para a gramática deste cenário.

> **Sinais disponíveis nativamente na `Timeline` (100 Hz):** `energy`, `bass`, `mid`, `high`, `flux`, `SILENCE_LEVEL`, `musicEndS`, `durationS`.
> **Primitivos prontos em `src/scenarios/dynamics.ts`:** `blur2` / `boxBlur`, `meanCenteredNormalize`, `sigmoidSlope`, `sigmoidResponse`, `boostSlopeContrast`, `selectClimaxSpans`, `valleyAndBuildupCurves`, `quantile`, `smoothstep`.

| ID | Elemento Musical | Origem (Timeline / Derivado / Tempo) | Escala Temporal | Status neste cenário | Papel conceitual na música |
|---|---|---|---|---|---|
| `M1` | `[Ex.: Intensidade de seção normalizada]` | `[Derivado: energy/flux + blur2 + meanCenteredNormalize]` | `Macro` / `Meso` | `Usado` | `[Define o peso/intensidade estrutural de cada trecho]` |
| `M2` | `[Ex.: Tendência/mood longo (10–20 s)]` | `[Derivado: blur2 longo]` | `Macro` | `Usado` / `Ignorado` | `[...]` |
| `M3` | `[Ex.: Curva de Vale (valley)]` | `[Derivado: valleyAndBuildupCurves]` | `Meso` | `Usado` | `[Detecta quedas sustentadas de respiro]` |
| `M4` | `[Ex.: Curva de Antecipação (buildup)]` | `[Derivado: valleyAndBuildupCurves]` | `Meso` | `Usado` | `[Detecta crescendos antes de picos/transições]` |
| `M5` | `[Ex.: Intervalos de Clímax (climaxSpans)]` | `[Derivado: selectClimaxSpans, top 15–20%]` | `Meso` | `Usado` | `[Seleciona os ápices reais da faixa]` |
| `M6` | `[Ex.: Graves (bass)]` | `[Timeline 100 Hz]` | `Micro` | `Usado` / `Ignorado` | `[...]` |
| `M7` | `[Ex.: Médios (mid)]` | `[Timeline 100 Hz]` | `Micro` | `Usado` / `Ignorado` | `[...]` |
| `M8` | `[Ex.: Agudos (high)]` | `[Timeline 100 Hz]` | `Micro` | `Usado` / `Ignorado` | `[...]` |
| `M9` | `[Ex.: Transientes / Fluxo espectral (flux)]` | `[Timeline 100 Hz]` | `Micro` | `Usado` / `Ignorado` | `[...]` |
| `M10` | `[Ex.: Pulso local adaptativo / batidas locais]` | `[Derivado local O(N), se necessário]` | `Micro` | `Usado` / `Ignorado` | `[...]` |
| `M11` | `[Ex.: Derivada estrutural (inclinação / aceleração)]` | `[Derivado do TrackPath]` | `Meso` | `Usado` / `Ignorado` | `[...]` |
| `M12` | `[Ex.: Perfil de final + Epílogo (musicEndS)]` | `[Timeline + janela final]` | `Macro` | `Usado` | `[Detecta final calmo vs. intenso e governa o epílogo de 5 s]` |
| `M13` | `trackTime` (tempo contínuo) | `Tempo da faixa` | `Independente` | `Usado` | `[Alimenta vida ambiental contínua mesmo em silêncio]` |

---

## 7. Conexão Música → Cenário (Matriz Definitiva de Regras)

Esta é a tabela mais importante do brief. Cada linha conecta explicitamente um **Elemento Musical (`M*`)** a um **Elemento do Cenário (`G*`)**. Grupos diferentes devem ter drivers ou escalas temporais distintas para evitar que tudo pulse junto.

| Regra | Driver Principal (`M*`) | Modulador Secundário (opc.) | Elemento Alvo (`G*`) | Propriedade Visual Afetada | Tipo (`Baked` / `Ao vivo` / `Híbrido`) | Escala (`Macro` / `Meso` / `Micro`) | Curva, suavização e assimetria | Limites (Neutro / Min / Max) | Fallback (silêncio / baixa confiança) |
|---|---|---|---|---|---|---|---|---|---|
| `R1` | `M1` | `[opc.]` | `G1` | `[Ex.: velocidade e abertura do corredor]` | `Baked` | `Meso` | `[Ex.: log-speed, ataque 0.3 s / retorno 1.0 s]` | `[Neutro X / Min Y / Max Z]` | `[Velocidade cruzeiro/mínima plana]` |
| `R2` | `M3` | `—` | `G7` | `[Ex.: abertura atmosférica / limpeza de névoa]` | `Baked` | `Meso` | `[Ex.: smoothstep suave]` | `[...]` | `[0 (estado neutro)]` |
| `R3` | `M4` | `—` | `G5` | `[Ex.: acendimento progressivo / convergência]` | `Baked` | `Meso` | `[Ex.: rampa zero-lag 2–4 s]` | `[...]` | `[0 (sem antecipação)]` |
| `R4` | `M5` | `—` | `G4` | `[Ex.: surgimento de marcos exclusivos]` | `Baked` | `Meso` | `[Ex.: top 18%, minSpan X s, posse por origem]` | `[Ausente fora / Presente dentro]` | `[climaxSpans = []]` |
| `R5` | `M6` | `—` | `[G*]` | `[...]` | `Ao vivo` | `Micro` | `[Ex.: sigmoidResponse(5.5)]` | `[...]` | `[Valor base estável]` |
| `R6` | `M9` | `—` | `[G*]` | `[...]` | `Ao vivo` | `Micro` | `[Ex.: flash rápido só em acentos pequenos]` | `[...]` | `[0]` |
| `R7` | `M11` | `M1` | `[G*]` | `[Ex.: temperatura de cor e saturação]` | `Baked` | `Meso` | `[Ex.: transição contínua sem flicker]` | `[...]` | `[Temperatura neutra]` |
| `R8` | `M13` | `—` | `G6` | `[Ex.: deriva contínua de partículas]` | `Ao vivo` | `Independente` | `[Função pura de trackTime + seed]` | `[...]` | `[Mantém movimento calmo]` |

### 7.1 Resolução de conflitos e prioridades
Quando duas regras atuam sobre o mesmo elemento ou propriedade, defina a precedência exata:
1. `[Ex.: Clímax (R4) sobrepõe o estado padrão de G4, mas respeita a zona livre da câmera e o epílogo (M12).]`
2. `[Ex.: Epílogo após musicEndS sempre prevalece sobre M1/M4/M5 para garantir desaceleração e enquadramento limpo.]`
3. `[Ex.: Em superfícies grandes (G7/céu/paredes amplas), qualquer driver suavizado (>= 0.25–1.0 s) deve ser pré-computado via blur2 na pré-análise e assado por amostra nos segmentos (100% stateless, sem EMA acumulada em scene.update()); drivers Micro diretos de interpret() ficam restritos a detalhes pequenos.]`

### 7.2 Âncoras visuais estáveis (o que NÃO reage diretamente ao pulso)
Liste elementos que permanecem intencionalmente calmos/estáveis para dar contraste e evitar cansaço visual:
- `[Ex.: estrutura primária das paredes de G1 não pisca em Micro; apenas acentos finos de G5 pulsam.]`
- `[Ex.: horizonte de G7 nunca oscila em alta frequência.]`

---

## 8. Evolução Temporal e Dramaturgia do Cenário

### 8.1 Arco obrigatório dos 5 estados musicais

| Estado | Quando acontece | Movimento / Câmera | Geometria / Assinatura | Luz, Cor e Atmosfera | Partículas / Detalhes |
|---|---|---|---|---|---|
| **1. Silêncio / Faixa plana** | Energia `<= SILENCE_LEVEL` ou faixa sem variação | `[Velocidade estável, caminho plano, FOV neutro]` | `[Forma neutra, sem artefatos ou ruído amplificado]` | `[Iluminação base serena]` | `[Apenas vida ambiental calma em trackTime]` |
| **2. Vale (`valley`)** | Queda sustentada abaixo do contexto (~14 s) | `[Desaceleração orgânica, FOV ligeiramente fechado/sereno]` | `[Espaço abre/respira, menor densidade]` | `[Atmosfera limpa/fria/contemplativa]` | `[Movimento mais suave, detalhes sutis revelados]` |
| **3. Antecipação (`buildup`)** | Ascensão rápida antes de pico ou transição (2–4 s) | `[Aceleração progressiva, início de abertura de FOV]` | `[Alinhamento/tensão estrutural anunciando o ápice]` | `[Acendimento progressivo / carga de energia]` | `[Partículas convergem ou aceleram]` |
| **4. Clímax (`climaxSpans`)** | Top 15%–20% mais intensos (excluindo finais calmos) | `[Velocidade de pico, FOV máximo dentro do limite]` | `[Marcos exclusivos G4 aparecem apenas aqui]` | `[Contraste e energia máximos, acentos focalizados]` | `[Densidade/brilho máximos sem poluir a leitura]` |
| **5. Final & Epílogo (`musicEndS` + 5 s)** | Últimos ~10 s da música + 5 s de fade-out | `[Desacelera para velocidade de epílogo, FOV assenta no neutro]` | `[Final calmo: enquadramento limpo e estável; Final intenso: mantém dinâmica até musicEndS e assenta no epílogo]` | `[Transição limpa para o fade-out sem corte ou parede fechando na câmera]` | `[Desaceleração graciosa]` |

### 8.2 Regimes, zonas ou fases estruturais (se aplicável)
*(Se o cenário evolui por um único ambiente contínuo, escreva explicitamente: "Regime único contínuo — evolução guiada por intensidade, vales, buildups e clímax". Se tiver múltiplos regimes/zonas, preencha abaixo sem ambiguidade.)*

- **Modelo de evolução:** `Regime único contínuo` | `Múltiplos regimes / zonas`
- **Tabela de Regimes (se múltiplos):**

| Regime | Faixa / Condição de entrada | Histerese / Duração mínima | O que muda na geometria e paleta | Mecânica de transição (sem corte seco) |
|---|---|---|---|---|
| `[Regime A]` | `[...]` | `[...]` | `[...]` | `[...]` |
| `[Regime B]` | `[...]` | `[...]` | `[...]` | `[...]` |

### 8.3 Comportamento em áudios atípicos
- **Faixa hiper-comprimida (*loudness war*):** `[como manter contraste perceptível via normalização centrada na média e contraste mínimo limitado]`
- **Faixa muito curta (ex.: < 20 s):** `[garantir que ainda exiba assinatura coerente sem quebrar spans mínimos]`
- **Faixa sem batida clara / ambiente:** `[degradar graciosamente apoiando-se em energia, bandas e transientes]`
- **Silêncio inicial ou final prolongado:** `[nunca aparar silêncio; manter mundo estável até início real e encerrar no epílogo após musicEndS]`

---

## 9. Requisitos Técnicos, Desempenho e Critérios de Aceite

### 9.1 Restrições, orçamento quantitativo e decisões técnicas conhecidas
- **Segmentação (`segmentLength`, janela `ahead`/`behind`, `viewDistance`):** `[proposta inicial ou "definir no /speckit-plan"]`
- **Orçamento quantitativo alvo (60 FPS @ 1080p):**
  - **Teto de *draw calls*:** `[ex.: <= 35 draw calls na cena base]`
  - **Orçamento por segmento (vértices / instâncias / buffers Worker):** `[ex.: ~12k vértices ou 1 InstancedMesh compartilhado cap. 128; apenas Float32Array transferíveis]`
  - **Fallback WebGL 2 (se usar HDR / pós-processamento):** `[ex.: HalfFloatType com fallback automático para UnsignedByteType | não se aplica]`
  - **Estratégia de marcos (se `Complexidade visual alvo = very_high`):** `[ex.: validar cena base + assinatura no navegador antes de empilhar passes HDR multi-passe | não se aplica]`
- **Otimizações esperadas:** `[instancing de quais elementos, skip de camadas ocluídas, reuso de materiais/geometrias]`
- **Superfícies, texturas e assets (`ready()` vs. procedural):** `100% shader procedural com micro-detalhe (descrever na Seção 5.1)` | `DataTexture / Data3DTexture procedural em CPU` | `[listar assets/atlas externos e origem/licença]`
- **Itens do Checklist Nível S com dispensa justificada (se houver):** `[Nenhum | listar item e justificativa artística/técnica]`

### 9.2 Critérios de aceitação específicos deste cenário
Além dos invariantes padrão de `known-pitfalls-and-tests.md` (determinismo, ordem-independência, fronteiras, `TrackPath`/`timeAt`, contraste, silêncio, isolamento de `interpret`), este cenário só é considerado pronto quando:
1. `[Critério verificável 1 — ex.: em qualquer música com variação, os marcos exclusivos de clímax G4 nunca aparecem em trechos de vale ou silêncio]`
2. `[Critério verificável 2 — ex.: nenhuma geometria invade o corredor livre da câmera em qualquer combinação de inclinação/seed]`
3. `[Critério verificável 3 — ...]`

### 9.3 Decisões em aberto (`OPEN`) e premissas (`PROPOSED`)
- **`DECIDED`:** `[listar pontos já fechados que o agente não deve alterar]`
- **`PROPOSED`:** `[listar pontos onde o agente pode propor refinamento no /speckit-plan]`
- **`OPEN`:** `[listar até 3 perguntas estratégicas que você quer resolver durante /speckit-specify ou /speckit-clarify]`

---

## 10. Checklist de Prontidão do Brief (antes de rodar `/speckit-specify`)

- [ ] A **assinatura estrutural** está clara, é distinta de Synthwave Dimension e Voxel Dreamscape, e a **Seção 4.1 (Anti-Clichê)** separa técnicas adaptadas de arquétipos espaciais rejeitados.
- [ ] A **direção de fotografia (Seção 3.5)** define ponto focal, hierarquia de contraste/luminância, escala humana e os **4 keyframes de portfólio**.
- [ ] Existem **pelo menos 5–7 grupos visuais isolados (`G*`)** cobrindo os **4 planos de profundidade** e o envelope **`±65°` / `+55°` / `-30°`**, com **anatomia geométrica composta, proporções em metros e receita de superfície/shader** na **Seção 5.1** (sem descrições genéricas de caixas/paredes brilhantes).
- [ ] Todos os **elementos musicais (`M*`)** usados e ignorados estão listados explicitamente.
- [ ] Cada grupo visual tem conexão explícita na **Matriz Música → Cenário (`R*`)** com curva, limites, fallback e **suavização *stateless*** (pré-computada e assada nos segmentos) para superfícies grandes (e grupos diferentes não pulsam todos no mesmo sinal).
- [ ] A **evolução temporal** cobre explicitamente os **5 estados** (silêncio, vale, antecipação, clímax exclusivo, final/epílogo) e eventuais regimes/transições.
- [ ] O **orçamento quantitativo de GPU** (teto de *draw calls*, instâncias/vértices e fallback HDR se aplicável) está definido na **Seção 9.1**.
- [ ] Não há contradições com a **Constituição do Sonora** e o texto do brief está **sanitizado na fonte** (zero menção a nomes de arquivos privados, caminhos de `docs/local_references/` ou termos proprietários).
