FROM node:22-bookworm-slim

ENV NODE_ENV=production \
    PYTHONUTF8=1

WORKDIR /app

RUN apt-get update \
    && apt-get install -y --no-install-recommends python3 ca-certificates \
    && rm -rf /var/lib/apt/lists/*

COPY . .

EXPOSE 10000

CMD ["node", "server.js"]
