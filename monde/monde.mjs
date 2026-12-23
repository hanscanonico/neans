// La ville et ses habitants. Un pas = un mois pour le passé, un jour pour le présent ; les règles sont les mêmes.
// Personne : id, s (H/F), nom, pr (prénoms), ne (jour), nl (lieu de naissance, '' à Néans), pere, mere, orig, g (gènes), st (1 ici, 2 parti, 0 mort), m (jour de mort), ml, mc (cause),
//   u (unions), e (enfants), f (foyer), r (adresses : [jour, bâtiment ou -1, foyer]), w (métiers : [jour, code, commerce]), lit, pa (parrain, marraine), x (faits : [jour, genre, …])
import { createHmac } from 'node:crypto';
import { hasard, table } from '../partage/lieux.mjs';
import { genesDe } from '../partage/silhouette.mjs';
import * as T from '../partage/temps.mjs';
import * as D from './demo.mjs';
import * as N from './noms.mjs';
import { METIERS, LISTE, effectif, partF } from './metiers.mjs';
import { parcelles } from './parcelles.mjs';
import { histoires } from './histoires.mjs';
import { minuteNaissance, minuteMort, minuteNoce, PHASES } from './heures.mjs';

const AN = 365.25, borne = (v, a, b) => v < a ? a : v > b ? b : v, ET = { H: 'F', F: 'H' };
export const PASSANTES = { grande: 5, pont: 3, eglise: 1.4, basse: 1.1, haute: .8, tanneurs: .5, faubourg: .9, gare: 1.8, fosses: 1.4, halle: .3, puits: .3, four: .3, est: .5, ouest: .3 };
const LOGE = { instituteur: 'ecole', gendarme: 'gendarmerie', cheminot: 'gare', meunier: 'moulinpont' }, COLL = { cordelier: 'cordeliers', soeur: 'cordeliers' };
/** combien de foyers tiennent dans un bâtiment */
export function places(b, a) {
  switch (b.t) { case 'ferme': case 'petit': case 'vigneron': case 'villa': case 'pavillon': return 1; case 'recent': return 1; case 'cite': case 'ouvrier': case 'tannerie': return 2; case 'immeuble': return b.h * 2 - 2; case 'bloc': return b.w > 50 ? 36 : 30;
    case 'bourg': return a > 1955 && a < 2005 ? Math.max(1, b.h - 1) : b.h; case 'faubourg': return b.h > 2 ? 2 : 1;
    case 'public': case 'atelier': return b.id_ === 'mairie' ? 1 : b.id_ === 'ecole' ? 3 : b.id_ === 'gendarmerie' ? 7 : b.id_ === 'gare' ? 2 : /^moulin/.test(b.id_) && a < 1955 ? 1 : 0; } return 0;
}
export class Monde {
  constructor(graine = 1674) {
    this.graine = graine; this.secret = ''; this.cle = 0; // depuis l'ouverture du site, un nombre que seul le serveur connaît
    this.j = T.jourDe(1640); this.P = [null]; this.V = []; this.F = [null]; this.Fa = []; this.U = [null]; this.C = [null]; this.E = []; this.nb = {}; this.acc = { arr: 0, dep: 0 }; this.noces = []; this.agenda = []; this.maires = []; this.curés = []; this.stats = {}; this.partis = []; this.absents = []; this.venues = []; // les visiteurs du jour qui se sont installés, à rejouer après un redémarrage
    for (const x of LISTE) this.nb[x.code] = 0;
    this.B = parcelles().map(b => ({ ...b, id_: b.pub ? b.cle : null, f: b.f, foy: [], com: 0, vif: false, etats: [] })); this.bat = Object.fromEntries(this.B.filter(b => b.id_).map(b => [b.id_, b])); this.cal();
  }
  cal() { [this.a, this.mo, this.jo] = T.dateDe(this.j); this.an = T.fraction(this.j); this.cle = this.cleDe(this.j); }
  /** scelle l'avenir : à partir d'ici, chaque tirage dépend aussi du secret */
  scelle(secret) { this.secret = secret; this.cal(); }
  /** la clé d'un jour ou d'une année. Elle ne se déduit ni des autres clés, ni de ce qui est arrivé : c'est une empreinte du secret */
  cleDe(x) { return this.secret ? createHmac('sha256', this.secret).update(String(x)).digest().readInt32LE(0) : 0; }
  /** un nombre au hasard, fixé par la graine, la personne, le jour et l'usage */
  h(id, sel) { return hasard(id * 7 + this.graine, this.cle ? this.j ^ this.cle : this.j, sel); }
  h2(id, sel) { return hasard(id * 7 + this.graine, -99, sel); }
  ev(j, t, o = {}) { this.E.push({ j, t, ...o }); }
  age(p, j = this.j) { return (j - p.ne) / AN; }

  // ——— avancer ———
  avance(jusqua, parJour = false) { while (this.j < jusqua) { this.cal(); const fin = parJour ? this.j + 1 : Math.min(jusqua, T.jourDe(this.mo === 12 ? this.a + 1 : this.a, this.mo === 12 ? 1 : this.mo + 1, 1)); this.pas(fin - this.j); this.j = fin; } this.cal(); }
  pas(n) { const q = this.matin(n); q.sort((x, y) => x[0] - y[0]); for (const [, f] of q) f(); this.trie(); this.concevoir(n); this.rencontres(n); this.travail(n); this.mouvements(n); this.maisons(n); this.trie(); }
  trie() { this.V = this.V.filter(p => p.st === 1); this.Fa = this.Fa.filter(f => !f.fin); }
  /** ce que la période réserve : [jour, geste, minute] */
  matin(n) {
    const { j, a, mo } = this, fin = j + n, q = []; this.lib = null; this.n = n;
    if (mo === 1 && this.jo === 1) this.nouvelAn();
    for (let i = this.agenda.length - 1; i >= 0; i--) if (this.agenda[i].j < fin) { const x = this.agenda.splice(i, 1)[0]; q.push([Math.max(j, x.j), () => this.prevu(x), x.t === 'mort' ? minuteMort(this.P[x.p], x.j) : x.t === 'noce' ? minuteNoce(x.h, x.j, a) : x.t === 'retour' ? PHASES.mouvements : 700]); }
    for (const p of this.V) { // la mort
      if (p.terme && p.terme < fin) q.push([Math.max(j, p.terme), () => this.accoucher(p, Math.max(j, p.terme)), minuteNaissance(p.id, Math.max(j, p.terme))]);
      const A = (j - p.ne) / AN; let r; if (A < 1) { const mois = Math.floor(A * 12); r = mois < 1 ? 0 : D.risque(p.s, 0, a) * D.premierMois(mois, a) * n / 30.44; } else r = D.risque(p.s, Math.floor(A), a) * n / AN; if (!r) continue; r *= D.saison(A, a, mo);
      const [k, c] = D.crise(A, j, n), u = this.h(p.id, 1); if (u < r * k && !(p.abri > j)) { const d = j + Math.floor(this.h(p.id, 2) * n), malade = c && u > r; q.push([d, () => this.mourir(p, d, malade ? c.cause || null : null), minuteMort(p, d)]); } }
    return q;
  }
  /** la journée en cours, à l'heure : fait arriver la prochaine chose prévue avant cette minute ; renvoie sa minute, ou null */
  suite(j, minute) {
    if (this.j > j) return null; if (!this.file) { this.cal(); this.range(); const f = g => () => { this.trie(); g(); this.trie(); }; this.file = [...this.matin(1).map(([, g, m]) => [m, g]), [PHASES.travail, f(() => this.travail(1))], [PHASES.rencontres, f(() => { this.concevoir(1); this.rencontres(1); })], [PHASES.mouvements, f(() => this.mouvements(1))], [PHASES.maisons, f(() => this.maisons(1))], ...this.venues.filter(x => x.j === this.j).map(x => [x.t, () => this.accueillir(x)])].sort((x, y) => x[0] - y[0]); }
    if (!this.file.length || this.j === j && this.file[0][0] > minute) { if (this.j === j) return null; this.trie(); this.j++; this.file = null; this.cal(); return -1; } const [m, g] = this.file.shift(); g(); return m;
  }
  /** remet les listes dans l'ordre où un chargement les met, et refait les comptes du jour. Sans cela, une ville qui tourne depuis une semaine
      et la même ville redémarrée ce matin tireraient les mêmes nombres dans des listes rangées autrement, et ne vivraient pas la même journée */
  range() { this.V = []; this.partis = []; for (const p of this.P) if (p?.st === 1) this.V.push(p); else if (p?.st === 2) this.partis.push(p); this.Fa = this.F.filter(f => f && !f.fin); this.lib = this.cb = null; this.cibles(); }
  /** un visiteur s'installe, maintenant ou quand on rejoue sa journée */
  accueillir(x) { this.trie(); const p = this.emmenager(x); if (x.id && p.id !== x.id) console.error('arrivée rejouée sous un autre numéro', x.id, p.id); return p; }
  prevu(x) { const p = x.p ? this.P[x.p] : null; if (x.t === 'mort') { if (p.st) this.mourir(p, x.j, x.c); } else if (x.t === 'mortloin') { if (p.st === 2) { p.st = 0; p.m = x.j; p.ml = p.ou; p.mc = null; const u = this.union(p); if (u) { u.fin = x.j; u.ff = 'deces'; } } } else if (x.t === 'noce') this.noce(x); else if (x.t === 'retour') { if (p.st === 2) this.revenir(p, x.j); } else if (x.t === 'paix') this.demobiliser(p, x.j); else histoires[x.t]?.(this, x); }
  nouvelAn() {
    const { a } = this; for (const b of this.B) { if (!b.vif && b.de <= a && !((b.a ?? 9999) <= a) && !b.rase) { b.vif = true; b.etats.push([Math.max(1600, b.de), b.h]); } if (b.vif && b.a <= a) this.demolir(b, this.j); }
    for (const p of this.partis) if (p.st === 2 && this.h(p.id, 90) < D.risque(p.s, Math.max(0, Math.floor(this.age(p))), a) * (p.arme ? 1 : 1)) { this.agenda.push({ j: this.j + Math.floor(this.h(p.id, 91) * 365), t: 'mortloin', p: p.id }); } this.partis = this.partis.filter(p => p.st === 2);
    this.stats[a] = { pop: this.V.length, foyers: this.Fa.length, n: 0, d: 0, m: 0, arr: 0, dep: 0 }; histoires.annee(this, a);
  }

