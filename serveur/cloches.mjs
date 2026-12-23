// Ce qu'on entend à Néans un jour donné, en plus de l'heure qui sonne : l'angélus, les noces, le glas, le tocsin, la manufacture.
// Chaque son : { t: minute du jour, k: sorte, n: durée en secondes, x: ce qu'il veut dire }.
import * as T from '../partage/temps.mjs';
import { hasard, table } from '../partage/lieux.mjs';
import { minuteNoce } from '../monde/heures.mjs';
import { ans, elide } from './recits.mjs';
const J = T.jourDe;
/** de la Terreur au Concordat, le culte public est interdit : il ne reste qu'une cloche, pour l'heure et l'alarme */
const MUET = [J(1793, 11, 1), J(1802, 4, 18)];
export const combien = j => j < J(1793, 7, 23) ? 3 : j < J(1824, 6, 1) ? 1 : 3;
/** la part des noces et des enterrements qui passent par l'église */
const NOCE = [1905, 1, 1965, .8, 1986, .55, 2000, .4, 2012, .28, 2026, .17], TOMBE = [1950, 1, 1985, .86, 2005, .76, 2026, .6];
/** le jour où l'on enterre : le lendemain sous l'ancien régime, comme disent les actes, puis de plus en plus tard, jamais un dimanche ni une fête */
export function tombe(mort) { const a = T.anneeDe(mort); if (a < 1793) return mort + 1; let j = mort + (a < 1900 ? 2 : a < 1990 ? 3 : 4); while (T.semaine(j) === 0 || T.ferie(j)) j++; return j; }
/** les jours que toute la France a entendus */
const GRANDS = new Map([[J(1914, 8, 1), [960, 'tocsin', 90, 'Le tocsin : c’est la mobilisation générale']], [J(1918, 11, 11), [660, 'volee', 90, 'Les cloches sonnent l’armistice']], [J(1945, 5, 8), [900, 'volee', 90, 'Les cloches sonnent la fin de la guerre']], [J(2018, 11, 11), [660, 'volee', 90, 'Onze minutes de cloches, cent ans après l’armistice']], [J(2020, 3, 25), [1170, 'volee', 90, 'Dix minutes de cloches dans toute la France confinée']]]);

export function cloches(g, j) {
  const { m, R } = g, an = T.anneeDe(j), [, mo, d] = T.dateDe(j), s = T.semaine(j), p = T.paques(an), fe = T.ferie(j), L = [], dit = (t, k, n, x) => L.push({ t: Math.round(t), k, n, x: elide(x) }), du = k => g.jours.get(k) ?? [];
  const culte = (j < MUET[0] || j >= MUET[1]) && j !== p - 2 && j !== p - 1, ete = mo > 3 && mo < 10; // les Vendredi et Samedi saints, les cloches se taisent
  if (culte) {
    (an < 1950 ? [ete ? 330 : 390, 720, ete ? 1200 : 1125] : [420, 720, 1140]).forEach((t, i) => dit(t, 'angelus', 24, `L’angélus ${['du matin', 'de midi', 'du soir'][i]}`));
    if ((s === 0 || fe) && !(an > 2011 && Math.floor(j / 7) % 2 && !fe)) dit((an < 1965 ? 570 : 625) - 14, 'volee', j === p ? 70 : 40, j === p ? 'Les cloches sont revenues de Rome : c’est Pâques' : mo === 12 && d === 25 ? 'Les cloches sonnent Noël' : 'Les cloches appellent à la messe');
    if (mo === 12 && d === 24) dit(an < 1985 ? 1420 : 1245, 'volee', 60, an < 1985 ? 'Les cloches appellent à la messe de minuit' : 'Les cloches appellent à la messe de Noël');
    if (mo === 1 && d === 1 && an > 1900) dit(0, 'volee', 60, `Les cloches sonnent l’année ${an}`);
    for (const e of du(j)) if (e.k === 'm') { const u = m.U[e.u], [a, b] = [m.P[u.a], m.P[u.b]]; if (a.s !== b.s && a.u[0] === u.id && b.u[0] === u.id && hasard(u.id, 3, 61) < table(NOCE, an)) dit(minuteNoce(u.a, j, an) + 50, 'volee', 45, `Les cloches sonnent les noces de ${R.lien(a)} et de ${R.lien(b)}`); }
    if (an < 1900) for (const e of du(j - 1)) if (e.k === 'n') { const q = m.P[e.p]; if (q.m == null || q.m > j) dit(905 + 12 * L.length, 'petite', 16, `On baptise ${R.lien(q)}`); }
    let n = 0; for (let k = 1; k < 8; k++) for (const e of du(j - k)) if (e.k === 'd') { const q = m.P[e.p]; if (q.ml || q.guerre || tombe(q.m) !== j || hasard(q.id, 4, 62) > table(TOMBE, an)) continue; const petit = R.age(q, q.m) < 7; dit((an < 1950 ? 590 : 865) + 32 * n++, petit ? 'petite' : 'glas', petit ? 14 : 60, `${petit ? 'La petite cloche' : 'Le glas'} sonne pour ${R.lien(q)}, ${R.age(q, q.m) < 1 ? R.petitAge(q, q.m).replace(/^à /, '') : ans(R.age(q, q.m))}`); }
  }
  for (const e of du(j)) if (e.k === 'e') { const E = e.e, u = hasard(E.b ?? 1, j, 63); if (E.t === 'feu') dit(u * 1430, an < 1955 ? 'tocsin' : 'sirene', 30, `${an < 1955 ? 'Le tocsin' : 'La sirène des pompiers'} : il y a le feu ${R.adr(m.B[E.b], an)}`); else if (E.t === 'grandfeu') dit(1390, 'tocsin', 90, 'Le tocsin : la rue Basse brûle'); else if (E.t === 'crue' && E.h > 2.5 && an < 1930) dit(265, 'tocsin', 40, 'Le tocsin : la Vernoue monte'); else if (E.t === 'liberation') dit(1050, 'volee', 90, 'Les cloches sonnent la Libération'); }
  const G = GRANDS.get(j); if (G) dit(...G);
  // la manufacture : au sifflet à vapeur, puis à la sirène ; la journée de travail raccourcit, et la semaine
  if (j > J(1872, 9, 1) && j < J(1982, 2, 26) && s && !fe && !(s === 6 && an > 1965) && !(an > 1955 && mo === 8 && d < 22)) { const H = an < 1919 ? [390, 690, 790, 1110] : an < 1950 ? [390, 690, 790, 1090] : [465, 720, 825, 1050], x = an < 1925 ? 'Le sifflet' : 'La sirène'; H.forEach((t, i) => { if (!(s === 6 && an > 1919 && i > 1)) dit(t, an < 1925 ? 'sifflet' : 'usine', 5, `${x} de la manufacture : ${['on commence', 'on sort manger', 'on reprend', 'la journée est finie'][i]}`); }); }
  if (an > 1955 && s === 3 && d < 8 && !fe) dit(720, 'sirene', 20, an < 2007 ? 'La sirène, essayée une fois par mois' : 'La sirène, essayée le premier mercredi du mois');
  return { j, n: combien(j), L: L.sort((a, b) => a.t - b.t) };
}
