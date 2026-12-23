// Le pays de Néans : terrain, rivière, voie ferrée, rues. Partagé par le générateur, le serveur et la maquette.
// En mètres : x vers l'est, y vers le nord, z l'altitude. L'origine est la place du marché.
export const BORDS = { x0: -1500, x1: 1500, y0: -1050, y1: 1150 };

/** un nombre de 0 à 1, toujours le même pour les mêmes entiers */
export function hasard(a, b = 0, c = 0) { let h = Math.imul(a | 0, 0x9E3779B1) ^ Math.imul(b | 0, 0x85EBCA77) ^ Math.imul(c | 0, 0xC2B2AE3D); h = Math.imul(h ^ h >>> 15, 0x2C1B3C6D); h = Math.imul(h ^ h >>> 12, 0x297A2D39); return ((h ^ h >>> 15) >>> 0) / 4294967296; }
const doux = t => t * t * (3 - 2 * t), borne = (v, a, b) => v < a ? a : v > b ? b : v;
export const marche = (a, b, v) => doux(borne((v - a) / (b - a), 0, 1));
/** du bruit doux, de -1 à 1 */
export function bruit(x, y, g = 0) { const i = Math.floor(x), j = Math.floor(y), u = doux(x - i), v = doux(y - j), a = hasard(i, j, g), b = hasard(i + 1, j, g), c = hasard(i, j + 1, g), d = hasard(i + 1, j + 1, g); return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1; }
export const relief = (x, y, g = 0, n = 4) => { let s = 0, a = .5, t = 0; for (let k = 0; k < n; k++) { s += a * bruit(x, y, g + k * 17); t += a; a *= .5; x = x * 2.03 + 11.3; y = y * 2.03 - 7.1; } return s / t; };
/** interpolation dans une table [x, valeur, x, valeur…] */
export function table(T, x) { if (x <= T[0]) return T[1]; for (let i = 2; i < T.length; i += 2) if (x <= T[i]) { const k = (x - T[i - 2]) / (T[i] - T[i - 2]); return T[i - 1] + (T[i + 1] - T[i - 1]) * k; } return T[T.length - 1]; }

/** une ligne lissée, échantillonnée tous les `pas` mètres, avec son abscisse */
export class Ligne {
  constructor(pts, { lisse = true, pas = 8 } = {}) {
    const P = []; const n = pts.length;
    if (!lisse) for (let i = 0; i < n - 1; i++) { const [ax, ay] = pts[i], [bx, by] = pts[i + 1], m = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / pas)); for (let k = 0; k < m; k++) P.push([ax + (bx - ax) * k / m, ay + (by - ay) * k / m]); }
    else for (let i = 0; i < n - 1; i++) { const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(n - 1, i + 2)], m = Math.max(2, Math.round(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / pas)); for (let k = 0; k < m; k++) { const t = k / m, t2 = t * t, t3 = t2 * t; P.push([0, 1].map(c => .5 * (2 * p1[c] + (p2[c] - p0[c]) * t + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t2 + (3 * p1[c] - p0[c] - 3 * p2[c] + p3[c]) * t3))); } }
    P.push(pts[n - 1].slice(0, 2)); this.P = P; this.S = [0]; for (let i = 1; i < P.length; i++) this.S.push(this.S[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); this.long = this.S[this.S.length - 1];
  }
  /** le point à l'abscisse s, et la direction */
  a(s) { s = borne(s, 0, this.long); let lo = 0, hi = this.S.length - 1; while (hi - lo > 1) { const m = lo + hi >> 1; this.S[m] <= s ? lo = m : hi = m; } const k = (s - this.S[lo]) / (this.S[hi] - this.S[lo] || 1), [ax, ay] = this.P[lo], [bx, by] = this.P[hi], l = Math.hypot(bx - ax, by - ay) || 1; return { x: ax + (bx - ax) * k, y: ay + (by - ay) * k, dx: (bx - ax) / l, dy: (by - ay) / l }; }
  /** le point le plus proche : distance, abscisse, côté (1 à gauche du sens de la ligne) */
  pres(x, y) { const P = this.P, S = this.S, n = P.length - 1; let best = 1e18, s = 0, cote = 1, g = 1e18, m = 0; for (let i = 0; i <= n; i += 6) { const d = (P[i][0] - x) ** 2 + (P[i][1] - y) ** 2; if (d < g) { g = d; m = i; } } for (let i = Math.max(0, m - 9), fin = Math.min(n, m + 9); i < fin; i++) { const ax = P[i][0], ay = P[i][1], ux = P[i + 1][0] - ax, uy = P[i + 1][1] - ay, L = ux * ux + uy * uy, k = L ? borne(((x - ax) * ux + (y - ay) * uy) / L, 0, 1) : 0, qx = ax + ux * k - x, qy = ay + uy * k - y, d = qx * qx + qy * qy; if (d < best) { best = d; s = S[i] + (S[i + 1] - S[i]) * k; cote = ux * (y - ay) - uy * (x - ax) >= 0 ? 1 : -1; } } return { d: Math.sqrt(best), s, cote }; }
}

