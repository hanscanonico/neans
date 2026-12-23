// La ville tient-elle debout ? node outils/coherence.mjs <monde.json.gz>
// Les calendriers, puis chaque vie : dates dans l'ordre, parents en âge, maisons debout, et une journée qui se rejoue à l'identique.
import fs from 'node:fs'; import zlib from 'node:zlib'; import test from 'node:test'; import assert from 'node:assert/strict';
import { Monde } from '../monde/monde.mjs';
import { crueDeLoue } from '../serveur/meteo.mjs';
import { nomRue } from '../partage/lieux.mjs';
import * as T from '../partage/temps.mjs';
const lit = () => JSON.parse(zlib.gunzipSync(fs.readFileSync(process.argv[2] ?? new URL('../monde/sortie/monde.json.gz', import.meta.url)))), s = lit(), P = s.P.filter(Boolean), j = s.j, an = (p, k) => (k - p.ne) / 365.25, exemples = (L, f) => L.slice(0, 4).map(f).join(' | ');
const aucun = (L, quoi, f = p => p.id) => assert.equal(L.length, 0, `${L.length} ${quoi} : ${exemples(L, f)}`);

test('les calendriers', () => {
  assert.match(T.republicain(T.jourDe(1799, 11, 9)).texte, /18 brumaire an 8|18 brumaire an VIII|dix-huit brumaire/i); assert.equal(T.republicain(T.jourDe(1794, 7, 27)).mois, 'thermidor'); assert.equal(T.republicain(T.jourDe(1794, 7, 27)).jour, 9);
  for (const [a, m, d] of [[1818, 3, 22], [1943, 4, 25], [2026, 4, 5], [1709, 3, 31]]) assert.equal(T.iso(T.paques(a)), `${a}-0${m}-${String(d).padStart(2, '0')}`);
  assert.equal(T.lettres(1791 - 1000), 'sept cent quatre-vingt-onze'); assert.equal(T.anLettres(1791), 'mil sept cent quatre-vingt-onze'); assert.equal(T.semaine(T.jourDe(1789, 7, 14)), 2); assert.equal(T.age(T.jourDe(2000, 2, 29), T.jourDe(2001, 2, 28)), 0);
  for (const [ms, j, min] of [[Date.UTC(2026, 11, 31, 23, 30), T.jourDe(2027), 30], [Date.UTC(2026, 6, 14, 22, 5), T.jourDe(2026, 7, 15), 5]]) { const p = T.paris(ms); assert.equal(p.j, j); assert.equal(p.min, min); }
});
test('la rivière suit la Loue', () => { assert.equal(crueDeLoue(.9), 0); assert.ok(Math.abs(crueDeLoue(2.6) - 2.6) < .05); assert.ok(Math.abs(crueDeLoue(3.2) - 4) < .05); assert.equal(T.crueLe(T.jourDe(1953, 6, 10)), 4); assert.equal(T.crueLe(T.jourDe(1953, 7, 10)), 0); });
test('chaque vie va dans l’ordre', () => {
  const rang = L => L.some((x, i) => i && x[0] < L[i - 1][0]); aucun(P.filter(p => rang(p.r)), 'adresses à rebours'); aucun(P.filter(p => rang(p.w)), 'métiers à rebours'); aucun(P.filter(p => p.m != null && (p.m < p.ne || p.m > j)), 'morts impossibles'); aucun(P.filter(p => p.m != null && [...p.r, ...p.w, ...p.x].some(x => x[0] > p.m)), 'faits après la mort'); aucun(P.filter(p => p.r.length && p.r[0][0] < p.ne), 'adresses avant la naissance'); aucun(P.filter(p => p.st !== 3 && an(p, p.m ?? j) > 112), 'vies trop longues'); // 3 : promis d'ailleurs, jamais venus, sans page aucun(P.filter(p => (p.st === 0) !== (p.m != null)), 'états qui se contredisent');
  // rien de ce qui est écrit ne doit être daté de demain
  aucun(P.filter(p => [...p.r, ...p.w, ...p.x].some(x => x[0] > j)), 'faits datés de demain'); aucun(s.U.filter(u => u && Math.max(u.j, u.j2 ?? 0, u.fin ?? 0) > j), 'unions datées de demain', u => u.id); aucun(s.E.filter(e => e.j > j), 'événements datés de demain', e => e.t); aucun(s.C.filter(c => c && Math.max(c.de, c.a ?? 0) > j), 'boutiques datées de demain', c => c.id);
});
test('les parents ont l’âge de l’être', () => {
  const mere = p => s.P[p.mere], pere = p => s.P[p.pere]; aucun(P.filter(p => p.mere && (an(mere(p), p.ne) < 14 || an(mere(p), p.ne) > 52)), 'mères trop jeunes ou trop âgées', p => `${p.id} (${an(mere(p), p.ne).toFixed(1)})`); aucun(P.filter(p => p.mere && mere(p).m != null && mere(p).m < p.ne), 'enfants nés après la mort de leur mère'); aucun(P.filter(p => p.pere && pere(p).m != null && pere(p).m < p.ne - 300), 'enfants nés trop longtemps après la mort de leur père'); aucun(P.filter(p => p.e.some(i => s.P[i].mere !== p.id && s.P[i].pere !== p.id)), 'enfants qui ne connaissent pas leurs parents');
  const U = s.U.filter(Boolean); aucun(U.filter(u => [u.a, u.b].some(i => an(s.P[i], u.j) < 13.5)), 'unions trop jeunes', u => u.id); aucun(U.filter(u => [u.a, u.b].some(i => s.P[i].m != null && s.P[i].m < u.j)), 'unions après la mort', u => u.id);
});
test('chacun dort dans une maison qui existe', () => {
  const B = new Map(s.B.map(b => [b.i, b])); aucun(P.filter(p => p.st === 1 && !(p.r.at(-1)?.[1] >= 0)), 'habitants sans adresse'); aucun(P.filter(p => p.st === 1 && !B.get(p.r.at(-1)[1])?.vif), 'habitants d’une maison démolie'); aucun(P.filter(p => p.st === 1 && s.F[p.r.at(-1)[2]]?.fin), 'habitants d’un foyer fermé'); for (const id of ['basse', 'marche', 'grande']) assert.ok(nomRue(id, 1750));
  for (const [a, x] of Object.entries(s.stats)) if (+a >= 1674) assert.ok(x.pop > 700 && x.pop < 4600, `${x.pop} habitants en ${a}`);
});
test('on n’habite une maison ni avant qu’elle soit bâtie, ni après l’incendie', () => {
  const B = new Map(s.B.map(b => [b.i, b])), mal = []; for (const p of P) for (let i = 0; i < p.r.length; i++) { const [d, b] = p.r[i], x = B.get(b); if (b < 0) continue; const z = T.fraction(p.r[i + 1]?.[0] ?? p.m ?? j), E = x.etats, a = T.fraction(d); if (z - a < .02) continue; if (!E.length || a < Math.max(1640, E[0][0]) - .01) mal.push([p.id, b, 'bâtie en ' + E[0]?.[0], a.toFixed(1)]); for (let k = 0; k < E.length; k++) if (!E[k][1] && Math.max(a, E[k][0]) + .02 < Math.min(z, E[k + 1]?.[0] ?? 1e9)) mal.push([p.id, b, 'en ruine depuis ' + E[k][0].toFixed(1), a.toFixed(1), z.toFixed(1)]); } aucun(mal, 'séjours dans une maison qui n’est pas debout', x => x.join(' '));
});
test('une journée se rejoue à l’identique, et le secret change le lendemain', () => {
  const vit = (secret, pas) => { const m = Monde.reprendre(lit()); if (secret) m.scelle(secret); const fin = m.j + 25; if (pas) for (let k = m.j; k <= fin; k++) for (let t = 0; t < 1440; t += pas) while (m.suite(k, t) != null); while (m.suite(fin, 1440) != null); return m; }, dit = m => JSON.stringify(m.sauver()), a = vit(0, 37), b = vit(0, 0); assert.equal(dit(a), dit(b)); const c = vit('5a'.repeat(32), 0), morts = m => m.P.filter(p => p && p.m > j).map(p => p.id).join(); assert.notEqual(morts(c), morts(b)); assert.ok(c.V.length > b.V.length - 60 && c.V.length < b.V.length + 60);
});
