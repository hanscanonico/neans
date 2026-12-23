// La photographie du journal : une vue de la maquette à la date du numéro, rendue comme on savait l'imprimer alors.
// Bois gravé jusqu'en 1918, simili tramée jusqu'en 1979, couleur ensuite.
const TAU = Math.PI * 2;
/** source : un canevas déjà cadré ; ere : 1 à 4 ; rend le canevas imprimé */
export function imprime(source, ere) {
  const w = source.width, h = source.height, c = source.getContext('2d', { willReadFrequently: true }); if (ere === 4) return source; const I = c.getImageData(0, 0, w, h), D = I.data, L = new Float32Array(w * h), H = new Uint32Array(256); for (let i = 0; i < L.length; i++) { const v = .3 * D[i * 4] + .59 * D[i * 4 + 1] + .11 * D[i * 4 + 2]; L[i] = v; H[v | 0]++; } let a = 0, b = 255, s = 0; for (; a < 255 && (s += H[a]) < L.length * .015; a++); for (s = 0; b > 0 && (s += H[b]) < L.length * .04; b--);
  const E = ere === 1 ? traits(D, w, h) : null, k = 1 / Math.max(30, b - a), nr = ere === 1 ? [28, 25, 22] : [26, 26, 28];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; let v = (L[i] - a) * k; v = v < 0 ? 0 : v > 1 ? 1 : v; v = v * v * (3 - 2 * v) * .92 + .06; let n;
    if (ere === 1) { const p = (y + 4 * Math.sin(x * .011 + y * .004) + 3.2 * v) / 5.2, q = (x * .62 + y * .78) / 5.6, t = .5 + .5 * Math.sin(p * TAU), u = .5 + .5 * Math.sin(q * TAU); n = Math.max(lisse(t * .96 - v), v < .42 ? lisse(u * .55 - v * 1.35) : 0, E[i]); }
    else { const p = ere === 2 ? 6.4 : 5, u = (x + y) * .7071 / p, z = (x - y) * .7071 / p; n = lisse(.5 + .25 * (Math.cos(u * TAU) + Math.cos(z * TAU)) - v); }
    const j = i * 4; D[j] = nr[0]; D[j + 1] = nr[1]; D[j + 2] = nr[2]; D[j + 3] = n * 235; }
  c.putImageData(I, 0, 0); return source;
}
/** le trait du graveur : là où la couleur change d'un coup, au bord d'un toit ou d'un mur, il laisse une ligne noire */
function traits(D, w, h) {
  const E = new Float32Array(w * h), l = w * 4; for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = (y * w + x) * 4; let s = 0; for (let c = 0; c < 3; c++) { const j = i + c, A = D[j - l - 4], B = D[j - l], C = D[j - l + 4], G = D[j - 4], H = D[j + 4], P = D[j + l - 4], Q = D[j + l], R = D[j + l + 4]; s += Math.abs(C + 2 * H + R - A - 2 * G - P) + Math.abs(P + 2 * Q + R - A - 2 * B - C); } E[y * w + x] = lisse(s / 420 - .62); } return E;
}
/** un bord d'encre d'un demi-pixel plutôt qu'un seuil dur */
const lisse = v => { const q = v * 5 + .5; return q < 0 ? 0 : q > 1 ? 1 : q; };
