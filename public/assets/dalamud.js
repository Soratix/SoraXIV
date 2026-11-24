(async () => {
  'use strict';
  const { t, $, el, loadJson, safeUrl, formatDate, copyInput, icon, site, bindSearch } = SoraXIV;

  const s = await site;
  const repoUrl = s.dalamudRepoUrl || new URL('repo.json', location.href).href;
  $('#repo-field').append(copyInput(repoUrl, { label: t('dalamud.repoUrl'), toastMsg: t('dalamud.repoCopied') }));

  let items = [];

  function card(p) {
    const version = p.IsTestingExclusive ? p.TestingAssemblyVersion : p.AssemblyVersion;
    const date = formatDate(p.LastUpdate);
    const detail = `plugin.html?type=dalamud&id=${encodeURIComponent(p.InternalName)}`;

    return el('article', { class: 'card' },
      el('div', { class: 'card-head' },
        icon(p.Name, p.IconUrl),
        el('div', {},
          el('h3', {}, el('a', { href: detail }, p.Name || p.InternalName)),
          el('p', { class: 'meta' }, [version && `v${version}`, date && t('common.updated', date)].filter(Boolean).join(' · ')),
        ),
      ),
      el('p', { class: 'desc short' }, p.Punchline || p.Description || ''),
      el('div', { class: 'actions' },
        el('a', { class: 'btn btn-gold', href: detail }, t('common.details')),
        safeUrl(p.RepoUrl) && el('a', { class: 'btn', href: p.RepoUrl, target: '_blank', rel: 'noopener' }, t('common.source')),
      ),
    );
  }

  function render(list) {
    const grid = $('#grid');
    if (!list.length) {
      grid.replaceChildren(el('p', { class: 'empty' }, items.length ? t('dalamud.noMatch') : t('dalamud.empty')));
      return;
    }
    grid.replaceChildren(...list.map(card));
  }

  try {
    // Le repo est servi par ce même site (/repo.json, généré par api/dalamud.php).
    const repo = await loadJson('repo.json');
    items = (Array.isArray(repo) ? repo : []).filter((p) => !p.IsHide)
      .map((p) => Object.assign(p, {
        _search: [p.Name, p.InternalName, p.Punchline, p.Description, p.Author, ...(p.Tags || [])].join(' ').toLowerCase(),
      }));
    $('#count').textContent = items.length;
    render(items);
    bindSearch($('#search'), () => items, render);
  } catch {
    $('#grid').replaceChildren(el('p', { class: 'empty' }, t('dalamud.error')));
  }
})();