// ——— l'eau ———
export const VERNOUE = new Ligne([[1700, -700], [1500, -640], [1250, -560], [960, -400], [720, -262], [520, -205], [330, -212], [150, -222], [-20, -196], [-190, -176], [-360, -218], [-560, -335], [-780, -405], [-1000, -335], [-1190, -170], [-1370, -60], [-1500, -30], [-1700, 0]], { pas: 10 });
/** le bief des moulins, qui fait de la rive une île */
export const BIEF = new Ligne([[585, -205], [505, -172], [400, -158], [290, -150], [180, -156], [95, -166], [40, -186], [22, -198]], { pas: 6 });
export const COMBE = new Ligne([[-448, 1150], [-430, 940], [-352, 700], [-330, 520], [-282, 380], [-290, 270], [-262, 150], [-250, 60], [-262, -60], [-268, -190]], { pas: 10 });
const PLACE = VERNOUE.pres(0, -190).s;
export const largeurEau = x => table([-1500, 13, -700, 12, -300, 12.5, -60, 12, 40, 10.5, 150, 12, 560, 17, 640, 12, 1500, 10], x); // la moitié de la largeur
/** l'altitude de l'eau à l'abscisse s ; le barrage du bief retient deux mètres */
export const niveauEau = s => 386 - (s - PLACE) * .0021 + 2.1 * marche(PLACE - 555, PLACE - 575, s);
const PENTE = []; for (let x = -1700; x <= 1700; x += 50) { let b = 1e9, q = 0; VERNOUE.P.forEach(([px], i) => { const e = Math.abs(px - x); if (e < b) { b = e; q = VERNOUE.S[i]; } }); PENTE.push(x, 386 - (q - PLACE) * .0021); }
/** le niveau général de la vallée, en fonction de x seulement */
const niveauVal = x => table(PENTE, x);

// ——— la voie ferrée (1884) ———
export const VOIE = new Ligne([[-1700, 372], [-1500, 340], [-1150, 262], [-820, 222], [-560, 214], [-300, 262], [-90, 300], [140, 306], [330, 292], [540, 262], [800, 150], [1050, 10], [1300, -90], [1500, -150], [1700, -200]], { pas: 10 });
export const TUNNEL = [VOIE.pres(352, 290).s, VOIE.pres(532, 263).s], VIADUC = [VOIE.pres(-338, 250).s, VOIE.pres(-236, 278).s], GARE = VOIE.pres(-560, 214).s;
export const niveauVoie = s => 398.5 + (s - GARE) * .0052 * marche(GARE - 700, GARE + 200, s) + Math.max(0, s - GARE - 700) * .002;

