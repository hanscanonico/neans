// La ville en mémoire, et ce que les pages et la maquette en demandent.
import fs from 'node:fs'; import zlib from 'node:zlib';
import { Monde } from '../monde/monde.mjs';
import { PLACES } from '../monde/parcelles.mjs';
import { METIERS } from '../monde/metiers.mjs';
import * as T from '../partage/temps.mjs';
export class Ville {
  /** @param x le fichier d'un état, ou l'état lui-même */
  constructor(x) { const s = typeof x === 'string' ? JSON.parse(zlib.gunzipSync(fs.readFileSync(x))) : x; this.oublies = new Set(s.oublies); this.m = Monde.reprendre(s); this.index(); }
  index() { const { m } = this; this.parNe = null; this.maisons = null; void m; }
  /** les bâtiments, pour la maquette */
  batiments() { return this.m.B.map(b => ({ id: b.id, id_: b.id_, t: b.t, f: b.f, x: +b.x.toFixed(1), y: +b.y.toFixed(1), z: +b.z.toFixed(2), r: +b.r.toFixed(3), w: +b.w.toFixed(1), d: +b.d.toFixed(1), h: b.h, de: b.de, rue: b.rue, num: b.num, nom: b.nom, pub: b.pub ? 1 : undefined, mere: b.mere, etats: b.etats, fin: b.rase ? T.anneeDe(b.fin) : undefined })); }
  donnees() { const { m } = this; return { jour: m.j, places: PLACES, batiments: this.batiments(), boutiques: m.C.filter(Boolean).map(c => [c.b, c.code, Math.round(T.fraction(c.de) * 10) / 10, c.a != null ? Math.round(T.fraction(c.a) * 10) / 10 : null]), dates: this.dates(), pop: Object.entries(m.stats).filter(([a]) => a >= 1674).map(([a, s]) => [+a, s.pop]) }; }
  /** les dates que l'on annonce quand les années défilent : [année, texte, combien d'années l'afficher] */
  dates() { const E = this.m.E, an = t => { const e = E.find(e => e.t === t); return e ? T.anneeDe(e.j) : null; }, L = [[1674, 'Néans devient française'], [1709, 'le Grand Hiver'], [an('grandfeu'), 'le grand incendie', 9], [1784, 'on abat les remparts'], [1789, 'la Révolution'], [1837, 'un nouveau cimetière, hors du bourg'], [an('manufacture'), 'la manufacture d’horlogerie'], [1884, 'le chemin de fer arrive'], [1893, 'la lumière électrique'], [1914, 'la Grande Guerre', 5], [1922, 'le monument aux morts'], [1944, 'la Libération', 5], [1962, 'les premiers immeubles'], [an('faillite'), 'la manufacture ferme'], [1988, 'le supermarché ouvre'], [2020, 'le confinement', 2]]; return L.filter(x => x[0]).sort((a, b) => a[0] - b[0]); }
  /** ceux qui vivent à Néans un jour donné : la fiche dont la maquette tire leur journée */
  gens(j) {
    const { m } = this, L = [], an = T.anneeDe(j), par = new Map(); for (const p of m.P) { if (!p || p.ne > j || p.m != null && p.m <= j) continue; let r = null; for (const q of p.r) { if (q[0] > j) break; r = q; } if (!r || r[1] < 0) continue; let w = null; for (const q of p.w) { if (q[0] > j) break; w = q; } const code = w?.[1] ?? null, f = m.F[r[2]]; L.push([p, r, code, w, f]); if (code && METIERS[code] && /^(vigne|champ|bois)$/.test(METIERS[code].l)) par.set(r[2], METIERS[code].l); }
    const chez = new Map(L.map(([p, r]) => [p.id, r[1]])), siens = (p, b) => { const V = [], pl = (i, k) => { const c = chez.get(i); if (c != null && c !== b && V.length < 6 && !V.some(v => v[0] === c)) V.push([c, k, i]); }; pl(p.mere, 'm'); pl(p.pere, 'p'); for (const i of p.e) if (m.P[i].ne < j - 6000) pl(i, 'e'); for (const q of [p.mere, p.pere]) for (const i of m.P[q]?.e ?? []) if (i !== p.id) pl(i, 'f'); return V.length ? V : undefined; };
    return L.map(([p, r, code, w, f]) => { const M = code ? METIERS[code] : null; let l = null; if (M) { const c = w[2] ? m.C[w[2]] : null; l = c ? c.b : lieu(m, M, p, an, r[1]); } return { i: p.id, s: p.s, ne: p.ne, b: r[1], m: code, l, lf: par.get(r[2]), h: f?.coll === 1 && an > 1978 ? 1 : 0, ab: absent(p, j), n: p.nom, p: p.pr[0], v: siens(p, r[1]) }; });
  }
}
/** parti aux armées à cette date ? */
export const absent = (p, j) => { let a = 0; for (const x of p.x) { if (x[0] > j) break; if (x[1] === 'appele') a = 1; else if (x[1] === 'demobilise') a = 0; } return a; };
const BATS = { manufacture: 'manufacture', meca: 'za2', ecole: 'ecole', commune: 'mairie', bureau: 'mairie', magasin: 'comete', hospice: 'hospice', soin: 'sante', usine: 'za2', banque: 'poste', social: 'hospice' };
/** le lieu de travail d'un métier sans boutique */
export function lieu(m, M, p, an, chez) { const l = M.l; if (/^(vigne|champ|bois|riviere|rue|dehors|loin|suisse)$/.test(l)) return l; if (/^bat:/.test(l)) return m.B.find(b => b.id_ === l.slice(4))?.id ?? chez; const k = BATS[l], b = k ? m.B.find(q => q.id_ === k) : null; if (b && b.vif !== false && b.de <= an) return b.id; return l === 'chez' || l === 'cabinet' || l === 'atelier' || l === 'boutique' || l === 'maitre' || l === 'cafe' ? 'chez' : 'dehors'; }
