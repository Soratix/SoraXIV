(async () => {
  'use strict';
  const { $, el, loadJson, safeUrl, formatDate, copy, icon, site, bindSearch } = Atelier;

  const s = await site;
  const repoUrl = s.dalamudRepoUrl || 'https://soratix.fr/ffxiv/repo.json';
  $('#repo-url').value = repoUrl;
  $('#copy-repo').addEventListener('click', () => copy(repoUrl, 'URL du repo copiée !'));

  let items = [];

  function card(p) {
    const version = p.IsTestingExclusive ? p.TestingAssemblyVersion : p.AssemblyVersion;
    const testing = !p.IsTestingExclusive && p.TestingAssemblyVersion && p.TestingAssemblyVersion !== p.AssemblyVersion
      ? p.TestingAssemblyVersion : null;
    const date = formatDate(p.LastUpdate);
    const tags = Array.isArray(p.Tags) ? p.Tags : [];

    return el('article', { class: 'card' },
      el('div', { class: 'card-head' },
        icon(p.Name, p.IconUrl),
        el('div', {},
          el('h3', {}, p.Name || p.InternalName),
          p.Punchline && el('p', { class: 'punchline' }, p.Punchline),
        ),
      ),
      el('dl', { class: 'facts' },
        version && [el('dt', {}, 'Version'), el('dd', {}, version)],
        testing && [el('dt', {}, 'Testing'), el('dd', {}, testing)],
        p.DalamudApiLevel && [el('dt', {}, 'API'), el('dd', {}, String(p.DalamudApiLevel))],
        date && [el('dt', {}, 'Mise à jour'), el('dd', {}, date)],
        p.Author && [el('dt', {}, 'Auteur'), el('dd', {}, p.Author)],
      ),
      p.Description && el('p', { class: 'desc' }, p.Description),
      p.Changelog && el('details', { class: 'more' }, el('summary', {}, 'Notes de version'), el('p', {}, p.Changelog)),
      tags.length > 0 && el('div', { class: 'badges' }, tags.map((t) => el('span', { class: 'badge' }, t))),
      el('div', { class: 'actions' },
        el('button', { class: 'btn btn-gold', type: 'button', onclick: () => copy(repoUrl, 'URL du repo copiée !') }, 'Copier le repo'),
        safeUrl(p.RepoUrl) && el('a', { class: 'btn', href: p.RepoUrl, target: '_blank', rel: 'noopener' }, 'Code source'),
        safeUrl(p.DownloadLinkInstall) && el('a', { class: 'btn btn-ghost', href: p.DownloadLinkInstall, title: 'Installation manuelle (déconseillée)' }, 'Zip'),
      ),
    );
  }

  function render(list) {
    const grid = $('#grid');
    if (!list.length) {
      grid.replaceChildren(el('p', { class: 'empty' }, items.length ? 'Aucun plugin ne correspond à la recherche.' : 'Le repo ne contient aucun plugin pour le moment.'));
      return;
    }
    grid.replaceChildren(...list.map(card));
  }

  try {
    // repoUrl est une redirection sans en-tête CORS : le navigateur lit la source directement.
    const repo = await loadJson(s.dalamudRepoDataUrl || repoUrl).catch(() => loadJson(repoUrl));
    items = (Array.isArray(repo) ? repo : []).filter((p) => !p.IsHide)
      .sort((a, b) => (a.Name || '').localeCompare(b.Name || '', 'fr'))
      .map((p) => Object.assign(p, {
        _search: [p.Name, p.InternalName, p.Punchline, p.Description, p.Author, ...(p.Tags || [])].join(' ').toLowerCase(),
      }));
    $('#count').textContent = items.length;
    render(items);
    bindSearch($('#search'), () => items, render);
  } catch {
    $('#grid').replaceChildren(el('p', { class: 'empty' }, 'Impossible de charger le repo pour le moment. L\'URL ci-dessus reste valable dans Dalamud.'));
  }
})();
