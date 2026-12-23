// Le réseau des rues et des chemins, et la façon d'aller d'un endroit à un autre à pied. Même code pour le serveur et pour la maquette.
import { RUES, PONTS } from './lieux.mjs';
const PAS = 12;
export class Reseau {
  constructor(annee) {
    this.x = []; this.y = []; this.v = []; this.par = new Map(); const g = new Map(), cle = (x, y) => Math.floor(x / 14) * 4096 + Math.floor(y / 14); this.g = g; this.cle = cle;
    const lie = (a, b, k = 1) => { const d = Math.hypot(this.x[a] - this.x[b], this.y[a] - this.y[b]) * k; this.v[a].push([b, d]); this.v[b].push([a, d]); }, noeud = (x, y) => { this.x.push(x); this.y.push(y); this.v.push([]); const i = this.x.length - 1, k = cle(x, y); if (!g.has(k)) g.set(k, []); g.get(k).push(i); return i; };
    const rues = RUES.filter(r => r.de <= annee), de = []; for (const r of rues) { const n = Math.max(1, Math.round(r.ligne.long / PAS)), L = []; for (let i = 0; i <= n; i++) { const p = r.ligne.a(r.ligne.long * i / n), k = noeud(p.x, p.y); de[k] = r; L.push(k); if (i) lie(L[i - 1], k, r.t === 'c' ? 1.15 : 1); } this.par.set(r.id, L); }
    // les carrefours : deux rues qui se touchent
    const N = this.x.length; for (let i = 0; i < N; i++) for (const j of this.autour(this.x[i], this.y[i])) if (j > i && de[j] !== de[i] && Math.hypot(this.x[i] - this.x[j], this.y[i] - this.y[j]) < Math.max(9, (de[i].l + de[j].l) / 2 + 2.5)) lie(i, j);
    for (const p of PONTS) if (p.de <= annee) { const a = noeud(...p.a), b = noeud(...p.b), A = this.proche(...p.a, i => i !== a && i !== b), B = this.proche(...p.b, i => i !== a && i !== b); lie(a, b); if (A >= 0) lie(a, A); if (B >= 0) lie(b, B); }
    // rien ne reste isolé : chaque morceau est relié au grand réseau par le plus court
    const vu = new Int32Array(this.x.length).fill(-1), tas = []; const inonde = (s, c) => { const P = [s]; vu[s] = c; const L = [s]; while (P.length) { const i = P.pop(); for (const [j] of this.v[i]) if (vu[j] < 0) { vu[j] = c; P.push(j); L.push(j); } } return L; }; const bourg = this.proche(0, 0); tas.push(inonde(bourg, 0)); for (let i = 0; i < this.x.length; i++) if (vu[i] < 0) { const L = inonde(i, tas.length); tas.push(L); let m = 1e9, A = 0, B = 0; for (const a of L) for (let b = 0; b < this.x.length; b++) if (vu[b] >= 0 && vu[b] !== tas.length - 1) { const d = (this.x[a] - this.x[b]) ** 2 + (this.y[a] - this.y[b]) ** 2; if (d < m) { m = d; A = a; B = b; } } lie(A, B); }
    this.memo = new Map();
  }
  autour(x, y) { const L = []; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const q = this.g.get(this.cle(x + i * 14, y + j * 14)); if (q) L.push(...q); } return L; }
  proche(x, y, ok = null) { let m = 1e18, k = -1; const L = this.autour(x, y); for (const S of [L, null]) { if (S && !S.length) continue; const n = S ? S.length : this.x.length; for (let q = 0; q < n; q++) { const i = S ? S[q] : q; if (ok && !ok(i)) continue; const d = (this.x[i] - x) ** 2 + (this.y[i] - y) ** 2; if (d < m) { m = d; k = i; } } if (k >= 0) break; } return k; }
  /** le plus court chemin entre deux nœuds */
  route(a, b) {
    const c = a * 65536 + b; if (this.memo.has(c)) return this.memo.get(c); const n = this.x.length, D = new Float64Array(n).fill(1e18), P = new Int32Array(n).fill(-1), T = [[0, a]], h = i => Math.hypot(this.x[i] - this.x[b], this.y[i] - this.y[b]); D[a] = 0;
    while (T.length) { const [, i] = T[0], f = T.pop(); if (T.length) { let k = 0; for (;;) { const l = 2 * k + 1; if (l >= T.length) break; const m = l + 1 < T.length && T[l + 1][0] < T[l][0] ? l + 1 : l; if (T[m][0] >= f[0]) break; T[k] = T[m]; k = m; } T[k] = f; } if (i === b) break; for (const [j, d] of this.v[i]) { const e = D[i] + d; if (e < D[j] - 1e-9) { D[j] = e; P[j] = i; let k = T.length; const q = [e + h(j), j]; T.push(q); while (k) { const m = k - 1 >> 1; if (T[m][0] <= q[0]) break; T[k] = T[m]; k = m; } T[k] = q; } } }
    const L = []; for (let i = b; i >= 0; i = P[i]) L.push(i); L.reverse(); if (this.memo.size > 6000) this.memo.clear(); this.memo.set(c, L); return L;
  }
  /** un trajet entre deux points : liste de points et longueur */
  trajet(p, q) { const L = this.route(this.proche(p[0], p[1]), this.proche(q[0], q[1])), pts = [[p[0], p[1]], ...L.map(i => [this.x[i], this.y[i]]), [q[0], q[1]]]; let d = 0; const S = [0]; for (let i = 1; i < pts.length; i++) S.push(d += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); return { pts, S, long: d }; }
}
/** la position après s mètres sur un trajet, un peu sur le côté pour ne pas marcher les uns dans les autres */
export function surTrajet(t, s, ecart = 0) { const { pts, S } = t; if (s <= 0) return { x: pts[0][0], y: pts[0][1], dx: 1, dy: 0 }; let i = 1; while (i < pts.length - 1 && S[i] < s) i++; const l = S[i] - S[i - 1] || 1, k = Math.min(1, (s - S[i - 1]) / l), dx = (pts[i][0] - pts[i - 1][0]) / l, dy = (pts[i][1] - pts[i - 1][1]) / l, e = ecart * Math.min(1, s / 6, (t.long - s) / 6 + .001); return { x: pts[i - 1][0] + dx * l * k - dy * e, y: pts[i - 1][1] + dy * l * k + dx * e, dx, dy }; }
