(async () => {
  'use strict';
  const { $, el, loadJson, safeUrl, formatDate, copyField, icon, bindSearch, site, cleanUmbraDescription } = SoraXIV;

  let items = [];

  function card(p) {
    const date = formatDate(p.LastUpdate);
    const detail = `plugin.html?type=umbra&id=${encodeURIComponent(p.Repo)}`;

    return el('article', { class: 'card' },
      el('div', { class: 'card-head' },
        icon(p.Name, p.IconUrl),
        el('div', {},
          el('h3', {}, el('a', { href: detail }, p.Name || p.Repo)),
          el('p', { class: 'meta' }, [p.Version && `v${p.Version}`, date && `mis à jour le ${date}`].filter(Boolean).join(' · ')),
        ),
      ),
      el('p', { class: 'desc short' }, cleanUmbraDescription(p.Description) || ''),
      el('div', { class: 'install-fields' },
        copyField('Propriétaire', p.Owner),
        copyField('Dépôt', p.Repo),
      ),
      el('div', { class: 'actions' },
        el('a', { class: 'btn btn-gold', href: detail }, 'Détails'),
        safeUrl(p.DownloadUrl) && el('a', { class: 'btn', href: p.DownloadUrl, title: p.DownloadName || '' }, 'Télécharger'),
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