  // ——— naître ———
  creer(o) { const p = { id: this.P.length, s: 'H', nom: '', pr: [], ne: 0, nl: '', pere: 0, mere: 0, orig: 'pays', g: null, st: 1, m: null, u: [], e: [], f: 0, r: [], w: [], x: [], ...o }; p.an = T.fraction(p.ne); p.g ??= this.genes(p); p.cel = this.h2(p.id, 5) < D.celibat(p.s, p.an + 25); p.lit = this.h2(p.id, 6) < D.lettre(p.s, p.an) ? 1 : 0; this.P.push(p); return p; }
  /** douze gènes en deux exemplaires, un de chaque parent */
  genes(p) { const g = new Array(24), A = this.P[p.pere]?.g, B = this.P[p.mere]?.g, h = k => hasard(p.id * 3 + this.graine, 4000 + k), al = (G, i, k) => { if (!G) return Math.round(borne(128 + 62 * (h(k) + h(k + 50) + h(k + 100) - 1.5), 0, 255)); return borne(Math.round(G[i * 2 + (h(k) < .5 ? 0 : 1)] + (h(k + 50) - .5) * 14), 0, 255); }; for (let i = 0; i < 12; i++) { g[i * 2] = al(A, i, 200 + i); g[i * 2 + 1] = al(B, i, 300 + i); } return g; }
  accoucher(p, j) {
    const a = T.fraction(j), pere = this.P[p.gp] ?? null, deux = p.deux; p.terme = 0; if (p.st !== 1) return; const nes = [];
    for (let i = 0; i < (deux ? 2 : 1); i++) { if (this.h(p.id, 10 + i) < D.mortNe(a)) { (p.mn ??= []).push(j); continue; } nes.push(this.naitre(p, pere, j, i)); }
    p.db = j; p.dv = nes.length ? nes[0].id : 0; if (deux && nes.length === 2) { nes[0].jum = nes[1].id; nes[1].jum = nes[0].id; }
    if (this.h(p.id, 14) < D.morteDeCouches(a) * (deux ? 2.4 : 1) * (this.age(p, j) > 38 ? 1.6 : 1)) { const d = j + Math.floor(this.h(p.id, 15) ** 2 * 22); this.agenda.push({ j: Math.max(d, this.j + 1), t: 'mort', p: p.id, c: 'des suites de couches' }); }
  }
  naitre(mere, pere, j, i = 0) {
    const a = T.fraction(j), s = this.h(mere.id, 20 + i) < .512 ? 'H' : 'F', U = this.union(mere), leg = U && pere && (U.a === pere.id || U.b === pere.id), marie = leg && U.t === 'mariage', rec = leg || pere && a > 1955 && this.h(mere.id, 23) < .75, o = rec && this.h(mere.id, 24) < .5 ? pere.orig : mere.orig;
    let nom = rec ? pere.nom : mere.nom; if (rec && a > 2005 && !/[ -]/.test(pere.nom + mere.nom)) { const v = this.h(mere.id, 25); if (v < .06) nom = mere.nom; else if (v < .17 && pere.nom !== mere.nom) nom = `${pere.nom} ${mere.nom}`; }
    const p = this.creer({ s, nom, ne: j, pere: pere && (rec || a < 1955 && false) ? pere.id : 0, mere: mere.id, orig: o }); if (pere && !rec) p.gp = pere.id; if (pere && !rec) p.g = this.genes({ id: p.id, pere: pere.id, mere: mere.id }); if (!marie) p.nat = 1;
    p.pa = a < 1975 || this.h(p.id, 26) < .3 ? this.parrains(p, mere, pere, j) : null; p.pr = this.prenoms(p, mere, rec ? pere : null, a); mere.e.push(p.id); if (pere) (rec ? pere.e : (pere.e2 ??= [])).push(p.id);
    this.V.push(p); this.stats[this.a].n++; this.entrer(p, this.F[mere.f], j);
    const q = D.risque(p.s, 0, a) * D.premierMois(0, a) * D.saison(0, a, this.mo) * (mere.deux ? 1.8 : 1); if (this.h(p.id, 27) < q) { const v = this.h(p.id, 28), d = j + Math.floor(v < .35 ? v * 5 : v * v * 27); if (d <= j) this.mourir(p, d, 'peu après sa naissance'); else this.agenda.push({ j: Math.max(d, this.j + 1), t: 'mort', p: p.id, c: null }); }
    return p;
  }
  parrains(p, mere, pere, j) { const fr = q => q ? [...this.P[q.pere]?.e ?? [], ...this.P[q.mere]?.e ?? []].map(i => this.P[i]) : [], gr = [pere, mere].flatMap(q => q ? [this.P[q.pere], this.P[q.mere]] : []).filter(Boolean), oncles = [...fr(pere), ...fr(mere)].filter(q => q !== pere && q !== mere), aines = [...pere?.e ?? [], ...mere.e].map(i => this.P[i]), res = [];
    for (const s of ['H', 'F']) { const ok = q => q && q.id !== p.id && q.s === s && q.st === 1 && q.f && this.age(q, j) >= 13, C = [...(mere.e.length < 2 ? gr : []), ...oncles, ...aines.filter(q => this.age(q, j) > 14), ...gr].filter(ok); let q = C.length ? C[Math.floor(this.h(p.id, 30 + (s === 'H')) ** 1.5 * C.length)] : null; if (!q) for (let k = 0; k < 30 && !q; k++) { const v = this.V[Math.floor(this.h(p.id * 41 + k, 32) * this.V.length)]; if (ok(v) && v !== pere && v !== mere) q = v; } res.push(q?.id ?? 0); } return res; }
  prenoms(p, mere, pere, a) {
    const pris = new Set([...mere.e, ...pere?.e ?? []].map(i => this.P[i]).filter(q => q.st === 1).map(q => q.pr[0])), par = p.pa ? this.P[p.pa[p.s === 'H' ? 0 : 1]] : null, libre = n => n && !pris.has(n), h = k => this.h(p.id, 40 + k), gd = [this.P[pere?.pere], this.P[pere?.mere], this.P[mere.pere], this.P[mere.mere]].filter(q => q && q.s === p.s).map(q => q.pr[0]);
    const mode = k => { const etr = p.orig !== 'pays' && p.orig !== 'france' && h(20) < ((mere.nl && pere?.nl) ? .6 : .22); return etr ? N.prenomDe(p.orig, p.s, a, h(21 + k), .5) : N.prenom(p.s, a, h(1 + k * 3), h(2 + k * 3)); };
    let un = null; const v = h(0), parr = a < 1800 ? .6 : a < 1850 ? .34 : a < 1900 ? .16 : 0; if (par && v < parr && libre(par.pr[0])) un = par.pr[0]; else if (a < 1900 && v > .93 && libre((p.s === 'H' ? pere : mere)?.pr[0])) un = (p.s === 'H' ? pere : mere).pr[0]; for (let k = 0; k < 9 && !un; k++) { const n = mode(k); if (libre(n)) un = n; } un ??= mode(0);
    const L = [un], plus = n => { if (n && !L.includes(n) && L.length < 3) L.push(n); }; if (a >= 1800) { if (h(30) < (a < 1970 ? .8 : .45)) plus(par?.pr[0] ?? gd[0]); if (h(31) < (a < 1970 ? .5 : .5)) plus(gd[Math.floor(h(32) * gd.length)] ?? mode(5)); } return L;
  }

