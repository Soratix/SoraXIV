#!/usr/bin/env bash
# Mise en ligne de SoraXIV sur le VPS, depuis le PC (Git Bash) : ./deploy.sh
#
# Envoie le contenu de public/ dans /srv/www/soraxiv.soratix.fr par SSH (alias « vps »).
# Ne touche jamais à api/config.php (jeton GitHub) ni à api/cache/ (cache et historique des
# téléchargements), qui vivent uniquement sur le serveur.
# Les fichiers supprimés du dépôt ne sont pas supprimés du serveur : le faire à la main si besoin.
# Les fichiers sont remis au groupe www-data (lecture par PHP et Caddy) : l'utilisateur soratix doit
# être membre de ce groupe (vps-infra/README.md).
set -euo pipefail
cd "$(dirname "$0")"

DEST=/srv/www/soraxiv.soratix.fr

tar -C public \
  --exclude=./api/config.php \
  --exclude=./api/cache \
  --exclude='.htaccess' \
  --exclude=./.ovhconfig \
  -cf - . |
  ssh vps "tar -C $DEST --no-same-owner --no-same-permissions --no-overwrite-dir -xf - &&
    find $DEST -path $DEST/api/cache -prune -o -exec chgrp www-data {} + &&
    find $DEST -path $DEST/api/cache -prune -o -type f -exec chmod 640 {} + -o -type d -exec chmod 2750 {} +"

echo "En ligne : https://soraxiv.soratix.fr (vérifier aussi /repo.json et /api/umbra.php)"
