// Le son de la maquette. Rien n'est enregistré : les cloches, l'eau, le vent et les bêtes sont calculés ici, quand on appuie sur « Écouter ».
import { VERNOUE } from '/partage/lieux.mjs';
const borne = (x, a, b) => Math.min(b, Math.max(a, x)), au = Math.random, entre = (a, b) => a + (b - a) * au(), RAD = Math.PI / 180;
/** Saint-Vernier : fa dièse, la dièse, do dièse */
const NOTES = [370, 466.2, 554.4], DUREES = [9, 7.6, 6.6], BRANLE = [1.72, 1.5, 1.34];
/** les partiels d'une cloche : rapport, force, tenue. La tierce est mineure : c'est elle qui rend les cloches un peu tristes */
const PARTIELS = [[.5, .4, 1], [1, .62, .6], [1.198, .6, .5], [1.5, .2, .34], [2, 1, .4], [2.52, .2, .2], [2.67, .16, .18], [3.01, .34, .17], [4.17, .22, .1], [5.43, .14, .06], [6.8, .1, .04]];

export class Son {
  /** c : le contexte audio, ouvert au moment du clic (Safari l'exige) */
  constructor(c) {
    this.c = c; const s = this.sortie = c.createGain(), lim = c.createDynamicsCompressor(); this.lieux = []; this.b = []; this.libre = 0; this.loops = [];
    s.gain.value = 0; lim.threshold.value = -15; lim.ratio.value = 5; lim.attack.value = .004; lim.release.value = .3; s.connect(lim).connect(c.destination);
    // la vallée répond : un écho sur le versant d'en face, puis une traîne
    const n = Math.floor(c.sampleRate * 2.4), ir = c.createBuffer(2, n, c.sampleRate); for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); let b = 0; for (let i = 0; i < n; i++) { const t = i / c.sampleRate; b += (au() * 2 - 1 - b) * .3; d[i] = b * Math.exp(-t * 2.6) * Math.min(1, t / .03) * (1 + 2.4 * Math.exp(-(((t - .42 - k * .06) / .03) ** 2))); } }
    const g = c.createGain(); this.vallee = c.createConvolver(); this.vallee.buffer = ir; g.gain.value = .42; this.vallee.connect(g).connect(s);
    this.eglise = this.lieu(-71, 106, 1); this.usine = this.lieu(-443, 196, .5); this.voie = this.lieu(-560, 214, .5); this.partout = this.lieu(null, null, 1); this.fonds();
  }
  /** un endroit d'où vient un son : plus on en est loin, plus il est faible et sourd */
  lieu(x, y, fort) { const c = this.c, e = c.createGain(), l = c.createBiquadFilter(), p = c.createStereoPanner?.() ?? c.createGain(), g = c.createGain(), L = { x, y, fort, e, l, p, g }; l.type = 'lowpass'; l.frequency.value = 9000; g.gain.value = fort * .5; e.connect(l).connect(p).connect(g); g.connect(this.sortie); g.connect(this.vallee); this.lieux.push(L); return L; }
  bruit(s) { const c = this.c, n = Math.floor(c.sampleRate * s), b = c.createBuffer(2, n, c.sampleRate); for (let k = 0; k < 2; k++) { const d = b.getChannelData(k); for (let i = 0; i < n; i++) d[i] = au() * 2 - 1; const m = Math.floor(c.sampleRate * .3); for (let i = 0; i < m; i++) { const u = i / m; d[i] = d[i] * Math.sqrt(u) + d[n - m + i] * Math.sqrt(1 - u); } } return b; }
  /** les bruits qui durent : la rivière, la pluie, le vent */
  fonds() {
    const c = this.c, b = this.blanc = this.bruit(4.7), filtre = (type, f, q = .7) => { const x = c.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = q; return x; }, fond = (...F) => { const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.loop = true; s.loopEnd = 4.4; g.gain.value = 0; let x = s; for (const f of F) x = x.connect(f); x.connect(g).connect(this.sortie); s.start(0, au() * 4); return g; };
    this.eau = fond(filtre('bandpass', 720, .45), filtre('lowpass', 2600)); this.rive = fond(filtre('highpass', 1900), filtre('lowpass', 6500)); this.pluie = fond(filtre('highpass', 1300), filtre('lowpass', 7500)); const f = this.souffle = filtre('bandpass', 330, .9); this.vent = fond(filtre('lowpass', 900), f);
  }
  /** la voix d'une cloche, calculée une fois : chaque partiel tourne et s'éteint à sa vitesse, doublé d'un voisin presque pareil qui la fait trembler */
  cloche(i) {
    if (this.b[i]) return this.b[i]; const sr = 22050, T = DUREES[i], n = Math.floor(sr * T), b = this.c.createBuffer(1, n, sr), d = b.getChannelData(0); let mx = 0;
    for (const [r, a, q] of PARTIELS) for (const [k, part] of [[1, .62], [1 + .0012 / r, .38]]) { const w = 2 * Math.PI * NOTES[i] * r * k / sr, e = Math.exp(-6.9 / (T * q * sr)), co = Math.cos(w) * e, si = Math.sin(w) * e, ph = au() * 6.28; let x = Math.cos(ph) * a * part, y = Math.sin(ph) * a * part; for (let s = 0; s < n; s++) { d[s] += y; const z = x * co - y * si; y = x * si + y * co; x = z; } }
    let v = 0; for (let s = 0; s < sr * .03; s++) { v += (au() * 2 - 1 - v) * .5; d[s] += v * 1.4 * Math.exp(-s / (sr * .005)); } for (let s = 0; s < n; s++) { d[s] *= Math.min(1, s / 24, (n - s) / (sr * .5)); mx = Math.max(mx, Math.abs(d[s])); } for (let s = 0; s < n; s++) d[s] /= mx; return this.b[i] = b;
  }
  coup(i, quand, force) { const c = this.c, s = c.createBufferSource(), g = c.createGain(); s.buffer = this.cloche(i); g.gain.value = force; s.connect(g).connect(this.bus); s.start(Math.max(c.currentTime, quand)); }
  /** une cloche qui se balance : elle prend son élan, tient, puis on la laisse mourir */
  branle(i, t0, n, force) { const fin = t0 + n; let t = t0, k = 0; while (t < fin) { this.coup(i, t, force * Math.min(1, .35 + k * .14, .3 + (fin - t) * .16) * entre(.9, 1.04)); t += BRANLE[i] * entre(.993, 1.007); k++; } }
  /** les coups en attente s'arrêtent, sans claquer */
  tais() { const c = this.c; if (this.bus) { const b = this.bus; b.gain.cancelScheduledValues(c.currentTime); b.gain.setTargetAtTime(0, c.currentTime, .12); setTimeout(() => b.disconnect(), 900); } this.bus = c.createGain(); this.bus.connect(this.eglise.e); this.libre = 0; }
  /** le clocher ne fait qu'une chose à la fois : renvoie l'instant où il est libre */
  tour(n) { const t = Math.max(this.c.currentTime + .05, this.libre); this.libre = t + n + 1.6; return t; }
  sonne(n) { const t = this.tour(n * 1.9); for (let k = 0; k < n; k++) this.coup(0, t + k * 1.9, .78); }
  demie() { this.coup(this.nb > 1 ? 1 : 0, this.tour(1), .6); }
  /** joue un son du jour ; vite : le temps est accéléré, on abrège */
  joue({ k, n }, vite) {
    const petite = this.nb > 1 ? 2 : 0, moyenne = this.nb > 1 ? 1 : 0; if (vite) n = Math.min(n, 5);
    if (k === 'angelus') { const g = vite ? 1 : 3, t = this.tour(vite ? 5 : 23 + n); for (let a = 0; a < g; a++) for (let q = 0; q < 3; q++) this.coup(moyenne, t + a * 7.6 + q * 1.7, .55); if (!vite) this.branle(moyenne, t + 23, n, .55); }
    else if (k === 'volee') { const t = this.tour(n + 4); for (let i = 0; i < (this.nb > 1 ? 3 : 1); i++) this.branle(i, t + i * 1.9, n, .6); }
    else if (k === 'glas') { const t = this.tour(n); for (let q = 0; q < n; q += 4.8) this.coup(0, t + q, .8); }
    else if (k === 'petite') this.branle(petite, this.tour(n), n, .5);
    else if (k === 'tocsin') { let t = this.tour(n); const fin = t + n; for (let q = 0; t < fin; q++) { this.coup(q % 2 ? moyenne : 0, t, entre(.62, .8)); t += entre(.56, .68); } }
    else if (k === 'sifflet') this.vapeur(this.usine, [588, 742, 881], vite ? 1.2 : 3.2); else if (k === 'usine') this.hurle(this.usine, 1, .2); else if (k === 'sirene') this.hurle(this.partout, vite ? 1 : 3, .13);
  }
  hurle(L, tours, fort) { const c = this.c, t = c.currentTime + .05, o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain(), T = 7.5; o.type = 'sawtooth'; f.type = 'lowpass'; f.frequency.value = 1500; g.gain.setValueAtTime(0, t); o.frequency.setValueAtTime(70, t); for (let k = 0; k < tours; k++) { const a = t + k * T; o.frequency.exponentialRampToValueAtTime(420, a + 3); o.frequency.setValueAtTime(420, a + 4.4); o.frequency.exponentialRampToValueAtTime(k < tours - 1 ? 190 : 70, a + T); } g.gain.linearRampToValueAtTime(fort, t + 2); g.gain.setValueAtTime(fort, t + tours * T - 2.6); g.gain.linearRampToValueAtTime(0, t + tours * T); o.connect(f).connect(g).connect(L.e); o.start(t); o.stop(t + tours * T + .1); }
  vapeur(L, F, n, fort = .07, t = this.c.currentTime + .05) { const c = this.c, g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(fort, t + .12); g.gain.setValueAtTime(fort, t + n); g.gain.linearRampToValueAtTime(0, t + n + .35); g.connect(L.e); for (const f of F) { const o = c.createOscillator(); o.type = 'triangle'; o.frequency.setValueAtTime(f * .93, t); o.frequency.linearRampToValueAtTime(f, t + .18); o.frequency.setValueAtTime(f, t + n); o.frequency.linearRampToValueAtTime(f * .9, t + n + .35); o.connect(g); o.start(t); o.stop(t + n + .4); } const s = c.createBufferSource(), b = c.createBiquadFilter(), q = c.createGain(); s.buffer = this.blanc; b.type = 'bandpass'; b.frequency.value = 2300; b.Q.value = .6; q.gain.value = .5; s.connect(b).connect(q).connect(g); s.start(t, 0, n + .4); }
  /** un train s'annonce : au sifflet jusqu'en 1950, au klaxon à deux tons ensuite */
  train(an) { if (an < 1950) { this.vapeur(this.voie, [520, 655, 780], .5, .09); this.vapeur(this.voie, [520, 655, 780], 1.5, .09, this.c.currentTime + 1.1); } else { const t = this.c.currentTime + .05; this.klaxon([370, 466], t, .7); this.klaxon([311, 392], t + .8, .9); } }
  klaxon(F, t, n) { const c = this.c, g = c.createGain(), f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1400; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.13, t + .05); g.gain.setValueAtTime(.13, t + n - .1); g.gain.linearRampToValueAtTime(0, t + n); f.connect(g).connect(this.voie.e); for (const x of F) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = x; o.connect(f); o.start(t); o.stop(t + n + .05); } }

  // ——— les bêtes ———
  /** une suite de notes : [début, durée, de, à, force] */
  chant(N, fort, { type = 'sine', filtre = 0, sec = .5 } = {}) { const c = this.c, t0 = c.currentTime + .03, g = c.createGain(), p = c.createStereoPanner?.() ?? c.createGain(), v = c.createGain(); if (p.pan) p.pan.value = entre(-.8, .8); g.gain.value = fort * entre(.5, 1); v.gain.value = .9; let x = g; if (filtre) { const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = filtre; f.Q.value = 1.1; x = g.connect(f); } x.connect(p); p.connect(v).connect(this.vallee); const d = c.createGain(); d.gain.value = sec; p.connect(d).connect(this.sortie); for (const [t, n, a, b, f = 1] of N) { const o = c.createOscillator(), e = c.createGain(), q = t0 + t; o.type = type; o.frequency.setValueAtTime(a, q); o.frequency.exponentialRampToValueAtTime(b, q + n); e.gain.setValueAtTime(0, q); e.gain.linearRampToValueAtTime(f, q + Math.min(.02, n * .25)); e.gain.setValueAtTime(f, q + n * .6); e.gain.linearRampToValueAtTime(0, q + n); o.connect(e).connect(g); o.start(q); o.stop(q + n + .02); } }
  merle() { const N = []; let t = 0; for (let k = 0, n = 4 + Math.floor(au() * 4); k < n; k++) { const d = entre(.09, .26), f = entre(1650, 3000); N.push([t, d, f, f * entre(.82, 1.2)]); t += d + entre(.02, .1); } for (let k = 0; k < 3; k++) N.push([t + k * .07, .05, entre(4200, 5600), entre(4000, 6000), .25]); this.chant(N, .05); }
  mesange() { const N = [], n = 3 + Math.floor(au() * 4), h = entre(4700, 5300); for (let k = 0; k < n; k++) { N.push([k * .34, .13, h, h * .99]); N.push([k * .34 + .16, .14, h * .76, h * .75]); } this.chant(N, .026); }
  moineau() { const N = []; let t = 0; for (let k = 0, n = 2 + Math.floor(au() * 4); k < n; k++) { const f = entre(3600, 4800); N.push([t, entre(.05, .08), f, f * .7]); t += entre(.17, .42); } this.chant(N, .04); }
  coq() { this.chant([[0, .15, 520, 640], [.2, .13, 700, 720], [.37, .2, 640, 700], [.6, .22, 760, 940], [.82, .7, 940, 560]], .11, { type: 'sawtooth', filtre: 1300, sec: .25 }); }
  chouette() { const f = entre(740, 820), N = [[0, .5, f, f * .95], [2.6, .13, f * .97, f * .97, .7]]; for (let k = 0; k < 11; k++) N.push([2.95 + k * .085, .075, f, f * (k > 8 ? .94 : 1), .85]); this.chant(N, .05, { sec: .2 }); }
  grillon() { const N = [], f = entre(4300, 4900); for (let k = 0; k < 9; k++) for (let q = 0; q < 3; q++) N.push([k * .36 + q * .034, .022, f, f, .8]); this.chant(N, .045); }
  clarine() { const N = [], f = entre(430, 720); let t = 0; for (let k = 0, n = 2 + Math.floor(au() * 5); k < n; k++) { for (const [r, a] of [[1, 1], [1.51, .7], [2.09, .5], [2.77, .4], [3.62, .22]]) N.push([t, entre(.16, .3) / Math.sqrt(r), f * r, f * r * .998, a * .5]); t += entre(.22, .75); } this.chant(N, .055); }

  allume() { this.c.resume(); this.tais(); this.sortie.gain.setTargetAtTime(.9, this.c.currentTime, .4); this.actif = true; }
  eteint() { this.sortie.gain.setTargetAtTime(0, this.c.currentTime, .12); this.actif = false; setTimeout(() => { if (!this.actif) this.c.suspend(); }, 700); }
  /** quatre fois par seconde : où l'on est, quelle heure, quel temps. e : { cam, m, an, mo, lever, coucher, chute, crue, nuages, neige, nb, dt } */
  maj(e) {
    if (!this.actif || this.c.state !== 'running') return; const { cam, m, an, mo, lever, coucher, dt } = e, t = this.c.currentTime, az = cam.az * RAD, vers = (p, v, k = .5) => p.setTargetAtTime(v, t, k); this.nb = e.nb;
    for (const L of this.lieux) { const r = L.x == null ? cam.d * .5 : Math.hypot(L.x - cam.x, L.y - cam.y) * .8 + cam.d * .55, cote = L.x == null ? 0 : ((L.x - cam.x) * Math.cos(az) - (L.y - cam.y) * Math.sin(az)) / (cam.d * .6 + 60); vers(L.g.gain, L.fort * borne(1.18 - .2 * Math.log2(1 + r / 70), .16, 1), .3); vers(L.l.frequency, borne(13000 / (1 + r / 260), 1100, 11000), .3); if (L.p.pan) vers(L.p.pan, borne(cote * .6, -.75, .75), .3); }
    const pres = borne(1.25 - .22 * Math.log2(1 + cam.d / 60), .1, 1), r = VERNOUE.pres(cam.x, cam.y).d + cam.d * .3, g = 1 / (1 + (r / 130) ** 1.4), cr = borne(e.crue ?? 0, 0, 4); vers(this.eau.gain, .15 * g + .02 + cr * .05); vers(this.rive.gain, .035 * g * g); vers(this.pluie.gain, e.chute === 2 ? .014 + .014 * pres : 0, 1.5); vers(this.vent.gain, (.035 + .05 * borne(e.nuages ?? .4, 0, 1)) * (.5 + borne(cam.d / 1500, 0, 1)) * (mo > 10 || mo < 4 ? 1.3 : .7), 2); if (au() < dt * .35) vers(this.souffle.frequency, entre(210, 520), 2.5);
    // tant par minute, selon la saison, l'heure et l'époque
    const fois = n => au() < n * dt / 60, jour = m > lever - 10 && m < coucher + 5, aube = m > lever - 50 && m < lever + 70, soir = m > coucher - 60 && m < coucher + 25, sec = e.chute !== 2;
    if (sec && mo > 2 && mo < 8 && fois((aube ? 11 : soir ? 7 : jour ? 1.4 : 0) * pres)) this.merle(); if (sec && jour && (mo < 7 || mo > 10) && fois((mo > 1 && mo < 6 ? 5 : 1.5) * pres)) this.mesange(); if (sec && jour && fois(5 * pres * pres)) this.moineau(); if (an < 1975 && m > lever - 80 && m < lever + 120 && fois(1.6)) this.coq();
    if (!jour && (mo > 8 || mo < 4) && sec && (m > coucher + 60 || m < lever - 40) && fois(1.3)) this.chouette(); if (sec && mo > 5 && mo < 10 && (m > coucher - 20 || m < 90) && fois(26 * pres)) this.grillon(); if (mo > 4 && mo < 11 && m > 380 && m < 1180 && !(e.crue > 0) && fois(7 * borne(cam.d / 500, .25, 1))) this.clarine();
  }
}
