// Lire un graphique au doigt, à la souris ou au clavier : la règle suit l'année, un clic emmène la maquette à cette date.
const virg = v => (Math.round(v * 10) / 10).toString().replace('.', ',');
export function graphes(racine) {
  for (const g of racine.querySelectorAll('.graphe[data-g]')) {
    const o = JSON.parse(g.dataset.g), lu = g.querySelector('.lu'), cur = g.querySelector('.curseur'), svg = g.querySelector('svg'), ans = o.an ?? o.s[0][1].map((_, i) => o.x0 + i); let k = -1; g.removeAttribute('data-g');
    const montre = i => { k = Math.max(0, Math.min(ans.length - 1, i)); const y = ans[k], q = o.g + (y - o.x0) / (o.x1 - o.x0) * (o.d - o.g), w = svg.viewBox.baseVal.width; cur.removeAttribute('hidden'); cur.setAttribute('transform', `translate(${(q * w).toFixed(1)} 0)`); lu.replaceChildren(Object.assign(document.createElement('b'), { textContent: y }), ...o.s.filter(s => s[1][k] > 0).map(s => { const l = document.createElement('span'), i = document.createElement('i'); i.style.background = s[2]; l.append(i, `${s[0]} : ${virg(s[1][k])}${o.u}`); return l; })); lu.hidden = false; const W = g.clientWidth, l = lu.offsetWidth, x = q * W; lu.style.left = Math.max(0, Math.min(W - l, x < W / 2 ? x + 12 : x - l - 12)) + 'px'; g.dataset.an = y; };
    const pt = e => { const r = svg.getBoundingClientRect(), y = o.x0 + ((e.clientX - r.left) / r.width - o.g) / (o.d - o.g) * (o.x1 - o.x0); let b = 0; ans.forEach((a, i) => { if (Math.abs(a - y) < Math.abs(ans[b] - y)) b = i; }); montre(b); }, cache = () => { lu.hidden = true; cur.setAttribute('hidden', ''); k = -1; delete g.dataset.an; };
    g.addEventListener('pointermove', pt); g.addEventListener('pointerdown', pt); g.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') cache(); }); g.addEventListener('blur', cache);
    g.addEventListener('keydown', e => { const n = ans.length, d = { ArrowRight: 1, ArrowLeft: -1, PageUp: 10, PageDown: -10 }[e.key]; if (d) montre(k < 0 ? n - 1 : k + d); else if (e.key === 'Home') montre(0); else if (e.key === 'End') montre(n - 1); else if (e.key === 'Enter' && k >= 0) g.click(); else return; e.preventDefault(); });
  }
}
