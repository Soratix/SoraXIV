(() => {
  'use strict';

  const $ = (sel) => document.querySelector(sel);
  const state = { items: [], filter: 'all', query: '' };

  const loadJson = (url) =>
    fetch(url, { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : null)).catch(() => null);

  const el = (tag, attrs = {}, ...children) => {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k === 'class') node.className = v;
      else node.setAttribute(k, v);
    }
    for (const c of children.flat()) if (c != null && c !== false) node.append(c);
    return node;
  };

  const formatDate = (unix) => {
    const n = Number(unix);
    if (!n) return null;
    return new Date(n * 1000).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
  };

  const safeUrl = (u) => (typeof u === 'string' && /^https?:\/\//i.test(u) ? u : null);

  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => (t.hidden = true), 2000);
  }

  // ---------- Normalisation ----------
  function fromDalamud(p) {
    return {
      kind: 'dalamud',
      name: p.Name || p.InternalName,
      author: p.Author,
      version: p.IsTestingExclusive ? p.TestingAssemblyVersion : p.AssemblyVersion,
      testingVersion: !p.IsTestingExclusive && p.TestingAssemblyVersion ? p.TestingAssemblyVersion : null,
      testingOnly: !!p.IsTestingExclusive,
      api: p.DalamudApiLevel,
      summary: p.Punchline,
      description: p.Description,
      tags: Array.isArray(p.Tags) ? p.Tags : [],
      icon: safeUrl(p.IconUrl),
      repo: safeUrl(p.RepoUrl),
      download: p.DownloadLinkInstall,
      changelog: p.Changelog,
      updated: p.LastUpdate,
    };
  }

  function fromUmbra(p) {
    return {
      kind: 'umbra',
      name: p.Name || p.Id,
      author: p.Author,
      version: p.Version,
      summary: null,
      description: p.Description,
      tags: Array.isArray(p.Tags) ? p.Tags : [],
      icon: safeUrl(p.IconUrl),
      repo: safeUrl(p.RepoUrl),
      download: p.DownloadUrl,
      changelog: p.Changelog,
      updated: p.LastUpdate,
    };
  }

  // ---------- Rendu ----------
  function card(p) {
    const icon = p.icon
      ? el('img', { class: 'icon', src: p.icon, alt: '', loading: 'lazy' })
      : el('div', { class: 'icon', 'aria-hidden': 'true' }, (p.name || '?').charAt(0).toUpperCase());
    if (p.icon) icon.addEventListener('error', () => icon.replaceWith(el('div', { class: 'icon' }, p.name.charAt(0).toUpperCase())));

    const metaParts = [
      p.author && `par ${p.author}`,
      p.version && `v${p.version}`,
      p.api && `API ${p.api}`,
      formatDate(p.updated) && `maj ${formatDate(p.updated)}`,
    ].filter(Boolean);

    const badges = el('div', { class: 'badges' },
      el('span', { class: `badge ${p.kind}` }, p.kind === 'dalamud' ? 'Dalamud' : 'Umbra'),
      p.testingOnly && el('span', { class: 'badge testing' }, 'Testing'),
      p.testingVersion && el('span', { class: 'badge testing' }, `Testing v${p.testingVersion}`),
      p.tags.slice(0, 4).map((t) => el('span', { class: 'badge tag' }, t)),
    );

    const text = p.summary || p.description;

    const actions = el('div', { class: 'actions' });
    if (p.kind === 'dalamud') {
      actions.append(el('button', { class: 'btn btn-gold', type: 'button', 'data-copy-repo': '' }, 'Copier le repo'));
      if (p.download) actions.append(el('a', { class: 'btn', href: p.download, download: '' }, 'Zip'));
    } else if (p.download) {
      actions.append(el('a', { class: 'btn btn-gold', href: p.download, download: '' }, 'Télécharger'));
    }
    if (p.repo) actions.append(el('a', { class: 'btn', href: p.repo, target: '_blank', rel: 'noopener' }, 'Source'));

    return el('article', { class: 'card' },
      el('div', { class: 'card-head' },
        icon,
        el('div', {},
          el('h3', {}, p.name),
          el('div', { class: 'meta' }, metaParts.join(' · ')),
          badges,
        ),
      ),
      text && el('p', { class: 'desc' }, text),
      p.summary && p.description && p.description !== p.summary &&
        el('details', { class: 'changelog' }, el('summary', {}, 'Description complète'), el('p', {}, p.description)),
      p.changelog && el('details', { class: 'changelog' }, el('summary', {}, 'Notes de version'), el('p', {}, p.changelog)),
      actions,
    );
  }

  function render() {
    const q = state.query.trim().toLowerCase();
    const list = state.items.filter((p) => {
      if (state.filter !== 'all' && p.kind !== state.filter) return false;
      if (!q) return true;
      return [p.name, p.author, p.summary, p.description, ...p.tags].some((v) => v && String(v).toLowerCase().includes(q));
    });

    const grid = $('#grid');
    grid.replaceChildren(...list.map(card));

    const empty = $('#empty');
    empty.hidden = list.length > 0;
    if (!list.length) {
      empty.replaceChildren(
        el('strong', {}, state.items.length ? 'Aucun résultat' : 'Le cristal est encore vide'),
        state.items.length ? 'Essayez une autre recherche.' : 'Aucun plugin n\'est publié pour le moment. Revenez bientôt !',
      );
    }
    $('#umbra-help').hidden = !(state.filter === 'umbra' && $('#umbra-help').textContent);
  }

  function setCounts() {
    const c = (k) => state.items.filter((p) => p.kind === k).length;
    $('#count-all').textContent = state.items.length;
    $('#count-dalamud').textContent = c('dalamud');
    $('#count-umbra').textContent = c('umbra');
  }

  async function copyRepo() {
    const url = $('#repo-url').value;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      $('#repo-url').select();
      document.execCommand('copy');
    }
    toast('URL du repo copiée !');
  }

  // ---------- Init ----------
  async function init() {
    const [site, repo, umbra] = await Promise.all([
      loadJson('site.json'),
      loadJson('repo.json'),
      loadJson('umbra.json'),
    ]);

    const base = (site && site.baseUrl) || new URL('.', location.href).href.replace(/\/$/, '');
    // En local, on affiche l'URL réelle de la page ; en ligne, celle de la config.
    const isLocal = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname) || location.protocol === 'file:';
    const repoBase = isLocal ? new URL('.', location.href).href.replace(/\/$/, '') : base;
    $('#repo-url').value = `${repoBase}/repo.json`;

    if (site) {
      if (site.siteName) {
        $('#site-name').textContent = site.siteName;
        $('#footer-name').textContent = site.siteName;
        document.title = `${site.siteName} — Repo de plugins FFXIV`;
      }
      if (site.tagline) $('#tagline').textContent = site.tagline;
      if (site.umbraInstructions) $('#umbra-help').textContent = site.umbraInstructions;
      const links = $('#footer-links');
      if (safeUrl(site.githubUrl)) links.append(el('a', { href: site.githubUrl, target: '_blank', rel: 'noopener' }, 'GitHub'));
      if (safeUrl(site.discordUrl)) links.append(el('a', { href: site.discordUrl, target: '_blank', rel: 'noopener' }, 'Discord'));
    }

    state.items = [
      ...(Array.isArray(repo) ? repo.map(fromDalamud) : []),
      ...(Array.isArray(umbra) ? umbra.map(fromUmbra) : []),
    ].sort((a, b) => a.name.localeCompare(b.name, 'fr'));

    setCounts();
    render();
  }

  document.addEventListener('click', (e) => {
    if (e.target.closest('#copy-btn, [data-copy-repo]')) copyRepo();
    const tab = e.target.closest('.tab');
    if (tab) {
      document.querySelectorAll('.tab').forEach((t) => {
        t.classList.toggle('active', t === tab);
        t.setAttribute('aria-selected', String(t === tab));
      });
      state.filter = tab.dataset.filter;
      render();
    }
  });
  $('#search').addEventListener('input', (e) => { state.query = e.target.value; render(); });

  init();
})();