  // ——— mourir ———
  mourir(p, j, cause) {
    j = Math.max(j, p.r.at(-1)?.[0] ?? j, p.x.at(-1)?.[0] ?? j); // un mois avance d'un bloc : la mort ne peut pas précéder ce qui vient d'être écrit
    if (!p.st) return; const ici = p.st === 1, a = T.fraction(j); p.st = 0; p.m = j; p.mc = cause ?? this.cause(p, j); if (!ici) p.ml = p.ou; this.stats[this.a].d += ici ? 1 : 0; p.terme = 0; const u = this.union(p); if (u) { u.fin = j; u.ff = 'deces'; } this.noces = this.noces.filter(x => x.h !== p.id && x.f !== p.id);
    if (ici) { this.quitterMetier(p, j, 'deces'); if (p.f) this.sortir(p, j, true); } this.sansMaire(p, j);
  }
  /** la mairie est vide : on choisit quelqu'un le deuxième dimanche, sauf si un vote est déjà prévu dans les deux mois */
  sansMaire(p, j) { if (this.maires.at(-1)?.[1] !== p.id || this.agenda.some(x => x.t === 'election' && x.j - j < 60)) return; const a = T.fraction(j); let d = j + 8; while (T.semaine(d) !== 0) d++; this.agenda.push({ j: d, t: 'election', c: a < 1800.45 ? 'direct' : a < 1848.5 || a > 1852.5 && a < 1870.7 || a > 1874 && a < 1876.7 ? 'nommé' : undefined, mort: 1 }); }
  cause(p, j) { // ce que l'on écrivait, ou ce que l'on savait
    const a = T.fraction(j), A = this.age(p, j), v = this.h(p.id, 60), m = p.w.at(-1)?.[1], ete = this.mo > 5 && this.mo < 10; if (A < .08) return a < 1950 ? 'de faiblesse' : 'à la maternité';
    const acc = A > 3 && A < 75 && v < (p.s === 'H' ? .06 : .02) * (A > 15 ? 1 : 1.4); if (acc) { const w = this.h(p.id, 61); if (A < 14) return w < .55 ? 'noyé dans la Vernoue' : w < .8 ? 'd’une chute' : a > 1920 ? 'd’un accident de la route' : 'écrasé par une voiture à cheval'; if (a > 1930 && w < .6) return 'd’un accident de la route'; if (m === 'macon' || m === 'couvreur' || m === 'charpentier') return 'tombé d’un toit'; if (m === 'bucheron') return 'écrasé par un arbre'; if (m === 'laboureur' || m === 'valet') return a > 1950 ? 'sous son tracteur' : 'd’un coup de pied de cheval'; if (w < .35) return 'noyé dans la Vernoue'; return a < 1930 ? 'd’une chute dans les rochers' : 'd’un accident'; }
    if (a < 1800) return A < 5 ? (ete ? 'du flux de ventre' : v < .5 ? 'de la petite vérole' : 'de la fièvre') : A > 65 ? 'de vieillesse' : v < .4 ? 'de fluxion de poitrine' : v < .7 ? 'de fièvre' : v < .85 ? 'd’hydropisie' : 'de langueur';
    if (a < 1900) return A < 5 ? (ete ? 'du choléra infantile' : v < .35 ? 'du croup' : v < .6 ? 'de la rougeole' : 'de convulsions') : A > 70 ? 'de vieillesse' : A < 45 && v < .45 ? 'de la phtisie' : v < .7 ? 'de fluxion de poitrine' : v < .85 ? 'de la fièvre typhoïde' : 'd’une attaque';
    if (a < 1950) return A < 5 ? (v < .5 ? 'de gastro-entérite' : 'de broncho-pneumonie') : A > 75 ? 'de vieillesse' : A < 45 && v < .5 ? 'de la tuberculose' : v < .75 ? 'd’une congestion' : 'd’une longue maladie'; return A > 88 ? 'de vieillesse' : v < .34 ? 'd’un cancer' : v < .66 ? 'd’une maladie du cœur' : 'd’une longue maladie';
  }

  // ——— foyers et maisons ———
  union(p) { const i = p.u.at(-1); const u = i ? this.U[i] : null; return u && !u.fin ? u : null; }
  conjoint(p) { const u = this.union(p); return u ? this.P[u.a === p.id ? u.b : u.a] : null; }
  milieu(p) { for (let i = p.w.length - 1; i >= 0; i--) if (p.w[i][1]) return METIERS[p.w[i][1]].c; const q = this.P[p.pere] ?? this.P[p.mere]; for (let i = (q?.w.length ?? 0) - 1; i >= 0; i--) if (q.w[i][1]) return METIERS[q.w[i][1]].c; return 4; }
  metier(p) { return p.w.at(-1)?.[1] ?? null; }
  foyer(b, j, chef, coll = 0) { const f = { id: this.F.length, b: b?.id ?? -1, chef: chef.id, m: [], de: j, fin: null }; if (coll) f.coll = coll; this.F.push(f); this.Fa.push(f); if (b) b.foy.push(f.id); return f; }
  entrer(p, f, j) { if (!f) return; j = Math.max(j, p.r.at(-1)?.[0] ?? j); if (p.f) this.sortir(p, j); f.m.push(p.id); p.f = f.id; p.r.push([j, f.b, f.id]); }
  sortir(p, j, mort = false) { const f = this.F[p.f]; if (!f) return; f.m = f.m.filter(i => i !== p.id); p.f = 0; if (!f.m.length) { this.fermer(f, j); return; } if (f.chef === p.id && !f.coll) this.nouveauChef(f, j, p); }
  fermer(f, j) { f.fin = j; const b = this.B[f.b]; if (b) b.foy = b.foy.filter(i => i !== f.id); this.lib = null; }
  nouveauChef(f, j, ancien) { const c = this.P[ancien.u.length ? (u => u.a === ancien.id ? u.b : u.a)(this.U[ancien.u.at(-1)]) : 0], L = f.m.map(i => this.P[i]); if (c && c.f === f.id) { f.chef = c.id; return; } const g = L.filter(q => this.age(q, j) >= 17 && !q.chez).sort((x, y) => x.ne - y.ne)[0]; if (g) { f.chef = g.id; return; } for (const q of L) this.recueillir(q, j); }
  /** les enfants seuls vont chez un proche, sinon à l'hospice, sinon ailleurs */
  recueillir(p, j) { const e = x => x ? [x.pere, x.mere] : [], gp = [...e(this.P[p.pere]), ...e(this.P[p.mere])], freres = [...this.P[p.pere]?.e ?? [], ...this.P[p.mere]?.e ?? []], oncles = gp.flatMap(i => this.P[i]?.e ?? []), C = [p.pere, p.mere, ...freres, ...gp, ...oncles, ...p.pa ?? []].map(i => this.P[i]).filter(q => q && q !== p && q.st === 1 && q.f && q.f !== p.f && this.age(q, j) >= 19 && !this.F[q.f].coll); const c = C.find(q => this.F[q.f].m.length < 9) ?? C[0]; if (c) { if (this.age(p, j) < 17) p.x.push([j, 'recueilli', c.id]); this.entrer(p, this.F[c.f], j); return; } if (this.age(p, j) >= 15) { this.logerSeul(p, j); return; } const h = this.hospice(); if (h && this.a >= 1806 && this.a < 1970) { p.x.push([j, 'hospice']); this.entrer(p, h, j); } else this.partir(p, j, 'Besançon'); }
  hospice() { return this.F[this.hosp ?? 0] ?? null; }
  logerSeul(p, j) { if (this.a < 1940 && this.h(p.id, 174) < (this.a < 1880 ? .85 : .6) && this.heberger(p, j)) return null; const f = this.foyer(null, j, p); if (p.f) this.sortir(p, j); f.m.push(p.id); p.f = f.id; this.loger(f, j); return f; }
  /** autrefois, quelqu'un de seul prend une chambre chez les autres */
  heberger(p, j) { for (let k = 0; k < 50; k++) { const q = this.V[Math.floor(this.h(p.id * 37 + k, 173) * this.V.length)], f = this.F[q.f]; if (!f || f.fin || f.coll || f.id === p.f || f.m.length > 7 || this.milieu(this.P[f.chef]) === 1) continue; this.entrer(p, f, j); p.log = f.id; return true; } return false; }
  libres() { return this.lib ??= this.vacants(); }
  /** la même liste, refaite : le serveur s'en sert pour ses offres, sans toucher à celle du calcul */
  vacants() { return this.B.filter(b => b.vif && b.foy.length < places(b, this.a) && !(b.pub && !/^(moulinfoulon|mairie)$/.test(b.id_))); }
  attrait(b, c, met, taille) {
    const a = this.a, vieux = a < 1955 ? 1 : a < 1995 ? .5 : .72; let s = 1; switch (b.t) {
      case 'ferme': s = met === 'laboureur' ? 9 : a > 1965 ? 1.2 : .05; break; case 'bourg': s = (/^(grande|pont|eglise)$/.test(b.rue) ? [0, 3, 3, .5, .7, 1.4, 1][c] : b.rue === 'haute' ? [0, .9, 1, 2, 1, 1, 1][c] : [0, .5, 1.3, .8, 1.7, 1, .7][c]) * vieux; break;
      case 'tannerie': s = met === 'tanneur' ? 7 : c === 4 ? 1.1 * vieux : .6 * vieux; break; case 'petit': s = [0, .1, .5, 1, 1.7, .6, .4][c] * vieux; break; case 'vigneron': s = met === 'vigneron' ? 5 : c === 3 ? 1.5 : a > 1965 ? 1.6 : .7 * vieux; break; case 'faubourg': s = met === 'laboureur' ? 3 : [0, .5, 1, 1.4, 1.2, 1, 1][c] * vieux; break;
      case 'immeuble': s = [0, 2, 1.5, .3, .8, 3, 1.6][c] * (a > 1965 ? .6 : 1); break; case 'ouvrier': s = c === 4 && a >= 1872 ? 3.6 : .8 * vieux; break; case 'villa': s = [0, 6, 1.2, .1, .08, .4, 4][c]; break; case 'cite': s = a < 1983 ? (/^(horloger|mecanicien|contremaitre)$/.test(met) ? 6 : c === 4 ? 1.2 : .4) : 1.6; break;
      case 'pavillon': s = [0, 3, 2.6, 2, 2, 3, 3.6][c] * (taille > 2 ? 1.6 : .7); break; case 'recent': s = taille > 2 ? 4 : 2; break; case 'bloc': s = (a < 1976 ? [0, .1, .4, .8, 3.4, 2.6, .8][c] : [0, .05, .4, .6, 2.6, 1.1, .3][c]); break; default: s = .3; } return s * (taille > 4 && (b.t === 'petit' || b.t === 'ouvrier') ? .5 : 1);
  }
  /** cherche un logement pour un foyer, de préférence près des siens */
  loger(f, j, neuf = null) {
    const chef = this.P[f.chef], c = this.milieu(chef), met = this.metier(chef), L = this.libres(), pr = this.P[chef.pere]?.f || this.P[chef.mere]?.f, bp = pr ? this.B[this.F[pr].b] : null; let b = neuf, m = 0; if (!b && L.length) { const n = L.length, k0 = Math.floor(this.h(f.id, 70) * n); for (let i = 0; i < Math.min(n, 70); i++) { const x = L[(k0 + i * 17) % n], v = this.attrait(x, c, met, f.m.length) * (.35 + hasard(f.id, x.id, this.j)) * (bp && Math.hypot(bp.x - x.x, bp.y - x.y) < 120 ? 1.5 : 1); if (v > m) { m = v; b = x; } } }
    if (!b) { const V = this.B.filter(x => x.vif && places(x, this.a) && !x.pub && x.t !== 'pavillon' && x.t !== 'villa'); b = V[Math.floor(this.h(f.id, 71) * V.length)]; } this.installer(f, b, j);
  }
  installer(f, b, j) { const v = this.B[f.b]; if (v) v.foy = v.foy.filter(i => i !== f.id); f.b = b.id; b.foy.push(f.id); if (!b.par && b.de > 1640 && this.a - b.de < 4 && !b.pub && b.t !== 'bloc') b.par = f.chef; for (const i of f.m) { const r = this.P[i].r; r.push([Math.max(j, r.at(-1)?.[0] ?? j), b.id, f.id]); } this.lib = null; }
  demolir(b, j) { b.vif = false; b.fin = j; b.rase = 1; for (const i of [...b.foy]) { const f = this.F[i]; if (f.coll) continue; b.foy = b.foy.filter(k => k !== i); f.b = -1; this.loger(f, j); } if (b.com) this.fermerBoutique(this.C[b.com], j); }

