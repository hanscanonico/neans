// Qui fait calculer les avenirs possibles, et les garde jusqu'à la nuit suivante. Rien n'est écrit sur le disque.
import os from 'node:os'; import path from 'node:path'; import { spawn } from 'node:child_process';
const PROG = path.join(import.meta.dirname, 'avenir.mjs'), COMBIEN = 3, FIN = 2096;
export class Avenirs {
  /** @param etat une fonction qui rend l'état du jour, en texte */
  constructor(etat, pret = () => {}) { this.etat = etat; this.pret = pret; this.file = []; this.cours = null; this.vies = []; this.villes = []; this.j = null; this.siens = new Map(); this.essais = 0; }
  /** une fois par jour, juste après minuit : trois fois toute la ville */
  nuit(j) { if (this.voulu === j) return; this.voulu = j; this.essais = 0; this.siens.clear(); this.file = this.file.filter(x => x.qui !== 'tous'); this.file.push({ qui: 'tous', j }); this.suivant(); }
  /** pour quelqu'un qui vient d'arriver, tout de suite */
  demande(id, j) { this.siens.set(id, { j, L: [], fini: false }); const n = this.file.findIndex(x => x.qui === 'tous'); this.file.splice(n < 0 ? this.file.length : n, 0, { qui: String(id), id, j }); if (this.cours?.qui === 'tous') { this.file.push(this.cours); this.cours = null; this.enfant?.kill('SIGKILL'); } this.suivant(); } // la ville entière attendra son tour
  /** les vies possibles de quelqu'un : { L, fini }, ou null si elles ne sont pas prévues */
  de(id) { const s = this.siens.get(id); if (s) return s; const L = this.vies.map(M => M.get(id)).filter(Boolean).map(x => JSON.parse(x)); if (L.length) return { L, fini: true }; return this.j == null && this.cours?.qui === 'tous' ? { L: [], fini: false } : null; }
  /** vrai tant que les premières villes ne sont pas toutes là */
  get attend() { return this.j == null && (this.cours?.qui === 'tous' || this.file.some(x => x.qui === 'tous')); }
  suivant() {
    if (this.cours || !this.file.length) return; const x = this.cours = this.file.shift(), vies = [], villes = [], bout = ok => { if (this.cours !== x) return; this.cours = null; clearTimeout(garde); if (x.id) { const s = this.siens.get(x.id); if (s) s.fini = true; } else if (ok && villes.length) { this.vies = vies; this.villes = villes; this.j = x.j; } else if (++this.essais < 4) setTimeout(() => { if (this.voulu === x.j) { this.file.push(x); this.suivant(); } }, 60000 * this.essais).unref(); this.pret(); setTimeout(() => this.suivant(), 50); };
    let texte; try { texte = this.etat(); } catch (e) { console.error('avenirs', e.message); return bout(false); }
    const c = spawn(process.execPath, ['--max-old-space-size=900', PROG, x.qui, String(COMBIEN), String(FIN)], { stdio: ['pipe', 'pipe', 'inherit'] }), garde = setTimeout(() => { console.error('avenirs : trop long, abandon'); c.kill('SIGKILL'); }, 480000); garde.unref(); this.enfant = c; try { os.setPriority(c.pid, 15); } catch { /* tant pis */ }
    c.stdin.on('error', () => {}); c.stdin.end(texte); texte = null; let reste = ''; c.stdout.setEncoding('utf8');
    c.stdout.on('data', d => { reste += d; const L = reste.split('\n'); reste = L.pop(); for (const l of L) { const [t, k, id, s] = l.split('\t'); if (t === 'vie') { if (x.id) this.siens.get(x.id)?.L.push(JSON.parse(s)); else (vies[k] ??= new Map()).set(+id, s); } else if (t === 'ville') villes[k] = JSON.parse(s); else if (t === 'fait' && !x.id && this.j == null) { this.vies = vies.slice(); this.villes = villes.slice(); this.pret(); } } });
    c.on('error', e => { console.error('avenirs', e.message); bout(false); }); c.on('close', code => { if (code) console.error('avenirs : sortie', code); bout(code === 0); });
  }
  arrete() { this.enfant?.kill('SIGKILL'); }
}