// ——— le terrain ———
const FN = [-1500, 520, -1000, 560, -600, 500, -300, 440, 0, 440, 250, 410, 450, 350, 700, 300, 1000, 330, 1500, 380], FS = [-1500, 300, -1000, 330, -700, 330, -400, 380, -200, 300, 0, 225, 200, 190, 500, 230, 800, 260, 1100, 200, 1500, 180];
// le pied des deux versants, en fonction de x : la distance à la rivière, lissée pour que les méandres ne marquent pas les pentes
const RIV = VERNOUE.P.slice().reverse().flat();
const PIED = [FN, FS].map((F, c) => { const Y = []; for (let x = -1950; x <= 1950; x += 50) { let lo = 0, hi = 1500; const ry = table(RIV, x); for (let k = 0; k < 22; k++) { const m = (lo + hi) / 2; VERNOUE.pres(x, ry + (c ? -m : m)).d < table(F, x) ? lo = m : hi = m; } Y.push(ry + (c ? -lo : lo)); } const T = []; Y.forEach((_, i) => { let s = 0, w = 0; for (let k = -7; k <= 7; k++) { const q = Math.exp(-k * k / 14), v = Y[Math.max(0, Math.min(Y.length - 1, i + k))]; s += v * q; w += q; } T.push(-1950 + i * 50, s / w); }); return T; });
export const pied = (x, nord) => table(PIED[nord ? 0 : 1], x);
const profil = (t, falaise) => t <= 0 ? 0 : t >= 1 ? 1 : (1 - falaise) * (.35 * Math.pow(t, 1.3) + .65 * doux(t)) + falaise * (.5 * Math.pow(t, 1.25) + .5 * marche(.68, .86, t));
export const CHATEAU = [446, 330];
/** l'altitude en un point ; la voie ferrée n'a son remblai qu'à partir de 1884 */
export function terrain(x, y, annee = 2026) {
  const r = VERNOUE.pres(x, y), nord = r.cote < 0, zr = niveauVal(x), eau = niveauEau(r.s), w = largeurEau(x), n1 = relief(x / 260, y / 260, 3), n2 = relief(x / 90, y / 90, 9);
  const yp = pied(x, nord), pp = (pied(x + 40, nord) - pied(x - 40, nord)) / 80, e_ = (nord ? y - yp : yp - y) / Math.sqrt(1 + pp * pp) - 24 * n1, d = r.d, f = Math.max(60, d - e_); let z;
  const larg = (nord ? 330 : 285) * (1 + .18 * bruit(x / 420, nord ? 1.5 : 7.5, 5)), haut = (nord ? 158 : 166) * (1 + .1 * bruit(x / 500, nord ? 3.5 : 9.5, 6)), t = e_ / larg, falaise = borne(.62 + .55 * bruit(x / 230, nord ? 11.5 : 21.5, 8), .15, 1);
  const terrasse = nord ? 1.9 + 13.5 * Math.pow(borne(d / f, 0, 1), 1.35) : 1.7 + 9 * Math.pow(borne(d / f, 0, 1), 1.5);
  z = zr + terrasse + haut * profil(t + .05 * n2 * marche(0, .2, t), falaise) + (t > 1 ? (t - 1) * larg * .022 + 7 * n1 * marche(1, 1.5, t) : 0) + n1 * 2.2 * marche(40, 200, d) + n2 * (.5 + 5 * marche(.05, .5, t));
  z += 5.5 * Math.exp(-(((x + 62) / 150) ** 2 + ((y - 112) / 78) ** 2)); // la butte de l'église
  // l'éperon du château, détaché du versant
  const ex = (x - CHATEAU[0]) * .8 + (y - CHATEAU[1]) * .25, ey = (y - CHATEAU[1]) - (x - CHATEAU[0]) * .18, e = Math.hypot(ex, ey), sommet = zr + 78 + 4 * n2, bosse = 1 - marche(26, 118 + 14 * bruit(Math.atan2(ey, ex) * 2.2, 2, 31), e); if (bosse > 0) z = Math.max(z, z + (sommet - z) * bosse * marche(-.05, .55, bosse) );
  // la combe entaille le versant
  if (y > 40) { const c = COMBE.pres(x, y); if (c.d < 130) z -= 30 * Math.exp(-c.d * c.d / 1500) * marche(120, 290, y) * (1 - .55 * marche(600, 1100, y)); }
  // la voie : remblai et tranchée, mais ni au-dessus du tunnel ni sous le viaduc
  if (annee >= 1884) { const v = VOIE.pres(x, y); if (v.d < 34 && !(v.s > TUNNEL[0] && v.s < TUNNEL[1]) && !(v.s > VIADUC[0] && v.s < VIADUC[1])) { const large = 4.6 + 13 * Math.exp(-(((v.s - GARE) / 105) ** 2)); z += (niveauVoie(v.s) - .45 - z) * (1 - marche(large, large + 15, v.d)); } }
  // le lit de la rivière et du bief
  if (r.d < w + 9) z = Math.min(z, eau - 1.5 + (r.d > w - 2 ? marche(w - 2, w + 7, r.d) * 3.6 : 0));
  if (x > 20 && x < 600 && y < -120 && y > -235) { const b = BIEF.pres(x, y); if (b.d < 7) z = Math.min(z, niveauBief(b.s) - 1 + marche(2.4, 6.5, b.d) * 2.6); }
  return z;
}
/** le bief est tenu à la hauteur du barrage jusqu'au moulin du Pont, où l'eau tombe */
export const niveauBief = s => { const fin = BIEF.long; return niveauEau(PLACE - 580) - .3 - 2 * marche(fin - 92, fin - 84, s) - .25 * s / fin; };