  // ——— s'unir ———
  concevoir(n) {
    const { j, a, mo, an } = this, k = n / 30.44, hum = D.humeur(j), sc = D.saisonConception(a, mo); for (const p of this.V) {
      if (p.s !== 'F' || p.terme) continue; const A = (j - p.ne) / AN; if (A < 15.5 || A > 49.5) continue; const u = this.union(p), c = u ? this.P[u.a === p.id ? u.b : u.a] : null; let f = 0, pere = null;
      if (c && c.st === 1 && !c.absent && c.s === 'H') { if (p.db && (j - p.db) / 30.44 < D.repos(a, this.P[p.dv]?.st === 1)) continue; if (this.h2(p.id, 7) < .045) continue; f = D.feconde(A) * hum * sc * (this.age(c) > 50 ? .6 : 1); if (u.ctl) { const viv = p.e.reduce((s, i) => s + (this.P[i].st ? 1 : 0), 0); f *= viv >= u.vu ? D.fuite(an) : D.attente(an) * (viv || a < 1965 ? 1 : .8); } pere = c; }
      else if (!u && !p.voeu) { const nx = this.noces.find(x => x.f === p.id); if (nx) { f = D.feconde(A) * .3; pere = this.P[nx.h]; } else if (A < 44) f = D.horsUnion(an) * (A > 18 ? 1 : .4) * D.feconde(A) / .12 * (p.e.length ? 1.6 : 1); }
      if (f && this.h(p.id, 80) < f * k) { p.terme = j + 262 + Math.floor(this.h(p.id, 81) * n + this.h(p.id, 82) * 12); p.gp = pere ? pere.id : this.galant(p)?.id ?? 0; p.deux = this.h(p.id, 83) < D.jumeaux ? 1 : 0; if (!u && !this.noces.some(x => x.f === p.id) && p.gp && a < 1975) { const h = this.P[p.gp]; if (!this.union(h) && h.st === 1 && this.h(p.id, 84) < .5 && !this.proches(p, h)) this.fiancer(h, p, 0); } } }
  }
  galant(p) { for (let k = 0; k < 40; k++) { const q = this.V[Math.floor(this.h(p.id * 13 + k, 85) * this.V.length)]; if (q.s === 'H' && !q.voeu && this.age(q) > 17 && this.age(q) < 52 && Math.abs(this.age(q) - this.age(p) - 3) < 9 && !this.proches(p, q) && (!this.union(q) || k > 34)) return q; } return null; }
  proches(p, q) { if (p.pere && p.pere === q.pere || p.mere && p.mere === q.mere) return true; const up = x => { const L = [x.id]; for (const i of [x.pere, x.mere]) if (i) { L.push(i); const y = this.P[i]; if (y.pere) L.push(y.pere); if (y.mere) L.push(y.mere); } return L; }, A = up(p), B = up(q); return A.some(i => B.includes(i)); }
  rencontres(n) {
    const { a, an, j } = this, k = n / 30.44, m0 = D.ageUnionF(an), seuls = []; for (const p of this.V) if (p.s === 'H' && !p.voeu && !p.absent && !this.union(p) && !p.promis && this.age(p) > 18.5 && !(METIERS[this.metier(p)]?.celib)) seuls.push(p); this.seuls = seuls;
    for (const p of this.V) { if (p.voeu || p.promis || this.union(p) || METIERS[this.metier(p)]?.celib) continue; const A = this.age(p); if (A < 16.8) continue; const veuf = p.u.length > 0; let r;
      if (p.s === 'F') r = veuf ? (A < 30 ? .012 : A < 40 ? .0075 : A < 50 ? .0024 : A < 65 && a > 1970 ? .0014 : .0002) : p.cel ? .00025 : .021 / (1 + Math.exp(-(A - (m0 - 4.2)) / 1.35)) * (A > 33 ? Math.max(.12, 1 - (A - 33) / 14) : 1); else r = (veuf ? (A < 45 ? .013 : A < 62 ? .004 : .0004) : p.cel ? .0003 : A > 22 && A < 50 ? .0034 : .0002) * (a > 1950 ? 1.3 : 1); if (this.h(p.id, 100) > r * k) continue;
      if (p.hm ??= an > 1978 && this.h2(p.id, 8) < .032 ? 1 : 0) { const c = this.V.find(q => q !== p && q.s === p.s && q.hm && !this.union(q) && Math.abs(q.ne - p.ne) < 4400) ?? this.etranger(p, p.s); this.vivreEnsemble(p, c, this.jourDu(p.id, n)); continue; }
      const ext = table([1674, .26, 1789, .3, 1900, .36, 1950, .44, 1980, .54, 2026, .58], an); if (p.s === 'H') { this.fiancer(p, this.etranger(p, 'F', true), 1); continue; }
      let h = null; if (this.h(p.id, 101) > ext) { let best = .45; for (let i = 0; i < 46; i++) { const q = seuls[Math.floor(this.h(p.id * 17 + i, 102) * seuls.length)]; if (!q || q.promis || q.st !== 1 || q.cel && !q.u.length && this.h(q.id, 103) > .05 || q.hm) continue; const d = this.age(q) - A - 2.4; if (Math.abs(d) > (A > 30 ? 16 : 11)) continue; if (this.proches(p, q)) continue; const s = Math.exp(-d * d / 38) * (this.milieu(p) === this.milieu(q) ? 1.8 : 1) * (q.u.length && q.e.some(e => this.P[e].st === 1 && this.age(this.P[e]) < 15) ? 2 : 1) * (.5 + this.h(p.id * 19 + i, 104)); if (s > best) { best = s; h = q; } } }
      if (!h && this.h(p.id, 105) < .75) h = this.etranger(p, 'H'); if (h) this.fiancer(h, p, h.st === 3 ? 2 : 0); }
  }
  /** quelqu'un d'ailleurs, encore inconnu des registres (st 3) */
  etranger(p, s, viendra) { const { an } = this, o = this.h(p.id, 110) < (p.orig === 'pays' || p.orig === 'france' ? .1 : .45) ? (p.orig === 'pays' ? N.origine(this.a, this.h(p.id, 111)) : p.orig) : N.origine(Math.min(this.a, 1870), this.h(p.id, 111)), A = borne(this.age(p) + (s === 'H' ? 2.6 : -2.4) + (this.h(p.id, 112) + this.h(p.id, 113) - 1) * 7, 18.5, 75), ne = Math.round(this.j - A * AN); return this.creer({ s, nom: N.nomDe(o, this.h(p.id, 114)), pr: this.prenomsAilleurs(o, s, an - A, p.id), ne, nl: N.lieuDe(o, this.h(p.id, 117)), orig: o, st: 3 }); }
  prenomsAilleurs(o, s, a, k) { const L = [N.prenomDe(o, s, a, this.h(k, 115), this.h(k, 116))]; if (a > 1800 && this.h(k, 118) < .6) { const n = N.prenomDe(o, s, a, this.h(k, 119), .5); if (n !== L[0]) L.push(n); } return L; }
  /** genre : 0 noce ici, 1 noce au pays de la mariée (elle vient), 2 le marié vient d'ailleurs */
  fiancer(h, f, genre) {
    const { a, an, j } = this; if (this.h(f.id, 120) < D.unionLibre(an)) { this.vivreEnsemble(h, f, this.jourDu(f.id, this.n ?? 1)); return; } h.promis = f.promis = 1; let d = j + 20 + Math.floor(this.h(f.id, 121) * 75); if (f.terme) d = Math.min(d, Math.max(j + 16, f.terme - 40)); if (a > 1960) d += 60;
    let best = -1, dd = d; for (let k = 0; k < 75; k++) { const e = d + k, [, m] = T.dateDe(e), s = T.semaine(e); if (a < 1900 && T.tempsClos(e) || T.ferie(e) || T.confine(e)) continue; const js = a < 1880 ? [.02, .9, 2.2, 1.2, .7, .15, .3][s] : a < 1920 ? [.02, .8, 1.1, .8, .8, .2, 2.2][s] : [.01, .1, .1, .1, .1, .35, 4][s], v = js * D.moisMariage(a, m) * (.4 + hasard(f.id, e, 122)) - (f.terme ? k * .03 : 0); if (v > best) { best = v; dd = e; } } const x = { j: dd, t: 'noce', h: h.id, f: f.id, g: genre }; this.noces.push(x); this.agenda.push(x);
  }
  noce(x) { this.noces = this.noces.filter(y => y !== x); const h = this.P[x.h], f = this.P[x.f]; h.promis = f.promis = 0; if (!(h.st === 1 || h.st === 3) || !(f.st === 1 || f.st === 3) || this.union(h) || this.union(f) || h.absent) return; this.marier(h, f, x.j, x.g); }
  nouvelleUnion(a, b, j, t, o = {}) { const an = T.fraction(j), u = { id: this.U.length, a: a.id, b: b.id, j, t, fin: null, ctl: this.h(b.id, 130) < D.limite(an), vu: Math.max(0, Math.round(D.vouloir(an) + (this.h(b.id, 131) + this.h(b.id, 132) + this.h(b.id, 133) - 1.5) * 2.1)), ...o }; this.U.push(u); a.u.push(u.id); b.u.push(u.id); return u; }
  marier(h, f, j, genre) {
    const an = T.fraction(j), u = this.nouvelleUnion(h, f, j, 'mariage', { lieu: genre === 1 ? f.nl : '', tem: genre === 1 ? null : this.temoins(h, f, j) }); if (genre !== 1) this.stats[this.a].m++; for (const i of f.e) if (this.P[i].gp === h.id && !this.P[i].pere) { const e = this.P[i]; e.pere = h.id; e.x.push([j, 'legitime']); e.nom = h.nom; h.e.push(i); }
    const reste = genre !== 2 || this.h(f.id, 134) < table([1674, .4, 1850, .44, 1950, .42, 1980, .5, 2026, .52], an); if (!reste) { h.st = 2; h.ou = h.nl; this.partis.push(h); this.partir(f, j, h.nl); return; } this.installerCouple(h, f, j);
  }
  temoins(h, f, j) { const L = []; for (const p of [h, f]) for (const q of [...this.P[p.pere]?.e ?? [], ...[this.P[p.pere], this.P[p.mere]].flatMap(x => this.P[x?.pere]?.e ?? [])].map(i => this.P[i])) if (q && q !== h && q !== f && q.st === 1 && this.age(q, j) >= 21 && (this.a > 1897 || q.s === 'H') && !L.includes(q.id) && L.length < 3) L.push(q.id); for (let k = 0; k < 60 && L.length < 4; k++) { const q = this.V[Math.floor(this.h(f.id * 23 + k, 135) * this.V.length)]; if (q.st === 1 && (this.a > 1897 || q.s === 'H') && this.age(q, j) >= 25 && q !== h && q !== f && !L.includes(q.id)) L.push(q.id); } return L; }
  installerCouple(h, f, j) {
    const an = T.fraction(j); for (const p of [h, f]) if (p.st === 3) { p.st = 1; this.V.push(p); this.stats[this.a].arr++; p.arr = j; } const chefDe = p => p.f && this.F[p.f].chef === p.id && !this.F[p.f].coll, suivre = (p, F0) => { const F = this.F[F0]; for (const i of p.e) { const e = this.P[i]; if (e.st === 1 && e.f && e.f !== F0 && this.age(e, j) < 16 && this.F[e.f].m.includes(p.id)) this.entrer(e, F, j); } };
    const pc = table([1674, .4, 1789, .34, 1850, .24, 1900, .13, 1950, .12, 1965, .04, 2026, .01], an), chez = p => p.f && !this.F[p.f].coll && !p.chez && !loges.includes(p) ? this.F[p.f] : null; let F = null;
    for (const p of [h, f]) { if (p.chez) { p.chez = 0; this.quitterMetier(p, j, 'noce'); } } const loges = [h, f].filter(p => p.log && p.log === p.f);
    if (chefDe(h)) F = this.F[h.f]; else if (chefDe(f)) F = this.F[f.f]; else if (this.h(f.id, 136) < pc) F = chez(h) ?? chez(f); if (F) { for (const p of [h, f]) if (p.f !== F.id) { const av = p.f; if (av) suivre(p, F.id); this.entrer(p, F, j); } return; }
    F = this.foyer(null, j, h); for (const p of [h, f]) { if (p.f) { suivre(p, F.id); this.sortir(p, j); } F.m.push(p.id); p.f = F.id; } this.loger(F, j); for (const p of [h, f]) if (!this.metier(p) && p.arr === j) this.embaucher(p, j);
  }
  vivreEnsemble(a, b, j) { if (a.s === 'F' && b.s === 'H') [a, b] = [b, a]; if (a.st === 0 || b.st === 0) return; this.nouvelleUnion(a, b, j, 'libre', {}); this.installerCouple(a, b, j); }
  separer(u, j, an) { u.fin = j; u.ff = u.t === 'mariage' ? 'divorce' : 'rupture'; const a = this.P[u.a], b = this.P[u.b]; if (a.st !== 1 || b.st !== 1 || a.f !== b.f) return; const part = this.h(a.id, 140) < .6 ? a : b, reste = part === a ? b : a, F = this.F[a.f]; if (this.h(part.id, 141) < .35) { this.partir(part, j); return; } const G = this.foyer(null, j, part); this.sortir(part, j); G.m.push(part.id); part.f = G.id; for (const i of part.e) { const e = this.P[i]; if (e.st === 1 && e.f === F.id && this.age(e, j) < 18 && this.h(e.id, 142) < (part.s === 'F' ? .8 : .18)) { this.sortir(e, j); G.m.push(e.id); e.f = G.id; } } this.loger(G, j); void reste; void an; }

