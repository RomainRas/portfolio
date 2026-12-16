# Image de production : le site est compilé par Vite, puis servi par un petit Caddy (HTTP sur le port 8080).
# Le HTTPS est assuré par le proxy commun du serveur (/opt/edge), qui joint ce conteneur par le réseau « edge ».
FROM node:22-bookworm-slim AS build
WORKDIR /src
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build

FROM caddy:2.10-alpine
COPY docker/Caddyfile /etc/caddy/Caddyfile
COPY --from=build /src/dist /srv
EXPOSE 8080
