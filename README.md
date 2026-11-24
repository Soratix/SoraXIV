# SoraXIV

Site de mes plugins **Dalamud** et widgets **Umbra** pour Final Fantasy XIV,
hébergé sur <https://soraxiv.soratix.fr>.

| Page | Contenu |
|------|---------|
| `index.html` | Accueil : choix Dalamud / Umbra |
| `dalamud.html` | Repo Dalamud : URL à copier, instructions, fiche de chaque plugin (lue en direct) |
| `umbra.html` | Widgets Umbra : les deux champs à copier dans Umbra (propriétaire + dépôt) ou le bouton de téléchargement |

**Rien n'est à mettre à jour à la main** : les deux pages se remplissent toutes seules depuis GitHub.

## Structure

```
public/                    ← SEUL dossier à mettre en ligne (racine du sous-domaine)
  index.html, dalamud.html, umbra.html, assets/
  site.json                ← nom du site, URL du repo Dalamud, liens
  .htaccess                ← HTTPS, /repo.json → api/dalamud.php, en-têtes
  .ovhconfig               ← PHP 8.3 sur OVH
  api/dalamud.php          ← repo Dalamud combiné, généré automatiquement
  api/umbra.php            ← liste automatique des widgets Umbra
  api/lib.php              ← code commun (GitHub, cache)
  api/config.example.php   ← modèle pour le jeton GitHub (facultatif)
  api/cache/               ← cache généré sur le serveur (non versionné)
dev-router.php             ← reproduit le .htaccess pour le serveur PHP local
```

## Dalamud : repo combiné, 100 % automatique

URL du repo à donner aux joueurs : **`https://soraxiv.soratix.fr/repo.json`**

Ce fichier est **généré par le serveur** (`api/dalamud.php`) : il réunit les plugins de **tous les
dépôts publics de Soratix** (hors `Umbra*`, forks, archivés et topic `soraxiv-hidden`).
Un dépôt est reconnu comme plugin Dalamud ainsi :

1. **Sa dernière release contient `latest.zip`** (le zip produit par DalamudPackager). Le manifest
   du plugin (`<InternalName>.json`) est lu dans le zip : nom, version, description, punchline, tags,
   niveau d'API… sont toujours ceux de la release publiée. Les liens de téléchargement pointent sur
   cette release, la date est celle de sa publication, et ses notes servent de changelog si le
   manifest n'en a pas.
2. **Sinon**, si le dépôt a un `repo.json` à sa racine, ses entrées sont reprises telles quelles.

**Publier un nouveau plugin** : créez le dépôt sur GitHub et publiez une release avec `latest.zip`.
Il apparaît dans le repo au plus tard 15 minutes après, sans rien modifier ailleurs.
Pour forcer la mise à jour : <https://soraxiv.soratix.fr/repo.json?refresh=1>.

Le manifest de chaque release est mis en cache : le zip n'est téléchargé qu'une fois par version.

### Ancienne URL

Pour que `https://soratix.fr/ffxiv/repo.json` suive aussi le repo combiné, faites-la rediriger vers
`https://soraxiv.soratix.fr/repo.json`. Aujourd'hui, elle redirige vers le `repo.json` du dépôt
ActionLangSwap. Cette redirection n'est pas dans le dépôt SoratixFr : elle est configurée
directement sur le serveur (dans `ffxiv/.htaccess` par exemple) :

```apache
RewriteEngine On
RewriteRule ^repo\.json$ https://soraxiv.soratix.fr/repo.json [R=301,L]
```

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

### Jeton GitHub (conseillé)

Sans jeton, GitHub limite à 60 requêtes par heure et par adresse IP. Sur un hébergement mutualisé,
cette adresse est partagée avec d'autres sites. Avec le cache de 15 minutes, chaque mise à jour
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

## Mise en ligne sur OVH

1. **Sous-domaine** : espace client OVH → Hébergements → *Multisite* → ajoutez
   `soraxiv.soratix.fr` avec le dossier racine `soraxiv/public`, et activez le SSL.
2. **Déploiement**, au choix :
   - **Git** : poussez ce dépôt sur GitHub, puis dans *Multisite* → `soraxiv.soratix.fr` →
     *Configurer Git*, liez-le au dossier `soraxiv`. Le webhook fourni par OVH redéploie à chaque `git push`.
   - **FTP/SFTP** : envoyez le contenu de `public/` dans `soraxiv/public`.
3. Le dossier `public/api/cache/` doit être accessible en écriture par PHP (c'est le cas par défaut chez OVH).
4. Vérifiez <https://soraxiv.soratix.fr/repo.json> et <https://soraxiv.soratix.fr/api/umbra.php> :
   vous devez obtenir les listes en JSON.
