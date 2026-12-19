# SoraXIV

Site de mes plugins **Dalamud** et widgets **Umbra** pour Final Fantasy XIV,
hébergé sur <https://soraxiv.soratix.fr>.

| Page | Contenu |
|------|---------|
| `index.html` | Accueil : choix Dalamud / Umbra |
| `dalamud.html` | Repo Dalamud : URL à copier, instructions, une carte courte par plugin |
| `umbra.html` | Widgets Umbra : une carte courte par widget avec les deux champs à copier dans Umbra |
| `plugin.html?type=dalamud\|umbra&id=…` | Détails d'un plugin : description, fonctionnalités, notes de version, installation, courbe des téléchargements |

**Rien n'est à mettre à jour à la main** : les deux pages se remplissent toutes seules depuis GitHub.

## Structure

```
public/                    ← SEUL dossier à mettre en ligne (racine du sous-domaine)
  index.html, dalamud.html, umbra.html, plugin.html, assets/
  site.json                ← nom du site, URL du repo Dalamud, liens
  favicon.ico, favicon.svg, apple-touch-icon.png, site.webmanifest, assets/icon*.{svg,png}  ← icônes du site
  .htaccess, .ovhconfig    ← règles de l'ancien hébergement OVH (non utilisés sur le VPS)
  api/dalamud.php          ← repo Dalamud combiné, généré automatiquement
  api/umbra.php            ← liste automatique des widgets Umbra
  api/stats.php            ← statistiques de téléchargement (?type=dalamud|umbra&id=…)
  api/build_*.php          ← construction des listes Dalamud et Umbra
  api/lib.php              ← code commun (GitHub, cache, statistiques)
  api/config.example.php   ← modèle pour le jeton GitHub (facultatif)
  api/cache/               ← cache généré sur le serveur (non versionné)
dev-router.php             ← reproduit le .htaccess pour le serveur PHP local
tools/make-icons.py        ← génère favicon.ico et les PNG à partir du dessin de l'icône
```

### Icône

Le dessin de référence est `public/assets/icon.svg` : le cristal SoraXIV sur un carré bleu nuit
bordé d'or (repère 64 × 64). Le même dessin est reproduit dans `tools/make-icons.py`, qui produit
`favicon.ico` (16, 32 et 48 px), `apple-touch-icon.png` (180 px, iPhone/iPad) et
`assets/icon-192.png` / `assets/icon-512.png` (Android, via `site.webmanifest`).
Après une modification du dessin (dans les deux fichiers) : `python tools/make-icons.py`
(nécessite Pillow), puis recopiez `public/assets/icon.svg` en `public/favicon.svg`.
`assets/favicon.svg`, le cristal seul, reste le logo de la barre de navigation.

Les icônes à la racine (`/apple-touch-icon.png`, `/favicon.svg`, `/favicon.ico`) sont celles que
lisent les sites qui affichent l'icône de SoraXIV, comme les cartes de soratix.fr.

## Dalamud : repo combiné, 100 % automatique

URL du repo à donner aux joueurs : **`https://soraxiv.soratix.fr/repo.json`**

Ce fichier est **généré par le serveur** (`api/dalamud.php`) : il réunit les plugins de **tous les
dépôts publics de Soratix nommés `dalamud-<plugin>`** (ex. `dalamud-ActionLangSwap`), hors forks,
archivés et topic `soraxiv-hidden`. Pour chacun :

1. **Sa dernière release contient `latest.zip`** (le zip produit par DalamudPackager). Le manifest
   du plugin (`<InternalName>.json`) est lu dans le zip : nom, version, description, punchline, tags,
   niveau d'API… sont toujours ceux de la release publiée. Les liens de téléchargement pointent sur
   cette release, la date est celle de sa publication, et ses notes servent de changelog si le
   manifest n'en a pas.
2. **Sinon**, si le dépôt a un `repo.json` à sa racine, ses entrées sont reprises telles quelles.

Le lien « Code source » utilise toujours l'adresse actuelle du dépôt, même si le manifest en garde
une ancienne.

**Publier un nouveau plugin** : créez le dépôt `dalamud-<plugin>` sur GitHub et publiez une release
avec `latest.zip`.
Il apparaît dans le repo au plus tard 15 minutes après, sans rien modifier ailleurs.
Pour forcer la mise à jour : <https://soraxiv.soratix.fr/repo.json?refresh=1>.

Le manifest de chaque release est mis en cache : le zip n'est téléchargé qu'une fois par version.

## Umbra : 100 % automatique

`api/umbra.php` interroge GitHub et liste **tous les dépôts publics de Soratix dont le nom commence
par `Umbra`** (hors forks et dépôts archivés). Pour chacun, il récupère :

- la description du dépôt et ses *topics*, qui servent de tags ;
- la dernière release : version, date, notes, lien du `.dll` ;
- dans le README : le titre (sans « Umbra – »), le nom du widget en jeu (`widget **« … »**`)
  et les puces de la section `## Fonctionnalités`.

Le résultat est mis en cache 15 minutes. Si GitHub ne répond pas, le dernier cache est servi.

**Publier un nouveau widget** : créez le dépôt `Umbra…` sur GitHub avec une release contenant le
`.dll`. Il apparaît sur le site au plus tard 15 minutes après ; pour forcer la mise à jour, ouvrez
`https://soraxiv.soratix.fr/api/umbra.php?refresh=1`.

**Masquer un dépôt** : ajoutez-lui le topic GitHub `soraxiv-hidden`.

### Version anglaise d'un widget

Le site est bilingue (FR/EN, selon la langue du visiteur). Pour qu'un widget s'affiche en anglais,
ajoutez un **`README.en.md`** à son dépôt, construit comme le README français :

