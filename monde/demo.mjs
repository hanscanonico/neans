// Les taux : mourir, avoir des enfants, se marier. Mortalité de la France depuis 1806 : tables de Vallin et Meslé (Human Life-Table Database) ; avant : niveaux de Blayo (1975).
import fs from 'node:fs';
import { table } from '../partage/lieux.mjs';
import { jourDe } from '../partage/temps.mjs';
const MORT = JSON.parse(fs.readFileSync(new URL('./donnees/mortalite.json', import.meta.url))), AG = MORT.ages, AN = MORT.annees;
{ const i = AG.indexOf(15), k = AG.indexOf(35); for (let a = i; a <= k; a++) MORT.H[0][a] = MORT.F[0][a] * 1.06; } // 1806-1814 sans les morts des guerres, racontées à part
const ligne = new Map(); // année entière → [risques H par âge, risques F par âge]
function risques(annee) { let L = ligne.get(annee); if (L) return L; L = ['H', 'F'].map(s => { let k = 0; while (k < AN.length - 2 && AN[k + 1] <= annee) k++; const t = Math.max(0, Math.min(1.2, (annee - AN[k]) / (AN[k + 1] - AN[k]))), A = MORT[s][k], B = MORT[s][k + 1], R = new Float64Array(121);
  for (let x = 0; x <= 120; x++) { let i = 0; while (i < AG.length - 2 && AG[i + 1] <= x) i++; const u = Math.min(1.6, (x - AG[i]) / (AG[i + 1] - AG[i])), l = T => Math.log(T[i]) + (Math.log(T[i + 1]) - Math.log(T[i])) * u; let q = Math.exp(l(A) + (l(B) - l(A)) * t);
    if (annee < 1812) { const v = 1 - Math.max(0, Math.min(1, (annee - 1788) / 24)); q *= 1 + v * (x < 1 ? .54 : x < 5 ? .82 : x < 15 ? .7 : x < 50 ? .4 : x < 70 ? .28 : .12); } R[x] = Math.min(.92, q); }
  for (let x = 101; x <= 120; x++) R[x] = Math.max(R[x], .5 - Math.max(0, .5 - R[100]) * Math.exp((100 - x) / 3)); return R; }); // les tables s'arrêtent à 100 ans ; ensuite, une chance sur deux par an, le plateau que l'on observe chez les plus de 105 ans
  ligne.set(annee, L); return L; }
/** le risque annuel de mourir, hors crises */
export const risque = (sexe, age, annee) => risques(Math.floor(annee))[sexe === 'H' ? 0 : 1][Math.min(120, age)];
/** la part des risques de la première année qui tombe sur tel mois de vie */
export const premierMois = (mois, annee) => { const neo = annee < 1900 ? .44 : annee < 1950 ? .42 : .68; return mois < 1 ? neo : (1 - neo) / 11; };
/** la saison de la mort, par mois : les petits en été autrefois, les vieux en hiver */
const HIVER = [1.22, 1.24, 1.18, 1.06, .95, .86, .84, .86, .88, .92, .97, 1.08], ETE = [.92, .94, .96, .92, .86, .88, 1.12, 1.46, 1.42, 1.08, .86, .88], HIVER2 = [1.14, 1.1, 1.05, 1, .97, .94, .94, .94, .94, .98, 1, 1.06];
export const saison = (age, annee, mois) => (age < 5 && annee < 1920 ? ETE : annee < 1960 ? HIVER : HIVER2)[mois - 1];

