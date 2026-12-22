/**
 * Motor pasivo de economía basado en timestamps reales (Firestore / servidor).
 * Evita manipulaciones de reloj local y reduce escrituras innecesarias a la DB.
 */
import type { CityNode, ComputedBonuses, UserProfile } from '../types/game';

/** Tiempo de recarga de la bonificación de Reclutador (30 minutos). */
export const RECRUITER_COOLDOWN_MS = 30 * 60 * 1000;

/** Calcula cuánto oro y tropas han generado las ciudades del jugador en `elapsedMs`. */
export function computeEconomyDelta(
  cities: CityNode[],
  ownerId: string,
  bonuses: ComputedBonuses,
  nowMs: number,
  lastEconomyTickMs: number
): {
  goldGained: number;
  goldPerHourTotal: number;
  troopsPerHourTotal: number;
  cityTroopUpdates: Record<string, number>;
} {
  const owned = cities.filter((c) => c.ownerId === ownerId);
  const goldMult = 1 + Math.max(0, bonuses.gold) / 100;
  const troopMult = 1 + Math.max(0, bonuses.recruiter) / 100;

  let goldPerHourTotal = 0;
  let troopsPerHourTotal = 0;
  const cityTroopUpdates: Record<string, number> = {};

  for (const city of owned) {
    const gph = Math.round(city.goldPerHour * goldMult);
    const tph = Math.round(city.troopsPerHour * troopMult);
    goldPerHourTotal += gph;
    troopsPerHourTotal += tph;

    const elapsedHours = Math.max(0, Math.min(24, (nowMs - city.lastTickMs) / 3_600_000));
    const accrued = Math.floor(tph * elapsedHours);
    if (accrued > 0) {
      cityTroopUpdates[city.id] = accrued;
    }
  }

  const userElapsedHours = Math.max(0, Math.min(24, (nowMs - lastEconomyTickMs) / 3_600_000));
  const goldGained = goldPerHourTotal * userElapsedHours;

  return {
    goldGained,
    goldPerHourTotal,
    troopsPerHourTotal,
    cityTroopUpdates,
  };
}

/** Proyección instantánea para renderizar el contador en tiempo real sin escribir en Firestore. */
export function getProjectedCityTroops(
  city: CityNode,
  nowMs: number,
  isPlayerOwned: boolean,
  recruiterBonusPct: number
): number {
  const elapsedHours = Math.max(0, Math.min(24, (nowMs - city.lastTickMs) / 3_600_000));
  const mult = isPlayerOwned ? 1 + Math.max(0, recruiterBonusPct) / 100 : 1;
  return Math.floor(city.troops + city.troopsPerHour * mult * elapsedHours);
}

/** Recompensa reclamable periódica del Reclutador basada en la estadística de Reclutamiento. */
export function calculateRecruiterReward(
  user: UserProfile,
  bonuses: ComputedBonuses,
  ownedCitiesCount: number
): number {
  const base = 180 + user.lordLevel * 55 + ownedCitiesCount * 65;
  return Math.round(base * (1 + Math.max(0, bonuses.recruiter) / 100));
}

export function getRecruiterCooldownRemainingMs(lastClaimMs: number, nowMs: number): number {
  return Math.max(0, RECRUITER_COOLDOWN_MS - (nowMs - lastClaimMs));
}
