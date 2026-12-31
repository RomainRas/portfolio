#!/bin/sh
# Prépare le déploiement automatique sur le VPS, une seule fois, en root :
#   sh /opt/portfolio/app/scripts/server/installer-ci.sh "ssh-ed25519 AAAA… github-portfolio"
# À relancer (sans clé) après une modification de deploy-github.sh ou de compose.prod.yaml.
set -eu
cd "$(dirname "$0")/../.."
CI=/opt/portfolio/ci
CLES=/root/.ssh/authorized_keys

install -d -m 700 "$CI"
install -m 700 scripts/server/deploy-github.sh "$CI/deploy-github.sh"
install -m 600 compose.prod.yaml "$CI/compose.prod.yaml"

[ $# -eq 0 ] && { echo "Scripts mis à jour dans $CI."; exit 0; }

# Une seule ligne, une clé publique et rien d'autre.
printf '%s' "$1" | grep -Eqx 'ssh-ed25519 [A-Za-z0-9+/=]+ github-portfolio' || { echo "Clé publique inattendue." >&2; exit 1; }
if grep -q ' github-portfolio$' "$CLES"; then echo "Une clé github-portfolio existe déjà." >&2; exit 1; fi
cp -p "$CLES" "$CLES.avant-github"
[ -z "$(tail -c1 "$CLES")" ] || echo >> "$CLES"
printf 'restrict,command="%s/deploy-github.sh" %s\n' "$CI" "$1" >> "$CLES"
echo "Clé installée, limitée à $CI/deploy-github.sh."
