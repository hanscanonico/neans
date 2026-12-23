// Les jours sont des entiers (0 = 1er janvier 1970, calendrier grégorien : en vigueur dans la Comté bien avant 1674).
const J = 86400000;
export const jourDe = (a, m = 1, d = 1) => { const t = new Date(0); t.setUTCFullYear(a, m - 1, d); return Math.floor(t.getTime() / J); };
export const dateDe = j => { const t = new Date(j * J); return [t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate()]; };
export const anneeDe = j => new Date(j * J).getUTCFullYear();
/** l'année avec sa fraction */
export const fraction = j => { const a = anneeDe(j), d = jourDe(a); return a + (j - d) / (jourDe(a + 1) - d); };
/** 0 dimanche … 6 samedi */
export const semaine = j => ((j + 4) % 7 + 7) % 7;
/** âge en années révolues au jour j */
export function age(ne, j) { const [a, m, d] = dateDe(ne), [b, n, e] = dateDe(j); return b - a - (n < m || n === m && e < d ? 1 : 0); }
export const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
export const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
export const dateFr = j => { const [a, m, d] = dateDe(j); return `${d === 1 ? '1er' : d} ${MOIS[m - 1]} ${a}`; };
export const jourFr = j => { const [, m, d] = dateDe(j); return `${d === 1 ? '1er' : d} ${MOIS[m - 1]}`; };
export const dateLongue = j => `${JOURS[semaine(j)]} ${dateFr(j)}`;
export const iso = j => { const [a, m, d] = dateDe(j); return `${String(a).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`; };
export const deIso = s => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s); if (!m) return null; const j = jourDe(+m[1], +m[2], +m[3]); return iso(j) === s ? j : null; };
/** le jour de Pâques d'une année */
export function paques(a) { const g = a % 19, c = Math.floor(a / 100), h = (c - Math.floor(c / 4) - Math.floor((8 * c + 13) / 25) + 19 * g + 15) % 30, i = h - Math.floor(h / 28) * (1 - Math.floor(29 / (h + 1)) * Math.floor((21 - g) / 11)), k = (a + Math.floor(a / 4) + i + 2 - c + Math.floor(c / 4)) % 7, l = i - k, m = 3 + Math.floor((l + 40) / 44); return jourDe(a, m, l + 28 - 31 * Math.floor(m / 4)); }
/** temps où l'Église ne marie pas : l'Avent et le Carême */
export function tempsClos(j) { const a = anneeDe(j), p = paques(a), noel = jourDe(a, 12, 25), avent = noel - (semaine(noel) || 7) - 21; return j >= p - 46 && j <= p + 7 || j >= avent || j <= jourDe(a, 1, 6); }
/** les jours où l'on ne travaille pas */
export function ferie(j) { const [a, m, d] = dateDe(j), p = paques(a), k = m * 100 + d; if (k === 101) return 'le jour de l’An'; if (k === 815) return 'l’Assomption'; if (k === 1101) return 'la Toussaint'; if (k === 1225) return 'Noël'; if (j === p + 39) return 'l’Ascension'; if (a >= 1880 && k === 714) return 'le 14-Juillet'; if (a >= 1886 && (j === p + 1 || j === p + 50)) return j === p + 1 ? 'le lundi de Pâques' : 'le lundi de Pentecôte'; if (a >= 1922 && k === 1111) return 'l’armistice de 1918'; if (a >= 1947 && k === 501) return 'la fête du Travail'; if ((a >= 1953 && a < 1959 || a >= 1981) && k === 508) return 'la victoire de 1945'; if (a < 1802 && (k === 202 || k === 624 || k === 629 || k === 908 || k === 1208)) return 'jour chômé'; return null; }