- `# Umbra – <Nom anglais>` : le titre devient le nom du widget en anglais ;
- le **premier paragraphe** sous le titre devient la description courte (la ligne de liens
  `[Français](README.md) · **English**` et les encadrés `> …` sont ignorés) ;
- les puces de la section `## Features` deviennent les fonctionnalités.

Sans `README.en.md`, le widget reste en français sur la version anglaise du site.
Le nom du widget en jeu (`« … »`) est toujours lu dans le README français.

## Statistiques de téléchargement

GitHub ne fournit qu'un compteur total par fichier de release, sans historique. À chaque
reconstruction du cache (au plus toutes les 15 minutes, dès qu'un joueur ou un visiteur charge
une liste), le serveur additionne les téléchargements de toutes les releases d'un plugin
(`latest.zip` pour Dalamud, `.dll` pour Umbra) et note ce total du jour dans
`api/cache/history-<dépôt>.json`. La page de détails trace cette courbe : elle apparaît dès le
deuxième jour de mesure.

Ne supprimez pas les fichiers `history-*.json` du serveur : ils contiennent tout l'historique.

### Jeton GitHub (conseillé)

Sans jeton, GitHub limite à 60 requêtes par heure et par adresse IP (celle du VPS, partagée avec
les autres sites qui y tournent). Avec le cache de 15 minutes, chaque mise à jour
coûte environ 1 requête par dépôt (Umbra et Dalamud confondus), ce qui suffit en général.
Pour être tranquille :

1. Sur GitHub, allez dans Settings → Developer settings → *Fine-grained tokens*, puis créez un jeton
   avec l'accès *Public repositories (read-only)* et aucune permission.
2. Sur le serveur uniquement, copiez `public/api/config.example.php` en `config.php` et collez-y le jeton.
   Ce fichier est exclu de git et bloqué depuis le web.

## Aperçu local

Il faut PHP 8 (installé via `winget install PHP.PHP.8.3`). Depuis le dossier du projet :

```powershell
php -d extension_dir="$(Split-Path (Get-Command php).Source)\ext" -d extension=curl -d extension=openssl -d extension=zip -d "curl.cainfo=C:\Program Files\Git\mingw64\etc\ssl\certs\ca-bundle.crt" -S localhost:8080 -t public dev-router.php
```

Puis ouvrez <http://localhost:8080>. Les options `-d` remplacent un `php.ini` : elles activent
curl et zip, et donnent les certificats racines fournis par Git pour Windows. Le serveur local
ignore le `.htaccess` ; `dev-router.php` reproduit la réécriture de `/repo.json`.

## Mise en ligne (VPS)

Le site est servi par le Caddy frontal du VPS (dépôt `Sites/vps-infra`), avec PHP 8.4 (PHP-FPM),
depuis `/srv/www/soraxiv.soratix.fr`. Les règles de l'ancien `.htaccess` (réécriture de
`/repo.json`, fichiers internes de `api/` interdits, en-têtes) sont reprises dans le Caddyfile.

1. **Déploiement automatique** : un push sur `main` (dépôt GitHub `Soratix/SoraXIV`) envoie `public/`
   sur le VPS (`.github/workflows/deploy.yml`, rsync sur SSH avec une clé limitée au dossier du
   site). Lancement manuel possible dans l'onglet **Actions**. En secours, depuis le PC :
   `bash deploy.sh` (Git Bash). Ni l'un ni l'autre ne touche à `api/config.php` ni à `api/cache/`.
2. **Une seule fois** : déposer le jeton et, lors de la migration depuis OVH, l'historique des
   téléchargements (dossier `soraxiv/public/api/cache/` récupéré par FTP) :

   ```bash
   scp public/api/config.php vps:/srv/www/soraxiv.soratix.fr/api/
   scp chemin/vers/cache/history-*.json vps:/tmp/
   ssh vps   # puis, sur le VPS :
   sudo install -o www-data -g www-data -m 640 /tmp/history-*.json /srv/www/soraxiv.soratix.fr/api/cache/
   chmod 640 /srv/www/soraxiv.soratix.fr/api/config.php
   ```

3. Vérifiez <https://soraxiv.soratix.fr/repo.json> et <https://soraxiv.soratix.fr/api/umbra.php> :
   vous devez obtenir les listes en JSON.

### Déploiement automatique : mise en place (une fois)

1. Créer le dépôt `SoraXIV` sur GitHub (vide, sans README), puis depuis le PC :
   `git remote add origin git@github.com:Soratix/SoraXIV.git` et `git push -u origin main`.
2. Clé SSH dédiée (Git Bash) :
   `ssh-keygen -t ed25519 -N "" -C "github-actions soraxiv" -f ~/.ssh/soraxiv-deploy`.
3. L'autoriser sur le VPS, limitée au dossier du site par `rrsync` (le `sed` garantit qu'elle
   arrive sur sa propre ligne) :

   ```bash
   echo "command=\"/usr/bin/rrsync /srv/www/soraxiv.soratix.fr\",restrict $(cat ~/.ssh/soraxiv-deploy.pub)" |
     ssh vps 'sed -i -e "\$a\\" ~/.ssh/authorized_keys && cat >> ~/.ssh/authorized_keys'
   ```

4. Secrets du dépôt (Settings → Secrets and variables → Actions) : `VPS_HOST`
   (`155.94.134.253`), `VPS_USER` (`soratix`), `VPS_KNOWN_HOSTS`
   (`ssh-keygen -F 155.94.134.253 | grep -v '^#'`) et `VPS_SSH_KEY` (contenu de
   `~/.ssh/soraxiv-deploy`).
