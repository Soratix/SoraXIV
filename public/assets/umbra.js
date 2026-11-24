(async () => {
  'use strict';
  const { t, $, el, loadJson, safeUrl, formatDate, copyField, icon, bindSearch, site, localizeUmbra } = SoraXIV;

  let items = [];

  function card(p) {
    const date = formatDate(p.LastUpdate);
    const detail = `plugin.html?type=umbra&id=${encodeURIComponent(p.Repo)}`;

    return el('article', { class: 'card' },
      el('div', { class: 'card-head' },
        icon(p.Name, p.IconUrl),
        el('div', {},
          el('h3', {}, el('a', { href: detail }, p.Name || p.Repo)),
          el('p', { class: 'meta' }, [p.Version && `v${p.Version}`, date && t('common.updated', date)].filter(Boolean).join(' · ')),
        ),
      ),
      el('p', { class: 'desc short' }, p.Short || ''),
      el('div', { class: 'install-fields' },
        copyField(t('umbra.owner'), p.Owner),
        copyField(t('umbra.repo'), p.Repo),
      ),
      el('div', { class: 'actions' },
        el('a', { class: 'btn btn-gold', href: detail }, t('common.details')),
        safeUrl(p.DownloadUrl) && el('a', { class: 'btn', href: p.DownloadUrl, title: p.DownloadName || '' }, t('common.download')),
      ),
    );
  }

  function render(list) {
    const grid = $('#grid');
    if (!list.length) {
      grid.replaceChildren(el('p', { class: 'empty' }, items.length ? t('umbra.noMatch') : t('umbra.empty')));
      return;
    }
    grid.replaceChildren(...list.map(card));
  }

  try {
    // Liste générée automatiquement par le serveur depuis les dépôts GitHub "Umbra*".
    const data = await loadJson((await site).umbraApiUrl || 'api/umbra.php');
    items = (Array.isArray(data) ? data : [])
      .map(localizeUmbra)
      .sort((a, b) => (a.Name || '').localeCompare(b.Name || '', undefined, { sensitivity: 'base' }))
      .map((p) => Object.assign(p, {
        _search: [p.Name, p.Repo, p.Widget, p.Short, p.Description, ...(p.Features || []), ...(p.Tags || [])].join(' ').toLowerCase(),
      }));
    $('#count').textContent = items.length;
    render(items);
    bindSearch($('#search'), () => items, render);
  } catch {
    $('#grid').replaceChildren(el('p', { class: 'empty' }, t('umbra.error')));
  }
})();
