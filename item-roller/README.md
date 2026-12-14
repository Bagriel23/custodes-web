# Custodes Roller Web

Mesa de sorteio de D&D 5e. Escolha os livros do 5e.tools que entram na sua mesa e role itens, talentos ou baterias completas. Cada achado mostra a fonte do resultado, e as rolagens ficam no histórico local.

[Ver a mesa](artifacts/custodes-desktop.png) · [Ver uma bateria sorteada](artifacts/custodes-results.png) · [Ver o filtro no celular](artifacts/custodes-mobile-sources.png)

Abra o [desenho editável do Custodes](design/custodes.pen) no Pen Desktop para trabalhar na mesa, no seletor de fontes, nos resultados e no histórico. As duas prévias ao vivo no canvas usam `http://127.0.0.1:5173/` quando o frontend e a API estão rodando. Para editar pelo Codex, mantenha o desenho aberto e use o MCP `pencil`.

## Rodar a interface web

Abra dois terminais na raiz do projeto. Para estes comandos, use `uv`, Node.js 22.12 ou superior e npm.

**Terminal 1 — backend**

```bash
uv run --no-project --python 3.13 --with-requirements backend/requirements.txt python -m uvicorn backend.app:app --host 127.0.0.1 --port 8000
```

**Terminal 2 — frontend**

