# Report Template — Scenario Reverse Engineering

Use this exact 7-section structure when generating or updating `docs/local_references/<scenario_slug>_reverse_engineering.md`.
Replace every `{placeholder}` with code-verified facts. Remove any `{placeholder}` before finishing.

---

```markdown
# Engenharia Reversa: Como o *{Scenario Label}* Gera o Mundo a partir da Música

Documentação técnica obtida via inspeção estática completa dos módulos TypeScript e shaders GLSL ES 3.00 do cenário **{Scenario Label}** (`id: '{scenario_id}'`, `version: {version}`) em `src/scenarios/{dir}/` e da infraestrutura compartilhada em `src/`:
- [{file1.ts}](file:///{abs_path_with_forward_slashes}) ({breve papel})
- ...
- Infraestrutura compartilhada: [analyze.ts](file:///{root}/src/audio/analysis/analyze.ts), [timeline.ts](file:///{root}/src/audio/intelligence/timeline.ts), [dynamics.ts](file:///{root}/src/scenarios/dynamics.ts), [seed.ts](file:///{root}/src/world/identity/seed.ts), [world.worker.ts](file:///{root}/src/world/generation/world.worker.ts), [experience.ts](file:///{root}/src/experience/controller/experience.ts)

---

## 1. Visão Geral da Arquitetura do Pipeline

{Resumo em 1–2 frases do pipeline completo do cenário (quantos estágios offline/Worker + loop em tempo real).}

```mermaid
flowchart TD
    A["1. Identidade e Pré-análise STFT (seed.ts + analyze.ts)"] -->|"worldSeed (cyrb128); 5 faixas a 100 Hz"| B["2. Planejamento Musical e Caminho ({path_modules})"]
    B -->|"{curvas e tabelas derivadas}"| C["3. Geração de Segmentos no Web Worker ({gen_modules})"]
    C -->|"{descritores near/far e buffers transferíveis}"| D["4. Interpretação Musical ({logic.ts}::interpret)"]
    D -->|"{Params e suavizadores}"| E["5. Montagem da Cena e GPU ({scene_modules})"]
    E --> F["6. Loop em Tempo Real ({render_and_post})"]
```

---

## 2. Estágio 1 — Pré-análise de Áudio e Identidade Determinística (`analyze.ts`, `timeline.ts`, `seed.ts`)

### 2.1 Pré-análise STFT Compartilhada (`analyzeTrack`)
- Taxa (`100 Hz`), janela (`2048` Hann), 5 faixas (`energy`, `bass`, `mid`, `high`, `flux`), equações em KaTeX, normalização por P98 e `SILENCE_LEVEL = 0.01`.

### 2.2 Sementes Hierárquicas e Ruídos Próprios
- Fórmula de `worldSeed` com `scenarioId` e `version` atuais.
- Lista exata de caminhos `deriveSeed(...)` e sais usados pelo cenário (e funções de ruído locais se existirem).

---

## 3. Estágio 2 — Construção do Caminho Musical e Dinâmica (`path.ts`, ...)

{Assinatura de interface/funções principais e memoização em `WeakMap`.}

### 3.1 Parâmetros Principais (`{CONST_NAME}` em [{file.ts}](file:///{path}#L{start}-L{end}))

| Parâmetro | Valor | Papel na Geração |
| --- | --- | --- |
| `{const}` | `{valor exato}` | `{efeito exato}` |

---

## 3.5 Por Dentro da Alquimia Matemática

### A. {Normalização e Curvas de Intensidade}
{Equações exatas em `$$...$$`, constantes e comportamento em silêncio.}

### B. {Inclinação, Saturação, Contraste Iterativo, Velocidade / Integração / Inversa `timeAt`}
{Equações exatas, constantes de tempo assimétricas, integração e busca binária.}

### C. {Algoritmos Específicos do Cenário (ex.: final calmo, agendamento, batidas, quantização, clímax, valley/buildup)}
{Incluir `> [!IMPORTANT]` ou `> [!TIP]` para descobertas não óbvias verificadas no código.}

---

## 4. Estágio 3 — Geração Procedural de Segmentos Near e Far (Web Worker)

### 4.1 Dimensões, Camadas e Janelas de Streaming

| Camada | `segmentLength` | Janela (`ahead` / `behind`) | Largura (`halfWidth`) | Resolução / Grade | Campos Extras |
| --- | --- | --- | --- | --- | --- |
| **Near** | `{...}` | `{...}` | `{...}` | `{...}` | `{...}` |
| **Far** | `{...}` | `{...}` | `{...}` | `{...}` | `{...}` |

### 4.2 Campos Contínuos, Geometria, Estruturas e Otimizações
{Fórmulas de altura/densidade, regras de propriedade por ponto de origem, iluminação, meshing, culling/skips.}

### 4.3 Estrutura do Descritor (`{SegmentInterface}`)
{Lista completa de todos os campos e tipos do descritor transferido pelo Worker.}

---

## 5. Estágio 4 — Interpretação Musical (`interpret`)

| Parâmetro (`{ParamsInterface}`) | Fórmula Exata | Faixa / Suavização | Alvo Visual / Uniform |
| --- | --- | --- | --- |
| `{campo}` | `{fórmula exata}` | `{faixa + EMA se houver}` | `{uniform e efeito}` |

---

## 6. Estágio 5 e Tempo Real — Cena Three.js, Shaders GLSL ES 3.00 e Câmera

### 6.1 Orçamento de Malhas, Draw Calls e Câmera
{Tabela de objetos da cena (`Mesh`, `InstancedMesh`, `Points`, passes extras), `camera.near`, `camera.far`, `eyeHeight`, `pathTilt`, FOV.}

### 6.2 Shaders GLSL ES 3.00 (Vertex / Fragment)
{Detalhar cada shader relevante: uniformes, atributos, fórmulas de cor/neblina/dither/animação/clipping.}

### 6.3 Pós-Processamento / Passes Extras (se houver; caso contrário, declarar explicitamente que renderiza direto no canvas)
{Cada render target, resolução, formato, número de passos e ordem dos passes.}

---

## 7. Resumo Técnico: Mapa Música → Mundo e Peculiaridades Descobertas

| Sinal Musical / Estrutural | Onde é Calculado | Como Afeta o Mundo no Código Real |
| --- | --- | --- |
| `{sinal}` | `{arquivo::função}` | `{efeito real verificado}` |
```

---

## Checklist de Sintaxe (Para Passar no `validate-doc.mjs` na 1ª Tentativa)

1. **Mermaid:** Sempre envolva o texto do nó em aspas duplas: `A["Texto (detalhe)"]`. Nunca use parênteses ou colchetes soltos dentro de `A[...]`.
2. **Links `file:///`:** Sempre use caminho absoluto com barras normais `/`, ex.: `[logic.ts](file:///c:/Users/.../src/scenarios/synthwave/logic.ts#L14-L27)`. Confira o número real das linhas na saída do `read_file`.
3. **KaTeX:** Blocos `$$` sempre em linha própria (abertura e fechamento). Se usar `$` literal em prosa, escape como `\$`.
4. **Alertas GitHub:** Use `> [!NOTE]`, `> [!TIP]` ou `> [!IMPORTANT]` (nunca aninhe nem coloque dois alertas seguidos sem texto entre eles).
5. **Proibição de abreviações vazias:** Nunca escreva `...`, `etc.`, `entre outros` ou `TODO` no lugar de constantes ou campos reais do código.
