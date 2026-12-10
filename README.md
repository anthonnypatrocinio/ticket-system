# Ticket System

![CI](https://github.com/anthonnypatrocinio/ticket-system/actions/workflows/ci.yml/badge.svg)

Sistema de chamados de TI: abre tickets, lista os chamados e mostra o detalhe de cada um com suas mensagens. A aplicação (API em Node.js, front-end e banco MySQL) é um projeto meu, iniciado antes deste estudo. Em dezembro de 2026 adicionei a camada de DevOps: Docker, Docker Compose, testes automatizados e pipelines de CI/CD no GitHub Actions e no GitLab CI.

## Sumário

- [Tecnologias](#tecnologias)
- [Estrutura do repositório](#estrutura-do-repositório)
- [Como rodar](#como-rodar)
- [Variáveis de ambiente](#variáveis-de-ambiente)
- [API](#api)
- [Banco de dados](#banco-de-dados)
- [Testes](#testes)
- [CI/CD](#cicd)
- [O que aprendi](#o-que-aprendi)
- [Limitações conhecidas e próximos passos](#limitações-conhecidas-e-próximos-passos)
- [Como usei IA neste projeto](#como-usei-ia-neste-projeto)

## Tecnologias

| Camada | Tecnologia |
| --- | --- |
| API | Node.js 22, Express 5, mysql2 |
| Banco | MySQL 8.4 |
| Front-end | HTML, CSS e JavaScript, com Vite e ESLint |
| Testes | Jest e Supertest (banco simulado) |
| Containers | Docker e Docker Compose |
| CI/CD | GitHub Actions e GitLab CI |
| Imagens | GitHub Container Registry (GHCR) e GitLab Container Registry |

## Estrutura do repositório

```text
ticket-system/
├── .github/workflows/ci.yml   # pipeline do GitHub Actions
├── .gitlab-ci.yml             # pipeline do GitLab CI
├── .env.example               # modelo das variáveis de ambiente
├── docker-compose.yml         # sobe o banco e a API
├── db/schema.sql              # tabelas criadas na primeira subida do banco
├── backend/
│   ├── Dockerfile             # receita da imagem da API
│   ├── .dockerignore          # o que o Docker não leva para a imagem
│   ├── src/server.js          # rotas da API
│   └── tests/api.test.js      # testes das rotas
└── frontend/                  # páginas e scripts da interface
```

## Como rodar

**Pré-requisitos:** Git e Docker Desktop.

1. Clone o repositório e entre na pasta:

   ```bash
   git clone https://github.com/anthonnypatrocinio/ticket-system.git
   cd ticket-system
   ```

2. Crie o arquivo `.env` a partir do modelo e troque as senhas:

   ```bash
   cp .env.example .env
   ```

   No PowerShell, use `Copy-Item .env.example .env`.

3. Suba o banco e a API:

   ```bash
   docker compose up --build
   ```

4. Confira em outro terminal:

   ```bash
   curl http://localhost:3000/health
   curl http://localhost:3000/tickets
   ```

   O primeiro deve responder `{"status":"ok"}` e o segundo, `[]` (o banco começa vazio).

5. Para ver a interface:

   ```bash
   cd frontend
   npm ci
   npm run dev
   ```

6. Para parar:

   ```bash
   docker compose down        # mantém os dados do banco
   docker compose down -v     # apaga também o volume (banco volta vazio)
   ```

## Variáveis de ambiente

Definidas no `.env` (que **não** vai para o Git). Use o `.env.example` como modelo.

| Variável | Para que serve | Observação |
| --- | --- | --- |
| `DB_USER` | Usuário que a API usa no banco | Precisa ser **diferente de `root`** (ex.: `ticket`) |
| `DB_PASSWORD` | Senha desse usuário | |
| `DB_DATABASE` | Nome do banco | Padrão do modelo: `ticket_system` |
| `MYSQL_ROOT_PASSWORD` | Senha do `root` do MySQL | Só vale na **primeira** criação do volume |
| `DB_HOST` | Endereço do banco | O Compose define como `db` (nome do serviço) |
| `DB_PORT` | Porta do banco | Padrão: `3306` |
| `PORT` | Porta da API | Padrão: `3000` |

## API

| Método | Rota | O que faz | Respostas |
| --- | --- | --- | --- |
| GET | `/` | Mensagem de que a API está no ar | 200 |
| GET | `/health` | Verificação de saúde | 200 `{"status":"ok"}` |
| POST | `/novoticket` | Cria um ticket e a mensagem inicial | 201; 500 em erro de banco |
| GET | `/tickets` | Lista os tickets, do mais novo para o mais antigo | 200; 500 em erro de banco |
| GET | `/ticket/:id` | Devolve um ticket com suas mensagens | 200; 404 se não existir |

Corpo do `POST /novoticket`:

```json
{
  "assunto": "Impressora parada",
  "mensagem": "A impressora do setor não liga.",
  "tipo_problema": "Hardware",
  "nivel_urgencia": "Alta",
  "setor": "Financeiro",
  "usuario": "maria"
}
```

## Banco de dados

O `db/schema.sql` cria as tabelas `tickets` e `mensagens` e roda **apenas na primeira vez** em que o volume é criado.

> O banco original do projeto foi perdido. O `schema.sql` foi reconstruído a partir das consultas do `server.js` e do que o front-end lê, então detalhes como tamanhos de campo podem diferir do original.

Para abrir o banco do container no MySQL Workbench:

| Campo | Valor |
| --- | --- |
| Hostname | `127.0.0.1` |
| Port | `3307` |
| Username | `root` (ou o `DB_USER`) |
| Password | a do seu `.env` |

A porta é `3307` porque a `3306` costuma estar ocupada pelo MySQL instalado no computador, que é **outro servidor**. Para ter certeza de que você está no banco do container, rode `SELECT @@hostname;`: um código hexadecimal indica o container.

## Testes

```bash
cd backend
npm ci
npm test
```

Os testes (Jest e Supertest) cobrem as rotas `/health`, `/tickets` e `/ticket/:id`. O módulo `mysql2` é substituído por um objeto falso, então rodam rápido e sem precisar de um MySQL. Isso significa que **não** testam o SQL de verdade.

## CI/CD

### GitHub Actions (`.github/workflows/ci.yml`)

Roda em `push` na `main` e em todo `pull_request`.

| Job | O que faz | Quando roda |
| --- | --- | --- |
| `backend` | `npm ci` e `npm test` | sempre |
| `frontend` | `npm ci`, `npm run lint` e `npm run build` | sempre |
| `docker` | constrói e publica a imagem no GHCR | só em push na `main`, depois que `backend` e `frontend` passarem |

A imagem fica em `ghcr.io/anthonnypatrocinio/ticket-system/backend`, com as tags `latest` e a do commit (`sha`).

### GitLab CI (`.gitlab-ci.yml`)

Dois stages: `test` (`backend-test` e `frontend-lint-build`, em paralelo) e `build` (`docker-build`, só na branch padrão), que publica a imagem no Container Registry do projeto.

### Como o pipeline me protege

O fluxo de Integração Contínua (CI) atua como uma barreira antes do merge na branch `main`, impedindo que código quebrado ou falhas de build sejam integrados ao projeto.

```mermaid
flowchart LR
    EV["push / pull request"] --> BE["CI / backend<br/>npm ci + npm test"]
    EV --> FE["CI / frontend<br/>lint + build"]
    BE -- "needs" --> DK["CI / docker<br/>só em push na main"]
    FE -- "needs" --> DK
    DK --> REG[("GHCR<br/>imagem do backend")]
```

- **CI / backend:** evita que alterações que quebrem regras de negócio ou rotas da API cheguem à `main`, como o teste da rota `GET /health` retornando `200` quando o esperado era `401`.
- **CI / frontend:** evita que erros de sintaxe ou falhas de compilação quebrem a interface.
- **CI / docker:** o `needs` faz esse job só rodar se backend e frontend passarem (caso contrário, ele é pulado), e o `if` garante que só publique imagem quando o código chega na `main`, nunca a partir de um PR.

Exemplo de falha barrada pelo pipeline, no log do `CI / backend`:

```text
FAIL tests/api.test.js
● GET /health › responde ok

    expect(received).toBe(expected) // Object.is equality

    Expected: 401
    Received: 200
```

### GitHub Actions x GitLab CI

| Aspecto | GitHub Actions | GitLab CI |
| --- | --- | --- |
| Checkout do código | Precisa do passo `actions/checkout` | O GitLab já faz sozinho |
| Ambiente do job | Máquina virtual (`runs-on`) | Container novo e limpo a cada job (`image`) |
| Vocabulário | workflow, job, step | pipeline, stage, job, script |
| Ordem dos jobs | `needs` entre jobs | `stages` em sequência |
| Condição para rodar | `if:` no job | `rules:` no job |
| Credenciais do registro | `secrets.GITHUB_TOKEN` | Variáveis prontas (`CI_REGISTRY_USER` etc.), sem configurar secret |

### Cache no `.gitlab-ci.yml`

Adicionei cache do npm. No frontend, o `npm ci` passou de 4 s para 2 s, mas o job total foi de 22 s para 28 s, porque o custo de restaurar o cache compensa pouco com poucas dependências. Mantive o registro do experimento aqui e concluí que, neste projeto, o cache adiciona complexidade desnecessária para um ganho pequeno.

## O que aprendi

### Como a imagem é montada

- A imagem do Docker é um pacote estático e somente leitura que reúne o código da aplicação, o ambiente de execução, as dependências e as configurações necessárias para executá-la. Pode ser comparada a um molde ou receita para criar containers iguais e isolados.
- A imagem é montada em camadas (layers), uma por instrução. Se uma camada e todas as anteriores não mudaram, o Docker reaproveita o cache. Por isso, instruções que mudam pouco ficam no começo e as que mudam muito ficam no fim.
- O `.dockerignore` diz o que o `COPY` **não** deve levar para dentro da imagem.

### Dockerfile, linha a linha

**`FROM node:22-alpine`: por que Alpine em vez da imagem completa?**
Para reaproveitar uma base oficial já existente, sem criar um sistema operacional do zero. O Alpine é uma distribuição mínima, então a imagem fica bem menor e com menos software instalado, o que reduz a superfície de ataque.

**`WORKDIR /app`: o que aconteceria sem ele?**
O `WORKDIR` define a pasta de trabalho do projeto dentro da imagem. Sem ele, os comandos rodariam na raiz do sistema, espalhando os arquivos entre pastas vitais do SO.

**`COPY package*.json ./`: por que só esses arquivos, antes do resto?**
Se o código mudar mas as dependências não, o Docker reaproveita essa camada e o build fica rápido, graças ao cache.

**`RUN npm ci --omit=dev`: qual a diferença para `npm install` e por que omitir `dev`?**
O `npm install` é voltado ao desenvolvimento e pode alterar o `package-lock.json`. O `npm ci` faz uma instalação limpa e travada a partir do arquivo de lock. O `--omit=dev` exclui as `devDependencies`, que só servem durante o desenvolvimento e não em produção.

**`COPY src ./src`: por que vem depois do `npm ci`?**
Para aproveitar o cache do Docker, evitando que o `npm ci` rode a cada alteração no código.

**`USER node`: o que um atacante ganharia se rodasse como root?**
Permissões ilimitadas. Por padrão o Docker inicia o processo como `root` dentro do container, o que permitiria alterar arquivos e instalar software malicioso. Com `USER node`, o processo roda com um usuário comum.

**`EXPOSE 3000`: ele abre a porta de verdade?**
Não. O `EXPOSE` apenas documenta que o app usa a porta 3000; quem libera o acesso é o `ports:` do Compose.

**`CMD ["node","src/server.js"]`: qual a diferença entre `RUN` e `CMD`?**
O `CMD` é executado na inicialização do container (`docker run`) e serve para iniciar a aplicação principal. O `RUN` é executado na construção da imagem (`docker build`) e pode instalar pacotes, criar pastas e compilar código, gravando tudo na imagem.

### Sobre o `.dockerignore`

O `.dockerignore` diz ao Docker quais arquivos e pastas do computador não devem ser enviados no build. Os benefícios são:

- **Build mais rápido:** pastas grandes como `node_modules` não são enviadas ao Docker.
- **Segurança:** arquivos como `.env`, chaves SSH e credenciais não entram na imagem.
- **Cache preservado:** mudanças em arquivos irrelevantes não invalidam a etapa `COPY`.

Neste projeto os `COPY` já são seletivos (`package*.json` e `src`), então o `.dockerignore` funciona como uma segunda barreira. Se alguém trocar por `COPY . .`, ele evita que `node_modules` e `.env` entrem na imagem.

### Problemas que encontrei

**1. O banco não subia com `MYSQL_USER=root`**

- **Sintoma:** o container `db` encerrava logo ao iniciar e a API não conectava.
- **Como diagnostiquei:** `docker logs ticket-system-db-1` mostrou o erro do entrypoint: `MYSQL_USER` e `MYSQL_PASSWORD` servem para um usuário comum e não podem ser usados com o `root`.
- **Causa:** o `root` já é configurado por `MYSQL_ROOT_PASSWORD`, então o container se recusa a subir quando `MYSQL_USER` é `root`.
- **Correção:** `DB_USER` (que alimenta `MYSQL_USER`) passou a ser um usuário diferente de `root`, como `ticket`.

**2. Senha ignorada depois de mudar a configuração (`ER_ACCESS_DENIED_ERROR`)**

- **Sintoma:** a API acusava `ER_ACCESS_DENIED_ERROR` mesmo com a senha nova no `.env`.
- **Causa:** o Docker reaproveitou o volume antigo, já inicializado com outra senha. O MySQL só aplica `MYSQL_ROOT_PASSWORD` quando cria o banco do zero.
- **Correção:** derrubei os containers removendo os volumes (`docker compose down -v`) para forçar o banco a iniciar do zero com a senha nova.

**3. Falso positivo no healthcheck do banco**

- **Sintoma:** na primeira subida, a API falhava com `ECONNREFUSED` logo depois de o banco ficar `healthy`.
- **Causa:** na primeira inicialização o MySQL sobe um servidor temporário que escuta só no socket Unix. O healthcheck usava `localhost`, que o cliente trata como socket, e passava antes de a porta de rede abrir.
- **Correção:** troquei o host do teste para `127.0.0.1`, que força a conexão por TCP e só passa quando a porta de rede realmente está pronta.

## Limitações conhecidas e próximos passos

- A API usa uma **única conexão** (`mysql.createConnection`). Se a conexão cair, ela não se recupera sozinha; o próximo passo é migrar para um pool de conexões.
- Os testes usam banco simulado e não validam o SQL. Testes de ponta a ponta contra o banco real estão planejados.
- O `schema.sql` foi reconstruído a partir do código (veja [Banco de dados](#banco-de-dados)).
- Próximos passos de DevOps: monitoramento com Prometheus e Grafana, varredura de vulnerabilidades da imagem com Trivy e deploy em nuvem.

## Como usei IA neste projeto

A aplicação é um projeto meu, iniciado antes deste estudo. Os arquivos de DevOps (Dockerfile, `docker-compose.yml`, testes com Jest e Supertest e os dois pipelines) foram gerados inicialmente com ajuda do Claude (Anthropic). Depois eu estudei cada arquivo e expliquei cada linha nas seções acima, quebrei e consertei o pipeline de propósito para entender o que cada job protege, e resolvi na prática os problemas descritos em "Problemas que encontrei".
