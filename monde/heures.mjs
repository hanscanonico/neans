// À quelle minute du jour arrive ce qui arrive : la même réponse pour le calcul, les nouvelles et les actes.
import { hasard } from '../partage/lieux.mjs';
const JOUR = 1440;
/** une naissance se fixe sur la mère : l'enfant n'a pas encore de numéro */
export const minuteNaissance = (mere, j) => Math.floor(hasard(mere, j, 77) * JOUR);
export function minuteMort(p, j = p.m) { const v = hasard(p.id, 2, 77); if (j === p.ne) { const n = minuteNaissance(p.mere || p.id, j); return Math.min(JOUR - 1, n + 12 + Math.floor(v * (JOUR - 14 - n))); } return Math.floor(v * JOUR); }
/** les noces : le matin autrefois, la journée du samedi aujourd'hui */
export const minuteNoce = (mari, j, an) => an < 1952 ? (8 + mari % 4) * 60 : 600 + 30 * Math.floor(hasard(mari, j, 78) * 13);
/** les autres moments d'une journée : le travail le matin, les rencontres à midi, les déménagements l'après-midi, les murs le soir */
export const PHASES = { travail: 555, rencontres: 735, mouvements: 890, maisons: 1055 };
