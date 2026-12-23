// Le serveur de Néans : node serveur/serveur.mjs [port] [fichier de la ville]
// La ville est en mémoire ; elle avance à l'heure de Paris, et chaque nuit son état est écrit sur le disque.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib'; import crypto from 'node:crypto';
import { Ville } from './ville.mjs';
import { Pages } from './pages.mjs';
import { gabarit } from './gabarit.mjs';
import { typo } from './recits.mjs';
import { Meteo } from './meteo.mjs';
import { cloches } from './cloches.mjs';
import { Registre, LISTES, lire, places } from './arrivees.mjs';
import { Avenirs } from './avenirs.mjs';
import * as T from '../partage/temps.mjs';
const racine = path.resolve(import.meta.dirname, '..'), port = +(process.argv[2] ?? process.env.PORT ?? 8787), graine = process.argv[3] ?? process.env.VILLE ?? racine + '/monde/sortie/monde.json.gz', garde = process.env.ETAT ?? null, base = process.env.BASE ?? 'https://neans.vantage-ledger.com';
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', mjs: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', json: 'application/json; charset=utf-8', png: 'image/png', jpg: 'image/jpeg', svg: 'image/svg+xml', woff2: 'font/woff2', bin: 'application/octet-stream', ico: 'image/x-icon', txt: 'text/plain; charset=utf-8' };

// ——— la ville ———
const etats = () => garde && fs.existsSync(garde) ? fs.readdirSync(garde).filter(f => /^ville-\d{4}-\d\d-\d\d\.json\.gz$/.test(f)).sort() : [];
/** écrit un fichier en entier ou pas du tout, même si le courant est coupé juste après */
function pose(nom, b) { const f = fs.openSync(nom + '.tmp', 'w', 0o600); fs.writeFileSync(f, b); fs.fsyncSync(f); fs.closeSync(f); fs.renameSync(nom + '.tmp', nom); const d = fs.openSync(path.dirname(nom), 'r'); fs.fsyncSync(d); fs.closeSync(d); }
/** le nombre qui rend l'avenir incalculable : tiré une fois, gardé à part des états */
function secret() { const f = path.join(garde, 'secret'); if (fs.existsSync(f)) { const s = fs.readFileSync(f, 'utf8').trim(); if (/^[0-9a-f]{64}$/.test(s)) return s; } const s = crypto.randomBytes(32).toString('hex'); pose(f, s); console.log('un secret neuf est tiré'); return s; }
/** le dernier état lisible. S'il y en a mais qu'aucun ne se lit, on s'arrête : repartir de zéro effacerait la ville */
function ouvrir() {
  if (garde) fs.mkdirSync(garde, { recursive: true, mode: 0o700 }); const L = etats().reverse(); let v = null; for (const f of L) try { v = new Ville(path.join(garde, f)); console.log('repris', f); break; } catch (e) { console.error('illisible :', f, e.message); }
  if (!v && L.length) { console.error('aucun des', L.length, 'états gardés ne se lit : le serveur s’arrête plutôt que de refaire la ville'); process.exit(1); } v ??= new Ville(graine); if (garde) v.m.scelle(secret()); return v;
}
const ville = ouvrir(), pages = new Pages(ville), meteo = new Meteo(), registre = new Registre(garde); let version = 1, ecrit = 0, ratés = 0; ville.m.venues = registre.depuis(ville.m.j);
const texte = () => JSON.stringify({ ...ville.m.sauver(), oublies: [...ville.oublies] }), avenirs = process.env.AVENIRS === 'non' ? null : new Avenirs(texte, () => fiches.clear()); pages.av = avenirs;
const maintenant = () => T.paris(Date.now()), enRetard = () => ville.m.j < maintenant().j;
/** écrit l'état du début du jour ; garde quatorze jours et le premier de chaque mois. Les jours rattrapés ne sont pas écrits : ils se rejouent à l'identique */
function sauve() {
  if (!garde || ecrit === ville.m.j) return; ecrit = ville.m.j; const nom = path.join(garde, `ville-${T.iso(ville.m.j)}.json.gz`), txt = texte();
  zlib.gzip(txt, { level: 5 }, (e, b) => { if (e) return console.error('sauvegarde', e.message); try { pose(nom, b); for (const f of etats().slice(0, -14)) if (!/-01\.json\.gz$/.test(f)) fs.unlinkSync(path.join(garde, f)); } catch (x) { console.error('sauvegarde', x.message); } });
}
/** fait vivre la ville jusqu'à un instant, sans tenir le serveur plus longtemps que prévu ; vrai si elle y est arrivée. Après une très longue absence, on laisse dix minutes à l'horloge de la machine pour se remettre à l'heure */
function vivre(tient, n = maintenant()) {
  if (n.j - ville.m.j > 45 && process.uptime() < 600 && !process.env.RATTRAPE) return false; let k, bouge = false; ville.minute = n.min; const t0 = Date.now(); while ((k = ville.m.suite(n.j, n.min)) != null) { bouge = true; if (ville.m.j === n.j) { if (k === -1) sauve(); else pages.geste(k); } if (Date.now() - t0 > tient) break; }
  if (bouge) neuf(); return k == null && ville.m.j === n.j;
}
function neuf() { pages.maj(); version++; gens.clear(); fiches.clear(); corps = null; }
/** quand la Loue déborde à Ornans, la crue de la Vernoue est écrite au registre */
function deborde() {
  const h = meteo.crue(), { m } = ville, d = m.E.findLast(e => e.t === 'crue'); if (h < .8 || enRetard()) return; if (d && m.j - d.j < 12) { if (h <= d.h) return; d.h = h; } else { m.ev(m.j, 'crue', { h }); pages.geste(ville.minute); } neuf();
}
let corps = null; const gens = new Map(), fiches = new Map(); if (!enRetard()) sauve(); // écrire d'abord : l'état gardé est toujours celui du matin
const tour = tient => { try { vivre(tient); deborde(); if (!enRetard()) { pages.archives(ville.m.j); avenirs?.nuit(ville.m.j); pages.journees.chauffe(); } } catch (e) { ratés++; console.error('la ville a trébuché', e); } setTimeout(tour, enRetard() ? 60 : 20000, 1500); }; tour(15000);

