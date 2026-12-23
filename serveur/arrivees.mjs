// Ceux que les visiteurs font venir à Néans : ce qu'on leur propose, ce qu'on refuse, et le registre où les venues sont écrites.
import fs from 'node:fs'; import path from 'node:path';
import * as N from '../monde/noms.mjs';
import { LISTE, METIERS } from '../monde/metiers.mjs';
import { cible } from '../monde/demo.mjs';
import { hasard } from '../partage/lieux.mjs';
const lis = f => JSON.parse(fs.readFileSync(new URL('../monde/donnees/' + f, import.meta.url))), DOUBS = lis('prenoms.json'), FR = lis('prenoms-france.json');
/** sans accents ni majuscules, un tiret pour chaque blanc */
export const plat = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/œ/g, 'oe').replace(/[’‘`´]/g, "'").trim().replace(/[\s-]+/g, '-');
const range = L => { const M = new Map(); for (const n of L) if (!M.has(plat(n))) M.set(plat(n), n); return M; }, ETR = Object.values(N.ORIGINES);
export const PRENOMS = { H: range([...FR.H.split(','), ...ETR.flatMap(o => o.H)]), F: range([...FR.F.split(','), ...ETR.flatMap(o => o.F)]) }, PATRONYMES = range([...N.NOMS, ...N.FRANCE, ...ETR.flatMap(o => o.noms)].sort((a, b) => a.localeCompare(b, 'fr')));
/** les prénoms du Doubs, par tranche de quatre ans, du plus donné au moins donné */
export const USUELS = Object.fromEntries(['H', 'F'].map(s => [s, Object.fromEntries(Object.entries(DOUBS[s]).filter(([a]) => a >= 1932 && a <= 2009).map(([a, L]) => [a, L.slice(0, 26).map(([n]) => PRENOMS[s].get(plat(n)) ?? n).join(',')]))]));
export const usuels = (s, an) => USUELS[s][Math.min(2008, Math.max(1932, Math.floor(an / 4) * 4))].split(',');
/** les listes, telles que la page les demande */
export const LISTES = JSON.stringify({ H: [...PRENOMS.H.values()].join(','), F: [...PRENOMS.F.values()].join(','), noms: [...PATRONYMES.values()].join(','), usuels: USUELS });
/** quelques noms de la liste qui ressemblent à celui qu'on a tapé */
export function proches(M, t, n = 5) { const q = plat(t); if (!q) return []; const L = [...M]; const a = L.filter(([k]) => k.startsWith(q)), b = a.length ? a : L.filter(([k]) => k.startsWith(q.slice(0, 3)) || ecart(k, q) < 3).sort((x, y) => ecart(x[0], q) - ecart(y[0], q)); return b.slice(0, n).map(x => x[1]); }
function ecart(a, b) { if (Math.abs(a.length - b.length) > 3) return 9; let L = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { const K = [i]; for (let j = 1; j <= b.length; j++) K[j] = Math.min(L[j] + 1, K[j - 1] + 1, L[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); L = K; } return L[b.length]; }

// ——— ce que la ville peut offrir ———
export const AGES = [18, 90], REPOS = 60, TRAVAIL = 70;
const LOGIS = /^(bourg|petit|vigneron|faubourg|ouvrier|cite|villa|pavillon|recent|immeuble|bloc|tannerie)$/;
/** peut-on y loger quelqu'un aujourd'hui ? */
export const libres = m => m.vacants().filter(b => !b.pub && LOGIS.test(b.t));
/** les logements montrés : les mêmes toute la journée, pas plus de deux par rue ; celui que l'on demande vient en premier */
export function logements(m, veut = null, n = 7) { const L = libres(m).sort((x, y) => hasard(x.id, m.j, 831) - hasard(y.id, m.j, 831)), rue = {}, R = L.filter(b => b.id === veut); for (const b of L) if (R.length < n && b.id !== veut && (rue[b.rue] = (rue[b.rue] ?? 0) + 1) < 3) R.push(b); return R; }
/** les métiers où il y a de la place : au-delà, la ville renverrait quelqu'un */
export function postes(m) { const { c } = m.cibles(); return LISTE.filter(x => !x.celib && !x.chez && !x.venu && !x.heritier && c[x.code] > .6 && m.nb[x.code] - c[x.code] <= Math.max(1e-6, c[x.code] * .02)); }
/** combien de personnes la ville laisse venir ce jour-là ; elle ne dépasse pas sa taille ordinaire de plus d'un vingtième */
export const places = (m, venus) => Math.max(0, Math.min(12, Math.round((cible(m.an) * 1.05 - m.V.length - venus) / 12)) - venus);
export const LIEUX = Object.entries({ pays: 'Dans le Doubs', france: 'Ailleurs en France', alsace: 'En Alsace', suisse: 'En Suisse', italie: 'En Italie', espagne: 'En Espagne', portugal: 'Au Portugal', algerie: 'En Algérie', maroc: 'Au Maroc', turquie: 'En Turquie', vietnam: 'Au Viêt Nam', pologne: 'En Pologne', roumanie: 'En Roumanie', serbie: 'En Serbie', kosovo: 'Au Kosovo', ukraine: 'En Ukraine', perse: 'En Iran, en Afghanistan', sahel: 'Au Sénégal, au Mali, en Guinée' }).map(([o, t]) => [o, t, [...new Set(N.LIEUX[o])].sort((a, b) => a.localeCompare(b, 'fr'))]);

/** lit une demande. Renvoie { x } si tout va bien, sinon { fautes } : un champ, ce qui ne va pas */
export function lire(m, f) {
  const q = {}, t = (k, n) => String(f.get(k) ?? '').trim().slice(0, n), s = f.get('s') === 'H' ? 'H' : 'F', A = f.get('age'), age = /^\d{1,3}$/.test(A ?? '') ? +A : NaN, v = /^\d{1,9}$/.test(f.get('v') ?? '') ? +f.get('v') : 0;
  if (!v) q.v = 'Choisissez un visage.'; if (!(age >= AGES[0] && age <= AGES[1])) q.age = `Entre ${AGES[0]} et ${AGES[1]} ans.`;
  const nom = (k, M, M2) => { const d = t(k, 40), n = M.get(plat(d)) ?? M2?.get(plat(d)); if (n) return n; const p = d ? [...new Set([...proches(M, d), ...(M2 ? proches(M2, d) : [])])].slice(0, 5) : []; q[k] = !d ? `Il faut un ${k === 'nom' ? 'nom' : 'prénom'}.` : `Ce ${k === 'nom' ? 'nom' : 'prénom'} n’est pas dans la liste.${p.length ? ` Il y a ${p.length > 1 ? p.slice(0, -1).join(', ') + ' ou ' + p.at(-1) : p[0]}.` : ' Essayez-en un autre.'}`; return null; };
  const prenom = nom('prenom', PRENOMS[s], PRENOMS[s === 'H' ? 'F' : 'H']), patro = nom('nom', PATRONYMES), [orig, ...reste] = t('de', 60).split(':'), de = reste.join(':'); if (!LIEUX.some(([o, , L]) => o === orig && L.includes(de))) q.de = 'Choisissez un endroit dans la liste.';
  const b = /^\d{1,6}$/.test(f.get('b') ?? '') ? +f.get('b') : -1; if (!libres(m).some(x => x.id === b)) q.b = b < 0 ? 'Choisissez un logement.' : 'Ce logement vient d’être pris. Choisissez-en un autre.';
  let k = t('m', 20) || null; if (k === 'retraite') { if (age < REPOS) q.m = `La retraite, c’est à partir de ${REPOS} ans.`; } else if (k) { const x = METIERS[k]; if (!x || !postes(m).includes(x)) q.m = 'Cette place vient d’être prise. Choisissez un autre métier.'; else if (age < x.age) q.m = `Il faut avoir au moins ${x.age} ans pour ce métier.`; else if (age > (x.max ?? TRAVAIL)) q.m = `Au-delà de ${x.max ?? TRAVAIL} ans, ce n’est plus possible. Choisissez la retraite.`; } else if (age > 66) k = 'retraite';
  return Object.keys(q).length ? { fautes: q } : { x: { s, prenom, nom: patro, age, de, orig, b, m: k, v } };
}

/** le registre des arrivées : on y ajoute, on n'y efface rien. Chaque venue est écrite sur le disque avant que la ville ne bouge,
    et rejouée à sa minute si la journée doit être refaite. Une ligne : le jour, la minute, les choix. Rien sur le visiteur */
export class Registre {
  constructor(dossier) {
    this.f = dossier ? path.join(dossier, 'arrivees.jsonl') : null; this.L = []; if (!this.f || !fs.existsSync(this.f)) return; const t = fs.readFileSync(this.f, 'utf8');
    for (const l of t.split('\n')) if (l) try { const x = JSON.parse(l); if (Number.isInteger(x.j) && Number.isFinite(x.t)) this.L.push(x); } catch { console.error('arrivées : une ligne coupée est laissée de côté'); } if (t && !t.endsWith('\n')) this.ecris('\n');
  }
  ecris(s) { if (!this.f) return; const d = fs.openSync(this.f, 'a', 0o600); try { fs.writeSync(d, s); fs.fsyncSync(d); } finally { fs.closeSync(d); } }
  note(x) { this.ecris(JSON.stringify(x) + '\n'); this.L.push(x); return x; }
  depuis(j) { return this.L.filter(x => x.j >= j); }
  combien(j) { return this.L.filter(x => x.j === j).length; }
}