  // ——— travailler ———
  quitterMetier(p, j, raison) { const w = p.w.at(-1); if (!w || !w[1]) return; j = Math.max(j, w[0]); this.nb[w[1]]--; p.w.push([j, null, 0, raison]); if (p.chez && raison !== 'deces') p.chez = 0; if (w[1] === 'fabricant' && raison !== 'ferme') return histoires.heriter(this, p, j); const c = w[2] ? this.C[w[2]] : null; if (!c || c.a) return; c.t.at(-1)[2] = j; const x = METIERS[c.code], cj = p.u.length ? this.P[(u => u.a === p.id ? u.b : u.a)(this.U[p.u.at(-1)])] : null, A = q => this.age(q, j), S = [...p.e.map(i => this.P[i]).filter(q => q.st === 1 && !q.absent && A(q) > 17 && A(q) < 58 && (this.a > 1940 || q.s === 'H') && (!this.metier(q) || this.milieu(q) > 1)).sort((u, v) => (this.metier(v) === c.code) - (this.metier(u) === c.code) || u.ne - v.ne)]; let s = null; if (cj && cj.st === 1 && A(cj) < 62 && raison === 'deces' && x.c !== 1 && this.h(p.id, 150) < .7) s = cj; else if (S.length && this.h(p.id, 151) < borne(x.h ?? 2, 0, 10) / 11 * (this.a > 1960 ? .6 : 1)) s = S[0]; if (s && effectif(x, this.an) >= this.nb[c.code] + .3) { if (this.metier(s)) this.quitterMetier(s, j, 'reprise'); this.prendre(s, c.code, j, c); } }
  prendre(p, code, j, com = null, reste = false) {
    j = Math.max(j, p.w.at(-1)?.[0] ?? j); const x = METIERS[code]; this.nb[code]++; let c = com; if (x.b && !c) { c = this.C.find(k => k && !k.a && k.code === code && k.t.at(-1)?.[2]) ?? this.ouvrir(code, p, j); } p.w.push([j, code, c?.id ?? 0]); if (c) { c.t.push([j, p.id, null]); if (c.t.length > 1 && this.h(c.id, 160) < .7) c.nom = null; const F = this.F[p.f], b = this.B[c.b]; if (!reste && F && F.b !== c.b && F.chef === p.id && b.foy.length < places(b, this.a) + (this.a < 1920 ? 1 : 0) && (this.a < 1965 || this.h(p.id, 161) < .4)) this.installer(F, b, j); }
    if (x.celib) { p.voeu = 1; p.cel = true; } if (x.chez) this.placer(p, j); const l = LOGE[code]; if (l && this.bat[l].vif && p.f && this.F[p.f].chef === p.id && this.a < 1995 && this.bat[l].foy.length < places(this.bat[l], this.a)) this.installer(this.F[p.f], this.bat[l], j);
  }
  /** les domestiques vivent chez leurs maîtres */
  placer(p, j) { const F = this.F, ok = f => f && !f.fin && !f.coll && f.m.length < 10 && f.id !== p.f && (c => c && [1, 2, 3].includes(this.milieu(c)) && this.age(c, j) > 27)(this.P[f.chef]); for (let k = 0; k < 60; k++) { const q = this.V[Math.floor(this.h(p.id * 29 + k, 170) * this.V.length)], f = F[q.f]; if (!ok(f)) continue; const c = this.milieu(this.P[f.chef]), m = this.metier(this.P[f.chef]); if ((p.s === 'H' ? m === 'laboureur' ? 1 : .15 : c === 1 ? 1 : c === 2 ? .45 : .25) < this.h(p.id * 31 + k, 171)) continue; if (F[p.f]?.chef === p.id && F[p.f].m.length > 1) return; p.chez = f.id; this.entrer(p, f, j); return; } }
  ouvrir(code, p, j) {
    const g = /^(garagiste|marechal|charron)$/.test(code), R = g ? { ouest: 2, est: 3, faubourg: 3, fosses: 2, gare: 2, basse: .6 } : PASSANTES, la = this.B[this.F[p.f]?.b]; let b = la && la.vif && !la.com && !la.pub && R[la.rue] && this.h(p.id, 180) < .55 ? la : null, m = 0; if (!b) for (const x of this.B) if (x.vif && !x.com && !x.pub && R[x.rue] && /^(bourg|petit|faubourg|immeuble|tannerie)$/.test(x.t)) { const v = R[x.rue] * (.12 + hasard(x.id, p.id, 181)) * (x.foy.length < places(x, this.a) ? 1.5 : .5) * (x.rue === 'grande' && Math.abs(x.x) < 130 ? 1.7 : 1); if (v > m) { m = v; b = x; } }
    const c = { id: this.C.length, code, b: b.id, de: j, a: null, nom: null, t: [] }; this.C.push(c); b.com = c.id; return c;
  }
  fermerBoutique(c, j) { c.a = j; const b = this.B[c.b]; if (b.com === c.id) b.com = 0; const t = c.t.at(-1); if (t && !t[2]) { t[2] = j; const p = this.P[t[1]]; if (p.st === 1 && p.w.at(-1)?.[2] === c.id) { this.nb[c.code]--; p.w.push([j, null, 0, 'ferme']); } } }
  cibles() { const a = this.an; if (this.cb?.j === this.a * 12 + this.mo) return this.cb; let S = 0, So = 0; const c = {}; for (const x of LISTE) { const n = c[x.code] = effectif(x, a); x.souple ? So += n : S += n; } let act = 0; for (const p of this.V) if (this.actif(p)) act++; const k = borne((act * .955 - S) / Math.max(1, So), .25, 3.2), k2 = borne(act * .955 / (S + So * k), .72, 1); for (const x of LISTE) c[x.code] *= x.souple ? k : x.b || x.c === 1 || c[x.code] < 7 ? 1 : k2; this.cb = { j: this.a * 12 + this.mo, c, act }; return this.cb; }
  debut() { return table([1640, 12, 1850, 13, 1882, 13.2, 1937, 14.2, 1959, 15.4, 1972, 17, 1990, 18.8, 2026, 19.4], this.an); }
  actif(p) { const A = this.age(p); if (A < this.debut() || A > 74 || p.retr || p.voeu && !this.metier(p)) return false; if (p.s === 'H') return true; return this.h2(p.id, 9) < D.femmesActives(this.an, !!this.union(p) && p.e.some(i => this.P[i].st === 1)) || this.metier(p) != null && this.a > 1960; }
  embaucher(p, j) {
    const { c } = this.cibles(), A = this.age(p, j), par = [this.P[p.pere], this.P[p.mere], this.P[this.union(p)?.a === p.id ? 0 : this.union(p)?.a]].filter(Boolean), pm = new Set(par.flatMap(q => q.w.map(w => w[1])).filter(Boolean)), mp = par[0] ? this.milieu(par[0]) : 4, ex = new Set(p.w.map(w => w[1])), marie = !!this.union(p); let s = 0; const L = [];
    for (const x of LISTE) { const d = c[x.code] - this.nb[x.code]; if (d <= (x.b || x.c === 1 ? .45 : 0) || x.venu || x.heritier || A < x.age - .5 || x.max && (A > x.max || marie || p.e.length)) continue; const f = partF(x, this.an), sx = p.s === 'F' ? f : x.f.length > 1 && f >= .999 ? 0 : 1 - f; if (sx <= .004) continue; if ((x.c === 1 || x.c >= 5) && !p.lit) continue; const w = (x.b ? d * 2 : d) * sx * (pm.has(x.code) ? x.h ?? 2 : 1) * (x.c === mp ? 2 : 1) * ((x.c === 1 || x.c === 6) && !(mp === 1 || mp === 6 || mp === 2 || mp === 5) ? .3 : 1) * (ex.has(x.code) ? 3 : 1) * (x.age > 21 && A > 45 ? .3 : 1); s += w; L.push([x.code, s]); }
    if (!s) return false; const v = this.h(p.id, 190) * s; for (const [k, t] of L) if (v < t) { this.prendre(p, k, j); return true; } return false;
  }
  travail(n) {
    const { j, a, an } = this, k = n / 30.44, { c } = this.cibles(), ret = D.retraite(an), deb = this.debut();
    for (const p of this.V) { const m = this.metier(p), A = this.age(p), j = this.jourDu(p.id, n); if (m) { const x = METIERS[m], trop = this.nb[m] - c[m]; if (x.celib) { if (trop > .5 && this.h(p.id, 201) < .5 * k) { this.quitterMetier(p, j, 'suppression'); this.partir(p, j); } continue; } if (A > ret - 1 && this.h(p.id, 200) < (A > ret + 1 ? .12 : .05) * (a < 1945 && x.c !== 5 ? .3 : 1) * k) { p.retr = 1; this.quitterMetier(p, j, 'retraite'); continue; } if (p.s === 'F' && a < 1965 && p.e.length && !x.b && this.h(p.id, 202) < .02 * k && this.h2(p.id, 9) > D.femmesActives(an, true)) { this.quitterMetier(p, j, 'foyer'); continue; } if (trop > 1 && this.h(p.id, 203) < borne(trop / this.nb[m], 0, 1) * .3 * k) { const co = p.w.at(-1)[2]; this.quitterMetier(p, j, 'suppression'); if (co && !this.C[co].a && this.C[co].t.at(-1)[2]) this.fermerBoutique(this.C[co], j); } else if (x.max && A > x.max) this.quitterMetier(p, j, 'âge'); continue; }
      if (A < deb || p.absent || !this.actif(p)) continue; if (this.h(p.id, 204) < (A < deb + 1.5 ? .3 : .22) * k) this.embaucher(p, j); }
    for (const x of this.C) if (x && !x.a && x.t.at(-1)?.[2] && (this.nb[x.code] >= c[x.code] - .3 || j - x.t.at(-1)[2] > 500)) this.fermerBoutique(x, x.t.at(-1)[2]);
  }

