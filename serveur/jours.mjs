// Le registre d'un jour : ce qu'il s'est passé à Néans à une date précise, et autour.
import { ech, nb, cap, elide } from './recits.mjs';
import { jour as journee } from '../partage/quotidien.mjs';
import { hasard } from '../partage/lieux.mjs';
import * as T from '../partage/temps.mjs';
import { PREMIER } from './journal.mjs';
const J0 = T.jourDe(1674), pl = (n, s, p = s + 's') => `${nb(n)} ${n > 1 ? p : s}`;
export const jours = {
  /** combien de gens dorment à Néans ce jour-là */
  peuplement(j) { const { m, R } = this; let n = 0; for (const p of m.P) if (p && R.vit(p, j) && (R.residence(p, j)?.[1] ?? -1) >= 0) n++; return n; },
  /** la part des jours où rien n'a été écrit */
  jourVide() { return this.vides ??= (() => { let v = 0, n = 0; for (let j = J0; j < this.m.j; j += 7) { n++; if (!this.jours.get(j)) v++; } return v / n; })(); },
  versJour(u) { const j = T.deIso(u.get('d') ?? ''); return j == null || j < J0 || j > this.m.j ? null : '/jour/' + T.iso(j); },
  jour(s) {
    const { m, R } = this, j = T.deIso(s ?? ''); if (j == null || j < J0 || j > m.j) return null; const L = this.aLire(j), auj = j === m.j, y = T.anneeDe(j), [, mo, d] = T.dateDe(j), c = journee(j), fe = T.ferie(j), h = x => T.heureFr(Math.round(x)), li = (k, e, t) => `<li><time><a href="/jour/${T.iso(k)}">${t}</a></time><p>${elide(this.nouvelle(e, k))}</p></li>`, V = []; for (let k = 1; k <= 12 && V.length < 5; k++) for (const e of j - k >= J0 ? this.aLire(j - k) : []) V.push([j - k, e]); V.reverse(); for (let k = 1, n = V.length + 5; k <= 12 && V.length < n; k++) for (const e of j + k <= m.j ? this.aLire(j + k) : []) V.push([j + k, e]);
    const M = []; for (let a = 1674; a <= T.anneeDe(m.j); a++) { if (a === y) continue; const k = T.jourDe(a, mo, d); if (T.dateDe(k)[2] !== d || k < J0 || k > m.j) continue; for (const e of this.aLire(k)) M.push([k, e, (e.k === 'e' ? 3 : e.k === 'm' ? 1.4 : 1) * (.2 + hasard(k, e.p ?? e.u ?? 0, 71))]); } const N = M.sort((x, z) => z[2] - x[2]).slice(0, 8).sort((x, z) => x[0] - z[0]), J = j >= PREMIER ? this.numero(j) : null, J1 = J != null && J <= m.j && J >= j ? J : null, of = R.officier(j);
    const pop = auj ? this.vivants.length : this.peuplement(j), rep = T.enRepublicain(j) ? T.republicain(j)?.texte : null;
    return { titre: `${cap(T.dateLongue(j))} à Néans`, an: auj ? null : y, le: auj ? null : j, present: auj ? 1 : 0, cible: { x: 20, y: 10, d: 900 }, html: `<header class="tetiere"><h1>${cap(T.dateLongue(j)).replace(/(\d+(?:er)?) /, '$1\u00a0')}</h1>${rep ? `<p class="note">Sur les registres : ${ech(rep)}.</p>` : ''}<p class="chapo">${pl(pop, 'habitant')}.${of ? ` ${y < 1793 ? 'Curé' : 'Maire'} : ${R.lien(of)}.` : ''} ${fe ? `C’est ${fe}. ` : c.foire && y < 1970 ? 'C’est jour de foire. ' : ''}Le soleil se lève à ${h(c.lever)} et se couche à ${h(c.coucher)}.</p></header>
<section><h2>Ce que disent les registres</h2><ul class="nouvelles">${L.length ? L.map(e => `<li class="seul"><p>${elide(this.nouvelle(e, j))}</p></li>`).join('') : `<li class="rien">${auj ? 'Rien encore aujourd’hui.' : `Rien ce jour-là : c’est le cas de ${T.lettres(Math.round(this.jourVide() * 10))} jours sur dix depuis 1674.`}</li>`}</ul>
<p class="pas">${j > J0 ? `<a href="/jour/${T.iso(j - 1)}">Le ${T.jourFr(j - 1)}</a>` : ''}${j < m.j ? `<a href="/jour/${T.iso(j + 1)}">Le ${T.jourFr(j + 1)}</a>` : ''}</p>${J1 ? `<p><a href="/journal/${T.iso(J1)}">Lire « L’Écho de la Vernoue » du ${T.jourFr(J1)}</a></p>` : ''}</section>
${V.length ? `<section><h2>Les jours d’avant et d’après</h2><ul class="nouvelles">${V.map(([k, e]) => li(k, e, T.jourFr(k))).join('')}</ul></section>` : ''}
${N.length ? `<section><h2>Un ${T.jourFr(j)}, d’autres années</h2><ul class="nouvelles">${N.map(([k, e]) => li(k, e, T.anneeDe(k))).join('')}</ul></section>` : ''}
<form class="cherche" action="/jour"><label for="d">Aller à une autre date</label><div class="ligne"><input id="d" name="d" type="date" min="1674-01-01" max="${T.iso(m.j)}" value="${T.iso(j)}" required><button class="bouton">Ouvrir</button></div></form>` };
  },
};
