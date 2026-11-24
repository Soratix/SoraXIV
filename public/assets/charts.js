// Petit graphique SVG sans dépendance : courbe des téléchargements dans le temps.
// Une seule série : couleur d'accent de la page, grille discrète, info-bulle au survol.
window.SoraCharts = (() => {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';

  const svgEl = (tag, attrs = {}) => {
    const n = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    return n;
  };

  // Maximum "rond" et graduations régulières pour l'axe Y.
  function niceScale(max, count = 4) {
    if (max <= 0) return { max: count, step: 1 };
    const raw = max / count;
    const mag = 10 ** Math.floor(Math.log10(raw));
    // Graduations entières (des téléchargements ne se comptent pas à la demi-unité).
    const step = Math.max(1, [1, 2, 5, 10].map((m) => m * mag).find((s) => s >= raw) || 10 * mag);
    return { max: Math.max(step * Math.ceil(max / step), step), step: Math.max(1, step) };
  }

  const fmt = (n) => Number(n).toLocaleString(window.I18n.locale);

  // Cadre commun : conteneur, info-bulle, redessin à chaque changement de largeur.
  function frame(container, height, draw) {
    const wrap = document.createElement('div');
    wrap.className = 'chart';
    const tip = document.createElement('div');
    tip.className = 'chart-tip';
    tip.hidden = true;
    wrap.append(tip);
    container.append(wrap);

    let lastWidth = 0;
    const render = () => {
      const width = Math.round(wrap.clientWidth);
      if (!width || width === lastWidth) return;
      lastWidth = width;
      wrap.querySelector('svg')?.remove();
      const svg = svgEl('svg', { width, height, viewBox: `0 0 ${width} ${height}`, role: 'img' });
      wrap.prepend(svg);
      draw(svg, width, height, tip, wrap);
    };
    new ResizeObserver(render).observe(wrap);
    render();
    return wrap;
  }

  function showTip(tip, wrap, x, y, html) {
    tip.innerHTML = html;
    tip.hidden = false;
    const w = tip.offsetWidth;
    const left = Math.min(Math.max(x - w / 2, 0), wrap.clientWidth - w);
    tip.style.left = `${left}px`;
    tip.style.top = `${Math.max(y - tip.offsetHeight - 10, 0)}px`;
  }

  function yAxis(svg, m, innerW, innerH, scale) {
    for (let v = 0; v <= scale.max; v += scale.step) {
      const y = m.top + innerH - (v / scale.max) * innerH;
      svg.append(svgEl('line', { x1: m.left, x2: m.left + innerW, y1: y, y2: y, class: v === 0 ? 'axis' : 'gridline' }));
      const t = svgEl('text', { x: m.left - 8, y: y + 4, 'text-anchor': 'end', class: 'tick' });
      t.textContent = fmt(v);
      svg.append(t);
    }
  }

  /** Courbe dans le temps. data : [{ date: Date, value, tip }] (au moins 2 points). */
  function line(container, data, { height = 220, label = '' } = {}) {
    return frame(container, height, (svg, width, h, tip, wrap) => {
      svg.setAttribute('aria-label', label);
      const m = { top: 16, right: 16, bottom: 32, left: 44 };
      const innerW = width - m.left - m.right;
      const innerH = h - m.top - m.bottom;
      const scale = niceScale(Math.max(...data.map((d) => d.value), 0));
      yAxis(svg, m, innerW, innerH, scale);

      const t0 = data[0].date.getTime();
      const t1 = data[data.length - 1].date.getTime();
      const xOf = (d) => m.left + (t1 === t0 ? innerW / 2 : ((d.date.getTime() - t0) / (t1 - t0)) * innerW);
      const yOf = (d) => m.top + innerH - (d.value / scale.max) * innerH;
      const pts = data.map((d) => [xOf(d), yOf(d)]);

      const base = m.top + innerH;
      svg.append(svgEl('path', { class: 'area', d: `M${pts[0][0]},${base} L${pts.map((p) => p.join(',')).join(' L')} L${pts[pts.length - 1][0]},${base} Z` }));
      svg.append(svgEl('path', { class: 'line', d: `M${pts.map((p) => p.join(',')).join(' L')}` }));

      // Dates de début et de fin seulement.
      const dateLabel = (d) => d.date.toLocaleDateString(window.I18n.locale, { day: 'numeric', month: 'short' });
      [[0, 'start'], [data.length - 1, 'end']].forEach(([i, anchor]) => {
        const t = svgEl('text', { x: pts[i][0], y: base + 18, 'text-anchor': anchor, class: 'tick' });
        t.textContent = dateLabel(data[i]);
        svg.append(t);
      });
      const last = pts[pts.length - 1];
      svg.append(svgEl('circle', { cx: last[0], cy: last[1], r: 4.5, class: 'dot' }));

      // Réticule + info-bulle sur le point le plus proche.
      const cross = svgEl('line', { y1: m.top, y2: base, class: 'crosshair', visibility: 'hidden' });
      const hover = svgEl('circle', { r: 5, class: 'dot', visibility: 'hidden' });
      const hit = svgEl('rect', { x: m.left, y: m.top, width: innerW, height: innerH, class: 'hit' });
      svg.append(cross, hover, hit);
      hit.addEventListener('mousemove', (e) => {
        const x = e.offsetX;
        let best = 0;
        pts.forEach((p, i) => { if (Math.abs(p[0] - x) < Math.abs(pts[best][0] - x)) best = i; });
        const [px, py] = pts[best];
        cross.setAttribute('x1', px); cross.setAttribute('x2', px); cross.setAttribute('visibility', 'visible');
        hover.setAttribute('cx', px); hover.setAttribute('cy', py); hover.setAttribute('visibility', 'visible');
        showTip(tip, wrap, px, py, data[best].tip);
      });
      hit.addEventListener('mouseleave', () => {
        cross.setAttribute('visibility', 'hidden');
        hover.setAttribute('visibility', 'hidden');
        tip.hidden = true;
      });
    });
  }

  return { line };
})();
