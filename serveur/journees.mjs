// Ces derniers jours : ce que chacun a fait, et qui d'autre était là. Rien n'est inventé ici : c'est la journée que la maquette a jouée, relue le lendemain.
import { a, cap, liste, elide } from './recits.mjs';
import { journee, decor } from '../partage/quotidien.mjs';
import { hasard } from '../partage/lieux.mjs';
import * as T from '../partage/temps.mjs';
/** les endroits où l'on se promène et où jouent les enfants : [x, y, comment on y va, comment on y est] */
const COINS = [[-438, -22, 'jusqu’au kiosque à musique', 'autour du kiosque'], [60, 230, 'derrière l’église', 'derrière l’église'], [-120, -640, 'jusqu’à la chapelle Notre-Dame-du-Mont', 'près de la chapelle'], [40, -330, 'au faubourg Saint-Antoine', 'au faubourg Saint-Antoine'], [-250, 300, 'par le chemin de la Combe', 'chemin de la Combe'], [440, 312, 'jusqu’aux ruines du château', 'dans les ruines du château'], [-330, -46, 'sur le boulevard', 'sur le boulevard'], [30, -170, 'jusqu’au pont', 'près du pont'], [-700, -330, 'au bord de la Vernoue, vers la piscine', 'près de la piscine'], [620, 60, 'du côté du stade', 'au stade'], [0, 12, 'sur la place de la République', 'place de la République'], [-70, 122, 'autour de l’église', 'place de l’Église'], [-560, -90, 'rue Gustave-Courbet', 'rue Gustave-Courbet'], [-240, -330, 'rue du Pré-Vernier', 'au Pré-Vernier'], [560, 120, 'au stade', 'au stade'], [-690, -90, 'à la cité', 'au pied du bloc A'], [-20, -160, 'jusqu’au pont', 'près du pont']];
const coin = l => { let k = 0, m = 1e9; COINS.forEach((c, i) => { const d = Math.hypot(c[0] - l[0], c[1] - l[1]); if (d < m) { m = d; k = i; } }); return k; };
const ENSEMBLE = /^(cafe|visite|marche|messe|foot|jeu|courses|promenade)$/, OUVRAGE = /^(travail|fournil|teletravail|loin|ecole|lycee)$/, cle = (l, k) => typeof l === 'number' ? 'b' + l : k === 'foot' || k === 'marche' ? k : Array.isArray(l) ? 'c' + coin(l) : '', h = t => T.heureFr(Math.round(t / 5) * 5), moment = t => t < 700 ? 'le matin' : t < 1075 ? 'l’après-midi' : 'le soir';
export class Journees {
  constructor(ville) { this.v = ville; this.D = new Map(); }
  /** la journée de toute la ville : { par : fiche de chacun, la : qui était où, c : le décor } */
  de(j) {
    let d = this.D.get(j); if (d) return d; const G = this.v.gens(j), c = decor(j, this.v.donnees(), G), par = new Map(), la = new Map();
    for (const p of G) { p.J = journee(p, c); par.set(p.i, p); p.J.forEach(([t, l, k], n) => { if (!ENSEMBLE.test(k)) return; const q = cle(l, k); let L = la.get(q); if (!L) la.set(q, L = []); L.push([p.i, t, p.J[n + 1]?.[0] ?? 1440]); }); }
    this.D.set(j, d = { par, la, c, j }); for (const k of this.D.keys()) if (k < this.v.m.j - 8) this.D.delete(k); return d;
  }
  /** prépare un des sept derniers jours, s'il en manque : appelé de loin en loin, pour ne faire attendre personne */
  chauffe() { for (let j = this.v.m.j - 1; j > this.v.m.j - 8; j--) if (!this.D.has(j)) return void this.de(j); }
}
export const journees = {
  /** qui d'autre était là : d'abord les siens, les voisins, les collègues */
  presents(d, f, [de, l, k, fin], n, connus) {
    const { m, R } = this, p = m.P[f.i], L = []; for (const [i, t, u] of d.la.get(cle(l, k)) ?? []) {
      const s = Math.min(u, fin) - Math.max(t, de); if (i === f.i || s < 12) continue; const q = m.P[i], g = d.par.get(i), F = q.s === 'F', lien = R.parente(p, q), sa = F ? 'sa' : 'son', mot = lien || (g.b === f.b ? `${sa} ${F ? 'voisine' : 'voisin'}` : f.m && g.m && typeof f.l === 'number' && g.l === f.l ? `${sa} collègue` : ''), prox = Math.abs(p.ne - q.ne) / 365;
      if (connus && !mot || k === 'jeu' && !lien && prox > 3.5) continue; L.push([(lien ? 5 : mot ? 3 : 0) + (prox < 4 ? .5 : 0) + s / 400 + hasard(f.i + i, d.j, 171) * .4, `${mot ? mot + ' ' : ''}${R.lien(q)}`]);
    }
    const V = L.sort((x, y) => y[0] - x[0]).slice(0, n); // « ses collègues Anne et Paul », plutôt que « sa collègue Anne et son collègue Paul »
    if (V.length > 1) for (const [mot, des, elles] of [['collègue', 'ses collègues'], ['voisin', 'ses voisins', 'ses voisines']]) { const r = new RegExp(`^s(?:a|on) ${mot}e? `); if (V.every(x => r.test(x[1]))) return V.map((x, i) => x[1].replace(r, i ? '' : (elles && V.every(y => y[1].startsWith('sa ')) ? elles : des) + ' ')); }
    return V.map(x => x[1]);
  },
  /** une journée passée, en une ou deux phrases ; null si la personne n'était pas là */
  journal1(id, j) {
    const d = this.journees.de(j), f = d.par.get(id), { m, R } = this; if (!f || f.ab) return null; const { c } = d, an = c.an, A = (j - f.ne) / 365.25, p = m.P[id], S = [], W = [], O = []; if (A < 3.5) return null;
    f.J.forEach(([t, l, k], n) => { const x = [t, l, k, f.J[n + 1]?.[0] ?? 1440]; if (OUVRAGE.test(k)) W.push(x); else if (!/^(dort|maison|repas)$/.test(k) && l !== f.b) O.push(x); }); if (c.fe) S.push(`${cap(c.fe)}.`);
    if (W.length) {
      const [de, l, k] = W[0], fin = W.at(-1)[3], dedans = `de ${h(de)} à ${h(fin)}`, terre = { vigne: 'À la vigne', champ: 'Aux champs', bois: 'Au bois' }[f.l], chez = [...new Set(W.map(x => x[1]))].slice(0, 2).map(b => this.hote(d, b, id)).filter(Boolean);
      S.push(k === 'ecole' ? `${m.B[l]?.id_ === 'college' ? 'Au collège' : m.B[l]?.id_ === 'maternelle' ? 'À l’école maternelle' : 'À l’école'}.` : k === 'lycee' ? 'Au lycée, à Pontarlier.' : k === 'teletravail' ? 'Au travail à la maison.' : k === 'fournil' ? `Au fournil dès ${h(de)}.` : k === 'loin' ? f.l === 'suisse' ? `Au travail en Suisse, ${dedans}.` : `Au travail hors de Néans, ${dedans}.` : terre ? `${terre} ${dedans}.` : f.m === 'facteur' ? `En tournée ${dedans}.` : typeof f.l !== 'number' && chez.length ? `Au travail chez ${chez.join(', puis chez ')}.` : `Au travail ${dedans}.`);
    } else if (f.m && f.l != null && f.l !== 'chez' && !c.chome) { const w = [...p.w].reverse().find(x => x[0] <= j); if (c.s === 1 && w?.[2]) S.push('La boutique est fermée.'); else if (c.s && c.s < 6) S.push(O.length ? 'En congé.' : 'En congé, à la maison.'); }
    let av = '', ou = null; const sort = W.length ? W.at(-1)[3] : 0; for (const x of O.slice(0, 3)) { const [t, l, k] = x, mo = moment(t), q = this.sortie(d, f, x, an); if (!q) continue; const [s0, avec] = q, s = k === 'jeu' && ou === cle(l, k) ? 'y retourne' : s0; ou = cle(l, k); S.push(`${sort && t >= sort - 5 && t < sort + 50 ? 'En sortant, ' : mo === av ? 'Puis ' : cap(mo) + ', '}${s}${avec.length && k !== 'cafe' && k !== 'messe' ? `${k === 'jeu' ? '' : ','} avec ${liste(avec)}` : ''}.`); if (avec.length && (k === 'cafe' || k === 'messe')) S.push(`${avec.length > 1 ? 'S’y trouvaient' : 'S’y trouvait'} aussi ${liste(avec)}.`); av = mo; }
    if (!S.length || S.length === 1 && c.fe) S.push(f.h ? 'À la maison de retraite.' : 'À la maison.'); return elide(S.join(' '));
  },
  /** qui l'on va voir dans un bâtiment : l'adulte le plus proche par l'âge */
  hote(d, b, sauf) { if (typeof b !== 'number') return null; d.chez ??= new Map(); let L = d.chez.get(b); if (!L) { L = []; for (const q of d.par.values()) if (q.b === b && (d.j - q.ne) / 365.25 > 20) L.push(q.i); d.chez.set(b, L); } const P = this.m.P, ne = P[sauf].ne, i = L.filter(i => i !== sauf).sort((x, y) => Math.abs(P[x].ne - ne) - Math.abs(P[y].ne - ne) || x - y)[0]; return i ? this.R.lien(P[i]) : null; },
  /** une sortie : [la phrase, ceux qui étaient là] */
  sortie(d, f, x, an) {
    const { m, R } = this, [, l, k, fin] = x, p = m.P[f.i], boutique = r => { const y = d.c.bou.find(b => b[0] === l && r.test(b[1])), C = y && m.C.find(q => q && q.b === l && q.code === y[1] && q.de <= d.j && (q.a == null || q.a > d.j)); return C ? R.boutique(C, an) : null; };
    switch (k) {
      case 'cafe': return [`${a(boutique(/^cafetier$/) ?? 'le bar')} jusqu’à ${h(fin)}`, this.presents(d, f, x, 2)];
      case 'visite': case 'veillee': { const v = f.v?.find(y => y[0] === l), q = v && m.P[v[2]], qui = q ? `${R.parente(p, q)} ${R.lien(q)}`.trim() : this.hote(d, l, f.i); return qui ? [`chez ${qui}`, this.presents(d, f, x, 1, 1)] : null; }
      case 'marche': return ['au marché', this.presents(d, f, x, 1, 1)]; case 'messe': return ['à la messe', this.presents(d, f, x, 2, 1)]; case 'foot': return ['un match au stade', this.presents(d, f, x, 2)];
      case 'courses': return [m.B[l]?.id_ === 'comete' ? 'au supermarché Comète' : a(boutique(/./) ?? 'le bourg').replace('au salon de coiffure', 'chez le coiffeur'), this.presents(d, f, x, 1, 1)];
      case 'promenade': return [`une promenade ${COINS[coin(l)][2]}`, this.presents(d, f, x, 1, 1)]; case 'jeu': return [`joue ${COINS[coin(l)][3]}`, this.presents(d, f, x, 2)];
      case 'peche': return ['à la pêche dans la Vernoue', []]; case 'jardin': return ['au jardin', []]; case 'betes': return ['auprès de ses bêtes', []]; case 'aide': return ['un coup de main aux champs', []]; default: return null;
    }
  },
  /** la semaine de quelqu'un, la veille en premier */
  semaine(p) {
    const { m } = this, L = []; for (let j = m.j - 1; j > m.j - 8; j--) { const s = this.journal1(p.id, j); if (s) L.push(`<li><span class="an">${j === m.j - 1 ? 'hier' : T.JOURS[T.semaine(j)]}</span><p>${s}</p></li>`); }
    return L.length ? `<section><h2>Ces derniers jours</h2><ol class="vie jours">${L.join('')}</ol></section>` : '';
  },
};