// ——— répondre ———
const zips = new Map();
function envoie(q, r, code, type, c, o = {}) {
  const b = Buffer.isBuffer(c) ? c : Buffer.from(c), e = '"' + crypto.createHash('sha1').update(b).digest('base64url').slice(0, 16) + '"', H = { 'content-type': type, 'cache-control': o.garde ?? 'no-cache', etag: e, 'x-content-type-options': 'nosniff', 'referrer-policy': 'strict-origin-when-cross-origin', 'permissions-policy': 'camera=(), microphone=(), geolocation=()', ...o.H }; if (code === 200 && q.headers['if-none-match']?.replace(/^W\//, '') === e) { r.writeHead(304, H); return r.end(); }
  if (b.length > 900 && /text|json|javascript|octet|svg/.test(type) && /\bgzip\b/.test(q.headers['accept-encoding'] ?? '')) { const dit = g => { r.writeHead(code, { ...H, 'content-encoding': 'gzip', vary: 'accept-encoding', 'content-length': g.length }); r.end(q.method === 'HEAD' ? undefined : g); }, g = zips.get(e); if (g) return dit(g); return zlib.gzip(b, { level: b.length > 1e5 ? 4 : 6 }, (x, g) => { if (x) { r.writeHead(500); return r.end(); } if (zips.size > 260) zips.delete(zips.keys().next().value); zips.set(e, g); dit(g); }); }
  r.writeHead(code, { ...H, 'content-length': b.length }); r.end(q.method === 'HEAD' ? undefined : b);
}
const json = (q, r, o, x) => envoie(q, r, 200, TYPES.json, typeof o === 'string' ? o : JSON.stringify(o), x), nombre = s => /^\d{1,7}$/.test(s ?? '') ? +s : NaN;
const seconde = s => { try { return decodeURIComponent(s); } catch { return ''; } };
/** les demandes lourdes sont comptées par visiteur, en mémoire et pour une minute : quarante d'un coup, puis quatre par seconde. L'adresse n'est ni écrite, ni gardée */
const seaux = new Map(); setInterval(() => { for (const [k, s] of seaux) if (Date.now() - s.t > 60000) seaux.delete(k); for (const [k, j] of venus) if (j < maintenant().j) venus.delete(k); }, 30000).unref();
function trop(q, cout) { const k = q.headers['cf-connecting-ip'] ?? q.socket.remoteAddress, t = Date.now(), s = seaux.get(k) ?? { n: 40, t }; s.n = Math.min(40, s.n + (t - s.t) / 250); s.t = t; seaux.set(k, s); if (s.n < cout) return true; s.n -= cout; return false; }
const DOUCEMENT = (q, r) => envoie(q, r, 429, TYPES.txt, 'Trop de demandes à la fois. Réessayez dans quelques secondes.', { H: { 'retry-after': '3' } });
/** les pages sans question ne sont composées qu'une fois par version de la ville */
function fiche(p, u) { if (/^\/(hasard|chercher|jumeau|habiter|demain)$/.test(p) || (p === '/jour' || p === '/journal') && u.size) return contenu(p, u); const k = p + '?' + (u.get('an') ?? ''); if (fiches.has(k)) return fiches.get(k); const o = contenu(p, u); if (o && typeof o === 'object') { if (fiches.size > 400) fiches.delete(fiches.keys().next().value); fiches.set(k, o); } return o; }
/** le contenu d'une adresse : { titre, html, … }, une redirection (chaîne) ou null */
function contenu(p, u) {
  const an = nombre(u.get('an')) || null, [, a, b, c] = p.split('/'); if (c != null) return null;
  if (p === '/') return pages.accueil(); if (a === 'personne' && b) return pages.personne(nombre(b), an); if (a === 'maison' && b) return pages.maison(nombre(b), an); if (a === 'rue' && b) return pages.rue(b, an); if (a === 'jour') return b ? pages.jour(b) : pages.versJour(u); if (a === 'famille' && b) return pages.famille(b); if (a === 'annee' && b) return pages.annee(b); if (a === 'journal') return pages.journal(b ?? null, u);
  if (b != null) return null; if (a === 'familles') return pages.familles(); if (a === 'chercher') return pages.chercher((u.get('q') ?? '').slice(0, 80)); if (a === 'jumeau') return pages.jumeau(u.get('d')); if (a === 'cimetiere') return pages.cimetiere(); if (a === 'monument') return pages.monument(); if (a === 'curiosites') return pages.curiosites(); if (a === 'chiffres') return pages.chiffres(); if (a === 'a-propos') return pages.aPropos(); if (a === 'hasard') return '/personne/' + pages.auHasard(); if (a === 'aujourdhui') return '/'; if (a === 'demain') return pages.demain(avenirs?.villes ?? []); if (a === 'habiter') return pages.habiter(null, {}, encore(), nombre(u.get('b'))); return null;
}
/** combien de personnes la ville laisse encore venir aujourd'hui */
const encore = () => enRetard() ? 0 : places(ville.m, registre.combien(ville.m.j));
const LENT = { titre: 'Trop de pages à la fois', html: '<header class="tetiere"><h1>Trop de pages à la fois</h1><p class="chapo">Attendez quelques secondes, puis recommencez.</p></header><p><a href="/">Revenir à aujourd’hui</a></p>' };
const PERDU = () => ({ titre: 'Adresse inconnue à Néans', html: '<header class="tetiere"><h1>Inconnu à cette adresse</h1><p class="chapo">Il n’y a rien ici, même pour une ville qui n’existe pas.</p></header><p><a href="/">Revenir à aujourd’hui</a>, ou <a href="/familles">chercher quelqu’un</a>.</p>' });
function api(q, r, p, u) {
  if (p === '/api/ville') return json(q, r, corps ??= JSON.stringify(ville.donnees()));
  const j = Math.floor(+(u.get('j') ?? ville.m.j)), bon = j >= T.jourDe(1674) && j <= ville.m.j; if (/^\/api\/(gens|cloches)$/.test(p) && !bon) return envoie(q, r, 400, TYPES.txt, 'Date ?'); if (p === '/api/cloches') return json(q, r, cloches(pages, j));
  if (p === '/api/gens') { let s = gens.get(j); if (!s) { if (trop(q, 2)) return DOUCEMENT(q, r); s = JSON.stringify(ville.gens(j)); if (gens.size > 40) gens.delete(gens.keys().next().value); gens.set(j, s); } return json(q, r, s); }
  if (p === '/api/direct') return json(q, r, { version, jour: ville.m.j, pop: pages.vivants.length, meteo: meteo.etat(), nouvelles: typo(pages.nouvelles()) });
  if (p === '/api/noms') return json(q, r, LISTES, { garde: 'public, max-age=86400' });
  if (p === '/api/suivis') { if (trop(q, 1)) return DOUCEMENT(q, r); return json(q, r, { html: typo(pages.suivis((u.get('l') ?? '').split(',').slice(0, 24).map(x => x.split('.').map(nombre)).filter(([i, j]) => i > 0 && j > 0))) }); }
  if (/^\/api\/avenirs\/\d+$/.test(p)) { const x = ville.m.P[+p.slice(13)], a = x && avenirs?.de(x.id); if (!x || !avenirs || ville.oublies.has(x.id)) return envoie(q, r, 404, TYPES.txt, 'Introuvable'); return json(q, r, { html: typo(pages.vies(x, a)), fini: !a || a.fini, combien: a?.L.length ?? 0 }); }
  if (p === '/api/sante') return envoie(q, r, enRetard() && maintenant().min > 3 ? 503 : 200, TYPES.json, JSON.stringify({ jour: T.iso(ville.m.j), version, pop: pages.vivants.length, meteo: !!meteo.dernier, ratés, memoire: Math.round(process.memoryUsage().rss / 1e6) }));
  return envoie(q, r, 404, TYPES.txt, 'Introuvable');
}
const ROBOTS = `User-agent: *\nDisallow: /api/\nDisallow: /f/\nDisallow: /personne/\nDisallow: /maison/\nDisallow: /famille/\nDisallow: /rue/\nDisallow: /annee/\nDisallow: /jour/\nDisallow: /journal/\nDisallow: /chercher\nDisallow: /jumeau\nDisallow: /hasard\nAllow: /\nSitemap: ${base}/sitemap.xml\n`, PLAN = `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${['/', '/habiter', '/demain', '/curiosites', '/journal', '/chiffres', '/a-propos', '/monument', '/cimetiere', '/familles'].map(x => `<url><loc>${base}${x}</loc></url>`).join('')}</urlset>`;
/** une page entière, ou le morceau que la maquette met dans son panneau */
function rend(q, r, code, c, ch, frag) {
  c = { ...c, html: typo(c.html) };
  if (frag) return envoie(q, r, code, TYPES.json, JSON.stringify({ titre: c.titre + (/Néans/.test(c.titre) ? '' : ', Néans'), html: c.html, cible: c.cible ?? null, an: c.an ?? null, le: c.le ?? null, qui: c.qui ?? null, bat: c.bat ?? null, present: c.present ?? 0, chemin: ch }), { H: { 'x-robots-tag': 'noindex' } });
  return envoie(q, r, code, TYPES.html, gabarit(c, { chemin: ch, pop: pages.vivants.length, version: VERSION, cartes: CARTES, modules: MODULES, jour: ville.m.j, base }), { H: { ...(c.index ? {} : { 'x-robots-tag': 'noindex' }), 'content-security-policy': CSP } });
}
// ——— s'installer ———
/** qui a déjà fait venir quelqu'un aujourd'hui : l'adresse (la moitié d'une adresse IPv6), en mémoire et pour la journée */
const venus = new Map(), foyer = q => { const k = String(q.headers['cf-connecting-ip'] ?? q.socket.remoteAddress ?? ''); return k.includes(':') && !k.startsWith('::') ? k.split(':').slice(0, 4).join(':') : k; };
async function installer(q, r, frag) {
  const site = q.headers['sec-fetch-site'], dit = (code, o) => rend(q, r, code, o, '/habiter', frag); if (site && site !== 'same-origin' && site !== 'none') return envoie(q, r, 403, TYPES.txt, 'Ce formulaire se remplit sur le site.'); if (trop(q, 5)) return dit(429, LENT);
  let t = ''; q.setEncoding('utf8'); for await (const c of q) { t += c; if (t.length > 3000) return envoie(q, r, 413, TYPES.txt, 'C’est trop long.'); }
  // d'ici à la réponse, rien n'attend : la ville est amenée à cette minute, la venue écrite sur le disque, puis jouée
  const n = maintenant(), f = new URLSearchParams(t); if (!vivre(4000, n)) return envoie(q, r, 503, TYPES.txt, 'La ville rattrape son retard. Réessayez dans une minute.', { H: { 'retry-after': '60' } });
  const reste = encore(), qui = foyer(q); if (!reste) return dit(200, pages.habiter(null, {}, 0)); if (venus.get(qui) === n.j) return dit(422, pages.habiter(f, { tout: 'Quelqu’un est déjà venu de votre part aujourd’hui. Revenez demain.' }, reste));
  const { x, fautes } = lire(ville.m, f); if (fautes) return dit(422, pages.habiter(f, fautes, reste)); venus.set(qui, n.j);
  const p = ville.m.accueillir(registre.note({ j: n.j, t: n.min, id: ville.m.P.length, ...x })); pages.geste(n.min); neuf(); avenirs?.demande(p.id, n.j);
  if (frag) return json(q, r, { va: '/personne/' + p.id, id: p.id }); r.writeHead(303, { location: '/personne/' + p.id, 'cache-control': 'no-store' }); r.end();
}
const serveur = http.createServer((q, r) => {
  try {
    const u = new URL(q.url, 'http://x'), v = /^\/v\/([0-9a-f]{8})(\/.+)$/.exec(u.pathname), p = seconde(v ? v[2] : u.pathname); if (q.method === 'POST' && /^(\/f)?\/habiter$/.test(p)) return installer(q, r, p[1] === 'f').catch(e => { console.error(q.url, e); if (!r.headersSent) envoie(q, r, 500, TYPES.txt, 'Le registre a trébuché.'); }); if (!/^(GET|HEAD)$/.test(q.method)) return envoie(q, r, 405, TYPES.txt, 'Méthode refusée', { H: { allow: 'GET, HEAD' } }); if (p.startsWith('/api/')) return api(q, r, p, u.searchParams); if (p === '/robots.txt') return envoie(q, r, 200, TYPES.txt, ROBOTS); if (p === '/sitemap.xml') return envoie(q, r, 200, 'application/xml', PLAN);
    if (/\.[a-z0-9]{2,6}$/.test(p)) { const f = p.startsWith('/partage/') ? path.join(racine, p) : path.join(racine, 'public', p); if (!f.startsWith(racine + '/partage/') && !f.startsWith(racine + '/public/') || !fs.existsSync(f) || !fs.statSync(f).isFile()) return envoie(q, r, 404, TYPES.txt, 'Introuvable'); return envoie(q, r, 200, TYPES[path.extname(f).slice(1)] ?? 'application/octet-stream', fs.readFileSync(f), { garde: v?.[1] === VERSION ? 'public, max-age=31536000, immutable' : /\/polices\/|\/images\//.test(f) ? 'public, max-age=604800' : 'no-cache' }); }
    const frag = p === '/f' || p.startsWith('/f/'), ch = frag ? p.slice(2) || '/' : p, net = ch.length > 1 ? ch.replace(/\/$/, '') : ch; let o; if (/^\/(chercher|jumeau|jour|famille|annee|personne|journal)\b/.test(net) && trop(q, /^\/(chercher|jumeau)/.test(net) ? 1.5 : .6)) o = LENT; else o = fiche(net, u.searchParams); const code = o === LENT ? 429 : o ? 200 : 404; if (typeof o === 'string') { r.writeHead(302, { location: (frag ? '/f' : '') + o, 'cache-control': 'no-store' }); return r.end(); } return rend(q, r, code, o ?? PERDU(), ch, frag);
  } catch (e) { console.error(e); if (!r.headersSent) envoie(q, r, 500, TYPES.txt, 'Une erreur est survenue.'); }
});
/** la version change avec les fichiers. Les pages les demandent sous /v/<version>/ : les navigateurs peuvent alors les garder un an, sans jamais mêler un vieux programme à une page neuve */
const FICHIERS = ['public', 'partage'].flatMap(d => fs.readdirSync(path.join(racine, d), { recursive: true }).map(f => d + '/' + f)).filter(f => /\.(js|mjs|css|bin)$/.test(f)).sort(), VERSION = FICHIERS.reduce((h, f) => h.update(f).update(fs.readFileSync(path.join(racine, f))), crypto.createHash('sha1')).digest('hex').slice(0, 8);
const MODULES = FICHIERS.filter(f => /\.m?js$/.test(f) && f !== 'public/compteur.js').map(f => `/v/${VERSION}/` + f.replace(/^public\//, '')), CARTES = JSON.stringify({ imports: Object.fromEntries(['moteur', 'interface', 'partage'].map(d => [`/${d}/`, `/v/${VERSION}/${d}/`])) }), sha = s => `'sha256-${crypto.createHash('sha256').update(s).digest('base64')}'`;
const CSP = `default-src 'self'; script-src 'self' ${sha("document.documentElement.className='avec'")} ${sha(CARTES)}; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self' https://eu.i.posthog.com; form-action 'self'; base-uri 'none'; frame-ancestors 'none'; object-src 'none'`;
serveur.listen(port, () => console.log('Néans sur', port, T.iso(ville.m.j), pages.vivants.length, 'habitants'));
for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => { avenirs?.arrete(); serveur.close(); process.exit(0); });
