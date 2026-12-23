// Découpe les rues en parcelles et y pose les bâtiments possibles, avec l'époque où chacun a pu être construit. L'histoire décide ensuite lesquels l'ont été, et quand.
import { RUES, rue, hasard, VERNOUE, BIEF, VOIE, TUNNEL, COMBE, largeurEau, terrain, table, Ligne, NOMS_PLACES } from '../partage/lieux.mjs';

// repère d'un bâtiment : u le long de la rue, v vers le fond de la parcelle ; la façade est du côté -v
const coins = (b, m = 0) => { const c = Math.cos(b.r), s = Math.sin(b.r), w = b.w / 2 + m, d = b.d / 2 + m; return [[-w, -d], [w, -d], [w, d], [-w, d]].map(([u, v]) => [b.x + u * c - v * s, b.y + u * s + v * c]); };
function seTouchent(A, B) { for (const P of [A, B]) for (let i = 0; i < P.length; i++) { const [ax, ay] = P[i], [bx, by] = P[(i + 1) % P.length], nx = by - ay, ny = ax - bx; let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; for (const [x, y] of A) { const q = x * nx + y * ny; a0 = Math.min(a0, q); a1 = Math.max(a1, q); } for (const [x, y] of B) { const q = x * nx + y * ny; b0 = Math.min(b0, q); b1 = Math.max(b1, q); } if (a1 <= b0 || b1 <= a0) return false; } return true; }

