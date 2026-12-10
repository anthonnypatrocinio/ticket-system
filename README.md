## Problemas que encontrei:
    - Ao tentar conectar com o DB, os logs do docker acusaram erro de acesso negado: 'ER_ACCESS_DENIED_ERROR', ao consultar 'docker logs ticket-system-db-1', identifiquei que o erro podia estar relacionado ás variáveis de ambiente armazenadas em .env e decidi alterar, abaixo está o que descobri:
 
    Ao usar 'MYSQL_ROOT_PASSWORD' e 'MYSQL_USER' no 'docker-compose.yml', deve-se garantir que o usuário 'MYSQL_USER' seja diferente de 'root', caso contrário pode ser acusaddo o erro: 'ER_ACCESS_DENIED_ERROR', pois o container se recusa a subir armazenando o root em 'MYSQL_USER' visto que 'MYSQL_ROOT_PASSWORD' já configura o usuário 'root' e a senha do mesmo.

    Senha do banco ignorada após alteração no Compose: Ao mudar a senha no `docker-compose.yml` e subir o container novamente, a nova credencial foi ignorada porque o Docker reaproveitou o volume antigo já inicializado. Derrubei os containers removendo os volumes (`docker compose down -v`) para forçar o banco a iniciar do zero com a nova senha.

    Falso positivo no Healthcheck do banco: O backend falhava ao tentar conectar logo após o banco ficar 'healthy', pois o 'healthcheck' usava 'localhost' e validava apenas o socket Unix local antes da porta de rede abrir. Alterei o comando do teste para apontar para '127.0.0.1', garantindo que a porta realmente estivesse pronta para receber conexões.

## Como a imagem é montada:
    - A imagem do docker é um pacote estático e somente leitura, que armazena o código da aplicação, o ambiente de execução, as dependências e configurações necessárias para executá-la. Pode ser comparada á um molde/receita para criar containers iguais isolados.

    - A imagem é montada por layers, uma por instrução, onde se uma camada e todas aquelas acima dela não mudaram, ela reaproveita do cache, instruções que mudam pouco vão pra cima, e as que mudam muito vão pra baixo

    - O arquivo .dockerignore diz o que o COPY *não deve levar pra dentro da imagem.

## Perguntas sobre Dockfile:
    Por que Alpine em vez da imagem completa? (FROM node:22-alpine	)
    - Para não precisar criar um SO ou linguagem do zero e reaproveitar uma base já existente e oficial. 

    O que aconteceria sem ela? (WORKDIR /app)
    - O WORKDIR é o diretório/pasta do projeto, sem ela, todos os comandos seriam executados na raiz do sistema, espalhando os arquivos do projeto entre as pastas vitais do SO.

    Por que só eles, antes do resto? (COPY package*.json ./)
    - Se o código mudar mas as dependências não, o Docker reaproveita essa camada e o build fica rápido, devido ao sistema de cache.

    Qual a diferença para npm install? Por que omitir dev? (RUN npm ci --omit=dev)
    - O 'install' é voltado para o desenvolvimento e pode alterar o 'package-lock.json' enquanto o 'ci' faz uma instalação limpa e travada a partir do arquivo de lock, o '--omit=dev' exclui da instalação as devDependecies, que são usadas apenas durante o desenvolvimento e não em produção.

    Por que vem depois do npm ci? (COPY src ./src)
    - Para aproveitar  o sistema de cache do Docker, evitando que o 'npm ci' precise rodar a cada alteração do código.

    O que um atacante ganharia se rodasse como root? (USER node)
    - Permissões ilimitadas, o Docker inicia o processo dentro do container como 'root' o que permite a alteração de arquivos e instalação de softwares maliciosos.

    Ela abre a porta de verdade? (EXPOSE 3000)
    - Não, o 'EXPOSE' apenas documenta que o app usa a porta 3000, não libera acesso externo.

    Qual a diferença entre RUN e CMD? (CMD ["node","src/server.js"])
    - 'CMD' é executado apenas na inicialização do container (docker run) e serve para iniciar a aplicação prinicipal enquanto o 'RUN' é executado na build (docker build) e pode instalar pacotes, criar pastas, compilar código e gravar tudo na imagem.

## Sobre o .dockerignore:
    - O .dockerignore diz ao Docker quais arquivos e pastas do computador devem ser ignorados e não enviados durante o processo de build, sem ele, o comando 'COPY' copia a pasta 'node_modules' local para dentro do container, o arquivo acelera o build por ignorar pastas gigantes e economizar tempo, protege dados sensíveis ao ignorar arquivos '.env', chaves SSH e credenciais, além de preservar o cache ao garantir que mudanças em arquivos irrelevantes não invalidem o cache da etapa 'COPY'.

## Como o pipeline me protege

    - O fluxo de Integração Contínua (CI) atua como uma barreira antes do merge na branch `main`, impedindo que código quebrado ou falhas de build sejam integrados ao projeto.

    ```mermaid
    flowchart LR
        BE["CI / backend"]
        FE["CI / frontend"]
        DK["CI / docker"]

        BE -- "needs" --> DK
        FE -- "needs" --> DK
    ```

    - CI / backend: Evita que alterações que quebrem regras de negócio ou rotas da API (como o teste da rota `GET /health` retornando status `200` quando o esperado era `401`) cheguem à `main`.
    - CI / frontend: Evita que erros de sintaxe ou falhas na compilação quebrem a interface da aplicação.
    - CI / docker (`needs`): Evita que uma imagem Docker defeituosa seja construída, pois o `needs` faz com que esse job só rode se o backend e o frontend passarem primeiro (caso contrário, ele é pulado).

    Exemplo de falha barrada pelo pipeline no log do `CI / backend`:

    ```text
    FAIL tests/api.test.js
    ● GET /health › responde ok

        expect(received).toBe(expected) // Object.is equality

        Expected: 401
        Received: 200
    ```

## Actions x GitLab:
    - o GitLab já faz o checkout sozinho (não tem actions/checkout); 
    - cada job começa num container novo e limpo; 
    - o vocabulário muda (stage, script); 
    - as credenciais do registro vêm de variáveis prontas, sem configurar secret.

## Cache no .gitlab-ci.yml
    - Adicionei cache do npm. No frontend, o npm ci passou de 4 s para 2 s, mas o job total foi de 22 s para 28 s, porque o custo de restaurar o cache compensa pouco com poucas dependências. Removi o cache porque adiciona complexidade desnecessária á um ganho pequeno.