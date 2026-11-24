// Outils partagés par toutes les pages de l'Atelier.
window.Atelier = (() => {
  'use strict';

  const $ = (sel, root = document) => root.querySelector(sel);

  const el = (tag, attrs = {}, ...children) => {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k === 'class') node.className = v;
      else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
      else node.setAttribute(k, v === true ? '' : v);
    }
    for (const c of children.flat()) if (c != null && c !== false && c !== '') node.append(c);
    return node;
  };

  const loadJson = (url) =>
    fetch(url, { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : Promise.reject(r.status)));

  const safeUrl = (u) => (typeof u === 'string' && /^https?:\/\//i.test(u) ? u : null);

  // Accepte un timestamp Unix (secondes) ou une date ISO.
  const formatDate = (v) => {
    if (v == null || v === '') return null;
    const d = /^\d+$/.test(String(v)) ? new Date(Number(v) * 1000) : new Date(v);
    return isNaN(d) ? null : d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
  };

  function toast(msg) {
    let t = $('#toast');
    if (!t) document.body.append((t = el('div', { id: 'toast', class: 'toast', role: 'status' })));
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => (t.hidden = true), 1800);
  }

  async function copy(text, label = 'Copié !') {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = el('textarea', { style: 'position:fixed;opacity:0' });
      ta.value = text;
      document.body.append(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    toast(label);
  }

  // Champ en lecture seule + bouton copier.
  function copyField(label, value, toastMsg) {
    const id = 'f' + Math.random().toString(36).slice(2, 8);
    return el('div', { class: 'copy-field' },
      el('label', { for: id }, label),
      el('div', { class: 'copy-row' },
        el('input', { id, type: 'text', readonly: true, value, onfocus: (e) => e.target.select() }),
        el('button', { class: 'btn btn-small', type: 'button', onclick: () => copy(value, toastMsg || `${label} copié !`) }, 'Copier'),
      ),
    );
  }

  const icon = (name, src) => {
    const letter = el('div', { class: 'icon', 'aria-hidden': 'true' }, (name || '?').charAt(0).toUpperCase());
    if (!safeUrl(src)) return letter;
    const img = el('img', { class: 'icon', src, alt: '', loading: 'lazy' });
    img.addEventListener('error', () => img.replaceWith(letter));
    return img;
  };

  const site = loadJson('site.json').catch(() => ({}));

  // Applique le nom du site et les liens du pied de page.
  site.then((s) => {
    if (s.siteName) {
      document.querySelectorAll('[data-site-name]').forEach((n) => (n.textContent = s.siteName));
      const page = document.body.dataset.page;
      document.title = page ? `${page} · ${s.siteName}` : s.siteName;
    }
    if (s.tagline) document.querySelectorAll('[data-tagline]').forEach((n) => (n.textContent = s.tagline));
    const links = $('#footer-links');
    if (links) {
      if (safeUrl(s.githubUrl)) links.append(el('a', { href: s.githubUrl, target: '_blank', rel: 'noopener' }, 'GitHub'));
      if (safeUrl(s.discordUrl)) links.append(el('a', { href: s.discordUrl, target: '_blank', rel: 'noopener' }, 'Discord'));
    }
  });

  // Filtre de recherche commun aux listes.
  function bindSearch(input, getItems, render) {
    input.addEventListener('input', () => {
      const q = input.value.trim().toLowerCase();
      render(getItems().filter((p) => !q || p._search.includes(q)), q);
    });
  }

  return { $, el, loadJson, safeUrl, formatDate, toast, copy, copyField, icon, site, bindSearch };
})();
