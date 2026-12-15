# --- Build Stage ---
FROM node:20-slim AS builder
WORKDIR /app

# Instala Python, make e C++ apenas no estágio de build
RUN apt-get update && apt-get install -y python3 make g++ && rm -rf /var/lib/apt/lists/*

COPY package*.json ./
RUN npm install

COPY . .
RUN npm run build

# Remove as dependências de desenvolvimento para deixar a pasta pronta para produção
RUN npm prune --omit=dev

# --- Production Stage ---
FROM node:20-slim
WORKDIR /app

# Install security updates
RUN apt-get update && apt-get upgrade -y && rm -rf /var/lib/apt/lists/*

# Non-root user
RUN groupadd -r platform && useradd -r -g platform guiadeqi

# Cria diretórios para persistência do SQLite (/data) e uploads temporários (/app/temp_uploads) com permissões
RUN mkdir -p /data /app/temp_uploads && chown -R guiadeqi:platform /data /app

# Copia apenas o necessário do builder já com as permissões do usuário
COPY --from=builder --chown=guiadeqi:platform /app/package*.json ./
COPY --from=builder --chown=guiadeqi:platform /app/node_modules ./node_modules
COPY --from=builder --chown=guiadeqi:platform /app/dist ./dist
COPY --from=builder --chown=guiadeqi:platform /app/docs ./docs
COPY --from=builder --chown=guiadeqi:platform /app/.env.example ./

USER guiadeqi

# App run config
ENV NODE_ENV=production
EXPOSE 3000

CMD ["npm", "start"]