/** les places et les enclos où l'on ne bâtit pas de maisons */
export const PLACES = [
  { id: 'marche', noms: NOMS_PLACES.marche, p: [[-34, -5], [36, -9], [42, 26], [30, 34], [-34, 32]] },
  { id: 'eglise', noms: NOMS_PLACES.eglise, p: [[-108, 78], [-34, 82], [-38, 130], [-104, 134]] },
  { id: 'foire', noms: NOMS_PLACES.foire, p: [[-520, -62], [-372, -50], [-354, -14], [-368, 16], [-510, 4]] },
  { id: 'gare', noms: NOMS_PLACES.gare, de: 1884, p: [[-590, 160], [-522, 160], [-522, 200], [-590, 200]] },
  { id: 'pont', noms: NOMS_PLACES.pont, p: [[22, -160], [50, -160], [50, -186], [22, -186]] },
  { id: 'cimetiere', noms: [[1837, 'le cimetière']], de: 1700, p: [[-196, 176], [-108, 184], [-104, 250], [-200, 242]] },
  { id: 'stade', noms: [[1935, 'le stade']], de: 1935, p: [[520, 96], [640, 78], [660, 150], [540, 172]] },
  { id: 'camping', noms: [[1964, 'le camping']], de: 1700, p: [[200, -262], [420, -250], [430, -330], [210, -350]] },
];
/** les bâtiments publics et les ateliers : t le genre, f la forme pour la maquette, h les niveaux */
export const PUBLICS = [
  { id: 'eglise', nom: 'l’église Saint-Vernier', t: 'public', f: 'eglise', x: -71, y: 106, r: .06, w: 44, d: 16, h: 1, de: 1500, rue: 'eglise' },
  { id: 'mairie', nom: 'la mairie', t: 'public', f: 'mairie', x: -2, y: 43, r: Math.PI + .02, w: 30, d: 14, h: 3, de: 1754, rue: 'marche' },
  { id: 'chateau', nom: 'les ruines du château', t: 'public', f: 'ruine', x: 446, y: 330, r: .3, w: 34, d: 26, h: 2, de: 1200, rue: 'chateau' },
  { id: 'cordeliers', nom: 'le couvent des Cordeliers', t: 'public', f: 'couvent', x: 240, y: 52, r: Math.PI / 2 + .08, w: 44, d: 13, h: 3, de: 1486, rue: 'cordeliers' },
  { id: 'moulinpont', nom: 'le moulin du Pont', t: 'atelier', f: 'moulin', x: 78, y: -152, r: -.32, w: 18, d: 13, h: 3, de: 1420, rue: 'tanneurs' },
  { id: 'moulinfoulon', nom: 'le moulin Foulon', t: 'atelier', f: 'moulin', x: 322, y: -141, r: .04, w: 17, d: 12, h: 3, de: 1560, rue: 'tanneurs' },
  { id: 'papeterie', nom: 'la papeterie', t: 'atelier', f: 'usine18', x: 548, y: -116, r: Math.PI + 5.95, w: 40, d: 13, h: 4, de: 1781, rue: 'moulins' },
  { id: 'gare', nom: 'la gare', t: 'public', f: 'gare', x: -556, y: 199.5, r: 0, w: 32, d: 9.5, h: 2, de: 1884, rue: 'gare' },
  { id: 'marchandises', nom: 'la halle aux marchandises', t: 'atelier', f: 'hangar', x: -612, y: 200.5, r: -.02, w: 26, d: 9, h: 1, de: 1884, a: 1981, rue: 'gare' },
  { id: 'manufacture', nom: 'la manufacture Vuillaret', t: 'atelier', f: 'manufacture', x: -443, y: 196, r: .5, w: 62, d: 14, h: 4, de: 1872, rue: 'horlogerie' },
  { id: 'sheds', nom: 'les ateliers neufs', t: 'atelier', f: 'sheds', x: -462, y: 150, r: .53, w: 46, d: 26, h: 1, de: 1907, a: 1994, rue: 'horlogerie' },
  { id: 'ecole', nom: 'l’école Jules-Ferry', t: 'public', f: 'ecole', x: -222, y: -46, r: 2.98, w: 46, d: 12, h: 2, de: 1883, rue: 'basse' },
  { id: 'maternelle', nom: 'l’école maternelle', t: 'public', f: 'plat', x: -222, y: -14, r: -.1, w: 28, d: 10, h: 1, de: 1958, rue: 'four' },
  { id: 'college', nom: 'le collège Louis-Pergaud', t: 'public', f: 'plat', x: -640, y: -205, r: 2.88, w: 66, d: 15, h: 3, de: 1971, rue: 'college' },
  { id: 'gymnase', nom: 'le gymnase', t: 'public', f: 'hangar', x: -634, y: -246, r: 2.88, w: 38, d: 22, h: 2, de: 1974, rue: 'college' },
  { id: 'piscine', nom: 'la piscine', t: 'public', f: 'plat', x: -748, y: -258, r: 2.9, w: 32, d: 20, h: 1, de: 1969, rue: 'college' },
  { id: 'fetes', nom: 'la salle des fêtes', t: 'public', f: 'fetes', x: -440, y: 38, r: 3.32, w: 28, d: 16, h: 2, de: 1934, rue: 'ouest' },
  { id: 'kiosque', nom: 'le kiosque à musique', t: 'public', f: 'kiosque', x: -438, y: -22, r: 0, w: 8, d: 8, h: 1, de: 1896, rue: 'fosses' },
  { id: 'lavoir', nom: 'le lavoir', t: 'public', f: 'lavoir', x: -188, y: 74, r: .1, w: 14, d: 7, h: 1, de: 1766, rue: 'haute' },
  { id: 'chapelle', nom: 'la chapelle Notre-Dame-du-Mont', t: 'public', f: 'chapelle', x: -96, y: -672, r: 1.2, w: 12, d: 7, h: 1, de: 1656, rue: 'sud' },
  { id: 'hlm1', nom: 'le bloc A', t: 'bloc', f: 'bloc', x: -664, y: -104, r: 1.58, w: 48, d: 11, h: 5, de: 1962, rue: 'blocs' },
  { id: 'hlm2', nom: 'le bloc B', t: 'bloc', f: 'bloc', x: -670, y: -44, r: 1.6, w: 48, d: 11, h: 5, de: 1963, rue: 'blocs' },
  { id: 'hlm3', nom: 'le bloc C', t: 'bloc', f: 'bloc', x: -762, y: -128, r: 1.3, w: 56, d: 11, h: 5, de: 1971, rue: 'blocs' },
  { id: 'hlm4', nom: 'le bloc D', t: 'bloc', f: 'bloc', x: -766, y: -58, r: 1.52, w: 56, d: 11, h: 5, de: 1972, a: 2014, rue: 'blocs' },
  { id: 'poste', nom: 'la poste', t: 'public', f: 'poste', x: -386, y: 58, r: 2.55, w: 18, d: 12, h: 3, de: 1911, rue: 'gare' },
  { id: 'gendarmerie', nom: 'la gendarmerie', t: 'public', f: 'ecole', x: 402, y: -30, r: 3.02, w: 26, d: 11, h: 3, de: 1851, rue: 'est' },
  { id: 'pompiers', nom: 'le centre de secours', t: 'public', f: 'hangar', x: -906, y: -24, r: 3.1, w: 30, d: 14, h: 1, de: 1978, rue: 'ouest' },
  { id: 'hospice', nom: 'la maison de retraite Saint-Joseph', t: 'public', f: 'plat', x: 520, y: 34, r: 2.9, w: 60, d: 14, h: 3, de: 1979, rue: 'stade' },
  { id: 'comete', nom: 'le supermarché Comète', t: 'commerce', f: 'grande', x: -1236, y: -24, r: .85, w: 58, d: 40, h: 1, de: 1988, rue: 'zone' },
  { id: 'za1', nom: 'l’atelier municipal', t: 'atelier', f: 'hangar', x: -1286, y: 92, r: -.04, w: 34, d: 18, h: 1, de: 1991, rue: 'ouest' },
  { id: 'za2', nom: 'Microtechniques du Haut-Doubs', t: 'atelier', f: 'hangar', x: -1360, y: 34, r: 1.4, w: 46, d: 24, h: 1, de: 1998, rue: 'zone' },
  { id: 'za3', nom: 'la menuiserie', t: 'atelier', f: 'hangar', x: -1176, y: -96, r: 2.5, w: 28, d: 16, h: 1, de: 1990, rue: 'zone' },
  { id: 'sante', nom: 'la maison de santé', t: 'public', f: 'plat', x: -476, y: -92, r: 3.6, w: 26, d: 13, h: 2, de: 2012, rue: 'college' },
  { id: 'eau', nom: 'le château d’eau', t: 'public', f: 'chateaudeau', x: 196, y: 640, r: 0, w: 11, d: 11, h: 1, de: 1953, rue: 'combe' },
  { id: 'scierie', nom: 'la scierie', t: 'atelier', f: 'hangar', x: 604, y: -118, r: -.42, w: 34, d: 14, h: 1, de: 1878, a: 1971, rue: 'moulins' },
  { id: 'hydro', nom: 'la centrale', t: 'atelier', f: 'hydro', x: 566, y: -178, r: -.25, w: 13, d: 9, h: 1, de: 1903, rue: 'moulins' },
  { id: 'fruitiere', nom: 'la fruitière', t: 'atelier', f: 'fruitiere', x: 128, y: -352, r: -1.2, w: 20, d: 12, h: 2, de: 1822, rue: 'faubourg' },
];
/** les fermes à l'écart : nom, place, année */
export const FERMES = [['la Grange-Neuve', -980, -430, 1690], ['les Essarts', -560, 760, 1600], ['la Combe-aux-Loups', -480, 940, 1712], ['Chez-le-Roy', 160, 780, 1600], ['le Mont-Vernier', 560, 720, 1741], ['la Vie-Neuve', 1010, 560, 1768], ['les Plains', 1260, 700, 1803], ['la Perrière', 120, -880, 1600], ['Sur-la-Roche', -420, -900, 1725], ['le Creux-des-Aiges', 520, -760, 1757], ['les Combottes', 980, -780, 1811], ['la Maison-Rouge', 930, -120, 1702], ['le Port', -1190, -330, 1733], ['la Tuilerie', -1290, 250, 1748], ['Beauregard', -900, 860, 1838], ['la Baraque', 1290, -350, 1779]];

