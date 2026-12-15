# Splashscreen multiplayer server (server/index.ts): API only, the game is hosted separately (Netlify).
# Needs DATABASE_URL (Postgres). Render sets PORT; elsewhere it defaults to 8787.
# The server itself uses only Bun's built-ins (its Postgres client too). The admin page (admin/) reads the game's
# catalog (src/config), which needs three: delete those COPY lines and the install with the admin folder.
FROM oven/bun:1-slim
WORKDIR /app
ENV NODE_ENV=production
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile --production
COPY src/config ./src/config
COPY admin ./admin
COPY server ./server
EXPOSE 8787
CMD ["bun", "server/index.ts"]
