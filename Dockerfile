# Both build stages run on the build machine. That works for x86 and ARM64 because the only native
# package, better-sqlite3, ships its binaries for every platform.
FROM --platform=$BUILDPLATFORM node:26.15.1-slim AS build
WORKDIR /app
COPY package.json package-lock.json .npmrc ./
RUN npm ci --ignore-scripts
COPY . .
RUN npm run build

FROM --platform=$BUILDPLATFORM node:26.15.1-slim AS dependencies
WORKDIR /app
COPY package.json package-lock.json .npmrc ./
# i18next names TypeScript as an optional peer, so npm installs it. Nothing here needs it.
RUN npm ci --omit=dev --ignore-scripts && rm -rf node_modules/typescript node_modules/@typescript

FROM node:26.15.1-slim
WORKDIR /app
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000 DATABASE_PATH=/data/todo.db BACKUP_DIR=/backups
COPY --chown=node:node docker/data /data
COPY --chown=node:node docker/data /backups
COPY package.json LICENSE ./
COPY --from=dependencies /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY drizzle ./drizzle
COPY src/server ./src/server
COPY src/shared ./src/shared
USER node
VOLUME /data /backups
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --start-interval=1s \
  CMD ["node", "-e", "fetch('http://127.0.0.1:3000/api/health').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
CMD ["node", "src/server/main.ts"]
