# The admin app (admin/server.ts) on its own. Build from the repository root:
#   docker build -f admin/Dockerfile -t splashscreen-admin .
# Needs DATABASE_URL (the multiplayer server's Postgres). Set ADMIN_USER / ADMIN_PASS to change the sign-in.
FROM oven/bun:1-slim
WORKDIR /app
ENV NODE_ENV=production
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile --production
# it reads the game's catalog (which pets and items exist) from src/config
COPY src/config ./src/config
COPY admin ./admin
EXPOSE 8790
CMD ["bun", "admin/server.ts"]
