#!/bin/sh
# Déploiement demandé par GitHub Actions. Installé dans /opt/portfolio/ci/ par scripts/server/installer-ci.sh.
# C'est la SEULE commande que la clé de GitHub peut lancer (voir authorized_keys) : tout ce qu'elle envoie est ignoré.
# Le serveur récupère lui-même la branche main du dépôt public. Rien de ce dépôt n'est exécuté par root :
# le site est construit dans Docker, avec le compose installé ici. Un changement de compose, du proxy ou de ce
# script demande donc un passage à la main.
set -eu

DEPOT="${DEPOT:-https://github.com/RomainRas/portfolio.git}"
BASE="${BASE:-/opt/portfolio/ci}"
IMAGE=portfolio-web

exec 9>"$BASE/verrou"
flock -w 600 9

rm -rf "$BASE/source"
git -c core.symlinks=false clone -q --depth 1 --branch main "$DEPOT" "$BASE/source"
VERSION=$(git -C "$BASE/source" rev-parse HEAD)
export VERSION

compose() {
  docker compose --env-file /dev/null -f "$BASE/compose.prod.yaml" --project-directory "$BASE/source" "$@"
}

docker image inspect "$IMAGE:prod" >/dev/null 2>&1 && docker tag "$IMAGE:prod" "$IMAGE:precedente"

echo "Construction de $VERSION"
compose build --pull --quiet

echo "Démarrage"
if ! compose up -d --no-build --wait --wait-timeout 120; then
  echo "La nouvelle version ne démarre pas : retour à la précédente." >&2
  docker tag "$IMAGE:precedente" "$IMAGE:prod"
  compose up -d --no-build --wait --wait-timeout 120
  exit 1
fi

docker image prune -f >/dev/null
echo "version=$VERSION"
