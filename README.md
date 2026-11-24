# Aetheryte

Repo de plugins **Dalamud** et **Umbra** pour Final Fantasy XIV, hébergé sur
<https://aetheryte.soratix.fr>.

- Le site liste les plugins et donne l'URL du repo à coller dans Dalamud.
- `public/repo.json` est le repo Dalamud (format *pluginmaster*).
- `public/umbra.json` liste les plugins Umbra (téléchargement direct).

## Structure

```
public/                 ← SEUL dossier à mettre en ligne (racine du sous-domaine)
  index.html, assets/   ← le site
  repo.json             ← généré : repo Dalamud
  umbra.json            ← généré : plugins Umbra
  site.json             ← généré : copie de site.config.json pour le site
  plugins/<InternalName>/latest.zip (+ testing/latest.zip, icon.png)
  umbra/<Id>/<fichier>  (+ icon.png)
data/                   ← métadonnées sources (versionnées, non publiées)
inbox/                  ← déposez ici les plugins à ajouter
tools/                  ← scripts PowerShell
site.config.json        ← nom du site, URL publique, liens
```

## Ajouter ou mettre à jour un plugin

### Méthode facile (inbox)

1. Déposez les fichiers :
   - **Dalamud** : le `latest.zip` produit par DalamudPackager dans `inbox/dalamud/`
     (ou `inbox/dalamud-testing/` pour une version de test). Le nom du zip n'a pas d'importance :
     le script lit le manifest `<InternalName>.json` contenu dedans.
   - **Umbra** : le `.zip` ou `.dll` dans `inbox/umbra/`, avec si possible un fichier
     **de même nom** en `.json` pour les infos :
     ```json
     { "Name": "Mon Widget", "Author": "Soratix", "Description": "…", "Version": "1.0.0",
       "RepoUrl": "https://github.com/…", "Tags": ["widget"] }
     ```
     Un `.png` de même nom sert d'icône.
   - Optionnel : un fichier `<nom>.changelog.txt` à côté sert de notes de version.
2. Double-cliquez sur **`Ajouter-Plugins.bat`**.
3. Versionnez et déployez (voir plus bas).

Une mise à jour se fait de la même façon : on redépose le nouveau zip.

### En ligne de commande

```powershell
.\tools\Add-Plugin.ps1 C:\chemin\latest.zip -Changelog "Correction du crash"
```

```powershell
.\tools\Add-Plugin.ps1 C:\chemin\latest.zip -Testing
```

```powershell
.\tools\Add-Plugin.ps1 .\MonWidget.dll -Type umbra -Name "Mon Widget" -Author Soratix -Version 1.0.0
```

### Retirer un plugin

```powershell
.\tools\Remove-Plugin.ps1 MonPlugin
```

```powershell
.\tools\Remove-Plugin.ps1 MonPlugin -TestingOnly
```

```powershell
.\tools\Remove-Plugin.ps1 MonWidget -Type umbra
```

Après avoir modifié `site.config.json` à la main, relancez `.\tools\Build-Repo.ps1`.

## Aperçu local

```powershell
python -m http.server 8080 -d public
```

Puis ouvrez <http://localhost:8080>.

## Mise en ligne sur OVH

1. **Sous-domaine** : dans l'espace client OVH → Hébergements → *Multisite*, ajoutez
   `aetheryte.soratix.fr` avec comme dossier racine `aetheryte/public`
   (et activez le SSL Let's Encrypt).
2. **Déploiement**, au choix :
   - **Git (recommandé)** : poussez ce dépôt sur GitHub/GitLab, puis dans *Multisite*
     → `aetheryte.soratix.fr` → *Configurer Git*, liez le dépôt dans le dossier `aetheryte`.
     OVH fournit une URL de webhook pour redéployer automatiquement à chaque `git push`.
   - **FTP/SFTP** : envoyez le contenu de `public/` dans `aetheryte/public` (FileZilla, WinSCP…).
3. Dans Dalamud : `/xlsettings` → Expérimental → Custom Plugin Repositories →
   `https://aetheryte.soratix.fr/repo.json`.

Le `.htaccess` force le HTTPS, définit les bons types MIME, autorise le CORS et
désactive le cache long sur `repo.json` et les zips pour que les mises à jour arrivent vite.
