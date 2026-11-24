(async () => {
  'use strict';
  const { $, el, loadJson, safeUrl, formatDate, copyField, icon, bindSearch, site } = SoraXIV;

  let items = [];

  // "Widget Umbra (FFXIV) : resets et…" → "Resets et…"
  const cleanDescription = (d) => {
    if (!d) return null;
    const s = d.replace(/^widget umbra\s*(\(ffxiv\))?\s*[:\-–—]?\s*/i, '').trim();
    return s.charAt(0).toUpperCase() + s.slice(1);
  };

  function card(p) {
    const date = formatDate(p.LastUpdate);
    const features = Array.isArray(p.Features) ? p.Features : [];
    const tags = Array.isArray(p.Tags) ? p.Tags : [];

    return el('article', { class: 'card' },
      el('div', { class: 'card-head' },
        icon(p.Name, p.IconUrl),
        el('div', {},
          el('h3', {}, p.Name || p.Repo),
          p.Description && el('p', { class: 'punchline' }, cleanDescription(p.Description)),
        ),
      ),
      el('dl', { class: 'facts' },
        p.Version && [el('dt', {}, 'Version'), el('dd', {}, p.Version)],
        date && [el('dt', {}, 'Mise à jour'), el('dd', {}, date)],
        p.Widget && [el('dt', {}, 'Widget en jeu'), el('dd', {}, `« ${p.Widget} »`)],
      ),
      features.length > 0 && el('ul', { class: 'features' }, features.map((f) => el('li', {}, f))),
      p.Changelog && el('details', { class: 'more' }, el('summary', {}, 'Notes de version'), el('p', {}, p.Changelog)),
      tags.length > 0 && el('div', { class: 'badges' }, tags.map((t) => el('span', { class: 'badge' }, t))),
      el('div', { class: 'install' },
        el('p', { class: 'install-title' }, 'À coller dans Umbra → Plugins'),
        el('div', { class: 'install-fields' },
          copyField('Propriétaire', p.Owner),
          copyField('Dépôt', p.Repo),
        ),
      ),
      el('div', { class: 'actions' },
        safeUrl(p.DownloadUrl) && el('a', { class: 'btn btn-gold', href: p.DownloadUrl, title: p.DownloadName || '' }, 'Télécharger'),
        safeUrl(p.RepoUrl) && el('a', { class: 'btn', href: p.RepoUrl, target: '_blank', rel: 'noopener' }, 'Code source'),
      ),
    );
  }

  function render(list) {
    const grid = $('#grid');
    if (!list.length) {
      grid.replaceChildren(el('p', { class: 'empty' }, items.length ? 'Aucun widget ne correspond à la recherche.' : 'Aucun widget publié pour le moment.'));
      return;
    }
    grid.replaceChildren(...list.map(card));
  }

  try {
    // Liste générée automatiquement par le serveur depuis les dépôts GitHub "Umbra*".
    const data = await loadJson((await site).umbraApiUrl || 'api/umbra.php');
    items = (Array.isArray(data) ? data : [])
      .sort((a, b) => (a.Name || '').localeCompare(b.Name || '', 'fr'))
      .map((p) => Object.assign(p, {
        _search: [p.Name, p.Repo, p.Widget, p.Description, ...(p.Features || []), ...(p.Tags || [])].join(' ').toLowerCase(),
      }));
    $('#count').textContent = items.length;
    render(items);
    bindSearch($('#search'), () => items, render);
  } catch {
    $('#grid').replaceChildren(el('p', { class: 'empty' }, 'Impossible de charger la liste des widgets pour le moment.'));
  }
})();
