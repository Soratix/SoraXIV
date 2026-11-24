# L'Atelier de Soratix

Site de présentation de mes plugins **Dalamud** et widgets **Umbra** pour Final Fantasy XIV,
hébergé sur <https://atelier.soratix.fr>.

| Page | Contenu |
|------|---------|
| `index.html` | Accueil : choix Dalamud / Umbra |
| `dalamud.html` | Lit en direct mon repo Dalamud (`https://soratix.fr/ffxiv/repo.json`) : URL à copier, instructions, fiche de chaque plugin |
| `umbra.html` | Liste `umbra.json` : pour chaque widget, les deux champs à copier dans Umbra (propriétaire + dépôt) ou le bouton de téléchargement |

## Structure

```
public/                ← SEUL dossier à mettre en ligne (racine du sous-domaine)
  index.html, dalamud.html, umbra.html, assets/
  site.json            ← nom du site, URL du repo Dalamud, liens (à modifier à la main)
  umbra.json           ← généré par tools/Update-Umbra.ps1
umbra.sources.json     ← liste de mes dépôts de widgets Umbra
tools/Update-Umbra.ps1
Mettre-a-jour-Umbra.bat
```

## Dalamud

Rien à faire ici : la page lit le repo existant. Quand un plugin est ajouté ou mis à jour dans le
repo, le site l'affiche automatiquement.

`soratix.fr/ffxiv/repo.json` redirige vers GitHub sans en-tête CORS, et le navigateur refuse de
suivre cette redirection. Le site lit donc directement `dalamudRepoDataUrl` (le fichier sur
raw.githubusercontent.com), mais affiche toujours `dalamudRepoUrl` comme URL à copier.
Les deux se règlent dans `public/site.json`.

## Umbra : ajouter ou mettre à jour un widget

1. Publiez le widget sur GitHub dans un dépôt dont le nom commence par **`Umbra`**,
   avec une release contenant le `.dll`.
2. Double-cliquez sur **`Mettre-a-jour-Umbra.bat`**.
3. Commitez et déployez.

Le script :
- détecte tout seul les nouveaux dépôts `Umbra*` de Soratix et les ajoute à `umbra.sources.json` ;
- récupère pour chaque dépôt la description, la dernière release (version, date, notes, lien du `.dll`)
  et, dans le README, le titre, le nom du widget en jeu (`widget **« … »**`) et la liste des
  fonctionnalités (section `## Fonctionnalités`).

Pour forcer une valeur ou masquer un widget, ajoutez des champs dans `umbra.sources.json` :

```json
{ "repo": "UmbraTimedNodes", "name": "Nœuds temporaires", "widget": "Nœuds temporaires",
  "description": "…", "tags": ["récolte"], "hidden": false }
```

Les tags viennent par défaut des *topics* du dépôt GitHub.

## Aperçu local

```powershell
python -m http.server 8080 -d public
```

Puis ouvrez <http://localhost:8080>.

## Mise en ligne sur OVH

1. **Sous-domaine** : espace client OVH → Hébergements → *Multisite* → ajoutez
   `atelier.soratix.fr` avec le dossier racine `atelier/public`, et activez le SSL.
   Si la zone DNS de soratix.fr est chez OVH, l'enregistrement est créé automatiquement.
2. **Déploiement**, au choix :
   - **Git** : poussez ce dépôt sur GitHub, puis dans *Multisite* → `atelier.soratix.fr` →
     *Configurer Git*, liez-le au dossier `atelier`. Le webhook fourni par OVH redéploie à chaque `git push`.
   - **FTP/SFTP** : envoyez le contenu de `public/` dans `atelier/public`.