```bash
npm --prefix frontend ci
npm --prefix frontend run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

Abra a [mesa de sorteio](http://127.0.0.1:5173/). Nas próximas sessões, basta iniciar os dois servidores. Repita `npm ci` em `frontend/` quando as dependências mudarem. Para encerrar, pressione `Ctrl+C` em cada terminal.

Se a mesa abrir sem fontes, clique em **Atualizar compêndio** no cabeçalho (no celular, dentro de **Fontes**) para baixar o catálogo. O backend reutiliza os arquivos de `backend/data/cache/` nas próximas sessões.

### Sortear de um livro específico

1. Abra **Fontes** e clique em **Limpar seleção**.
2. Busque por título, editora ou código do 5e.tools. Por exemplo, digite `IllriggerRevised` e marque **The Illrigger Revised**.
3. Clique em **Aplicar filtros** para usar esse livro nas rolagens da sessão. Se quiser começar as próximas sessões com essa seleção, escolha **Salvar padrão**.
4. Para experimentar esse livro, escolha **Itens**, peça **1** item muito raro, zere as demais raridades e clique em **Rolar dados**. A lista traz o código da fonte.

### Usar a mesa de sorteio

- **Bateria** é o modo inicial. Por padrão, são três baterias de dez resultados cada. Para mudar esse total, escolha quantas baterias gerar. Abra **Em cada bateria** para ajustar as quantidades de talentos, equipamento mundano e itens mágicos.
- **Itens** permite escolher a quantidade de cada raridade, incluindo muito raros e lendários.
- **Talentos** permite escolher quantidade e categoria. Quando configurados, fighting styles aparecem entre os talentos de origem.
- **Fontes** na navegação ou nos ajustes abre o seletor de livros. Busque pelo título, editora ou identificador do 5e.tools; use os grupos **Oficiais**, **Parceiros** e **Outras**. Selecionar visíveis adiciona os livros encontrados à seleção atual.
- **Aplicar filtros** usa a seleção na próxima rolagem sem mudar o padrão salvo. **Salvar padrão** também grava a escolha em `backend/config.json`. **Padrão salvo** restaura a última seleção gravada. Uma seleção vazia não pode ser aplicada nem enviada para sorteio.
- **Opções de sorteio** permite evitar rolagens recentes e usar uma semente para repetir um sorteio nas mesmas condições.
- **Copiar** exporta os resultados em texto, agrupados por bateria. Na bandeja, escolha a bateria pelo número e abra um achado para ver os detalhes. No **Histórico**, abra uma rolagem para comparar as baterias por categoria no desktop ou expandir uma bateria por vez no celular. **Ver na bandeja** recupera os resultados dessa rolagem.

O seletor consulta `GET /api/sources?available=true`. Ele conta registros por fonte antes de aplicar os critérios de raridade, categoria e preferência de edição. Por isso, selecionar um livro pode oferecer menos resultados utilizáveis do que a contagem indicada. O endpoint sem esse parâmetro e a CLI continuam mostrando as contagens filtradas anteriores.

O visual usa Cormorant Garamond e Manrope com arquivos locais em `frontend/public/fonts`, acompanhados das licenças OFL; a interface não precisa acessar um serviço externo de fontes. Os nomes e as editoras dos livros ficam em `frontend/src/source-catalog.json`. Livros novos sem metadados cadastrados continuam aparecendo pelo código de fonte.

### Conexão e build

O Vite encaminha `/api` ao backend em `127.0.0.1:8000` no desenvolvimento e no preview. Para abrir a mesa em outro dispositivo da mesma rede, inicie o frontend com `npm --prefix frontend run dev` e use o endereço **Network** exibido pelo Vite.

Na hospedagem estática, encaminhe `/api` ao backend pelo servidor web ou defina `VITE_API_URL` em `frontend/.env` antes de gerar o build.

Para gerar e conferir o frontend, execute na raiz do projeto.

```bash
cd frontend
npm test
npm run build
npm run preview
```

O teste do catálogo pode ser executado em `backend/` com `python -m unittest test_source_catalog -v`.

## Usar a CLI

Para usar Python diretamente, crie e ative um ambiente virtual a partir da raiz. No Windows, o comando de ativação no PowerShell é `.\.venv\Scripts\Activate.ps1` dentro de `backend/`.

```bash
cd backend
python -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
```

Com esse ambiente ativo, você também pode iniciar a API com `python -m uvicorn app:app --host 127.0.0.1 --port 8000` dentro de `backend/`.

```bash
python cli.py update               # 1) baixa o cache (só precisa de vez em quando)
python cli.py sources --all        # 2) confere quais fontes vieram e seus códigos
python cli.py battery              # 3) sorteia 3 baterias
python cli.py battery -n 5 --seed 42
python cli.py battery --json
```

Se faltar conteúdo (erro “Pool insuficiente”), veja a seção **Atualizar a lista de fontes**.

## De onde vêm os dados

| Dado | Arquivo / repositório | Onde fica |
|---|---|---|
| Itens mágicos | `data/items.json` do espelho 5etools-src | `backend/data/cache/core_items.json` |
| Equipamento mundano | `data/items-base.json` do mesmo espelho | `core_items-base.json` |
| Feats | `data/feats.json` | `core_feats.json` |
| Fighting styles antigos | `data/optionalfeatures.json` | `core_optionalfeatures.json` |
| Partnered / homebrew do repo | repositório `TheGiddyLimit/homebrew` (arquivos listados em `partnered_files`) | `partnered.json` |

O endereço do espelho está no topo de `app.py` (`_BASE`). Se um espelho sair do ar, troque essa URL por outro.

### Fontes incluídas por padrão

Catálogo conferido em **24/11/2026**. `backend/config.json` permite 82 fontes oficiais de D&D 5e (regras de 2014 e revisão de 2024) com entradas nos JSONs consultados, mais as oito fontes adicionais abaixo. Inclui itens e talentos de suplementos, cenários, aventuras e publicações digitais oficiais. Unearthed Arcana, Plane Shift e outros conteúdos de terceiros não fazem parte dessa seleção padrão.

Entre as fontes oficiais estão:

| Grupo | Livros e códigos |
|---|---|
| Regras básicas | Player's Handbook (`PHB`, `XPHB`), Dungeon Master's Guide (`DMG`, `XDMG`), Monster Manual (`MM`, `XMM`, este publicado em 2025) |
| Suplementos | Volo's Guide (`VGM`), Xanathar's Guide (`XGE`), Mordenkainen's Tome of Foes (`MTF`), Acquisitions Incorporated (`AI`), Tasha's Cauldron (`TCE`), Fizban's Treasury (`FTD`), Bigby Presents (`BGG`), The Book of Many Things (`BMT`) |
| Cenários | Sword Coast (`SCAG`), Ravnica (`GGR`), Eberron (`ERLW`), Wildemount (`EGW`), Theros (`MOT`), Ravenloft (`VRGR`), Strixhaven (`SCC`), Spelljammer (`AAG`, `BAM`, `LoX`), Planescape (`SatO`) |
| Publicações de 2024–2025 | Vecna: Eve of Ruin (`VEoR`), Quests from the Infinite Staircase (`QftIS`), Heroes of the Borderlands (`HotB`), Welcome to the Hellfire Club (`WttHC`), Forgotten Realms (`FRHoF`, `FRAiF`), Astarion's Book of Hungers (`ABH`), Netheril's Fall (`NF`), Lorwyn: First Light (`LFL`), Eberron: Forge of the Artificer (`EFA`) |
| Publicações de 2026 | Ravenloft: The Horrors Within (`RHW`), Arcana Unleashed (`AU`), Arcana Unleashed: Deadfall (`AUD`), D&D: World of Warcraft (`WoW`), Icecrown Citadel (`ICC`) |

Essa tabela destaca os principais livros; a lista completa de fontes permitidas está em `allowed_sources`. Livros sem registros de itens ou talentos nos arquivos carregados, como Monsters of the Multiverse, não aparecem no seletor da interface. Na CLI e no endpoint padrão, uma fonte também pode desaparecer se todas as suas entradas forem removidas pelos filtros ou pela preferência de edição; o seletor web lista os registros antes desses filtros.

Fontes de pesquisa: [biblioteca D&D Beyond](https://www.dndbeyond.com/en/library), [calendário oficial de 2026](https://www.dndbeyond.com/posts/2136-d-d-2026-calendar-release), [lançamento de World of Warcraft](https://wpn.wizards.com/en/news/dnd-organized-play-season-of-champions), [códigos do 5etools](https://github.com/5etools-mirror-3/5etools-src/blob/main/js/parser.js) e metadados `_meta.sources` dos [JSONs adicionais](https://github.com/TheGiddyLimit/homebrew).

## Atualizar a lista de fontes (whitelist) — tutorial

Toda entrada tem um código de fonte, como `PHB`, `XPHB`, `TCE` ou `FRHoF`. A interface carrega a seleção inicial de `allowed_sources` em `backend/config.json`. A CLI e as rolagens da API sem seleção explícita usam o mesmo padrão.

- `allowed_sources` **vazia** = aceita **todas** as fontes baixadas.
- `blocked_sources` retira livros do seletor web e dos sorteios que usam o padrão. Em chamadas diretas à API, enviar uma lista de `sources` com pelo menos um código substitui o filtro padrão.
- Conteúdo seu (`CUSTOM`) passa pela whitelist padrão. Ao enviar uma seleção explícita de fontes, inclusive pela interface, selecione `CUSTOM` para incluí-lo; o filtro também vale para seus itens e talentos.

Como adicionar um livro novo:

1. `python cli.py update` (baixa o conteúdo mais recente).
2. Abra **Fontes** para ver os livros com registros carregados. Na CLI, `python cli.py sources --all` ignora as listas de fontes e mostra as contagens após os filtros de itens, talentos e edição.
3. Copie o código **exatamente** como aparece (maiúsculas/minúsculas não importam) para `allowed_sources`.
4. Recarregue a interface e confira a seleção em **Fontes**.

Atalho: se não quiser manter lista nenhuma, deixe `"allowed_sources": []` e coloque em `blocked_sources` os códigos que você não quer (ex.: Unearthed Arcana).

### Tal'Dorei, Crooked Moon, Illrigger, Pugilist e Grim Hollow

Todos os arquivos abaixo estão em `partnered_files` e seus identificadores estão em `allowed_sources`. Os caminhos são relativos a [TheGiddyLimit/homebrew](https://github.com/TheGiddyLimit/homebrew).

| Conteúdo | Identificador `source` | Arquivo JSON |
|---|---|---|
| Tal'Dorei Campaign Setting Reborn | `TalDoreiCampaignSettingReborn` | `collection/Darrington Press; Tal'Dorei Campaign Setting Reborn.json` |
| The Crooked Moon — regras 2024 | `CrookedMoon24` | `collection/Avantris; Crooked Moon.json` |
| The Illrigger Revised | `IllriggerRevised` | `class/MCDM Productions; The Illrigger Revised.json` |
| The Pugilist Class — regras 2024 | `Pugilist2024` | `class/Benjamin Huffman; The Pugilist - 2024.json` |
| Grim Hollow: Player's Guide revisado | `GrimHollowPG24` | `collection/Ghostfire Gaming; Grim Hollow - Player's Guide - 2024.json` |
| Grim Hollow: Campaign Guide revisado | `GrimHollowCG24` | `collection/Ghostfire Gaming; Grim Hollow - Campaign Guide - 2024.json` |
| Grim Hollow: Monster Grimoire revisado | `GrimHollowMG24` | `collection/Ghostfire Gaming; Grim Hollow - Monster Grimoire - 2024.json` |
| Grim Hollow: Winter's Breath (Adventures in Etharis, 2025) | `GrimHollowWB` | `collection/Ghostfire Gaming; Grim Hollow - Adventures in Etharis.json` |

Use o identificador `json` de `_meta.sources`, que corresponde ao campo `source` das entradas. A abreviação de exibição pode ser diferente: `TDCSR`, por exemplo, não é o identificador de Tal'Dorei. `TCMP1`, `TCMP2` e os antigos códigos `GHCP2024`/`GHCG2024`/`GHMG2024` não correspondem às entradas desses arquivos. A antiga chave `partnered_sources` foi removida porque o backend não a utiliza.

O ano na edição indica as regras utilizadas, não necessariamente o ano de lançamento: The Pugilist Class (2024), por exemplo, foi publicado no D&D Beyond em 2026. Os JSONs de classe são aceitos pelo carregador existente, mas somente seus itens, equipamentos, talentos e fighting styles reconhecidos entram nos sorteios; características de classe e outras opções não viram talentos automaticamente. No JSON de Illrigger Revised há um item `very rare`, portanto essa fonte não oferece resultados na bateria padrão, que sorteia apenas itens comuns e raros.

Para Grim Hollow, a seleção usa os três guias revisados e a aventura Winter's Breath disponível no JSON de Adventures in Etharis. As versões antigas dos guias e o Player Pack não são carregados. O JSON atual de Lairs of Etharis é da versão anterior (2023); não há arquivo da edição Transformed no repositório consultado. A [Ghostfire prevê a entrega de Lairs of Etharis Transformed para março de 2027](https://www.backerkit.com/c/projects/ghostfire-gaming/grim-hollow-lairs-of-etharis-transformed/community).

Ao atualizar, confira as estatísticas de cada arquivo: uma resposta com `error` indica falha no download. O seletor web mostra fontes com registros carregados; a CLI e o endpoint padrão mostram apenas fontes que restam após os filtros. Não são listados todos os livros declarados nos metadados. A preferência por `XPHB`, `XDMG` e `XMM` continua ativa quando há entradas com o mesmo nome.

### Adicionar outro repositório ou arquivo de homebrew

Em `partnered_files` você pode colocar:

```json
"partnered_files": [
  "collection/Avantris; Crooked Moon.json",
  "https://raw.githubusercontent.com/OUTRO-USUARIO/OUTRO-REPO/main/meu-arquivo.json"
]
```

- Caminho simples = relativo ao repositório `TheGiddyLimit/homebrew` (branch `master`).
- Começou com `http` = URL **raw** completa de qualquer repositório (no GitHub, abra o arquivo e clique em *Raw*).
- Depois: `python cli.py update`, `python cli.py sources --all`, e adicione os códigos novos à whitelist.
- O arquivo precisa estar no formato do 5eTools (arrays `item`, `baseitem`, `feat`, `optionalfeature`). Ele pode ter esses arrays aninhados; o app procura por eles.

## Adicionar seus próprios feats e itens (homebrew simples)

Edite `backend/custom_content.json`. Não precisa de `update`: vale na hora. O campo `source` é opcional (assume `CUSTOM`, que passa pela whitelist padrão). No seletor da interface, o conteúdo aparece em **Outras** como **Conteúdo da sua mesa**; marque essa fonte para incluí-la nos rolls.

```json
{
  "items": [
    { "name": "Corda do Cartógrafo", "rarity": "none", "type": "G", "value": 100 },
    { "name": "Lanterna de Vaga-lume", "rarity": "common", "reqAttune": false },
    { "name": "Anel do Bom Pressentimento", "rarity": "rare", "reqAttune": true }
  ],
  "feats": [
    { "name": "Faro para Problemas", "category": "O" },
    { "name": "Mestre de Cerimônias", "category": "G" }
  ],
  "fighting_styles": [
    { "name": "Briga de Taverna Refinada" }
  ]
}
```

### Campos de **itens**

| Campo | Obrigatório | Como usar |
|---|---|---|
| `name` | sim | Nome. |
| `rarity` | sim | `none` (equipamento comum/mundano), `common`, `uncommon`, `rare`, `very rare`, `legendary`. Também aceita `comum`, `incomum`, `raro`, `muito raro`, `lendário`. |
| `type` | só para `none` | Código do tipo: `G` gear, `AT` ferramentas de artesão, `T` ferramentas, `GS` jogos, `INS` instrumentos, `SCF` foco de conjuração, `FD` comida. Sem `type`, um item `none` do `CUSTOM` é aceito como mundano. |
| `reqAttune` | não | `true`, `false` ou texto (ex.: `"by a spellcaster"`). |
| `value` | não | Preço em **peças de cobre** (100 = 1 po) para mundanos. |
| `price_gp`, `stock` | não | Forçam o preço e o estoque mostrados. |

- `rarity: "none"` → entra no pote de **itens comuns (mundanos)** da bateria.
- `rarity: "common"` → entra no pote de **mágicos comuns**; `rare` → pote de **raros**.

### Campos de **feats**

| Campo | Como usar |
|---|---|
| `name` | Nome. |
| `category` | `O` (origin), `G` (general), `FS` (fighting style, que **vira origin**), `EB` (epic boon, **nunca** sorteado na bateria). Também aceita por extenso (`origin`, `general`...). Sem categoria = general. |

Em `fighting_styles` basta o nome: eles já entram como origin.

### Ajustar uma entrada existente (overrides)

`backend/overrides.json` altera campos de algo que já existe, pela chave `nome|fonte` em minúsculas:

```json
{
  "items": { "potion of healing|dmg": { "price_gp": 75, "stock": "Raro" } },
  "feats": { "lucky|xphb": { "category": "general" } }
}
```

## Configurações (`backend/config.json`)

| Chave | O que faz |
|---|---|
| `allowed_sources` / `blocked_sources` | Whitelist e blocklist de fontes. |
| `partnered_files`, `include_partnered` | Arquivos de homebrew a baixar e se entram nos sorteios. |
| `include_custom` | Liga/desliga `custom_content.json`. |
| `treat_fighting_styles_as_origin_feats` | Fighting styles contam como Origin Feat. |
| `treat_uncategorized_feats_as_general` | Feats de 2014 (sem categoria) contam como general. |
| `avoid_duplicate_name_across_editions` + `preferred_sources` | Se o mesmo nome existe em duas edições, fica a de `preferred_sources` (padrão: 2024 `XPHB`, `XDMG`, `XMM`). |
| `mundane_types_include` | Tipos de item mundano que entram em “itens comuns”. |
| `battery_defaults` | Quantidade por bateria: `origin_feats`, `general_feats`, `mundane_items`, `common_magic`, `rare_magic`. |
| `price_ranges_gp`, `stock_by_rarity` | Preço sorteado e estoque por raridade. |

## Como a bateria funciona

- Potes: origin = feats `origin` (inclui fighting styles); general = feats `general` (nunca `epic-boon`); comuns = itens `none` dos tipos de `mundane_types_include`; mágicos comuns = `common`; raros = `rare`.
- Por padrão nenhum nome se repete entre as baterias de uma mesma rolagem (`--allow-repeats` para permitir).
- `--exclude-last N` evita nomes das últimas N rolagens de bateria guardadas no histórico.
- Com `--seed`, o resultado é reproduzível.
- Cada rolagem é gravada em `backend/data/roller.sqlite3`.

## Observações

- A seleção padrão é uma lista explícita conferida em 24/11/2026. Livros ou arquivos publicados depois dessa revisão precisam ser conferidos e adicionados conforme o tutorial acima; `update` renova os dados, mas não altera `allowed_sources`.
- Respeite as licenças e termos dos conteúdos que você baixa e usa.
