// Career state: season progress, wallet, refits owned, feats, flight-recorder log. localStorage-backed.
import { SORTIES, FEATS } from './config.js';

const KEY = 'selat-post-career-v1';
export function freshCareer() {
  return {
    sortieIndex: 0, money: 350, airframeId: 'kancil', ownedRefits: [], feats: [],
    log: [], totalScore: 0, deliveries: 0, endlessBest: 0, flownAirframes: [],
    damage: [0, 0, 0, 0, 0, 0], seasonDone: false,
  };
}
export function loadCareer() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return freshCareer();
    return { ...freshCareer(), ...JSON.parse(raw) };
  } catch { return freshCareer(); }
}
export function saveCareer(c) {
  try { localStorage.setItem(KEY, JSON.stringify(c)); } catch { /* private mode */ }
}
export function awardFeat(career, index, toast) {
  const f = FEATS[index];
  if (!f || career.feats.includes(f.id)) return false;
  career.feats.push(f.id);
  toast.push('FEAT: ' + f.name);
  return true;
}
export function currentSortie(career) {
  return SORTIES[Math.min(career.sortieIndex, SORTIES.length - 1)];
}
export function recordFlight(career, entry) {
  career.log.unshift(entry);
  career.log = career.log.slice(0, 14);
  career.totalScore += entry.score;
  career.deliveries += 1;
}