  // ——— partir, arriver ———
  partir(p, j, dest) { if (p.st !== 1) return; j = Math.max(j, p.r.at(-1)?.[0] ?? j); const c = this.conjoint(p); p.st = 2; p.ou = dest ?? N.destination(this.a, this.h(p.id, 210), this.h(p.id, 211)); this.quitterMetier(p, j, 'depart'); this.sortir(p, j); p.r.push([j, -1, 0, p.ou]); this.partis.push(p); this.stats[this.a].dep++; this.noces = this.noces.filter(x => x.h !== p.id && x.f !== p.id); p.promis = 0; p.terme = 0; void c; this.sansMaire(p, j); }
  partirEnsemble(f, j) { const d = N.destination(this.a, this.h(f.id, 212), this.h(f.id, 213)); for (const i of [...f.m]) { const p = this.P[i]; if (p.chez) { p.chez = 0; this.quitterMetier(p, j, 'depart'); this.recueillir(p, j); } else this.partir(p, j, d); } }
  revenir(p, j) { p.st = 1; p.retr = this.age(p, j) > 60 ? 1 : 0; this.V.push(p); this.stats[this.a].arr++; const c = this.conjoint(p); p.x.push([j, 'retour', p.ou]); const par = [p.pere, p.mere].map(i => this.P[i]).find(q => q?.st === 1 && q.f); if (par && this.age(p, j) < 45 && !(c?.st === 2)) this.entrer(p, this.F[par.f], j); else { const F = this.foyer(null, j, p); F.m.push(p.id); p.f = F.id; if (c && c.st === 2) { c.st = 1; this.V.push(c); this.stats[this.a].arr++; F.m.push(c.id); c.f = F.id; if (!c.r.length) c.arr = j; } this.loger(F, j); } }
  /** l'envie de partir : ceux qui viennent d'arriver repartent souvent, les vieilles familles rarement */
  jourDu(id, n) { return n < 2 ? this.j : this.j + Math.floor(hasard(id, this.j, 911) * n); } // un jour du mois, pas toujours le premier
  attache(p) { if (p.venu) return .3; if (p.nl) { const y = (this.j - (p.arr ?? p.r[0]?.[0] ?? this.j)) / AN; return y < 4 ? 2.6 : y < 12 ? 1 : .4; } const A = this.P[p.pere], B = this.P[p.mere], n = (A && !A.nl ? 1 : 0) + (B && !B.nl ? 1 : 0); return n === 2 ? .1 : n ? .17 : .42; }
  mouvements(n) {
    const { j, a, an } = this, k = n / 30.44, pop = this.V.length, e = D.cible(an) - pop, ch = pop * table([1674, .011, 1800, .013, 1850, .018, 1900, .024, 1950, .028, 1975, .044, 1995, .05, 2026, .058], an) / 12, crise = D.CRISES.some(c => c.de < 0 && j >= c.de && j < c.a); this.acc.arr += (ch + Math.max(0, e) / (a < 1674 ? 30 : 20) * (crise ? .2 : 1)) * k; this.acc.dep += (ch + Math.max(0, -e) / 20) * k;
    for (const x of LISTE) if (x.venu || x.c === 1 || x.code === 'instituteur') { const c = this.cibles().c[x.code]; if (x.venu && c - this.nb[x.code] > .5 || c - this.nb[x.code] > .8 && this.h(x.n[0] + x.code.length, 220) < .12 * k) this.acc.arr -= this.arriver(j, x.code); }
    let g = 0; while (this.acc.arr >= 1 && g++ < 60) this.acc.arr -= this.arriver(j + Math.floor(this.h(g, 221) * n), null, g); g = 0;
    while (this.acc.dep >= 1 && g++ < 420) { const p = this.V[Math.floor(this.h(g, 222) * this.V.length)]; if (p.st !== 1 || p.absent || p.promis || p.abri || p.terme || !p.f) continue; const A = this.age(p), F = this.F[p.f], seul = !this.union(p), d = j + Math.floor(this.h(g, 224) * n), m = this.metier(p), stable = METIERS[m]?.b || METIERS[m]?.c === 1 || m === 'laboureur' ? .15 : 1; if (F.coll || A < 15 || A > 68) continue; if (seul && !p.e.length && A < 34 && F.chef !== p.id) { if (this.h(g, 223) < (A < 18 ? .25 : 1) * (a > 1965 ? 1 : stable) * Math.min(1, .16 + 1.1 * this.attache(p))) { this.partir(p, d); this.acc.dep--; } } else if (F.chef === p.id && this.h(g, 223) < (a > 1965 ? A > 50 ? .07 : .3 : .42) * stable * (m ? 1 : 1.6) * (c => c && c.f === p.f ? Math.min(this.attache(p), this.attache(c)) : this.attache(p))(this.conjoint(p))) { this.acc.dep -= F.m.length; this.partirEnsemble(F, d); } }
    if (this.partis.length > 40 && this.h(7, 225) < .5 * k * pop / 2500) { const p = this.partis[Math.floor(this.h(7, 226) * this.partis.length)], A = this.age(p); if (p.st === 2 && !p.arme && !p.nl && (A > 57 && (a < 1995 || this.h(7, 229) < .4) || A < 40 && A > 18) && p.r.length && j - p.r.at(-1)[0] > 700 && j - p.r.at(-1)[0] < 365 * 45) { this.revenir(p, j + Math.floor(this.h(7, 227) * n)); this.acc.arr--; } }
    if (n < 5 && this.h(8, 228) > .2) return; const age = a > 1945 ? .0125 : .0016; for (const p of this.V) { const A = this.age(p); if (p.st !== 1 || !p.f || p.absent) continue; const F = this.F[p.f]; if (F.coll) continue; if (A > 19 && A < 34 && F.chef !== p.id && !this.union(p) && !p.chez && this.h(p.id, 230) < age * k * (n < 5 ? 5 : 1)) { this.logerSeul(p, this.jourDu(p.id, n)); continue; } if (A > 71 && F.m.length === 1 && this.h(p.id, 231) < table([1674, .03, 1900, .02, 1960, .006, 2026, .0008], an) * k) { const e = p.e.map(i => this.P[i]).find(q => q.st === 1 && q.f && q.f !== p.f && !this.F[q.f].coll); if (e) { this.entrer(p, this.F[e.f], this.jourDu(p.id, n)); continue; } } const H = this.hospice(); if (H && a > 1850 && A > 74 && H.m.length < (a < 1979 ? 22 : 74) && this.h(p.id, 232) < (A > 90 ? .02 : A > 84 ? .009 : .0022) * (F.m.length > 1 ? .4 : 1) * (a < 1979 ? .3 : 1) * k) { const d = this.jourDu(p.id, n); p.x.push([d, 'hospice']); this.entrer(p, H, d); } }
  }
  /** une arrivée : quelqu'un, un couple ou une famille ; renvoie le nombre de personnes */
  arriver(j, code = null, g = 0) {
    const { an, a } = this, h = k => this.h(9000 + g * 37 + (code ? code.length * 101 + code.charCodeAt(0) * 7 : 0) + this.P.length, k), x = code ? METIERS[code] : null, o = x && (x.c === 1 || x.venu) ? (h(300) < .55 ? 'pays' : 'france') : N.origine(a, h(301)), seul = x?.celib || (!x || !x.venu) && h(302) < (a < 1850 ? .55 : a < 1950 ? .42 : .4), s = x ? (partF(x, an) > h(303) ? 'F' : 'H') : h(303) < (seul ? .56 : .85) ? 'H' : 'F', A = x?.celib ? 25 + h(304) * 28 : x ? Math.max(x.age + 1, 26 + h(304) * 16) : seul ? 17.5 + h(304) * (a > 1970 ? 22 : 12) : 24 + h(304) * h(305) * 26 + (a > 1975 && h(306) < (a < 1995 ? .34 : .17) ? 27 : 0), lieu = N.lieuDe(o, h(307)), nom = N.nomDe(o, h(308)), ne = Math.round(j - A * AN), p = this.creer({ s, nom, pr: this.prenomsAilleurs(o, s, an - A, this.P.length + 5000), ne, nl: lieu, orig: o, arr: j }); this.V.push(p); this.stats[a].arr++; if (x) p.lit = x.c === 1 || x.c >= 5 ? 1 : p.lit;
    if (x?.celib) { this.nb[code]++; p.w.push([j, code, 0]); p.voeu = 1; if (code === 'cure') { this.curés.push([j, p.id]); this.logerSeul(p, j); } else { const b = this.bat[COLL[code]]; let F = b.foy.map(i => this.F[i]).find(f => f.coll); if (!F) { F = this.foyer(b, j, p, code === 'soeur' ? 'hospice' : 'couvent'); if (code === 'soeur') this.hosp = F.id; } this.entrer(p, F, j); } return 1; }
    if (seul && !code && this.logerSeul(p, j) === null) { this.embaucher(p, j); return 1; } const F = p.f ? this.F[p.f] : this.foyer(null, j, p); if (!p.f) { F.m.push(p.id); p.f = F.id; } let k = 1; if (!seul) { const s2 = ET[s], A2 = borne(A + (s === 'H' ? -2.3 : 2.3) + (h(309) - .5) * 6, 18, 80), o2 = h(310) < .8 ? o : 'pays', q = this.creer({ s: s2, nom: N.nomDe(o2, h(311)), pr: this.prenomsAilleurs(o2, s2, an - A2, this.P.length + 7000), ne: Math.round(j - A2 * AN), nl: h(312) < .5 ? lieu : N.lieuDe(o2, h(313)), orig: o2, arr: j }); this.V.push(q); F.m.push(q.id); q.f = F.id; k++; this.stats[a].arr++; const [M, W] = s === 'H' ? [p, q] : [q, p], aw = this.age(W, j), d = aw > 36 ? aw - 20 - h(314) * 13 : Math.min(aw - 19, h(314) * 14), ju = Math.round(j - Math.max(.3, d) * AN), marie = h(315) > D.unionLibre(an - d) * .6; this.nouvelleUnion(M, W, ju, marie ? 'mariage' : 'libre', { lieu });
      const U = this.U.at(-1); let t = ju + 300 + Math.floor(h(316) * 400); for (let i = 0; i < 9 && t < j - 40 && this.age(W, t) < 44; i++) { if (i >= (U.ctl ? U.vu : 9)) break; if ((j - t) / AN < 19 && h(320 + i) > (a < 1850 ? .3 : .08)) { const sx = h(330 + i) < .512 ? 'H' : 'F', e = this.creer({ s: sx, nom: M.nom, ne: t, nl: lieu, pere: M.id, mere: W.id, orig: o, arr: j }); e.pr = this.prenoms(e, W, M, T.fraction(t)); M.e.push(e.id); W.e.push(e.id); W.db = t; W.dv = e.id; this.V.push(e); F.m.push(e.id); e.f = F.id; k++; this.stats[a].arr++; } t += Math.floor((a < 1880 ? 760 : 1000) + h(340 + i) * 520); } }
    if (F.b < 0) this.loger(F, j); if (A > D.retraite(an)) p.retr = 1; else if (code) this.prendre(p, code, j); else this.embaucher(p, j); return k;
  }
  /** quelqu'un qu'un visiteur fait venir : il a choisi le visage, le nom, l'âge, le métier et la maison. Ensuite, la ville en fait ce qu'elle veut.
      Sa venue prend la place d'une arrivée ordinaire : la ville ne grossit pas */
  emmenager({ s, prenom, nom, age, de, orig = 'france', b, m = null, v }) {
    const { j } = this, p = this.creer({ s, nom, pr: [prenom], ne: Math.round(j - (age + .02 + .95 * hasard(v, j, 77)) * AN), nl: de, orig, arr: j, g: genesDe(v), vis: v, venu: 1 }); this.V.push(p); this.stats[this.a].arr++; this.acc.arr = Math.max(-20, this.acc.arr - 1);
    const F = this.foyer(null, j, p); F.m.push(p.id); p.f = F.id; this.installer(F, this.B[b]?.vif ? this.B[b] : this.vacants()[0], j); if (m === 'retraite') p.retr = 1; else if (METIERS[m]) this.prendre(p, m, j, null, true); else this.embaucher(p, j); return p;
  }
  /** déménagements, maisons neuves, divorces, couples qui se marient enfin */
  maisons(n) {
    const { j, a, an } = this, k = n / 30.44, neufs = this.B.filter(b => b.vif && !b.pub && !b.foy.length && a - b.de < 6 && b.de > 1674 && b.t !== 'annexe'); for (const b of neufs) { if (this.h(b.id, 400) > .24 * k) continue; let best = null, m = .3; for (let i = 0; i < 34; i++) { const p = this.V[Math.floor(this.h(b.id * 43 + i, 401) * this.V.length)], F = this.F[p.f]; if (!F || F.coll || F.b === b.id || a - this.B[F.b]?.de < 8 && this.B[F.b].t !== 'bloc') continue; const c = this.P[F.chef], v = this.attrait(b, this.milieu(c), this.metier(c), F.m.length) * (this.age(c) < 46 ? 1.6 : .5) * (this.C.length && c.w.at(-1)?.[2] ? .15 : 1) * (.4 + this.h(b.id * 47 + i, 402)); if (v > m) { m = v; best = F; } } if (best) this.installer(best, b, j + Math.floor(this.h(b.id, 403) * n)); }
    const dm = table([1674, .0016, 1850, .0028, 1950, .0032, 1970, .0055, 2026, .006], an); for (const f of [...this.Fa]) { if (f.fin || f.coll) continue; const v = this.h(f.id, 410), c = this.P[f.chef], A = this.age(c); if (v < dm * k * (a < 2027 ? 1 : A < 32 ? 1.7 : A < 45 ? 1.1 : A < 60 ? .7 : .25)) { // passé soixante ans, on ne déménage plus guère
      if (!(c.w.at(-1)?.[2]) && this.metier(c) !== 'laboureur' && c.st === 1 && this.B[f.b]?.t !== 'ferme') this.loger(f, j + Math.floor(this.h(f.id, 411) * n)); } }
    if (a >= 1792) for (const p of this.V) { if (p.s !== 'H' && !p.hm || p.st !== 1) continue; const u = this.union(p); if (!u || u.a !== p.id) continue; if (this.h(p.id, 420) < D.rupture(an, u.t !== 'libre') * k / 12) { this.separer(u, j + Math.floor(this.h(p.id, 421) * n), an); continue; } if (u.t === 'libre' && a > 1945 && (p.hm ? a >= 2000 : true) && this.h(p.id, 422) < (an < 1990 ? .013 : .0085) * k && j - u.j > 200) { const q = this.P[u.b]; if (q.st !== 1) continue; let d = j + Math.floor(this.h(p.id, 423) * n); if (T.confine(d)) continue; if (this.h(p.id, 424) < D.pacsPart(an)) { u.t = 'pacs'; u.j2 = d; } else if (!p.hm || a >= 2014) { let s = 0; while (T.semaine(d) !== 6 && s++ < 7) d++; if (T.confine(d)) continue; u.t = 'mariage'; u.j2 = d; u.tem = this.temoins(p, q, d); this.stats[a].m++; } } }
  }