/** les crises : de, à, facteur selon l'âge, nom, cause écrite au registre */
const D = jourDe, tous = k => () => k;
export const CRISES = [
  { de: D(1693, 11), a: D(1694, 8, 15), k: x => x < 10 ? 2.6 : x > 55 ? 2.7 : 2.1, nom: 'la grande famine', cause: 'de misère et de fièvre' },
  { de: D(1709, 2), a: D(1710, 6), k: x => x < 10 ? 2 : x > 55 ? 2.4 : 1.8, nom: 'le grand hiver et la disette', cause: 'de faim et de froid' },
  { de: D(1719, 7), a: D(1719, 11), k: x => x < 10 ? 3.2 : 1.3, nom: 'la dysenterie', cause: 'de flux de ventre' },
  { de: D(1741, 11), a: D(1742, 7), k: tous(2.1), nom: 'la fièvre maligne', cause: 'de fièvre maligne' },
  { de: D(1758, 1), a: D(1758, 6), k: x => x < 8 ? 3.4 : 1.1, nom: 'la petite vérole', cause: 'de la petite vérole' },
  { de: D(1779, 8), a: D(1779, 11, 20), k: x => x < 12 ? 4.2 : 1.9, nom: 'la dysenterie', cause: 'de dysenterie' },
  { de: D(1794, 1), a: D(1794, 7), k: tous(1.55), nom: 'la disette et les fièvres', cause: '' },
  { de: D(1814, 1, 10), a: D(1814, 6), k: x => x > 14 ? 4 : 1.6, nom: 'le typhus des armées', cause: 'du typhus' },
  { de: D(1817, 2), a: D(1817, 8), k: tous(1.5), nom: 'l’année de misère', cause: '' },
  { de: D(1854, 7, 20), a: D(1854, 10, 10), k: x => x < 5 ? 5 : 11, nom: 'le choléra', cause: 'du choléra' },
  { de: D(1870, 11), a: D(1871, 5), k: x => x < 10 ? 2.1 : 2.6, nom: 'la variole et le typhus de l’hiver de guerre', cause: 'de la variole' },
  { de: D(1918, 9, 20), a: D(1918, 12, 10), k: x => x < 5 ? 2.2 : x < 45 && x > 14 ? 11 : 2.2, nom: 'la grippe espagnole', cause: 'de la grippe' },
  { de: D(1940, 1), a: D(1945, 6), k: x => x < 2 ? 1.25 : x > 60 ? 1.25 : 1.05, nom: 'les années de guerre', cause: '' },
  { de: D(2003, 8, 3), a: D(2003, 8, 20), k: x => x > 74 ? 3.2 : 1.1, nom: 'la canicule', cause: '' },
  { de: D(2020, 3, 15), a: D(2020, 5), k: x => x > 74 ? 1.9 : 1.05, nom: 'le covid', cause: '' }, { de: D(2020, 10, 20), a: D(2021, 2), k: x => x > 74 ? 1.75 : 1.05, nom: 'le covid', cause: '' },
];
export function crise(age, j, n = 1) { let k = 1, c = null; for (const x of CRISES) { const e = Math.min(j + n, x.a) - Math.max(j, x.de); if (e > 0) { k *= 1 + (x.k(age) - 1) * e / n; c = x; } } return [k, c]; }

// ——— les naissances ———
/** probabilité mensuelle de concevoir un enfant qui naîtra vivant, en union et sans précaution */
const FEC = [14, 0, 15, .018, 17, .048, 19, .084, 21, .112, 26, .11, 30, .09, 34, .066, 37, .046, 40, .027, 43, .011, 46, .0035, 49, .0004, 50, 0];
export const feconde = age => table(FEC, age);
/** mois sans conception après une naissance (allaitement) */
export const repos = (annee, vivant) => vivant ? table([1674, 11.5, 1850, 10, 1900, 8, 1930, 6, 1960, 4.5, 2026, 5], annee) : 2.5;
/** le nombre d'enfants voulu par un couple qui s'unit cette année-là, et la part des couples qui s'en tiennent à un nombre */
export const vouloir = a => table([1790, 5.4, 1830, 3.7, 1860, 2.9, 1890, 2.2, 1915, 1.6, 1930, 1.65, 1940, 2.1, 1955, 2.35, 1965, 2.15, 1975, 2, 1990, 2.15, 2010, 2.25, 2018, 2, 2026, 1.7], a);
export const limite = a => table([1674, 0, 1780, .03, 1805, .34, 1840, .62, 1870, .8, 1900, .92, 1925, .96, 1950, .96, 1970, .99, 2026, 1], a);
/** ce qui échappe à la précaution ; l'attente entre deux enfants voulus */
export const fuite = a => table([1790, .34, 1860, .2, 1900, .1, 1930, .055, 1955, .06, 1968, .035, 1978, .012, 2026, .006], a);
export const attente = a => table([1840, 1, 1900, .8, 1930, .42, 1950, .5, 1965, .42, 1980, .36, 2012, .36, 2026, .28], a);
/** l'humeur du temps : guerres et années folles se voient dans les berceaux */
export function humeur(j) { const a = 1970 + j / 365.25; if (a > 1914.6 && a < 1919) return .5; if (a >= 1919.2 && a < 1921.5) return 1.45; if (a > 1870.6 && a < 1871.4) return .65; if (a > 1939.8 && a < 1942) return .68; if (a > 1945.6 && a < 1949) return 1.35; if (a > 1693.8 && a < 1694.7 || a > 1709.2 && a < 1710.4) return .55; if (a > 2020.2 && a < 2020.5) return .86; return 1; }
/** la saison des conceptions, par mois */
export const saisonConception = (annee, mois) => (annee < 1880 ? [1, .97, .9, 1.02, 1.2, 1.22, 1.06, .96, .86, .87, .9, 1.02] : annee < 1960 ? [.99, .98, .97, 1.03, 1.1, 1.08, 1.02, 1, .95, .94, .95, .99] : [.98, .96, .95, .97, .99, .99, 1.02, 1.03, 1.05, 1.06, 1.02, 1])[mois - 1];
export const horsUnion = a => table([1674, .00014, 1780, .00036, 1820, .0011, 1880, .0014, 1920, .0009, 1950, .0008, 1970, .0011, 1985, .0008, 2026, .0006], a);
export const jumeaux = .0115, morteDeCouches = a => table([1674, .0115, 1800, .0105, 1860, .0065, 1900, .0038, 1935, .0026, 1950, .0009, 1975, .0002, 2026, .00008], a), mortNe = a => table([1674, .04, 1850, .042, 1900, .04, 1950, .02, 1980, .008, 2026, .007], a);

