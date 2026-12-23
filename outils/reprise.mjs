// La ville survit-elle à tout ce qui peut lui arriver ? node outils/reprise.mjs <monde.json.gz> [port]
// Un redémarrage au milieu de la journée, un état abîmé, tous les états abîmés, une longue absence.
import { spawn } from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import zlib from 'node:zlib';
import * as T from '../partage/temps.mjs';
const port = process.argv[3] ?? '8798', base = 'http://127.0.0.1:' + port, racine = path.resolve(import.meta.dirname, '..'), dossier = () => fs.mkdtempSync(path.join(os.tmpdir(), 'neans-')), dort = ms => new Promise(r => setTimeout(r, ms)), auj = () => T.paris(Date.now()).j;
let mal = 0; const vrai = (x, quoi) => { if (!x) { mal++; console.log('ÉCHEC', quoi); } else console.log('bon  ', quoi); }, etats = d => fs.readdirSync(d).filter(f => /^ville-.*gz$/.test(f)).sort();
/** fait tourner le serveur jusqu'à ce qu'il soit à l'heure et que le matin soit écrit ; rend ce qu'il a dit et montré, ou son code de sortie s'il s'arrête */
async function vit(etat, ville = path.resolve(process.argv[2]), env = {}) {
  const s = spawn(process.execPath, [racine + '/serveur/serveur.mjs', port, ville], { env: { ...process.env, ETAT: etat, METEO: 'non', RATTRAPE: '1', ...env }, stdio: ['ignore', 'pipe', 'pipe'] }); let dit = '', code = null, haut = 0; s.stdout.on('data', x => dit += x); s.stderr.on('data', x => dit += x); s.once('exit', c => code = c ?? 0);
  try {
    for (let i = 0; ; i++) { if (code != null) return { dit, code }; try { const r = await fetch(base + '/api/sante', { signal: AbortSignal.timeout(20000) }), o = await r.json(); haut = Math.max(haut, o.memoire); if (r.ok) break; } catch { /* pas encore */ } if (i > 900) throw new Error('le serveur ne se lève pas\n' + dit); await dort(200); }
    const j = auj(), lit = async u => (await fetch(base + u)).text(), r = { dit, haut, registre: JSON.parse(await lit('/f/jour/' + T.iso(j))).html, gens: await lit('/api/gens') }; for (let i = 0; i < 100 && etats(etat).at(-1)?.slice(6, 16) !== T.iso(j); i++) await dort(200); return r;
  } finally { if (code == null) { s.kill(); await new Promise(r => s.once('exit', r)); } }
}
const A = dossier(), secret = () => fs.readFileSync(A + '/secret', 'utf8');
try {
  const a = await vit(A), s0 = secret(), b = await vit(A); vrai(etats(A).length === 1 && /^[0-9a-f]{64}$/.test(s0), 'le matin et le secret sont écrits'); vrai(!/repris/.test(a.dit) && /repris/.test(b.dit), 'le second départ reprend l’état écrit'); vrai(a.registre === b.registre && a.gens === b.gens, 'une journée interrompue reprend à l’identique'); vrai(!JSON.stringify(JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(A, etats(A)[0]))))).includes(s0), 'le secret n’est pas dans l’état');
  // l'état le plus récent est abîmé, celui d'avant est bon
  const f = path.join(A, etats(A)[0]), g = path.join(A, `ville-${T.iso(auj() - 1)}.json.gz`); fs.copyFileSync(f, g); fs.truncateSync(f, 5000); const c = await vit(A); vrai(/illisible/.test(c.dit) && /repris/.test(c.dit) && c.registre === a.registre && c.gens === a.gens && secret() === s0, 'un état abîmé est remplacé par celui de la veille, avec le même secret');
  // tous abîmés : s'arrêter, et ne rien écrire
  for (const f of etats(A)) fs.truncateSync(path.join(A, f), 5000); const d = await vit(A); vrai(d.code === 1 && etats(A).every(f => fs.statSync(path.join(A, f)).size === 5000), 'si aucun état ne se lit, le serveur s’arrête sans rien effacer');
} finally { fs.rmSync(A, { recursive: true, force: true }); }
// une longue absence : node outils/reprise.mjs <monde.json.gz> <port> <vieille ville.json.gz>
if (process.argv[4]) { const L = dossier(); try { const t0 = Date.now(), r = await vit(L, path.resolve(process.argv[4])), t = (Date.now() - t0) / 1000; vrai(etats(L).length === 1, `une longue absence est rattrapée (${t.toFixed(0)} s, ${r.haut} Mo au plus)`); vrai(r.haut < 1300, 'sans remplir la mémoire'); const s = await vit(L); vrai(s.gens === r.gens && s.registre === r.registre, 'et le jour se rejoue ensuite à l’identique'); } finally { fs.rmSync(L, { recursive: true, force: true }); } }
console.log(mal ? mal + ' échecs' : 'la ville tient'); process.exit(mal ? 1 : 0);