  // ——— les armées ———
  appeler(p, j, ou) { p.absent = ou; p.x.push([j, 'appele', ou]); }
  demobiliser(p, j) { if (!p || p.st === 0 || !p.absent) return; p.x.push([j, 'demobilise', p.absent]); p.absent = 0; if (!p.f && p.st === 1) this.logerSeul(p, j); }
  tomber(p, j, lieu, cause = 'mort pour la France') { if (!p.st) return; p.st = 1; p.absent = 0; p.guerre = 1; this.mourir(p, j, cause); p.ml = lieu; }

  // ——— garder, reprendre ———
  /** en milieu de journée, une noce prévue tout à l'heure n'est plus à l'agenda : on l'y remet */
  sauver() { const { graine, j, P, F, U, C, E, nb, acc, noces, maires, curés, stats, hosp, fondateur } = this, agenda = [...this.agenda, ...noces.filter(x => !this.agenda.includes(x))]; return { graine, j, fondateur, P: P.map(p => p && { ...p, arr: p.arr }), F, U, C, E, nb, acc, noces: noces.map(x => agenda.indexOf(x)), agenda, maires, curés, stats, hosp, B: this.B.map(b => ({ i: b.id, foy: b.foy, com: b.com, vif: b.vif, etats: b.etats, par: b.par, fin: b.rase ? b.fin : undefined, rase: b.rase, faits: b.faits })) }; }
  static reprendre(s) { const m = new Monde(s.graine); Object.assign(m, { j: s.j, P: s.P, F: s.F, U: s.U, C: s.C, E: s.E, nb: s.nb, acc: s.acc, agenda: s.agenda, noces: s.noces.map(i => s.agenda[i]), maires: s.maires, curés: s.curés, stats: s.stats, hosp: s.hosp, fondateur: s.fondateur }); for (const b of s.B) Object.assign(m.B[b.i], b, { i: undefined }); for (const p of m.P) if (p) { const [x, y, z] = p.nom.split(' '); if (y && x === y && !z) p.nom = x; } m.cal(); m.range(); return m; }
}
