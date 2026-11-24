// Langue du site : celle du système (français si le navigateur est en français, anglais sinon),
// ou celle choisie avec le sélecteur FR / EN (mémorisée dans le navigateur).
window.I18n = (() => {
  'use strict';

  const STRINGS = {
    fr: {
      'meta.home': 'Plugins Dalamud et widgets Umbra pour Final Fantasy XIV, par Soratix.',
      'footer.disclaimer': 'Projet de fan non affilié à Square Enix.',
      'lang.switch': 'Switch to English',

      'home.eyebrow': 'Soratix présente',
      'home.tagline': 'Mes plugins Dalamud et widgets Umbra pour Final Fantasy XIV, faits main.',
      'home.dalamud.text': 'Ajoutez mon repo une seule fois dans Dalamud : tous mes plugins et leurs mises à jour arrivent automatiquement.',
      'home.umbra.text': "Des widgets pour la barre d'outils Umbra : deux champs à copier dans Umbra, ou le fichier à télécharger.",
      'home.plugins': (n) => `${n} plugin${n > 1 ? 's' : ''}`,
      'home.widgets': (n) => `${n} widget${n > 1 ? 's' : ''}`,
      'home.seePlugins': 'Voir les plugins',
      'home.seeWidgets': 'Voir les widgets',

      'dalamud.tagline': 'Un seul repo à ajouter : Dalamud installe et met à jour tous mes plugins.',
      'dalamud.addRepo': 'Ajouter le repo',
      'dalamud.step1': "En jeu, tapez <code>/xlsettings</code> et ouvrez l'onglet <strong>Expérimental</strong>.",
      'dalamud.step2': "Dans <strong>Custom Plugin Repositories</strong>, collez l'URL, cliquez sur <strong>+</strong>, vérifiez que la case est cochée puis <strong>Enregistrez</strong>.",
      'dalamud.step3': 'Ouvrez <code>/xlplugins</code> → <strong>Tous les plugins</strong> et installez ceux de la liste ci-dessous.',
      'dalamud.list': 'Plugins du repo',
      'dalamud.search': 'Rechercher un plugin',
      'dalamud.loading': 'Chargement du repo…',
      'dalamud.noMatch': 'Aucun plugin ne correspond à la recherche.',
      'dalamud.empty': 'Le repo ne contient aucun plugin pour le moment.',
      'dalamud.error': "Impossible de charger le repo pour le moment. L'URL ci-dessus reste valable dans Dalamud.",
      'dalamud.repoUrl': 'URL du repo',
      'dalamud.repoCopied': 'URL du repo copiée !',

      'umbra.tagline': "Des widgets pour la barre d'outils <a href=\"https://github.com/una-xiv/umbra\" target=\"_blank\" rel=\"noopener\">Umbra</a>, installables en deux champs.",
      'umbra.howTitle': 'Installer un widget',
      'umbra.step1': "Installez d'abord <strong>Umbra</strong> depuis <code>/xlplugins</code> si ce n'est pas déjà fait.",
      'umbra.step2': "En jeu, ouvrez les <strong>paramètres d'Umbra → Plugins</strong> et choisissez d'ajouter un dépôt GitHub.",
      'umbra.step3': 'Copiez le <strong>Propriétaire</strong> et le <strong>Dépôt</strong> du widget ci-dessous, puis installez. Umbra proposera ensuite les mises à jour tout seul.',
      'umbra.step4': "Passez la barre d'outils en mode édition et ajoutez le widget indiqué.",
      'umbra.list': 'Mes widgets',
      'umbra.search': 'Rechercher un widget',
      'umbra.loading': 'Chargement des widgets…',
      'umbra.noMatch': 'Aucun widget ne correspond à la recherche.',
      'umbra.empty': 'Aucun widget publié pour le moment.',
      'umbra.error': 'Impossible de charger la liste des widgets pour le moment.',
      'umbra.owner': 'Propriétaire',
      'umbra.repo': 'Dépôt',

      'common.search': 'Rechercher…',
      'common.details': 'Détails',
      'common.source': 'Code source',
      'common.download': 'Télécharger',
      'common.copy': 'Copier',
      'common.copied': 'Copié !',
      'common.fieldCopied': (label) => `${label} copié !`,
      'common.updated': (date) => `mis à jour le ${date}`,
      'common.loading': 'Chargement…',

      'detail.backDalamud': '← Plugins Dalamud',
      'detail.backUmbra': '← Widgets Umbra',
      'detail.kindDalamud': 'Plugin Dalamud',
      'detail.kindUmbra': 'Widget Umbra',
      'detail.version': 'Version',
      'detail.updated': 'Mise à jour',
      'detail.api': 'API Dalamud',
      'detail.author': 'Auteur',
      'detail.widget': 'Widget en jeu',
      'detail.install': 'Installer',
      'detail.installDalamud': 'Ajoutez le repo dans <code>/xlsettings</code> → Expérimental, puis installez le plugin depuis <code>/xlplugins</code>.',
      'detail.installUmbra': 'Dans Umbra → Paramètres → Plugins, ajoutez un dépôt GitHub avec :',
      'detail.addWidget': (w) => `Ajoutez ensuite le widget « ${w} » à la barre d'outils.`,
      'detail.features': 'Fonctionnalités',
      'detail.description': 'Description',
      'detail.changelog': 'Notes de version',
      'detail.downloads': 'Téléchargements',
      'detail.totalLabel': 'téléchargements au total',
      'detail.chartLabel': 'Total des téléchargements dans le temps',
      'detail.chartTip': (n, date) => `<strong>${n}</strong> au total<br><span>${date}</span>`,
      'detail.chartWait': 'Le total est relevé chaque jour : la courbe apparaîtra dès le deuxième jour de mesure.',
      'detail.seeData': 'Voir les données',
      'detail.date': 'Date',
      'detail.total': 'Total',
      'detail.statsError': 'Statistiques indisponibles pour le moment.',
      'detail.notFound': 'Ce plugin est introuvable.',
      'detail.loadError': 'Impossible de charger les informations pour le moment.',
    },

    en: {
      'meta.home': 'Dalamud plugins and Umbra widgets for Final Fantasy XIV, by Soratix.',
      'footer.disclaimer': 'Fan project, not affiliated with Square Enix.',
      'lang.switch': 'Passer en français',

      'home.eyebrow': 'Soratix presents',
      'home.tagline': 'My handmade Dalamud plugins and Umbra widgets for Final Fantasy XIV.',
      'home.dalamud.text': 'Add my repo to Dalamud once: all my plugins and their updates arrive automatically.',
      'home.umbra.text': 'Widgets for the Umbra toolbar: two fields to copy into Umbra, or the file to download.',
      'home.plugins': (n) => `${n} plugin${n === 1 ? '' : 's'}`,
      'home.widgets': (n) => `${n} widget${n === 1 ? '' : 's'}`,
      'home.seePlugins': 'See the plugins',
      'home.seeWidgets': 'See the widgets',

      'dalamud.tagline': 'One repo to add: Dalamud installs and updates all my plugins.',
      'dalamud.addRepo': 'Add the repo',
      'dalamud.step1': 'In game, type <code>/xlsettings</code> and open the <strong>Experimental</strong> tab.',
      'dalamud.step2': 'Under <strong>Custom Plugin Repositories</strong>, paste the URL, click <strong>+</strong>, make sure it is ticked, then <strong>Save</strong>.',
      'dalamud.step3': 'Open <code>/xlplugins</code> → <strong>All Plugins</strong> and install the ones listed below.',
      'dalamud.list': 'Plugins in the repo',
      'dalamud.search': 'Search for a plugin',
      'dalamud.loading': 'Loading the repo…',
      'dalamud.noMatch': 'No plugin matches your search.',
      'dalamud.empty': 'The repo has no plugins yet.',
      'dalamud.error': 'The repo could not be loaded right now. The URL above still works in Dalamud.',
      'dalamud.repoUrl': 'Repo URL',
      'dalamud.repoCopied': 'Repo URL copied!',

      'umbra.tagline': 'Widgets for the <a href="https://github.com/una-xiv/umbra" target="_blank" rel="noopener">Umbra</a> toolbar, installed with two fields.',
      'umbra.howTitle': 'Install a widget',
      'umbra.step1': 'First install <strong>Umbra</strong> from <code>/xlplugins</code> if you have not already.',
      'umbra.step2': 'In game, open <strong>Umbra settings → Plugins</strong> and choose to add a GitHub repository.',
      'umbra.step3': 'Copy the widget\'s <strong>Owner</strong> and <strong>Repository</strong> below, then install. Umbra will offer updates on its own.',
      'umbra.step4': 'Switch the toolbar to edit mode and add the widget shown.',
      'umbra.list': 'My widgets',
      'umbra.search': 'Search for a widget',
      'umbra.loading': 'Loading widgets…',
      'umbra.noMatch': 'No widget matches your search.',
      'umbra.empty': 'No widgets published yet.',
      'umbra.error': 'The widget list could not be loaded right now.',
      'umbra.owner': 'Owner',
      'umbra.repo': 'Repository',

      'common.search': 'Search…',
      'common.details': 'Details',
      'common.source': 'Source code',
      'common.download': 'Download',
      'common.copy': 'Copy',
      'common.copied': 'Copied!',
      'common.fieldCopied': (label) => `${label} copied!`,
      'common.updated': (date) => `updated ${date}`,
      'common.loading': 'Loading…',

      'detail.backDalamud': '← Dalamud plugins',
      'detail.backUmbra': '← Umbra widgets',
      'detail.kindDalamud': 'Dalamud plugin',
      'detail.kindUmbra': 'Umbra widget',
      'detail.version': 'Version',
      'detail.updated': 'Updated',
      'detail.api': 'Dalamud API',
      'detail.author': 'Author',
      'detail.widget': 'In-game widget',
      'detail.install': 'Install',
      'detail.installDalamud': 'Add the repo in <code>/xlsettings</code> → Experimental, then install the plugin from <code>/xlplugins</code>.',
      'detail.installUmbra': 'In Umbra → Settings → Plugins, add a GitHub repository with:',
      'detail.addWidget': (w) => `Then add the "${w}" widget to the toolbar.`,
      'detail.features': 'Features',
      'detail.description': 'Description',
      'detail.changelog': 'Release notes',
      'detail.downloads': 'Downloads',
      'detail.totalLabel': 'total downloads',
      'detail.chartLabel': 'Total downloads over time',
      'detail.chartTip': (n, date) => `<strong>${n}</strong> in total<br><span>${date}</span>`,
      'detail.chartWait': 'The total is recorded daily: the chart will appear from the second day of data.',
      'detail.seeData': 'Show the data',
      'detail.date': 'Date',
      'detail.total': 'Total',
      'detail.statsError': 'Statistics are unavailable right now.',
      'detail.notFound': 'This plugin could not be found.',
      'detail.loadError': 'The information could not be loaded right now.',
    },
  };

  const SUPPORTED = Object.keys(STRINGS);
  const KEY = 'soraxiv.lang';

  function detect() {
    try {
      const saved = localStorage.getItem(KEY);
      if (SUPPORTED.includes(saved)) return saved;
    } catch { /* stockage indisponible : on suit le système */ }
    const prefs = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || 'en'];
    for (const l of prefs) {
      const base = String(l).toLowerCase().split('-')[0];
      if (SUPPORTED.includes(base)) return base;
    }
    return 'en';
  }

  const lang = detect();
  const locale = lang === 'fr' ? 'fr-FR' : 'en-GB';
  document.documentElement.lang = lang;

  /** Texte traduit ; les entrées-fonctions reçoivent les arguments supplémentaires. */
  function t(key, ...args) {
    const v = STRINGS[lang][key] ?? STRINGS.fr[key] ?? key;
    return typeof v === 'function' ? v(...args) : v;
  }

  /**
   * Traduit le HTML statique :
   *   data-i18n="clé"            → texte
   *   data-i18n-html="clé"       → HTML (uniquement nos propres textes, jamais de données externes)
   *   data-i18n-attr="attr:clé;…" → attributs (placeholder, aria-label, content…)
   */
  function apply(root = document) {
    root.querySelectorAll('[data-i18n]').forEach((n) => { n.textContent = t(n.dataset.i18n); });
    root.querySelectorAll('[data-i18n-html]').forEach((n) => { n.innerHTML = t(n.dataset.i18nHtml); });
    root.querySelectorAll('[data-i18n-attr]').forEach((n) => {
      n.dataset.i18nAttr.split(';').forEach((pair) => {
        const [attr, key] = pair.split(':').map((s) => s.trim());
        if (attr && key) n.setAttribute(attr, t(key));
      });
    });
  }

  function setLang(next) {
    try { localStorage.setItem(KEY, next); } catch { /* choix non mémorisé */ }
    location.reload();
  }

  /** Bouton FR / EN ajouté à la barre de navigation. */
  function addSwitch() {
    const links = document.querySelector('.nav-links');
    if (!links) return;
    const other = lang === 'fr' ? 'en' : 'fr';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'lang-switch';
    btn.textContent = other.toUpperCase();
    btn.title = t('lang.switch');
    btn.setAttribute('aria-label', t('lang.switch'));
    btn.lang = other;
    btn.addEventListener('click', () => setLang(other));
    links.append(btn);
  }

  apply();
  addSwitch();

  return { lang, locale, t, apply };
})();
