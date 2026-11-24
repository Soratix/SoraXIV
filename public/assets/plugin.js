(async () => {
  'use strict';
  const {
    $, el, loadJson, safeUrl, formatDate, formatNumber, copyInput, copyField, icon, site, cleanUmbraDescription,
  } = SoraXIV;

  const params = new URLSearchParams(location.search);
  const type = params.get('type') === 'umbra' ? 'umbra' : 'dalamud';
  const id = params.get('id') || '';
  const main = $('#detail');

  if (type === 'umbra') document.body.classList.add('theme-umbra');
  document.querySelector(`[data-nav="${type}"]`)?.setAttribute('aria-current', 'page');

  const fail = (msg) => main.replaceChildren(
    el('p', { class: 'empty' }, msg, el('br'),
      el('a', { href: `${type}.html` }, type === 'umbra' ? '← Retour aux widgets Umbra' : '← Retour aux plugins Dalamud')),
  );

  // ---------- Données ----------
  const s = await site;
  let p;
  try {
    if (type === 'dalamud') {
      const repo = await loadJson('repo.json');
      const d = repo.find((x) => x.InternalName === id);
      if (d) {
        p = {
          name: d.Name || d.InternalName,
          short: d.Punchline,
          description: d.Description,
          features: [],
          version: d.IsTestingExclusive ? d.TestingAssemblyVersion : d.AssemblyVersion,
          updated: d.LastUpdate,
          author: d.Author,
          api: d.DalamudApiLevel,
          tags: d.Tags || [],
          icon: d.IconUrl,
          repoUrl: d.RepoUrl,
          changelog: d.Changelog,
        };
      }
    } else {
      const list = await loadJson(s.umbraApiUrl || 'api/umbra.php');
      const d = list.find((x) => x.Repo === id);
      if (d) {
        p = {
          name: d.Name || d.Repo,
          short: cleanUmbraDescription(d.Description),
          description: null,
          features: d.Features || [],
          version: d.Version,
          updated: d.LastUpdate,
          widget: d.Widget,
          tags: d.Tags || [],
          icon: d.IconUrl,
          repoUrl: d.RepoUrl,
          changelog: d.Changelog,
          owner: d.Owner,
          repo: d.Repo,
          download: d.DownloadUrl,
          downloadName: d.DownloadName,
        };
      }
    }
  } catch {
    return fail('Impossible de charger les informations pour le moment.');
  }
  if (!p) return fail('Ce plugin est introuvable.');

  document.title = `${p.name} · ${s.siteName || 'SoraXIV'}`;

  // ---------- En-tête ----------
  const date = formatDate(p.updated);
  const facts = [
    p.version && ['Version', p.version],
    date && ['Mise à jour', date],
    p.api && ['API Dalamud', String(p.api)],
    p.author && ['Auteur', p.author],
    p.widget && ['Widget en jeu', `« ${p.widget} »`],
  ].filter(Boolean);

  const install = type === 'dalamud'
    ? el('section', { class: 'panel' },
        el('h2', {}, 'Installer'),
        el('p', { class: 'hint' }, 'Ajoutez le repo dans ', el('code', {}, '/xlsettings'), ' → Expérimental, puis installez le plugin depuis ', el('code', {}, '/xlplugins'), '.'),
        copyInput(s.dalamudRepoUrl || new URL('repo.json', location.href).href, { label: 'URL du repo', toastMsg: 'URL du repo copiée !' }),
      )
    : el('section', { class: 'panel' },
        el('h2', {}, 'Installer'),
        el('p', { class: 'hint' }, 'Dans Umbra → Paramètres → Plugins, ajoutez un dépôt GitHub avec :'),
        el('div', { class: 'install-fields' }, copyField('Propriétaire', p.owner), copyField('Dépôt', p.repo)),
        p.widget && el('p', { class: 'hint' }, `Ajoutez ensuite le widget « ${p.widget} » à la barre d'outils.`),
      );

  const header = el('header', { class: 'detail-head' },
    el('a', { class: 'back', href: `${type}.html` }, type === 'umbra' ? '← Widgets Umbra' : '← Plugins Dalamud'),
    el('div', { class: 'detail-title' },
      icon(p.name, p.icon),
      el('div', {},
        el('p', { class: 'eyebrow' }, type === 'umbra' ? 'Widget Umbra' : 'Plugin Dalamud'),
        el('h1', {}, p.name),
        p.short && el('p', { class: 'tagline' }, p.short),
      ),
    ),
    el('dl', { class: 'facts' }, facts.flatMap(([k, v]) => [el('dt', {}, k), el('dd', {}, v)])),
    p.tags.length > 0 && el('div', { class: 'badges' }, p.tags.map((t) => el('span', { class: 'badge' }, t))),
    el('div', { class: 'actions' },
      p.download && safeUrl(p.download) && el('a', { class: 'btn btn-gold', href: p.download, title: p.downloadName || '' }, 'Télécharger'),
      safeUrl(p.repoUrl) && el('a', { class: 'btn', href: p.repoUrl, target: '_blank', rel: 'noopener' }, 'Code source'),
    ),
  );

  // ---------- Contenu ----------
  const about = (p.description || p.features.length > 0) && el('section', { class: 'panel' },
    el('h2', {}, p.features.length ? 'Fonctionnalités' : 'Description'),
    p.description && el('p', { class: 'desc' }, p.description),
    p.features.length > 0 && el('ul', { class: 'features' }, p.features.map((f) => el('li', {}, f))),
  );

  const changelog = p.changelog && el('section', { class: 'panel' },
    el('h2', {}, `Notes de version${p.version ? ` — v${p.version}` : ''}`),
    el('p', { class: 'desc' }, p.changelog),
  );

  const statsBox = el('section', { class: 'panel stats' }, el('h2', {}, 'Téléchargements'), el('p', { class: 'hint' }, 'Chargement…'));

  main.replaceChildren(header, el('div', { class: 'detail-grid' },
    el('div', { class: 'detail-main' }, about, changelog, statsBox),
    el('aside', { class: 'detail-side' }, install),
  ));

  // ---------- Statistiques ----------
  try {
    const st = await loadJson(`api/stats.php?type=${type}&id=${encodeURIComponent(id)}`);
    if (st.error) throw new Error(st.error);
    renderStats(statsBox, st);
  } catch {
    statsBox.replaceChildren(el('h2', {}, 'Téléchargements'), el('p', { class: 'hint' }, 'Statistiques indisponibles pour le moment.'));
  }

  function renderStats(box, st) {
    const longDate = (d) => d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
    const history = (st.History || []).map((h) => ({ date: new Date(`${h.Date}T00:00:00Z`), value: h.Total }));

    box.replaceChildren(
      el('h2', {}, 'Téléchargements'),
      el('div', { class: 'kpi' },
        el('span', { class: 'kpi-value' }, formatNumber(st.Total)),
        el('span', { class: 'kpi-label' }, 'téléchargements au total'),
      ),
    );

    const chart = el('div', { class: 'chart-block' });
    box.append(chart);
    if (history.length >= 2) {
      SoraCharts.line(chart, history.map((h) => ({
        ...h,
        tip: `<strong>${formatNumber(h.value)}</strong> au total<br><span>${longDate(h.date)}</span>`,
      })), { label: 'Total des téléchargements dans le temps' });

      // Vue tableau des données
      box.append(el('details', { class: 'more' },
        el('summary', {}, 'Voir les données'),
        el('table', { class: 'data-table' },
          el('thead', {}, el('tr', {}, el('th', {}, 'Date'), el('th', { class: 'num' }, 'Total'))),
          el('tbody', {}, [...history].reverse().map((h) => el('tr', {},
            el('td', {}, longDate(h.date)),
            el('td', { class: 'num' }, formatNumber(h.value)),
          ))),
        ),
      ));
    } else {
      chart.append(el('p', { class: 'hint' }, 'Le total est relevé chaque jour : la courbe apparaîtra dès le deuxième jour de mesure.'));
    }
  }
})();
