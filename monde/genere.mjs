// Écrit l'histoire de Néans : node monde/genere.mjs [dossier de sortie] [graine]
import fs from 'node:fs'; import zlib from 'node:zlib';
import { Monde } from './monde.mjs';
import * as T from '../partage/temps.mjs';
const [out = new URL('./sortie/', import.meta.url).pathname, graine = 1674, fin = '2027-01-01'] = process.argv.slice(2), t0 = Date.now(), m = new Monde(+graine);
// 1640 : un pays vidé par la guerre de Dix Ans ; trente-quatre ans plus tard, les familles sont là, et les registres brûlent
const J0 = T.jourDe(1640); m.cal(); m.stats[1640] = { pop: 0, foyers: 0, n: 0, d: 0, m: 0, arr: 0, dep: 0 }; for (const b of m.B) if (b.de <= 1640) { b.vif = true; b.etats.push([1600, b.h]); }
for (let i = 0, n = 0; n < 640 && i < 900; i++) n += m.arriver(J0, null, i);
m.avance(T.jourDe(1674)); const morts = new Set(m.P.filter(p => p && !p.st).map(p => p.id));
m.avance(T.deIso(fin)); console.log('simulé en', Date.now() - t0, 'ms', 'personnes', m.P.length, 'vivants', m.V.length, 'avant 1674', morts.size);
fs.mkdirSync(out, { recursive: true }); const s = JSON.stringify({ ...m.sauver(), oublies: [...morts], front: undefined }); fs.writeFileSync(out + '/monde.json.gz.tmp', zlib.gzipSync(s, { level: 6 })); fs.renameSync(out + '/monde.json.gz.tmp', out + '/monde.json.gz'); console.log('écrit', (s.length / 1e6).toFixed(1), 'Mo,', (fs.statSync(out + '/monde.json.gz').size / 1e6).toFixed(1), 'Mo compressés,', Date.now() - t0, 'ms');
