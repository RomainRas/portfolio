#!/bin/sh
# Déploiement sur le VPS, lancé depuis /opt/portfolio/app par scripts/deploy.sh (ou par GitHub Actions).
# Idempotent : construit l'image, démarre le conteneur et branche le site sur le proxy commun.
set -eu
cd "$(dirname "$0")/../.."

docker network inspect edge >/dev/null 2>&1 || docker network create edge >/dev/null

echo "1/3 Construction de l'image"
docker compose -f compose.prod.yaml build --pull

echo "2/3 Démarrage"
docker compose -f compose.prod.yaml up -d --wait --wait-timeout 120 --remove-orphans

echo "3/3 Branchement sur le proxy commun"
if ! cmp -s deploy/portfolio.caddy /opt/edge/sites/portfolio.caddy 2>/dev/null; then
  if [ -w /opt/edge/sites ]; then
    cp deploy/portfolio.caddy /opt/edge/sites/portfolio.caddy
    docker exec edge-caddy-1 caddy reload --config /etc/caddy/Caddyfile
  else
    echo "Le fichier du proxy a changé : à copier par root dans /opt/edge/sites/." >&2
  fi
fi

docker image prune -f >/dev/null
echo "Portfolio démarré : https://rascleromain.fr"
