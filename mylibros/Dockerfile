# Home Assistant add-on build for MyLibros.
# Multi-stage: build the TanStack Start app, then run the standalone Node server.
# Home Assistant passes BUILD_FROM, but we pin Node ourselves for a reproducible build.

FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
# Nitro's node-server listens on PORT (defaults to 3000, mapped to host 8099).
ENV PORT=3000
COPY --from=build /app/.output ./.output
EXPOSE 3000
CMD ["node", ".output/server/index.mjs"]
