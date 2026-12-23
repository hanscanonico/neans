// Le temps qu'il fait vraiment là où Néans serait, sur le premier plateau du Doubs. Données Open-Meteo.com (CC BY 4.0), demandées toutes les vingt minutes.
// Et la hauteur de la Loue à Ornans (Hub'Eau, Licence Ouverte) : quand elle déborde, la Vernoue déborde aussi.
const ADRESSE = 'https://api.open-meteo.com/v1/forecast?latitude=47.03&longitude=6.27&current=temperature_2m,precipitation,snowfall,cloud_cover,weather_code,wind_speed_10m,snow_depth&timezone=Europe%2FParis';
const LOUE = 'https://hubeau.eaufrance.fr/api/v2/hydrometrie/observations_tr?code_entite=U260404001&grandeur_hydro=H&size=3&sort=desc';
/** de la hauteur à Ornans (la cote d'alerte est à 1,50 m) à celle de la crue à Néans : 2,60 m là-bas en 2018, 2,6 m ici ; 3,20 m en 1953, 4 m ici */
export const crueDeLoue = m => m > 1.5 ? (m - 1.5) * 2.36 : 0;
const DIT = [[0, 'ciel clair'], [1, 'ciel presque clair'], [2, 'quelques nuages'], [3, 'couvert'], [45, 'brouillard'], [48, 'brouillard givrant'], [51, 'bruine'], [56, 'bruine verglaçante'], [61, 'pluie faible'], [63, 'pluie'], [65, 'forte pluie'], [66, 'pluie verglaçante'], [71, 'neige faible'], [73, 'neige'], [75, 'forte neige'], [77, 'grains de neige'], [80, 'averses'], [82, 'fortes averses'], [85, 'averses de neige'], [95, 'orage']];
const borne = (v, a, b) => Math.max(a, Math.min(b, v));
export class Meteo {
  constructor() { this.dernier = null; this.eau = { h: 0, le: 0 }; if (process.env.METEO === 'non') return; const va = () => { this.va(); this.riviere(); }; va(); setInterval(va, 20 * 60000).unref(); }
  /** la mesure du milieu parmi les trois dernières, si elles se ressemblent. Le record connu à Ornans est de 3,20 m : au-dessus de 4,50 m, c'est la sonde qui se trompe */
  async riviere() {
    try { const r = await fetch(LOUE, { signal: AbortSignal.timeout(15000) }); if (!r.ok) throw new Error('réponse ' + r.status); const L = (await r.json()).data ?? [], M = L.map(o => o?.resultat_obs / 1000).filter(Number.isFinite).sort((a, b) => a - b), le = Date.parse(L[0]?.date_obs), m = M[1]; if (M.length < 3 || M[2] - M[0] > .6 || !(m > -2 && m < 4.5) || !(le > 0)) throw new Error('mesure douteuse'); this.eau = { h: crueDeLoue(m), le }; } catch (e) { console.error('rivière :', e.message); }
  }
  /** mètres au-dessus de l'eau ordinaire ; une mesure vieille de six heures ne compte plus */
  crue() { return Date.now() - this.eau.le < 6 * 3600000 ? Math.round(this.eau.h * 10) / 10 : 0; }
  async va() {
    try {
      const r = await fetch(ADRESSE, { signal: AbortSignal.timeout(12000) }); if (!r.ok) throw new Error('réponse ' + r.status); const c = (await r.json()).current ?? {}, k = c.weather_code; if (![k, c.temperature_2m, c.cloud_cover].every(Number.isFinite)) throw new Error('réponse incomplète'); const neige = (k >= 71 && k <= 77) || k === 85 || k === 86; let texte = ''; for (const [n, t] of DIT) if (k >= n) texte = t;
      this.dernier = { recu: Date.now(), temp: Math.round(c.temperature_2m), texte, nuages: +(c.cloud_cover / 100).toFixed(2), chute: neige ? 1 : k >= 51 ? 2 : 0, brume: k === 45 || k === 48 ? .85 : k >= 51 ? .28 : c.cloud_cover > 90 ? .12 : 0, neige: +borne((c.snow_depth ?? 0) / .12, 0, 1).toFixed(2) };
    } catch (e) { console.error('météo :', e.message); if (this.dernier && Date.now() - this.dernier.recu > 3 * 3600000) this.dernier = null; }
  }
  etat() { if (!this.dernier) return null; const { recu, ...e } = this.dernier, crue = this.crue(); void recu; return { ...e, crue, texte: crue >= .8 ? e.texte + ', rivière en crue' : e.texte }; }
}