// ——— le calendrier républicain ———
const MR = ['vendémiaire', 'brumaire', 'frimaire', 'nivôse', 'pluviôse', 'ventôse', 'germinal', 'floréal', 'prairial', 'messidor', 'thermidor', 'fructidor'], SC = ['de la Vertu', 'du Génie', 'du Travail', 'de l’Opinion', 'des Récompenses', 'de la Révolution'];
const AN1 = [[1792, 22], [1793, 22], [1794, 22], [1795, 23], [1796, 22], [1797, 22], [1798, 22], [1799, 23], [1800, 23], [1801, 23], [1802, 23], [1803, 24], [1804, 23], [1805, 23]].map(([a, d]) => jourDe(a, 9, d));
/** la date républicaine, du 22 septembre 1792 au 31 décembre 1805 ; null en dehors */
export function republicain(j) { if (j < AN1[0] || j > jourDe(1805, 12, 31)) return null; let k = 0; while (k + 1 < AN1.length && AN1[k + 1] <= j) k++; const d = j - AN1[k], m = Math.floor(d / 30); return { an: k + 1, mois: MR[m] ?? null, jour: d % 30 + 1, texte: m < 12 ? `${d % 30 + 1 === 1 ? '1er' : d % 30 + 1} ${MR[m]} an ${ROM[k + 1]}` : `jour ${SC[d - 360]} an ${ROM[k + 1]}` }; }
const ROM = ['', 'premier', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV'];
/** l'état civil a daté ses actes « en républicain » à partir de l'automne 1793 */
/** du 17 mars au 10 mai 2020, les mairies ne marient plus */
export const confine = j => j >= jourDe(2020, 3, 17) && j < jourDe(2020, 5, 11);
export const enRepublicain = j => j >= jourDe(1793, 11, 1) && j <= jourDe(1805, 12, 31);

// ——— les nombres en toutes lettres ———
const U = ['zéro', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'onze', 'douze', 'treize', 'quatorze', 'quinze', 'seize', 'dix-sept', 'dix-huit', 'dix-neuf'], D = ['', '', 'vingt', 'trente', 'quarante', 'cinquante', 'soixante', 'soixante', 'quatre-vingt', 'quatre-vingt'];
export function lettres(n, f = false) { if (n < 20) return f && n === 1 ? 'une' : U[n]; if (n < 100) { const d = Math.floor(n / 10), u = d === 7 || d === 9 ? n - d * 10 + 10 : n % 10; if (!u) return D[d] + (d === 8 ? 's' : ''); return D[d] + ((u === 1 || u === 11) && d < 8 ? ' et ' : '-') + (f && u === 1 ? 'une' : U[u]); } if (n < 1000) { const c = Math.floor(n / 100), r = n % 100; return (c > 1 ? U[c] + ' ' : '') + 'cent' + (r ? ' ' + lettres(r, f) : c > 1 ? 's' : ''); } const m = Math.floor(n / 1000), r = n % 1000; return (m > 1 ? lettres(m) + ' ' : '') + 'mille' + (r ? ' ' + lettres(r, f) : ''); }
/** l'année comme on l'écrivait dans les actes : mil sept cent quarante-deux */
export const anLettres = a => a >= 2000 ? 'deux mille' + (a > 2000 ? ' ' + lettres(a - 2000) : '') : 'mil ' + lettres(a - 1000);
export const quantieme = d => d === 1 ? 'premier' : lettres(d);
export const ordinal = (n, f = false) => n === 1 ? f ? 'première' : 'premier' : ({ 5: 'cinquième', 9: 'neuvième' })[n] ?? (n < 20 ? lettres(n).replace(/e$/, '') + 'ième' : lettres(n).replace(/(cinq|neuf|e)$/, x => x === 'cinq' ? 'cinqu' : x === 'neuf' ? 'neuv' : '') + 'ième');

// ——— l'heure de Paris ———
const dernierDim = (a, m) => { let j = jourDe(a, m + 1, 1) - 1; while (semaine(j) !== 0) j--; return j; };
/** pour un instant en millisecondes : le jour et la minute à Paris (règle européenne de l'heure d'été) */
export function paris(ms) { const a = new Date(ms).getUTCFullYear(), ete = ms >= dernierDim(a, 3) * J + 3600000 && ms < dernierDim(a, 10) * J + 3600000, t = ms + (ete ? 7200000 : 3600000), j = Math.floor(t / J); return { j, min: (t - j * J) / 60000, ete }; }
/** l'instant (ms) où il est telle minute de tel jour à Paris */
export function instant(j, min = 0) { const a = anneeDe(j), av = a < 1891 ? 25 : a < 1911 ? 9 : a < 1940 ? 0 : a < 1976 ? 60 : null; if (av != null) return j * J + (min - av) * 60000; const t = j * J + min * 60000 - 3600000, p = paris(t); return p.ete ? t - 3600000 : t; } // l'heure du clocher, puis de Paris, puis de l'Europe, puis l'heure d'été
export const heureFr = min => { const h = Math.floor(min / 60) % 24, m = Math.floor(min % 60); return `${h}\u00a0h${m ? '\u00a0' + String(m).padStart(2, '0') : ''}`; };
/** les grandes crues : jour, mètres au-dessus de l'eau ordinaire. Depuis 1840, les dates sont celles des crues du Doubs et de la Loue (inventaire du bassin Rhône-Méditerranée, 2011 ; presse locale pour 2018) ; 1711 et 1740 ont touché la Saône et la Savoureuse ; 1770 et 1802 sont inventées. */
export const CRUES = [[jourDe(1711, 2, 12), 2.6], [jourDe(1740, 12, 21), 2.4], [jourDe(1770, 7, 8), 1.8], [jourDe(1802, 1, 6), 2.7], [jourDe(1840, 10, 30), 2.9], [jourDe(1852, 9, 18), 2.8], [jourDe(1882, 12, 27), 3], [jourDe(1889, 6, 15), 2.4], [jourDe(1896, 3, 10), 3.1], [jourDe(1910, 1, 21), 3.7], [jourDe(1953, 6, 10), 4], [jourDe(1957, 2, 24), 3.3], [jourDe(1983, 5, 25), 2.3], [jourDe(1990, 2, 15), 2.9], [jourDe(1995, 12, 25), 2.7], [jourDe(2018, 1, 22), 2.6]];
/** hauteur de la crue un jour donné : elle monte en deux jours et baisse en une semaine */
export const crueLe = j => { let h = 0; for (const [c, m] of CRUES) { const d = j - c; if (d > -4 && d < 12) h = Math.max(h, m * Math.exp(-((d / (d < 0 ? 1.2 : 3.4)) ** 2))); } return h < .15 ? 0 : h; };
