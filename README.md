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
  .htaccess                ← HTTPS, redirection repo.json, en-têtes
  .ovhconfig               ← PHP 8.3 sur OVH
  api/umbra.php            ← liste automatique des widgets Umbra
  api/config.example.php   ← modèle pour le jeton GitHub (facultatif)
  api/cache/               ← cache généré sur le serveur (non versionné)
```

## Dalamud

URL du repo à donner aux joueurs : **`https://soraxiv.soratix.fr/repo.json`**

Cette adresse redirige (dans `public/.htaccess`) vers le `repo.json` publié sur GitHub
(`Soratix/ActionLangSwap`, branche `main`). Quand ce fichier change, Dalamud et le site
voient la mise à jour tout de suite.
L'ancienne URL `https://soratix.fr/ffxiv/repo.json` continue de fonctionner.

Pour changer la source du repo, modifiez la ligne `RewriteRule ^repo\.json$` dans
`public/.htaccess` **et** `dalamudRepoDataUrl` dans `public/site.json` : le site lit directement
le fichier GitHub, car les navigateurs gèrent mal une redirection vers un autre domaine.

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
coûte 1 requête plus 1 par widget, ce qui suffit en général. Pour être tranquille :

1. Sur GitHub, allez dans Settings → Developer settings → *Fine-grained tokens*, puis créez un jeton
   avec l'accès *Public repositories (read-only)* et aucune permission.
2. Sur le serveur uniquement, copiez `public/api/config.example.php` en `config.php` et collez-y le jeton.
   Ce fichier est exclu de git et bloqué depuis le web.

## Aperçu local

Il faut PHP 8 (installé via `winget install PHP.PHP.8.3`). Depuis le dossier du projet :

```powershell
php -d extension_dir="$(Split-Path (Get-Command php).Source)\ext" -d extension=curl -d extension=openssl -d "curl.cainfo=C:\Program Files\Git\mingw64\etc\ssl\certs\ca-bundle.crt" -S localhost:8080 -t public
```

Puis ouvrez <http://localhost:8080>. Les options `-d` remplacent un `php.ini` : elles activent
curl et donnent les certificats racines fournis par Git pour Windows. Le serveur local ignore le
`.htaccess`, donc la redirection `/repo.json` ne marche qu'en ligne.

## Mise en ligne sur OVH

1. **Sous-domaine** : espace client OVH → Hébergements → *Multisite* → ajoutez
   `soraxiv.soratix.fr` avec le dossier racine `soraxiv/public`, et activez le SSL.
2. **Déploiement**, au choix :
   - **Git** : poussez ce dépôt sur GitHub, puis dans *Multisite* → `soraxiv.soratix.fr` →
     *Configurer Git*, liez-le au dossier `soraxiv`. Le webhook fourni par OVH redéploie à chaque `git push`.
   - **FTP/SFTP** : envoyez le contenu de `public/` dans `soraxiv/public`.
3. Le dossier `public/api/cache/` doit être accessible en écriture par PHP (c'est le cas par défaut chez OVH).
4. Vérifiez <https://soraxiv.soratix.fr/api/umbra.php> : vous devez obtenir la liste en JSON.
