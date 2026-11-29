# SaDina for online hosting (Railway, Render, Fly.io or any Docker host).
# Data lives on a persistent volume mounted at /var/sadina (see DEPLOY-RAILWAY.md). Without a volume, every redeploy starts empty.
FROM node:22-bookworm-slim

# Python 3 with openpyxl and pillow, for the Excel export and the company logo in Excel files
RUN apt-get update \
 && apt-get install -y --no-install-recommends python3 python3-openpyxl python3-pil ca-certificates tzdata \
 && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY . .

ENV NODE_ENV=production \
    DATA_DIR=/var/sadina/data \
    BACKUP_DIR=/var/sadina/backups \
    TRUST_PROXY=1 \
    PORT=3000
EXPOSE 3000
CMD ["node", "server.js"]
