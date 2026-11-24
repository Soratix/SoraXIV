(async () => {
  'use strict';
  const {
    t, lang, locale, $, el, loadJson, safeUrl, formatDate, formatNumber, copyInput, copyField, icon, site, localizeUmbra,
  } = SoraXIV;

  const params = new URLSearchParams(location.search);
  const type = params.get('type') === 'umbra' ? 'umbra' : 'dalamud';
  const id = params.get('id') || '';
  const main = $('#detail');
  const back = () => t(type === 'umbra' ? 'detail.backUmbra' : 'detail.backDalamud');

  if (type === 'umbra') document.body.classList.add('theme-umbra');
  document.querySelector(`[data-nav="${type}"]`)?.setAttribute('aria-current', 'page');

  const fail = (msg) => main.replaceChildren(
    el('p', { class: 'empty' }, msg, el('br'), el('a', { href: `${type}.html` }, back())),
  );

  // Paragraphe dont le texte traduit contient un peu de HTML (nos propres textes uniquement).
  const hintHtml = (key) => {
    const node = el('p', { class: 'hint' });
    node.innerHTML = t(key);
    return node;
  };
  const quote = (s) => (lang === 'fr' ? `« ${s} »` : `"${s}"`);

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
      const found = list.find((x) => x.Repo === id);
      const d = found && localizeUmbra(found);
      if (d) {
        p = {
          name: d.Name || d.Repo,
          short: d.Short,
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
    return fail(t('detail.loadError'));
  }
  if (!p) return fail(t('detail.notFound'));

  document.title = `${p.name} · ${s.siteName || 'SoraXIV'}`;

  // ---------- En-tête ----------
  const date = formatDate(p.updated);
  const facts = [
    p.version && [t('detail.version'), p.version],
    date && [t('detail.updated'), date],
    p.api && [t('detail.api'), String(p.api)],
    p.author && [t('detail.author'), p.author],
    p.widget && [t('detail.widget'), quote(p.widget)],
  ].filter(Boolean);

  const install = type === 'dalamud'
    ? el('section', { class: 'panel' },
        el('h2', {}, t('detail.install')),
        hintHtml('detail.installDalamud'),
        copyInput(s.dalamudRepoUrl || new URL('repo.json', location.href).href, { label: t('dalamud.repoUrl'), toastMsg: t('dalamud.repoCopied') }),
      )
    : el('section', { class: 'panel' },
        el('h2', {}, t('detail.install')),
        el('p', { class: 'hint' }, t('detail.installUmbra')),
        el('div', { class: 'install-fields' }, copyField(t('umbra.owner'), p.owner), copyField(t('umbra.repo'), p.repo)),
        p.widget && el('p', { class: 'hint' }, t('detail.addWidget', p.widget)),
      );

  const header = el('header', { class: 'detail-head' },
    el('a', { class: 'back', href: `${type}.html` }, back()),
    el('div', { class: 'detail-title' },
      icon(p.name, p.icon),
      el('div', {},
        el('p', { class: 'eyebrow' }, t(type === 'umbra' ? 'detail.kindUmbra' : 'detail.kindDalamud')),
        el('h1', {}, p.name),
        p.short && el('p', { class: 'tagline' }, p.short),
      ),
    ),
    el('dl', { class: 'facts' }, facts.flatMap(([k, v]) => [el('dt', {}, k), el('dd', {}, v)])),
    p.tags.length > 0 && el('div', { class: 'badges' }, p.tags.map((tag) => el('span', { class: 'badge' }, tag))),
    el('div', { class: 'actions' },
      p.download && safeUrl(p.download) && el('a', { class: 'btn btn-gold', href: p.download, title: p.downloadName || '' }, t('common.download')),
      safeUrl(p.repoUrl) && el('a', { class: 'btn', href: p.repoUrl, target: '_blank', rel: 'noopener' }, t('common.source')),
    ),
  );

  // ---------- Contenu ----------
  const about = (p.description || p.features.length > 0) && el('section', { class: 'panel' },
    el('h2', {}, t(p.features.length ? 'detail.features' : 'detail.description')),
    p.description && el('p', { class: 'desc' }, p.description),
    p.features.length > 0 && el('ul', { class: 'features' }, p.features.map((f) => el('li', {}, f))),
  );

  const changelog = p.changelog && el('section', { class: 'panel' },
    el('h2', {}, `${t('detail.changelog')}${p.version ? ` — v${p.version}` : ''}`),
    el('p', { class: 'desc' }, p.changelog),
  );

  const statsBox = el('section', { class: 'panel stats' }, el('h2', {}, t('detail.downloads')), el('p', { class: 'hint' }, t('common.loading')));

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
    statsBox.replaceChildren(el('h2', {}, t('detail.downloads')), el('p', { class: 'hint' }, t('detail.statsError')));
  }

  function renderStats(box, st) {
    const longDate = (d) => d.toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' });
    const history = (st.History || []).map((h) => ({ date: new Date(`${h.Date}T00:00:00Z`), value: h.Total }));

    box.replaceChildren(
      el('h2', {}, t('detail.downloads')),
      el('div', { class: 'kpi' },
        el('span', { class: 'kpi-value' }, formatNumber(st.Total)),
        el('span', { class: 'kpi-label' }, t('detail.totalLabel')),
      ),
    );

    const chart = el('div', { class: 'chart-block' });
    box.append(chart);
    if (history.length >= 2) {
      SoraCharts.line(chart, history.map((h) => ({
        ...h,
        tip: t('detail.chartTip', formatNumber(h.value), longDate(h.date)),
      })), { label: t('detail.chartLabel') });

      // Vue tableau des données
      box.append(el('details', { class: 'more' },
        el('summary', {}, t('detail.seeData')),
        el('table', { class: 'data-table' },
          el('thead', {}, el('tr', {}, el('th', {}, t('detail.date')), el('th', { class: 'num' }, t('detail.total')))),
          el('tbody', {}, [...history].reverse().map((h) => el('tr', {},
            el('td', {}, longDate(h.date)),
            el('td', { class: 'num' }, formatNumber(h.value)),
          ))),
        ),
      ));
    } else {
      chart.append(el('p', { class: 'hint' }, t('detail.chartWait')));
    }
  }
})();