// t, façade [min, max], profondeur [min, max], niveaux possibles, espace entre maisons, recul
const GENRES = {
  bourg: { w: [6.2, 11.5], d: [11, 16.5], h: [[2, .3], [3, .58], [4, .12]], vide: 0, recul: 0 },
  petit: { w: [5.2, 8.5], d: [7, 10.5], h: [[2, .7], [3, .3]], vide: 0, recul: 0 },
  tannerie: { w: [7, 12], d: [12, 16], h: [[3, .5], [4, .5]], vide: 0, recul: 0 },
  faubourg: { w: [8, 13.5], d: [10, 15], h: [[2, .82], [3, .18]], vide: .35, recul: 0 },
  vigneron: { w: [8, 12], d: [10, 14], h: [[2, .8], [3, .2]], vide: .25, recul: 0 },
  immeuble: { w: [11, 17], d: [10.5, 13], h: [[3, .75], [4, .25]], vide: .6, recul: 2.5 },
  ouvrier: { w: [6.5, 9.5], d: [9, 11], h: [[2, .75], [3, .25]], vide: .08, recul: 0 },
  villa: { w: [9.5, 14], d: [9, 12], h: [[2, .55], [3, .45]], vide: 1, recul: 5.5 },
  cite: { w: [13, 13.6], d: [8.4, 8.8], h: [[2, 1]], vide: 1, recul: 5 },
  pavillon: { w: [9.5, 14], d: [8, 10.5], h: [[1, .45], [2, .55]], vide: 1, recul: 6.5 },
  recent: { w: [10, 15], d: [8.5, 11], h: [[1, .5], [2, .5]], vide: 1, recul: 6 },
};
// rue, côté (1 gauche, -1 droite, 0 les deux), de, à (mètres le long de la rue), genre, de quand à quand on y bâtit, part déjà bâtie en 1674
const RANGS = [
  ['grande', 0, 6, 672, 'bourg', 1600, 1900, .5], ['pont', 0, 18, 146, 'bourg', 1600, 1900, .6], ['eglise', 0, 8, 62, 'bourg', 1600, 1900, .5], ['haute', 0, 4, 522, 'bourg', 1600, 1900, .4], ['basse', 0, 4, 325, 'bourg', 1600, 1900, .46],
  ['tanneurs', 0, 8, 440, 'tannerie', 1600, 1900, .36], ['four', 0, 12, 86, 'petit', 1600, 1850, .44], ['loups', 0, 14, 88, 'petit', 1600, 1850, .44], ['puits', 0, 14, 104, 'petit', 1600, 1850, .4], ['cordeliers', 1, 14, 90, 'petit', 1600, 1850, .34], ['treige', 0, 16, 108, 'petit', 1600, 1850, .38], ['halle', -1, 34, 110, 'petit', 1600, 1850, .38], ['halle', 1, 62, 110, 'petit', 1600, 1850, .38],
  ['chateau', 0, 10, 150, 'petit', 1600, 1880, .28], ['faubourg', 0, 14, 196, 'faubourg', 1600, 1920, .34], ['sud', 1, 4, 60, 'faubourg', 1690, 1900, .2], ['vignes', 0, 12, 118, 'vigneron', 1620, 1890, .3], ['combe', 0, 8, 58, 'vigneron', 1650, 1890, .3],
  ['ouest', 0, 1262, 1370, 'faubourg', 1700, 1900, .1], ['est', 0, 8, 120, 'faubourg', 1680, 1910, .22], ['est', 1, 130, 300, 'faubourg', 1760, 1930, 0], ['moulins', 1, 4, 50, 'faubourg', 1720, 1900, 0],
  ['fosses', 1, 14, 100, 'immeuble', 1788, 1890, 0], ['gare', 0, 14, 232, 'immeuble', 1884, 1914, 0], ['horlogerie', 0, 12, 128, 'ouvrier', 1875, 1912, 0], ['hugo', 0, 14, 96, 'villa', 1888, 1936, 0], ['ouest', 0, 1010, 1255, 'villa', 1898, 1955, 0],
  ['cite', 0, 10, 440, 'cite', 1923, 1928, 0], ['courbet', 0, 14, 205, 'pavillon', 1927, 1962, 0], ['college', 0, 20, 330, 'pavillon', 1961, 1976, 0], ['college', 1, 330, 860, 'pavillon', 1964, 1980, 0], ['college', -1, 470, 860, 'pavillon', 1964, 1980, 0], ['stade', 0, 12, 130, 'pavillon', 1948, 1968, 0], ['est', 0, 305, 560, 'pavillon', 1950, 1979, 0],
  ['pre', 0, 24, 520, 'pavillon', 1964, 1990, 0], ['vergers', 0, 14, 420, 'pavillon', 1966, 1974, 0], ['cerisiers', 0, 14, 420, 'pavillon', 1969, 1980, 0], ['grandchamp', 0, 14, 470, 'pavillon', 1973, 1986, 0], ['mesanges', 0, 14, 125, 'pavillon', 1976, 1990, 0], ['perrieres', 0, 14, 440, 'pavillon', 1981, 1999, 0], ['ouest', 0, 640, 990, 'pavillon', 1958, 1992, 0], ['verdier', 0, 12, 300, 'recent', 2008, 2024, 0], ['pre', 0, 540, 860, 'pavillon', 1978, 2004, 0],
];
const entre = ([a, b], k) => a + (b - a) * k, dans = (x, y, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, yi] = P[i], [xj, yj] = P[j]; if (yi > y !== yj > y && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };

