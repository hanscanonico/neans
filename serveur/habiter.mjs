// S'installer à Néans : le formulaire, et les nouvelles de ceux que l'on ne veut pas perdre de vue.
import { ech, ans, cap, du, elide, liste } from './recits.mjs';
import { nomMetier } from '../monde/metiers.mjs';
import { hasard, nomRue } from '../partage/lieux.mjs';
import { portrait, genesDe } from '../partage/silhouette.mjs';
import * as T from '../partage/temps.mjs';
import * as A from './arrivees.mjs';
const FAMILLES = [['À son compte', [2, 3]], ['À l’atelier, sur les chantiers, au volant', [4]], ['Au bureau, à l’école, auprès des gens', [5]], ['Cadres et professions libérales', [1, 6]]];
const BATI = { bourg: 'Maison', petit: 'Petite maison', vigneron: 'Maison de vigneron', faubourg: 'Maison', ouvrier: 'Maison ouvrière', cite: 'Maison ouvrière', villa: 'Villa', pavillon: 'Pavillon', recent: 'Maison', immeuble: 'Immeuble', bloc: 'Immeuble', tannerie: 'Ancienne tannerie' };
/** le nom courant d'un métier ; le détail (« horlogère frontalière ») se décide à l'embauche */
const metier = (x, s, an) => x.code === 'frontalier' ? s === 'H' ? 'frontalier, en Suisse' : 'frontalière, en Suisse' : nomMetier(x.code, s, an);
export const habiter = {
  /** le visage d'un numéro, à un âge donné */
  visage(v, s, age) { return portrait({ g: genesDe(v), s, vis: v, id: 0 }, age, T.fraction(this.m.j), 4); },
  ditLogis(b) {
    const { m, R } = this, an = m.a, c = b.com ? m.C[b.com] : null, noms = [...new Set(b.foy.map(i => m.F[i]).filter(f => f && !f.fin).map(f => m.P[f.chef]?.nom).filter(Boolean))], ans_ = b.de > 1674 ? ` de ${b.de}` : ' d’avant 1674';
    return `${BATI[b.t] ?? 'Maison'}${b.t === 'tannerie' ? '' : ans_}${c && !c.a ? `, au-dessus ${du(R.boutique(c, an))}` : ''}. ${noms.length ? `Voisins : ${liste(noms.map(n => 'les ' + ech(n)))}.` : 'Personne n’y habite.'}`;
  },
  /** @param f ce qui a été rempli, @param q les fautes, @param reste combien de personnes la ville accueille encore aujourd'hui, @param veut un logement demandé */
  habiter(f, q = {}, reste = 0, veut = null) {
    const { m } = this, an = m.a, v = (k, d) => ech(f?.get(k) ?? d), s = f?.get('s') === 'H' ? 'H' : 'F', age = Math.min(90, Math.max(18, parseInt(f?.get('age')) || 30)), entete = `<header class="tetiere"><h1>Habiter à Néans</h1><p class="chapo">Faites venir quelqu’un. Vous choisissez son visage, son nom, son logement et son métier ; ensuite, la ville décide de tout. Cette personne vieillira au même rythme que vous, et mourra un jour.</p></header>`, base = { titre: 'Habiter à Néans', desc: 'Faites venir quelqu’un à Néans, la ville qui n’existe pas, et revenez voir ce qu’il ou elle devient.', index: 1, present: 1 };
    if (!reste) { const L = this.vivants.filter(p => this.R.age(p) > 17), D = [0, 1, 2, 3].map(i => L[Math.floor(hasard(m.j, i, 77) * L.length)]); return { ...base, cible: { x: 20, y: 30, d: 830, az: -32, el: 28 }, html: `${entete}<section><h2>C’est complet pour aujourd’hui</h2><p>La ville n’accueille que quelques personnes par jour, pour ne pas grossir. La porte rouvre à minuit.</p></section><section><h2>En attendant</h2><p>Vous pouvez garder un œil sur quelqu’un qui habite déjà ici.</p><div class="jetons">${D.map(p => this.jeton(p, m.j, `${ans(this.R.age(p))}${this.R.metierA(p, m.j) ? ', ' + ech(this.R.metierA(p, m.j)) : ''}`)).join('')}</div></section>` }; }
    const choisi = parseInt(f?.get('v')) || 0, V = Array.from({ length: 5 }, (_, i) => 1 + Math.floor(hasard(m.j, this.tour = (this.tour ?? 0) + 1, 41 + i) * 9e8)); if (choisi > 0 && choisi < 1e9) V[0] = choisi; const vis = choisi || V[0];
    const bv = parseInt(f?.get('b')) || veut, L = A.logements(m, bv), bChoisi = L.some(b => b.id === bv) ? bv : L[0]?.id, P = A.postes(m), k = f ? f.get('m') ?? '' : P.filter(x => x.age <= age)[Math.floor(hasard(m.j, this.tour, 49) * P.filter(x => x.age <= age).length)].code, mk = P.some(x => x.code === k) || k === 'retraite' || k === '' ? k : '', de = f?.get('de') ?? (hasard(m.j, this.tour, 50) < .5 ? 'pays:' + A.LIEUX[0][2][Math.floor(hasard(m.j, this.tour, 52) * A.LIEUX[0][2].length)] : 'france:' + A.LIEUX[1][2][Math.floor(hasard(m.j, this.tour, 53) * A.LIEUX[1][2].length)]), us = A.usuels(s, an - age), pris = i => us[Math.floor(hasard(m.j, i, 51) * Math.min(18, us.length))], prop = [...new Set([0, 1, 2, 3, 4, 5, 6].map(pris))].slice(0, 5), pn = [...new Set([0, 1, 2, 3, 4, 5].map(i => [...A.PATRONYMES.values()][Math.floor(hasard(m.j, i, 57) * A.PATRONYMES.size)]))].slice(0, 5);
    const faute = k => q[k] ? `<p class="faute" id="f-${k}">${ech(q[k])}</p>` : '', lie = k => q[k] ? ` aria-invalid="true" aria-describedby="f-${k}"` : '', option = (x) => `<option value="${x.code}" data-h="${ech(metier(x, 'H', an))}" data-f="${ech(metier(x, 'F', an))}" data-de="${x.age}" data-a="${x.max ?? A.TRAVAIL}"${mk === x.code ? ' selected' : ''}>${ech(metier(x, s, an))}</option>`;
    return { ...base, cible: bChoisi != null ? { b: bChoisi, d: 150 } : null, bat: bChoisi ?? null, html: `${entete}
<form class="venir" method="post" action="/habiter" data-venir novalidate>${Object.keys(q).length ? `<p class="faute haut" role="alert">${q.tout ? ech(q.tout) : 'Il reste quelque chose à corriger : c’est écrit en rouge plus bas.'}</p>` : ''}
<fieldset><legend>Son visage</legend>
<div class="deux"><label><input type="radio" name="s" value="F"${s === 'F' ? ' checked' : ''}><span>Une femme</span></label><label><input type="radio" name="s" value="H"${s === 'H' ? ' checked' : ''}><span>Un homme</span></label></div>
<div class="tetes">${V.map((n, i) => `<label class="visage"><input type="radio" name="v" value="${n}"${n === vis || !choisi && !i ? ' checked' : ''} aria-label="Visage ${i + 1}">${this.visage(n, s, age)}</label>`).join('')}</div>${faute('v')}
<p class="avec-js"><button type="button" class="simple" data-visages>D’autres visages</button></p>
<div class="age"><label for="age">Son âge</label><input type="range" class="avec-js" id="curseur-age" min="18" max="90" value="${age}" aria-label="Son âge, au curseur"><input type="number" id="age" name="age" min="18" max="90" inputmode="numeric" value="${v('age', 30)}"${lie('age')}><span>ans</span></div>${faute('age')}
</fieldset>
<fieldset><legend>Son nom</legend>
<div class="paire"><p><label for="prenom">Prénom</label><input id="prenom" name="prenom" maxlength="40" autocomplete="off" autocapitalize="words" spellcheck="false" value="${v('prenom', '')}"${lie('prenom')}></p><p><label for="nom">Nom</label><input id="nom" name="nom" maxlength="40" autocomplete="off" autocapitalize="words" spellcheck="false" value="${v('nom', '')}"${lie('nom')}></p></div>${faute('prenom')}${faute('nom')}
<p class="propose avec-js" id="propose" aria-live="polite" data-prenoms="${ech(prop.join(','))}" data-noms="${ech(pn.join(','))}"></p>
<p class="note">Prénoms et noms se choisissent dans de longues listes. N’installez pas ici quelqu’un que vous connaissez.</p>
<p class="champ"><label for="de">Où cette personne est-elle née ?</label><select id="de" name="de"${lie('de')}>${A.LIEUX.map(([o, t, L]) => `<optgroup label="${t}">${L.map(l => `<option value="${ech(o + ':' + l)}"${de === o + ':' + l ? ' selected' : ''}>${ech(cap(l))}</option>`).join('')}</optgroup>`).join('')}</select></p>${faute('de')}
</fieldset>
<fieldset><legend>Son logement</legend>
<ul class="logis">${L.map(b => `<li><label><input type="radio" name="b" value="${b.id}"${b.id === bChoisi ? ' checked' : ''}><span class="numero">${b.num}</span><span class="ou"><b>${ech(cap(nomRue(b.rue, an)))}</b> <small>${this.ditLogis(b)}</small></span></label></li>`).join('')}</ul>${faute('b')}
</fieldset>
<fieldset><legend>De quoi vivre</legend>
<p class="champ"><label for="m">Son métier</label><select id="m" name="m"${lie('m')}><option value=""${mk === '' ? ' selected' : ''}>Aucun : la ville lui trouvera quelque chose</option>${FAMILLES.map(([t, C]) => `<optgroup label="${t}">${P.filter(x => C.includes(x.c)).map(option).join('')}</optgroup>`).join('')}<option value="retraite" data-h="À la retraite" data-f="À la retraite" data-de="${A.REPOS}" data-a="99"${mk === 'retraite' ? ' selected' : ''}>À la retraite</option></select></p>${faute('m')}
<p class="note">Seuls les métiers où il y a une place sont dans la liste.</p>
</fieldset>
<p class="resume" id="resume" aria-live="polite" hidden></p>
<p class="actions"><button class="bouton">L’installer à Néans</button></p>
<p class="note">Néans accueille encore ${reste === 1 ? 'une personne' : T.lettres(reste) + ' personnes'} aujourd’hui, et une seule de votre part. Elles prennent la place d’arrivées ordinaires : la ville ne grossit pas.</p>
</form>` };
  },
  /** ce qui est arrivé, depuis une date, à ceux que l'on suit : [[numéro, date], …] */
  suivis(D) {
    const { m, R } = this; return D.map(([i, j]) => { const p = m.P[i]; if (!p || !R.aPage(p) || p.ne > m.j) return ''; const L = R.vie(p).filter(x => x.j > j && x.j <= m.j), la = p.m == null && p.st === 1, w = la ? R.metierA(p, m.j) : null, hier = la ? this.journal1(i, m.j - 1) : null; return `<li data-gens="${i}"><a class="jeton grand" href="/personne/${i}">${this.tete(p, m.j)}<span>${R.nom(p)}<small>${la ? [ans(R.age(p)) || 'quelques mois', w && ech(w)].filter(Boolean).join(', ') : p.m != null ? `mort${R.e(p)} le ${T.dateFr(p.m)}` : `parti${R.e(p)}${p.ou ? ' pour ' + ech(p.ou) : ''}`}</small>${la ? `<small class="maintenant" data-qui="${i}"></small>` : ''}</span></a>${L.length ? `<ul class="nouvelles">${L.map(x => `<li><time>${T.jourFr(x.j)}</time><p>${elide(x.t)}</p></li>`).join('')}</ul>` : `<p class="note">Rien de neuf au registre depuis ${j >= m.j ? 'hier' : `le ${T.jourFr(j)}`}.</p>`}${hier ? `<p class="hier">Hier : ${hier.replace(/^(?!Noël|Pâques|Pentecôte|Ascension|Assomption|Toussaint)./, c => c.toLowerCase())}</p>` : ''}</li>`; }).join('');
  },
};