// ——— les unions ———
export const ageUnionF = a => table([1674, 23.4, 1720, 24.4, 1789, 26.2, 1820, 25.6, 1860, 24.4, 1900, 23.8, 1930, 23, 1950, 22.8, 1970, 22, 1985, 22.4, 2000, 23.6, 2026, 25], a);
/** part de ceux qui ne se marieront pas */
export const celibat = (sexe, a) => sexe === 'F' ? table([1674, .075, 1750, .11, 1800, .135, 1860, .13, 1900, .11, 1920, .12, 1950, .075, 1975, .09, 2026, .14], a) : table([1674, .06, 1750, .085, 1800, .1, 1860, .115, 1900, .1, 1950, .09, 1975, .13, 2026, .18], a);
/** mois des mariages */
export const moisMariage = (annee, m) => (annee < 1900 ? [1.7, 2.3, .35, .75, 1.05, 1.05, .8, .6, .85, 1.05, 1.75, .15] : annee < 1960 ? [.75, .95, .55, 1.3, .7, 1.2, 1.05, .9, 1.1, 1.25, 1.1, .75] : [.2, .35, .45, .9, 1.1, 1.9, 2.1, 1.9, 1.7, .6, .35, .35])[m - 1];
/** part des couples qui vivent ensemble sans mariage au début, part de ceux qui se marient ensuite */
export const unionLibre = a => table([1960, .02, 1968, .06, 1975, .2, 1982, .5, 1990, .68, 2000, .79, 2026, .84], a), pacsPart = a => table([1999, 0, 2000, .05, 2005, .16, 2012, .42, 2026, .5], a);
/** divorce ou séparation, par an */
export const rupture = (a, marie) => a < 1792.8 ? 0 : a < 1816 ? .0022 : a < 1884.6 ? 0 : (marie ? 1 : 2.2) * table([1884, .0004, 1900, .0011, 1920, .0026, 1938, .0024, 1947, .0052, 1955, .0028, 1970, .0038, 1976, .0068, 1985, .0118, 2005, .014, 2026, .0118], a);

/** la population vers laquelle la ville penche : les départs et les arrivées font le reste */
export const CIBLE = [1674, 1010, 1693, 1210, 1712, 1180, 1735, 1400, 1760, 1640, 1789, 1905, 1801, 1870, 1816, 1980, 1836, 2360, 1851, 2700, 1866, 2660, 1876, 2690, 1886, 2960, 1906, 3310, 1911, 3340, 1921, 2960, 1931, 3080, 1946, 2890, 1954, 3130, 1962, 3390, 1968, 3720, 1975, 3930, 1982, 3790, 1990, 3380, 1999, 3110, 2010, 2960, 2020, 2905, 2026, 2915];
export const cible = a => table(CIBLE, a);
export const retraite = a => table([1674, 74, 1880, 71, 1911, 69, 1930, 67, 1946, 66, 1972, 65, 1982, 62, 1990, 60, 2010, 61, 2020, 62.2, 2026, 63], a);
export const femmesActives = (a, mariee) => mariee ? table([1674, .2, 1850, .26, 1906, .32, 1931, .33, 1954, .34, 1968, .42, 1975, .56, 1990, .76, 2010, .86, 2026, .88], a) : table([1674, .72, 1850, .78, 1906, .8, 1954, .82, 1975, .88, 2026, .93], a);
/** part de ceux qui apprennent à lire et écrire (Comté : précoce) */
export const lettre = (sexe, ne) => sexe === 'H' ? table([1640, .42, 1680, .58, 1720, .72, 1760, .84, 1800, .88, 1830, .94, 1860, .985, 1880, .998], ne) : table([1640, .1, 1680, .19, 1720, .32, 1760, .5, 1800, .66, 1830, .84, 1860, .965, 1880, .996], ne);
export const TAILLE = [1650, 163.5, 1750, 164.5, 1800, 164.2, 1850, 165, 1900, 167.4, 1930, 170, 1950, 173, 1970, 176, 2010, 177.4]; // hommes ; femmes : 12 cm de moins