export function parcelles() {
  const B = [], grille = new Map(), cle = (x, y) => `${Math.floor(x / 40)},${Math.floor(y / 40)}`, voisins = (x, y) => { const v = []; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) v.push(...grille.get(cle(x + i * 40, y + j * 40)) || []); return v; };
  const pose = b => { b.z = terrain(b.x, b.y, 1700); B.push(b); for (const [x, y] of [[b.x, b.y], ...coins(b)]) { const k = cle(x, y); if (!grille.has(k)) grille.set(k, []); if (!grille.get(k).includes(b)) grille.get(k).push(b); } return b; };
  const libre = (b, { sauf = null, marge = .3, eau = 5, soi = null } = {}) => { const C = coins(b), M = coins(b, marge);
    for (const [x, y] of [...C, [b.x, b.y]]) { const r = VERNOUE.pres(x, y); if (r.d < largeurEau(x) + eau) return false; if (x > 20 && x < 600 && y < -120 && y > -235 && BIEF.pres(x, y).d < 3.5) return false; const v = VOIE.pres(x, y); if (v.d < 11 && !(v.s > TUNNEL[0] && v.s < TUNNEL[1])) return false; if (y > 130 && COMBE.pres(x, y).d < 16) return false; for (const p of PLACES) if (!(b.t === 'public' && !p.de) && dans(x, y, p.p)) return false; }
    for (const q of voisins(b.x, b.y)) if (q !== sauf && (q.de_ ?? q.de) < (b.a ?? 9999) && seTouchent(M, coins(q))) return false;
    for (const r of RUES) { if (r.id === soi) continue; for (const [x, y] of C) if (r.ligne.pres(x, y).d < r.l / 2 - .2) return false; if (r.ligne.pres(b.x, b.y).d < r.l / 2 + 2) return false; } return true; };
  for (const p of PUBLICS) pose({ ...p, pub: 1, cle: p.id });
  FERMES.forEach(([nom, x, y, de], i) => pose({ nom, t: 'ferme', f: 'ferme', x, y, r: hasard(i, 77) * 6.28, w: 24 + 6 * hasard(i, 78), d: 17 + 4 * hasard(i, 79), h: 2, de, isolee: 1, cle: 'ferme' + i, rue: null }));
  for (const [ri, [id, cotes, s0, s1, genre, de, fin, deja]] of RANGS.entries()) for (const cote of cotes ? [cotes] : [1, -1]) {
    const R = rue[id], G = GENRES[genre], ligne = R.ligne; let s = s0, prec = null, k = 0; while (s < Math.min(s1, ligne.long - 2) && k < 400) { k++;
      const g = ri * 1000 + k + (cote > 0 ? 500 : 0), h1 = hasard(g, 1), h2 = hasard(g, 2), h3 = hasard(g, 3), h4 = hasard(g, 4), h5 = hasard(g, 5), h6 = hasard(g, 6), w = entre(G.w, genre === 'bourg' ? h1 * h1 * .75 + h1 * .25 : h1), d = entre(G.d, h2);
      let gap = 0; if (G.vide === 1) gap = genre === 'cite' ? 5.5 : genre === 'villa' ? 7 + 6 * h3 : 6 + 5 * h3; else if (h3 < G.vide) gap = 2.5 + 5 * h4; else if (genre === 'immeuble') gap = 2;
      const m = ligne.a(s + w / 2), nx = -m.dy * cote, ny = m.dx * cote, recul = R.l / 2 + G.recul + (G.recul > 4 ? (h5 - .5) * 2.4 : (h5 - .5) * .35), b = { t: genre, x: m.x + nx * (recul + d / 2), y: m.y + ny * (recul + d / 2), r: Math.atan2(m.dy * cote, m.dx * cote) + (G.vide === 1 ? (h6 - .5) * .09 : 0), w: w + (G.vide < .3 ? .35 : 0), d, rue: id, cote, s: s + w / 2, cle: `${id}${cote > 0 ? 'g' : 'd'}${Math.round(s)}` };
      let q = h4, n = 0; for (const [v, p] of G.h) { n = v; if ((q -= p) <= 0) break; } b.h = n;
      const e = hasard(g, 7); b.de = e < deja ? 1600 : Math.round(de + (fin - de) * (genre === 'bourg' || genre === 'petit' || genre === 'tannerie' ? .3 + .6 * hasard(g, 8) : Math.pow(hasard(g, 8), .9)) * (de < 1674 ? 1 : 1)); if (b.de > 1600 && b.de < 1674) b.de = 1674 + Math.round(60 * h2); b.fin = fin;
      if (libre(b, { sauf: G.vide < .7 ? prec : null, soi: id, marge: G.vide === 1 ? 1.6 : .1 })) { pose(b); prec = b; s += w + gap; } else { s += 2.2; prec = null; }
    } }
  // le numéro de chaque maison : pair à droite, impair à gauche, en remontant la rue
  const par = new Map(); for (const b of B) if (b.rue && b.cote) { const k = b.rue + b.cote; if (!par.has(k)) par.set(k, []); par.get(k).push(b); } for (const [k, L] of par) { L.sort((a, b) => a.s - b.s); L.forEach((b, i) => { b.num = i * 2 + (b.cote > 0 ? 1 : 2); }); }
  // les dépendances, derrière les vieilles maisons
  const maisons = B.filter(b => /^(bourg|tannerie|faubourg|vigneron|petit)$/.test(b.t)); maisons.forEach((b, i) => { if (hasard(i, 41) > .62) return; const c = Math.cos(b.r), n = Math.sin(b.r), w = 3.5 + 3.5 * hasard(i, 42), d = 3.5 + 4.5 * hasard(i, 43), v = b.d / 2 + d / 2 + (hasard(i, 44) < .5 ? 0 : 3 + 7 * hasard(i, 45)), u = (hasard(i, 46) - .5) * (b.w - w), a = { t: 'annexe', f: 'annexe', x: b.x + u * c - v * n, y: b.y + u * n + v * c, r: b.r, w, d, h: 1, de: b.de, rue: b.rue, mere: b.cle, cle: b.cle + 'a' }; if (libre(a, { sauf: b })) pose(a); });
  B.forEach((b, i) => { b.id = i; b.f ??= b.t; }); return B;
}
