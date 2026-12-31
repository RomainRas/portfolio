#!/usr/bin/env bash
# Déploiement de secours, à la main, depuis Git Bash : bash scripts/deploy.sh
# En temps normal, GitHub Actions publie à chaque envoi sur main (.github/workflows/deploy.yml).
# Seul le contenu commité part (git archive). Le dossier est remplacé en entier : aucun fichier obsolète ne reste.
set -euo pipefail
cd "$(dirname "$0")/.."

HOST="${DEPLOY_HOST:-root@2.25.7.241}"
KEY="${DEPLOY_KEY:-$HOME/.ssh/id_ed25519}"
URL="${DEPLOY_URL:-https://rascleromain.fr}"

if ! git diff --quiet HEAD; then
  echo "Attention : des modifications non commitées ne seront pas déployées." >&2
fi
echo "Déploiement de $(git log -1 --format='%h %s')"

git archive --format=tar HEAD | gzip | ssh -i "$KEY" -o BatchMode=yes "$HOST" "export VERSION=$(git rev-parse HEAD)"'
  set -e
  rm -rf /opt/portfolio/app.new && mkdir -p /opt/portfolio/app.new
  tar -xzf - -C /opt/portfolio/app.new
  rm -rf /opt/portfolio/app.old
  [ -d /opt/portfolio/app ] && mv /opt/portfolio/app /opt/portfolio/app.old
  mv /opt/portfolio/app.new /opt/portfolio/app
  sh /opt/portfolio/app/scripts/server/deploy.sh'

echo "Vérification…"
for _ in 1 2 3 4 5 6; do
  if curl -fsS -o /dev/null "$URL/"; then echo "En ligne : $URL"; exit 0; fi
  sleep 5
done
echo "Le site ne répond pas encore en HTTPS (DNS ou certificat en cours ?)." >&2
exit 1
