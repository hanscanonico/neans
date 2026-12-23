// Quand doit-on entendre quelque chose ? L'heure de la maquette est comparée à la liste des sonneries du jour.
// Ce que le clocher annonce s'écrit aussi : on peut lire le glas ou les noces sans allumer le son.
import { horaires } from '/moteur/vie.js';
const DIT = new Set(['volee', 'glas', 'petite', 'tocsin', 'sirene']);
export class Oreille {
  /** montre : reçoit le texte à afficher, ou rien pour l'effacer */
  constructor(montre) { this.montre = montre; this.L = []; this.nb = 3; this.faits = new Set(); this.m = 0; this.fin = 0; }
  /** la liste du jour, redemandée quand les registres ont changé */
  async lis(j, version) { const cle = j + '/' + version; if (this.cle === cle) return; this.cle = cle; try { const r = await fetch('/api/cloches?j=' + j).then(r => r.json()); if (this.cle === cle) { this.L = r.L; this.nb = r.n; this.jour = r.j; } } catch { this.cle = null; } }
  /** e : { j, m, an, vite, t } ; son : le moteur, s'il est allumé */
  maj(e, son) {
    const lendemain = e.j === this.j + 1 && e.m < 3, saut = e.j !== this.j && !lendemain || (e.m - this.m + 1440) % 1440 > Math.max(2.5, e.vite * .03); if (saut) { this.faits.clear(); son?.tais(); if (this.fin) this.efface(); } else if (e.m < this.m && !lendemain) this.faits.clear(); this.m = e.m; this.j = e.j;
    const f = Math.max(.5, e.vite * .012), vient = (t, f, cle) => (e.m - t + 1440) % 1440 < f && !this.faits.has(cle) && this.faits.add(cle), h = Math.floor(e.m / 60), vite = e.vite > 1;
    // l'horloge du clocher ; depuis 1995, elle se tait la nuit
    if (son && !(e.an > 1994 && (e.m < 419 || e.m > 1321))) { if (vient(h * 60, f, `h${e.j}/${h}`)) son.sonne(vite ? 1 : h % 12 || 12); else if (!vite && vient(h * 60 + 30, f, `d${e.j}/${h}`)) son.demie(); }
    if (this.jour === e.j) for (const x of this.L) if (vient(x.t, Math.max(f, 2), `${x.k}${e.j}/${x.t}`)) { son?.joue(x, vite); if (son || DIT.has(x.k)) { this.montre(x.x); this.fin = e.t + (vite ? 6 : Math.max(20, x.n + 14)); } }
    if (son) for (const [t] of horaires(e.an)) if (vient(t + .7, f, `t${e.j}/${t}`)) son.train(e.an);
    if (this.fin && e.t > this.fin) this.efface();
  }
  efface() { this.fin = 0; this.montre(null); }
}
