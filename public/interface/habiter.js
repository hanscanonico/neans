// S'installer à Néans : le formulaire qui répond pendant qu'on le remplit. Et ceux que l'on suit, dont la liste reste dans ce navigateur.
import { portrait, genesDe } from '/partage/silhouette.mjs'; import * as T from '/partage/temps.mjs';
const CLE = 'neans.gens', borne = (v, a, b) => Math.min(b, Math.max(a, v)), el = (t, o = {}) => Object.assign(document.createElement(t), o);
const plat = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/œ/g, 'oe').replace(/[’‘`´]/g, "'").trim().replace(/[\s-]+/g, '-');

// ——— ceux que l'on suit ———
/** [{ i, vu, avant }] : la personne, le jour de la dernière visite, celui de la visite d'avant */
export const gens = () => { try { const L = JSON.parse(localStorage.getItem(CLE) ?? '[]'); return Array.isArray(L) ? L.filter(x => Number.isInteger(x?.i) && Number.isInteger(x.vu)) : []; } catch { return []; } };
const garde = L => { try { localStorage.setItem(CLE, JSON.stringify(L.slice(-24))); } catch { /* navigation privée */ } };
export const suit = i => gens().some(x => x.i === i), suivre = (i, j) => garde([...gens().filter(x => x.i !== i), { i, vu: j, avant: j }]), oublier = i => garde(gens().filter(x => x.i !== i));
/** leurs nouvelles depuis la visite d'avant ; le même jour, on revoit les mêmes */
export async function nouvelles(boite, jour) {
  const L = gens().map(x => x.vu < jour ? { i: x.i, avant: x.vu, vu: jour } : x); if (!L.length) { boite.hidden = true; return; } garde(L);
  const o = await fetch('/api/suivis?l=' + L.map(x => x.i + '.' + (x.avant ?? x.vu)).reverse().join(',')).then(r => r.ok ? r.json() : null).catch(() => null); if (!o || !boite.isConnected) return; const u = boite.querySelector('ul'); if (u.innerHTML !== o.html) u.innerHTML = o.html; boite.hidden = !o.html;
}

// ——— le formulaire ———
let listes = null;
const lire = () => listes ??= fetch('/api/noms').then(r => r.json()).then(o => { for (const k of ['H', 'F', 'noms']) o[k] = o[k].split(',').map(n => [plat(n), n]); return o; }).catch(() => { listes = null; return null; });
/** @param f le formulaire, @param o { jour, montre(maison), va(numéro), refait(page) } */
export function anime(f, o) {
  const $ = s => f.querySelector(s), an = T.fraction(o.jour), champ = $('#age'), cur = $('#curseur-age'), prop = $('#propose'), res = $('#resume'); let actif = 'prenom', rang = 0;
  const sexe = () => f.elements.s.value, age = () => borne(parseInt(champ.value) || 30, 18, 90), ne = () => Math.floor(an - age());
  function tetes() { for (const l of f.querySelectorAll('.visage')) { const v = +l.querySelector('input').value, d = el('div', { innerHTML: portrait({ g: genesDe(v), s: sexe(), vis: v, id: 0 }, age(), an, 4) }); l.querySelector('svg').replaceWith(d.firstChild); } }
  function metiers() { const k = sexe() === 'H' ? 'h' : 'f', a = age(), s = $('#m'); for (const x of s.options) if (x.value) { x.textContent = x.dataset[k]; x.hidden = x.disabled = a < +x.dataset.de || a > +x.dataset.a; } if (s.selectedOptions[0]?.disabled) s.value = a >= 60 ? 'retraite' : ''; }
  /** des noms à toucher : ceux qui commencent comme ce que l'on tape, sinon des prénoms de cette année-là */
  async function propose() {
    const quoi = actif, q = plat($('#' + quoi).value), L = await lire(), s = sexe(); if (!f.isConnected || quoi !== actif) return; const M = !L ? [] : quoi === 'nom' ? L.noms : [...L[s], ...L[s === 'H' ? 'F' : 'H']], sien = M.some(([k]) => k === q), cherche = L && q && !sien;
    const P = cherche ? [...new Set(M.filter(([k]) => k.startsWith(q)).map(x => x[1]))].slice(0, 6) : !L ? prop.dataset[quoi === 'nom' ? 'noms' : 'prenoms'].split(',') : quoi === 'nom' ? Array.from({ length: 6 }, () => L.noms[Math.floor(Math.random() * L.noms.length)][1]) : L.usuels[s][borne(Math.floor(ne() / 4) * 4, 1932, 2008)].split(',').slice(rang, rang + 6);
    const mot = !cherche ? quoi === 'nom' ? 'Par exemple :' : `Courants vers ${ne()} :` : P.length ? '' : `Aucun ${quoi === 'nom' ? 'nom' : 'prénom'} de la liste ne commence ainsi.`;
    prop.replaceChildren(...(mot ? [el('span', { textContent: mot })] : []), ...P.map(n => el('button', { type: 'button', className: 'simple', textContent: n })), ...(cherche ? [] : [el('button', { type: 'button', className: 'simple autres', textContent: 'D’autres' })]));
  }
  function resume() {
    const p = $('#prenom').value.trim(), n = $('#nom').value.trim(), l = $(`.logis input[value="${f.elements.b.value}"]`)?.closest('label'), m = $('#m'), e = sexe() === 'F' ? 'e' : '', de = $('#de').selectedOptions[0]?.textContent ?? '', rue = l?.querySelector('b').textContent ?? ''; res.hidden = !p || !n || !l; if (res.hidden) return;
    res.textContent = `${p} ${n}, ${age()} ans, né${e} ${/^Le /.test(de) ? 'au ' + de.slice(3) : 'à ' + de}, ${!m.value ? 'sans travail pour l’instant' : m.value === 'retraite' ? 'retraité' + e : m.selectedOptions[0].textContent.replace(', en', ' en')}, au ${l.querySelector('.numero').textContent} ${rue.charAt(0).toLowerCase() + rue.slice(1)}.`;
  }
  const juste = x => { x.removeAttribute('aria-invalid'); $('#f-' + x.name)?.remove(); };
  f.addEventListener('input', e => { const t = e.target; if (t === cur) champ.value = cur.value; else if (t === champ && +champ.value >= 18 && +champ.value <= 90) cur.value = champ.value; if (t.getAttribute('aria-invalid')) juste(t); if (t === cur || t === champ || t.name === 's') { tetes(); metiers(); if (actif === 'prenom') propose(); } if (t.id === 'prenom' || t.id === 'nom') { actif = t.id; propose(); } resume(); });
  f.addEventListener('change', e => { if (e.target.name === 'b') o.montre(+e.target.value); resume(); });
  f.addEventListener('focusin', e => { const i = e.target.id; if ((i === 'prenom' || i === 'nom') && actif !== i) { actif = i; propose(); } });
  f.addEventListener('click', e => {
    const b = e.target.closest('button[type="button"]'); if (!b) return; if (b.matches('[data-visages]')) { for (const i of f.querySelectorAll('.visage input:not(:checked)')) i.value = 1 + Math.floor(Math.random() * 9e8); tetes(); return; } if (b.matches('.autres')) { rang = (rang + 6) % 24; propose(); return; }
    const c = $('#' + actif); c.value = b.textContent; juste(c); if (actif === 'prenom' && !$('#nom').value) actif = 'nom'; $('#' + actif).focus({ preventScroll: true }); propose(); resume();
  });
  f.addEventListener('submit', async e => {
    e.preventDefault(); const b = $('.bouton'); if (b.disabled) return; b.disabled = true; let dit = 'La demande n’est pas passée. Vérifiez la connexion, puis réessayez.';
    try { const r = await fetch('/f/habiter', { method: 'POST', body: new URLSearchParams(new FormData(f)) }); if (/json/.test(r.headers.get('content-type'))) { const x = await r.json(); return x.id ? o.va(x.id) : o.refait(x); } dit = await r.text(); } catch (x) { console.error(x); }
    let p = $('.faute.haut'); if (!p) { p = el('p', { className: 'faute haut' }); p.setAttribute('role', 'alert'); $('.actions').before(p); } p.textContent = dit; b.disabled = false;
  });
  metiers(); propose(); resume();
}

/** attend les trois vies possibles, et les montre à mesure */
export async function avenirs(s) {
  let n = s.querySelectorAll('.fleche').length; for (let i = 0; i < 150; i++) {
    await new Promise(f => setTimeout(f, i < 40 ? 1200 : 3000)); if (!s.isConnected) return; const o = await fetch('/api/avenirs/' + s.dataset.avenirs).then(r => r.ok ? r.json() : null).catch(() => null); if (!o || o.combien === n && !o.fini) continue;
    const nv = el('div', { innerHTML: o.html }).firstElementChild, ouvert = [...s.querySelectorAll('.fleche')].findIndex(d => d.open), F = [...nv?.querySelectorAll('.fleche') ?? []]; if (!nv) return; if (F[ouvert]) F[ouvert].open = true; for (const d of F.slice(n)) d.classList.add('neuve'); s.replaceWith(nv); s = nv; n = o.combien; if (o.fini) return;
  }
}
