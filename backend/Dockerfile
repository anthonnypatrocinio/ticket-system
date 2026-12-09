FROM node:22-alpine

WORKDIR /app

# Copia só os arquivos de dependências primeiro: se o código mudar mas as
# dependências não, o Docker reaproveita essa camada e o build fica rápido.
COPY package*.json ./
RUN npm ci --omit=dev

COPY src ./src

# Roda como usuário comum, não como root.
USER node

EXPOSE 3000
CMD ["node", "src/server.js"]
