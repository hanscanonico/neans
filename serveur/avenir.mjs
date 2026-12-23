// Des avenirs possibles. Ce programme reçoit l'état de la ville, lui donne un hasard neuf, la fait vivre jusqu'en 2096 et raconte ce qu'il a vu.
// Il tourne à part du serveur et ne connaît pas le vrai secret : ce qu'il trouve ne dit rien de ce qui arrivera.
// node serveur/avenir.mjs <tous | numéro d'une personne> <combien d'avenirs> <dernière année>, l'état sur l'entrée ; une ligne par réponse
import crypto from 'node:crypto';
import { Ville } from './ville.mjs';
import { Pages } from './pages.mjs';
import { Recits } from './recits.mjs';
import * as T from '../partage/temps.mjs';
const [qui = 'tous', combien = '3', fin = '2096'] = process.argv.slice(2), F = T.jourDe(+fin, 12, 31), morceaux = []; for await (const c of process.stdin) morceaux.push(c); const texte = Buffer.concat(morceaux).toString(); morceaux.length = 0;
const dis = (...x) => new Promise(f => process.stdout.write(x.join('\t') + '\n', f));
/** enlève les liens vers ce qui n'existe pas encore aujourd'hui */
const propre = (h, n0, B0) => h.replace(/<a href="\/(\w+)\/?([^"]*)"[^>]*>([\s\S]*?)<\/a>/g, (x, a, b, t) => a === 'personne' && +b < n0 || a === 'maison' && B0.has(+b) ? x : t);
/** d'une page de journal, on garde le numéro, sans sa photo, avec des titres un cran plus bas */
const gazette = h => (/<article class="gazette[\s\S]*?<\/article>/.exec(h)?.[0] ?? '').replace(/<figure[\s\S]*?<\/figure>/g, '').replace(/<(\/?)h3/g, '<$1h4').replace(/<(\/?)h2/g, '<$1h3').replace(/<button[^>]*>([\s\S]*?)<\/button>/g, '$1');
/** ce qu'une vie devient, en deux mots */
function bilan(R, p) { const der = p.r.at(-1), parti = der[1] < 0, j = parti ? der[0] : p.m ?? R.m.j; return { e: parti ? 'parti' : p.m != null ? 'mort' : 'vit', an: T.anneeDe(j), age: R.age(p, j), ou: parti ? der[3] ?? p.ou ?? null : null }; }
for (let k = 0; k < +combien; k++) {
  const v = new Ville(JSON.parse(texte)), { m } = v, j0 = m.j, n0 = m.P.length, B0 = new Set(m.B.filter(b => b.vif && !b.rase).map(b => b.id)), ici = m.P.filter(p => p && p.st === 1 && p.m == null && (qui === 'tous' || p.id === +qui)), R0 = new Recits(m, v.oublies), avant = new Map(ici.map(p => [p.id, new Set(R0.vie(p).map(x => x.j + x.t))])), enf0 = new Map(ici.map(p => [p.id, p.e.length]));
  m.agenda = m.agenda.filter(x => x.t !== 'mort'); m.scelle(crypto.randomBytes(32).toString('hex')); // une mort déjà décidée ne doit pas transparaître
  if (qui === 'tous') m.avance(F); else { const [p] = ici; let parti = 0; while (p && m.j < F && p.m == null && parti < 36) { const [a, mo] = T.dateDe(m.j); m.avance(Math.min(F, T.jourDe(mo === 12 ? a + 1 : a, mo === 12 ? 1 : mo + 1, 1))); parti = p.st === 2 ? parti + 1 : 0; } }
  const R = new Recits(m, v.oublies);
  for (const p of ici) { const L = R.vie(p).filter(x => x.j >= j0 && !avant.get(p.id).has(x.j + x.t)).map(x => [x.j, x.k, propre(x.t, n0, B0)]); await dis('vie', k, p.id, JSON.stringify({ ...bilan(R, p), enfants: p.e.length - enf0.get(p.id), L })); }
  if (qui === 'tous') {
    const pages = new Pages(v), an = T.anneeDe(j0), la = (p, j) => R.vit(p, j) && (R.residence(p, j)?.[1] ?? -1) >= 0, eux = new Set(ici), part = []; for (let y = an; y <= +fin; y++) { const j = y === an ? j0 : T.jourDe(y, 12, 31); let a = 0, t = 0; for (const p of m.P) if (p && la(p, j)) { t++; if (eux.has(p)) a++; } part.push([y, a, t]); }
    const [, mo, d] = T.dateDe(j0);
    // le journal, dans une cinquantaine d'années : de seize numéros, celui où il se passe le plus de choses
    let une = null, o = null; for (let i = 0; i < 16; i++) { const n = pages.numero(T.jourDe(an + 49 + i % 4, mo, Math.min(d, 28)) + 7 * (Math.floor(i / 4) - 1)), x = pages.journal(T.iso(n)); if (x && (!o || x.poids > o.poids)) { une = n; o = x; } }
    const maires = m.maires.filter(x => x[0] > j0).map(([j, i]) => [T.anneeDe(j), i < n0 ? i : 0, R.nom(m.P[i]), T.anneeDe(m.P[i].ne)]).filter((x, i, A) => !i || A[i - 1][2] !== x[2]);
    const noms = new Map(); for (const p of ici) noms.set(p.nom, (noms.get(p.nom) ?? 0) + 1); const encore = new Set(m.V.map(p => p.nom)), eteints = [...noms].filter(([n]) => !encore.has(n)).sort((x, y) => y[1] - x[1]).map(([n, q]) => [n, q]);
    const feux = m.E.filter(e => e.t === 'feu' && e.j > j0 && e.g).map(e => [T.anneeDe(e.j), e.b]), der = ici.filter(p => p.m == null && p.st === 1).sort((x, y) => x.ne - y.ne)[0];
    await dis('ville', k, 0, JSON.stringify({ j0, fin: +fin, n: m.P.slice(n0).filter(p => p && !p.nl).length, part, maires, eteints: [eteints.length, noms.size, eteints.slice(0, 5)], feux, der: der ? [der.id, R.nom(der), R.age(der)] : null, journal: o ? { j: une, html: gazette(propre(o.html, n0, B0)) } : null }));
  }
  await dis('fait', k, 0, '1');
}
