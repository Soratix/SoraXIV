// Outils partagés par toutes les pages de SoraXIV.
window.SoraXIV = (() => {
  'use strict';

  const { t, lang, locale } = window.I18n;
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
    return isNaN(d) ? null : d.toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' });
  };

  function toast(msg) {
    let t = $('#toast');
    if (!t) document.body.append((t = el('div', { id: 'toast', class: 'toast', role: 'status' })));
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => (t.hidden = true), 1800);
  }

  async function copy(text, label = t('common.copied')) {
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

  const ICON_COPY = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/></svg>';
  const ICON_DONE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>';

  // Petit bouton icône "copier", placé à droite d'un champ.
  function copyButton(getValue, toastMsg, label = t('common.copy')) {
    const btn = el('button', { class: 'copy-icon', type: 'button', title: label, 'aria-label': label });
    btn.innerHTML = ICON_COPY;
    btn.addEventListener('click', async () => {
      await copy(getValue(), toastMsg);
      btn.innerHTML = ICON_DONE;
      btn.classList.add('done');
      clearTimeout(btn.timer);
      btn.timer = setTimeout(() => { btn.innerHTML = ICON_COPY; btn.classList.remove('done'); }, 1500);
    });
    return btn;
  }

  // Champ en lecture seule avec l'icône copier intégrée à droite.
  function copyInput(value, { id, label, toastMsg, ariaLabel } = {}) {
    const input = el('input', { id, type: 'text', readonly: true, value, 'aria-label': ariaLabel || label, onfocus: (e) => e.target.select() });
    return el('div', { class: 'copy-input' }, input,
      copyButton(() => input.value, toastMsg || t('common.copied'), label ? `${t('common.copy')} (${label})` : t('common.copy')));
  }

  // Champ avec son libellé au-dessus.
  function copyField(label, value, toastMsg) {
    const id = 'f' + Math.random().toString(36).slice(2, 8);
    return el('div', { class: 'copy-field' },
      el('label', { for: id }, label),
      copyInput(value, { id, label, toastMsg: toastMsg || t('common.fieldCopied', label) }),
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
    // tagline : { "fr": "…", "en": "…" } dans site.json (sinon le texte traduit par défaut reste)
    const tagline = s.tagline && typeof s.tagline === 'object' ? s.tagline[lang] : null;
    if (tagline) document.querySelectorAll('[data-tagline]').forEach((n) => (n.textContent = tagline));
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

  // Nombre entier formaté selon la langue : 1 234 / 1,234
  const formatNumber = (n) => Number(n || 0).toLocaleString(locale);

  // "Widget Umbra (FFXIV) : resets et…" → "Resets et…"
  const cleanUmbraDescription = (d) => {
    if (!d) return null;
    const s = d.replace(/^widget umbra\s*(\(ffxiv\))?\s*[:\-–—]?\s*/i, '').trim();
    return s.charAt(0).toUpperCase() + s.slice(1);
  };

  // Widget Umbra dans la langue du site : README.<langue>.md du dépôt s'il existe, sinon le français.
  // Ajoute Short (description courte) ; Name et Features sont traduits quand c'est possible.
  const localizeUmbra = (p) => {
    const tr = p.Translations && !Array.isArray(p.Translations) ? p.Translations[lang] : null;
    return {
      ...p,
      Name: (tr && tr.Name) || p.Name,
      Short: (tr && tr.Description) || cleanUmbraDescription(p.Description),
      Features: (tr && tr.Features) || p.Features || [],
    };
  };

  return {
    t, lang, locale, localizeUmbra,
    $, el, loadJson, safeUrl, formatDate, formatNumber, toast, copy,
    copyButton, copyInput, copyField, icon, site, bindSearch, cleanUmbraDescription,
  };
})();
