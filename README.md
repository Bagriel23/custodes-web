# Custodes · Salão da Guilda

O Salão reúne as convocações de Astrus, o jornal, o mercado e os registros dos aventureiros. Em **Roletas**, escolha as fontes e sorteie itens, talentos ou baterias completas. O brasão leva você de volta ao Salão.

[![Salão da Guilda com o mural de missões e os destaques](design/salao-desktop.jpg)](design/salao-desktop.jpg)

[Versão para celular](design/salao-celular.jpg) · [Projeto editável no FigCraft](design/Custodes.figcraft) · [Guia da mesa de sorteio](item-roller/README.md)

## Primeira execução

Use Node.js 22.13 ou mais recente, npm e uv. O uv prepara o Python 3.13 e as dependências da API. Execute os comandos a partir da raiz do repositório.

```sh
npm --prefix portal run install:ci
npm --prefix item-roller/frontend ci
npm --prefix item-roller/frontend run build:portal
npm --prefix portal run build
```

Aplique as migrações uma única vez em uma base local nova. Em uma base existente, aplique apenas os arquivos pendentes, na ordem numérica.

```sh
(
  set -e
  cd portal
  for migration in drizzle/*.sql
  do
    node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB \
      --local --config dist/server/wrangler.json --persist-to .wrangler/state --file "$migration"
  done
)
```

## Rodar o portal

No primeiro terminal, inicie a API e a mesa de sorteio.

```sh
cd item-roller
uv run --no-project --python 3.13 --with-requirements backend/requirements.txt python -m uvicorn portal:app --host 127.0.0.1 --port 8000
```

No segundo, inicie o Salão.

```sh
npm --prefix portal run dev -- --port 4179 --hostname 127.0.0.1
```

Abra o [Salão](http://127.0.0.1:4179/) ou a [mesa de sorteio](http://127.0.0.1:4179/roletas/). Se a lista de fontes estiver vazia, use **Atualizar compêndio** no cabeçalho da mesa ou no menu **Fontes** do celular. Depois de editar o frontend da mesa, execute novamente `npm --prefix item-roller/frontend run build:portal`.

O servidor de desenvolvimento simula o login com uma conta de teste. As missões salvas e as preferências de leitura ficam no navegador. O portal usa D1 e R2 locais em `portal/.wrangler/`. A roleta mantém o catálogo e o histórico SQLite em `item-roller/backend/data/`. Esses diretórios ficam fora do Git.

## Verificações

```sh
npm --prefix portal run lint
npm --prefix portal run build
npm --prefix item-roller/frontend test
(
  cd item-roller/backend
  uv run --no-project --python 3.13 --with-requirements requirements.txt python -m unittest test_source_catalog
)
```

## Hospedagem

A integração local usa o proxy de desenvolvimento em [portal/vite.config.ts](portal/vite.config.ts). Para hospedar o conjunto, o servidor precisa encaminhar `/roletas/` e as rotas `/api/health`, `/api/config`, `/api/update`, `/api/roll/*`, `/api/sources` e `/api/history` ao FastAPI. As demais rotas pertencem ao [portal Vinext](portal/README.md), que depende dos serviços de armazenamento e autenticação.

O histórico da mesa é compartilhado por instância. Antes de expor a API na internet, configure o controle de acesso e defina quem pode consultar o histórico e atualizar o catálogo.
