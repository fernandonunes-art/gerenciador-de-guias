# --- Build Stage ---
FROM node:20-slim AS builder
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
RUN npm run build

# --- Production Stage ---
FROM node:20-slim
WORKDIR /app

# Install security updates
RUN apt-get update && apt-get upgrade -y && rm -rf /var/lib/apt/lists/*

# Non-root user
RUN groupadd -r platform && useradd -r -g platform guiadeqi

# Cria diretório para persistência do SQLite (/data) e concede permissões ao usuário guiadeqi
RUN mkdir -p /data && chown -R guiadeqi:platform /data

USER guiadeqi

COPY --from=builder /app/package*.json ./
RUN npm install --omit=dev

COPY --from=builder /app/dist ./dist
COPY --from=builder /app/.env.example ./

# App run config
ENV NODE_ENV=production
EXPOSE 3000

CMD ["npm", "start"]