// ——— les rues ———
// noms : [à partir de, nom] ; `de` : année d'ouverture ; `l` : largeur ; t : r(ue), v(enelle), c(hemin), o (route)
export const RUES = [
  { id: 'grande', noms: [[1674, 'Grande Rue'], [1793, 'rue de l’Égalité'], [1802, 'Grande Rue'], [1889, 'rue de la République']], l: 9, pts: [[-338, 42], [-250, 24], [-160, 6], [-70, -6], [-28, -8], [36, -8], [120, -12], [215, -4], [335, 18]] },
  { id: 'pont', noms: [[1674, 'rue du Pont']], l: 7.5, pts: [[14, -16], [20, -70], [30, -130], [36, -178]] },
  { id: 'faubourg', noms: [[1674, 'faubourg Saint-Antoine'], [1793, 'faubourg du Midi'], [1802, 'faubourg Saint-Antoine']], l: 8, pts: [[44, -246], [56, -310], [66, -372], [92, -440]] },
  { id: 'eglise', noms: [[1674, 'rue de l’Église'], [1793, 'rue de la Raison'], [1802, 'rue de l’Église']], l: 6, pts: [[-30, 4], [-48, 48], [-52, 82]] },
  { id: 'haute', noms: [[1674, 'rue Haute'], [1903, 'rue Pasteur']], l: 6, pts: [[-256, 96], [-170, 112], [-104, 142], [-30, 140], [60, 124], [150, 108], [262, 92]] },
  { id: 'basse', noms: [[1674, 'rue Basse'], [1945, 'rue du 6-Septembre-1944']], l: 6, pts: [[-300, -66], [-215, -84], [-120, -104], [-40, -106], [24, -98]] },
  { id: 'tanneurs', noms: [[1674, 'rue des Tanneurs']], l: 6, pts: [[28, -112], [110, -124], [200, -116], [300, -112], [392, -108], [470, -92]] },
  { id: 'four', noms: [[1674, 'rue du Four']], l: 4.5, pts: [[-165, 4], [-172, -40], [-168, -92]] },
  { id: 'loups', noms: [[1674, 'ruelle aux Loups']], l: 4, pts: [[-92, -4], [-96, -50], [-90, -103]] },
  { id: 'puits', noms: [[1674, 'rue du Puits']], l: 4.5, pts: [[112, -8], [118, -60], [116, -122]] },
  { id: 'cordeliers', noms: [[1674, 'rue des Cordeliers'], [1793, 'rue Marat'], [1795, 'rue des Cordeliers']], l: 5, pts: [[214, 0], [210, 52], [206, 98]] },
  { id: 'treige', noms: [[1674, 'le Treige']], l: 3.5, pts: [[118, -10], [112, 52], [104, 114]] },
  { id: 'halle', noms: [[1674, 'ruelle de la Halle']], l: 4, pts: [[34, 6], [34, 60], [30, 126]] },
  { id: 'chateau', noms: [[1674, 'montée du Château']], l: 5, pts: [[262, 92], [318, 128], [352, 190], [392, 236], [420, 282], [432, 318]] },
  { id: 'moulins', noms: [[1674, 'chemin des Moulins']], l: 4, pts: [[470, -92], [520, -128], [600, -150], [700, -182]] },
  { id: 'ouest', noms: [[1674, 'chemin de Besançon'], [1770, 'route de Besançon']], l: 9, t: 'o', pts: [[-1700, 96], [-1500, 78], [-1150, 26], [-820, 4], [-560, 20], [-338, 42]] },
  { id: 'est', noms: [[1674, 'chemin de Pontarlier'], [1770, 'route de Pontarlier']], l: 9, t: 'o', pts: [[335, 18], [470, -18], [640, -66], [850, -170], [1040, -300], [1260, -430], [1500, -520], [1700, -580]] },
  { id: 'sud', noms: [[1674, 'chemin du Plateau'], [1845, 'route du Plateau']], l: 7, t: 'o', pts: [[92, -440], [190, -486], [250, -545], [150, -585], [40, -610], [96, -668], [230, -716], [250, -790], [190, -900], [210, -1080]] },
  { id: 'vignes', noms: [[1674, 'chemin des Vignes']], l: 5, t: 'c', pts: [[-256, 96], [-356, 158], [-430, 232], [-560, 318], [-740, 380], [-900, 470], [-1050, 610], [-1120, 800]] },
  { id: 'combe', noms: [[1674, 'chemin de la Combe']], l: 4.5, t: 'c', pts: [[-170, 112], [-186, 200], [-214, 290], [-238, 400], [-268, 520], [-290, 700], [-330, 940], [-330, 1150]] },
  { id: 'pre', noms: [[1674, 'chemin du Pré-Vernier'], [1966, 'rue du Pré-Vernier']], l: 5, t: 'c', pts: [[56, -310], [-40, -330], [-160, -318], [-300, -340], [-420, -420], [-560, -520], [-760, -560], [-1000, -520]] },
  { id: 'fosses', noms: [[1784, 'promenade des Fossés'], [1919, 'boulevard du 60e-Régiment-d’Infanterie']], de: 1784, l: 11, pts: [[-338, 42], [-346, -10], [-326, -52], [-300, -66]] },
  { id: 'gare', noms: [[1884, 'avenue de la Gare']], de: 1884, l: 14, pts: [[-338, 42], [-420, 94], [-500, 146], [-548, 176]] },
  { id: 'horlogerie', noms: [[1874, 'rue de la Manufacture'], [1922, 'rue Émile-Vuillaret']], de: 1874, l: 8, pts: [[-338, 42], [-362, 104], [-392, 158], [-404, 196]] },
  { id: 'hugo', noms: [[1902, 'rue Victor-Hugo']], de: 1886, l: 9, pts: [[-420, 94], [-470, 42], [-496, 18]] },
  { id: 'cite', noms: [[1923, 'cité Vuillaret']], de: 1923, l: 7, pts: [[-640, 24], [-650, 86], [-700, 120], [-780, 126], [-850, 104], [-866, 40], [-862, 4]] },
  { id: 'courbet', noms: [[1927, 'rue Gustave-Courbet']], de: 1927, l: 7, pts: [[-560, 20], [-566, -50], [-560, -120], [-520, -190]] },
  { id: 'college', noms: [[1962, 'avenue du Général-de-Gaulle']], de: 1960, l: 10, pts: [[-346, -10], [-430, -56], [-560, -120], [-700, -170], [-850, -196], [-960, -160], [-1010, -70], [-1006, 14]] },
  { id: 'blocs', noms: [[1962, 'rue des Frères-Lumière']], de: 1962, l: 8, pts: [[-700, -170], [-706, -110], [-720, -50], [-716, 0]] },
  { id: 'vergers', noms: [[1967, 'rue des Vergers']], de: 1966, l: 7, pts: [[-160, -318], [-176, -388], [-240, -440], [-330, -456], [-400, -425]] },
  { id: 'cerisiers', noms: [[1970, 'rue des Cerisiers']], de: 1969, l: 7, pts: [[-300, -340], [-320, -270], [-400, -262], [-440, -330], [-420, -420]] },
  { id: 'grandchamp', noms: [[1974, 'rue du Grand-Champ']], de: 1973, l: 7, pts: [[-560, -520], [-540, -600], [-620, -650], [-740, -650], [-800, -600], [-760, -560]] },
  { id: 'mesanges', noms: [[1977, 'impasse des Mésanges']], de: 1976, l: 6, pts: [[-620, -650], [-640, -720], [-700, -752]] },
  { id: 'perrieres', noms: [[1982, 'rue des Perrières']], de: 1981, l: 7, pts: [[-820, 4], [-900, 90], [-1000, 130], [-1110, 130], [-1180, 70], [-1150, 26]] },
  { id: 'zone', noms: [[1988, 'rue de l’Industrie']], de: 1987, l: 9, pts: [[-1150, 26], [-1170, -50], [-1230, -110], [-1330, 0], [-1320, 50]] },
  { id: 'verdier', noms: [[2009, 'allée du Vieux-Verger']], de: 2008, l: 6, pts: [[-40, -330], [-60, -400], [-30, -470], [50, -480], [92, -440]] },
  { id: 'stade', noms: [[1935, 'chemin du Stade']], de: 1934, l: 5, pts: [[335, 18], [420, 60], [520, 80], [640, 60], [760, 10]] },
  // les chemins des fermes
  { id: 'plateau', noms: [[1674, 'chemin des Plains']], l: 3.6, t: 'c', pts: [[-292, 716], [-120, 762], [60, 770], [165, 752], [330, 716], [520, 694], [700, 640], [860, 566], [1000, 536], [1130, 600], [1250, 676]] },
  { id: 'essarts', noms: [[1674, 'chemin des Essarts']], l: 3.6, t: 'c', pts: [[-318, 880], [-400, 912], [-470, 914], [-540, 850], [-560, 788], [-640, 800], [-760, 836], [-880, 838], [-1000, 826], [-1112, 790]] },
  { id: 'perriere', noms: [[1674, 'chemin de la Perrière']], l: 3.6, t: 'c', pts: [[206, -830], [150, -862], [60, -905], [-90, -930], [-250, -918], [-400, -880]] },
  { id: 'combottes', noms: [[1674, 'chemin des Combottes']], l: 3.6, t: 'c', pts: [[192, -905], [330, -850], [500, -790], [680, -770], [840, -790], [962, -768]] },
  { id: 'port', noms: [[1674, 'chemin du Port']], l: 3.4, t: 'c', pts: [[-1000, -520], [-1080, -450], [-1150, -380], [-1184, -348]] },
  { id: 'grange', noms: [[1674, 'chemin de la Grange-Neuve']], l: 3.2, t: 'c', pts: [[-940, -532], [-962, -480], [-975, -448]] },
  { id: 'rouge', noms: [[1674, 'chemin de la Maison-Rouge']], l: 3.2, t: 'c', pts: [[868, -186], [905, -150], [922, -136]] },
  { id: 'baraque', noms: [[1674, 'chemin de la Baraque']], l: 3.2, t: 'c', pts: [[1262, -430], [1280, -392], [1288, -366]] },
  { id: 'tuilerie', noms: [[1674, 'chemin de la Tuilerie']], l: 3.2, t: 'c', pts: [[-1262, 44], [-1285, 130], [-1290, 232]] },
];
for (const r of RUES) { r.de ??= 1600; r.t ??= r.l < 4.2 ? 'v' : 'r'; r.ligne = new Ligne(r.pts, { pas: 6 }); }
export const rue = Object.fromEntries(RUES.map(r => [r.id, r]));
/** le nom qu'une rue portait une année donnée */
/** « 12 rue Basse », mais « 12 du Treige » */
export const numero = (n, nom) => /^le /i.test(nom) ? `${n} du ${nom.slice(3)}` : `${n} ${nom}`;
export const nomRue = (id, annee) => { const N = rue[id]?.noms ?? NOMS_PLACES[id]; if (!N) return ''; let n = N[0][1]; for (const [de, nom] of N) if (de <= annee) n = nom; return n; };
export const NOMS_PLACES = { marche: [[1674, 'place du Marché'], [1792, 'place de la Révolution'], [1802, 'place du Marché'], [1880, 'place de la République']], eglise: [[1674, 'place de l’Église']], foire: [[1674, 'champ de Foire']], gare: [[1884, 'place de la Gare']], pont: [[1674, 'place du Pont']] };
/** où l'on travaille dehors : des lieux-dits */
export const ZONES = { vigne: [[-470, 330, 90], [-620, 360, 80], [-380, 250, 50], [-760, 420, 70], [-120, 250, 60], [60, 235, 60], [170, 215, 50]], champ: [[-900, 200, 90], [-1100, -300, 120], [-300, -480, 110], [-700, -430, 90], [300, -420, 90], [650, 120, 80], [800, -60, 60], [-60, 860, 160], [420, 820, 160], [900, 660, 140], [-760, 900, 140], [300, -960, 120], [-1000, -200, 70]], bois: [[-200, 520, 60], [-420, 620, 60], [150, 480, 70], [500, 520, 80], [-350, -800, 90], [700, -520, 80], [1000, 330, 70]], riviere: [[120, -170, 20], [220, -160, 18], [330, -168, 18], [430, -170, 18], [60, -190, 10]] };
export const PONTS = [{ nom: 'le Pont Vieux', de: 1600, a: [36, -178], b: [44, -246], l: 7.5, arches: 5 }, { nom: 'la passerelle', de: 1886, a: [-268, -160], b: [-286, -232], l: 2.4, arches: 0 }, { nom: 'le pont du Stade', de: 1961, a: [-520, -190], b: [-575, -470], l: 9, arches: 0 }];
