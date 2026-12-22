/**
 * Utilidades matemáticas: formateo abreviado (K/M/G/T),
 * tiempos de marcha, costos de mejora y simulación de combate.
 */
import type {
  CityNode,
  CombatPreview,
  ComputedBonuses,
  LeagueTier,
  UserProfile,
} from '../types/game';

/** Formatea números grandes con notación K, M, G (Billions), T. */
export function formatCompactNumber(value: number): string {
  const num = Number.isFinite(value) ? value : 0;
  const abs = Math.abs(num);
  const sign = num < 0 ? '-' : '';

  if (abs >= 1_000_000_000_000) {
    return `${sign}${(abs / 1_000_000_000_000).toFixed(abs >= 10_000_000_000_000 ? 0 : 1).replace(/\.0$/, '')}T`;
  }
  if (abs >= 1_000_000_000) {
    return `${sign}${(abs / 1_000_000_000).toFixed(abs >= 10_000_000_000 ? 0 : 1).replace(/\.0$/, '')}G`;
  }
  if (abs >= 1_000_000) {
    return `${sign}${(abs / 1_000_000).toFixed(abs >= 10_000_000 ? 0 : 1).replace(/\.0$/, '')}M`;
  }
  if (abs >= 10_000) {
    return `${sign}${(abs / 1_000).toFixed(abs >= 100_000 ? 0 : 1).replace(/\.0$/, '')}K`;
  }
  if (abs >= 1_000) {
    return `${sign}${(abs / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  }
  return `${sign}${Math.floor(abs)}`;
}

/** Formatea segundos a formato legible tipo "4min 1s" o "1h 12min". */
export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.ceil(totalSeconds));
  const hours = Math.floor(s / 3600);
  const minutes = Math.floor((s % 3600) / 60);
  const seconds = s % 60;

  if (hours > 0) {
    return minutes > 0 ? `${hours}h ${minutes}min` : `${hours}h`;
  }
  if (minutes > 0) {
    return seconds > 0 ? `${minutes}min ${seconds}s` : `${minutes}min`;
  }
  return `${seconds}s`;
}

/** Estadísticas base de una ciudad según su nivel. */
export function getCityStats(level: number, isCapital: boolean): {
  goldPerHour: number;
  troopsPerHour: number;
  defenseBonus: number;
} {
  const lv = Math.max(1, Math.floor(level));
  const capitalMult = isCapital ? 1.35 : 1;
  const goldPerHour = Math.round((140 + lv * 95 + Math.pow(lv, 1.38) * 18) * capitalMult);
  const troopsPerHour = Math.round((65 + lv * 34 + Math.pow(lv, 1.25) * 9) * capitalMult);
  // Bono de muros defensivos en % (ej. 18 = +18%, tope 180%)
  const defenseBonus = Math.min(180, Math.round(10 + lv * 3.2 + (isCapital ? 15 : 0)));
  return { goldPerHour, troopsPerHour, defenseBonus };
}

/** Costo acumulado en oro para subir una ciudad +delta niveles desde `currentLevel`. */
export function getUpgradeCost(currentLevel: number, delta: number): number {
  let total = 0;
  for (let i = 0; i < delta; i++) {
    const lv = currentLevel + i;
    total += Math.round(110 + lv * 85 + Math.pow(lv, 1.52) * 28);
  }
  return total;
}

/** Distancia euclidiana en unidades del mapa (mundo 1600x1000). */
export function computeDistance(a: Pick<CityNode, 'x' | 'y'>, b: Pick<CityNode, 'x' | 'y'>): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.hypot(dx, dy);
}

/**
 * Tiempo estimado de marcha en segundos.
 * Velocidad base calibrada para partidas rápidas (MVP: ~8s–95s según distancia).
 */
export function computeMarchTimeSeconds(distance: number, speedBonusPct: number): number {
  const baseSpeedUnitsPerSec = 9.5;
  const effectiveSpeed = baseSpeedUnitsPerSec * (1 + Math.max(0, speedBonusPct) / 100);
  return Math.max(5, Math.round(distance / effectiveSpeed));
}

/** Calcula los bonos totales RPG (Árbol de Habilidades + Equipo + Gemas). */
export function computeUserTotalBonuses(user: UserProfile | null): ComputedBonuses {
  if (!user) {
    return { attack: 0, defense: 0, gold: 0, speed: 0, recruiter: 0 };
  }

  // Cada punto de habilidad otorga un bono claro y progresivo
  const bonuses: ComputedBonuses = {
    attack: (user.skills.attack || 0) * 6,
    defense: (user.skills.defense || 0) * 6,
    gold: (user.skills.gold || 0) * 8,
    speed: (user.skills.speed || 0) * 7,
    recruiter: (user.skills.recruiter || 0) * 10,
  };

  const gemById = new Map(user.gems.map((g) => [g.id, g]));
  const itemById = new Map(user.inventory.map((it) => [it.id, it]));

  Object.values(user.equipped).forEach((itemId) => {
    if (!itemId) return;
    const item = itemById.get(itemId);
    if (!item) return;
    bonuses[item.primaryStat] += item.bonusPct;
    if (item.socketedGemId) {
      const gem = gemById.get(item.socketedGemId);
      if (gem) {
        bonuses[gem.stat] += gem.bonusPct;
      }
    }
  });

  return bonuses;
}

/**
 * Fórmula oficial de combate:
 * PoderAtaque = TropasAtacantes * (1 + BonoAtaque/100)
 * PoderDefensa = TropasDefensoras * (1 + BonoDefensaCiudad/100 + BonoGuardián/100)
 */
export function calculateCombat(
  attackTroops: number,
  attackBonusPct: number,
  defendTroops: number,
  cityDefenseBonusPct: number,
  guardianBonusPct: number
): CombatPreview {
  const atk = Math.max(0, attackTroops);
  const def = Math.max(0, defendTroops);

  const effectiveAttack = atk * (1 + Math.max(0, attackBonusPct) / 100);
  const effectiveDefense =
    def * (1 + Math.max(0, cityDefenseBonusPct + guardianBonusPct) / 100);

  const ratio = effectiveDefense > 0 ? effectiveAttack / effectiveDefense : 99;
  const attackerWins = effectiveAttack > effectiveDefense;

  let survivingTroops = 0;
  if (attackerWins) {
    const lossFactor = effectiveAttack > 0 ? Math.min(0.95, Math.pow(effectiveDefense / effectiveAttack, 1.15)) : 1;
    survivingTroops = Math.max(1, Math.round(atk * (1 - lossFactor)));
  } else {
    const lossFactor = effectiveDefense > 0 ? Math.min(0.95, Math.pow(effectiveAttack / effectiveDefense, 1.15)) : 1;
    survivingTroops = Math.max(0, Math.round(def * (1 - lossFactor)));
  }

  return {
    effectiveAttack: Math.round(effectiveAttack),
    effectiveDefense: Math.round(effectiveDefense),
    cityDefenseBonus: cityDefenseBonusPct,
    guardianBonus: guardianBonusPct,
    attackerWins,
    survivingTroops,
    ratio: Number(ratio.toFixed(2)),
  };
}

/** Determina la liga según puntos de reino acumulados. */
export function getLeagueFromPoints(points: number): LeagueTier {
  if (points >= 12000) return 'Diamante';
  if (points >= 5500) return 'Oro';
  if (points >= 2000) return 'Plata';
  return 'Bronce';
}

/** XP requerida para subir al siguiente nivel de Señor. */
export function getXpForNextLevel(level: number): number {
  return Math.round(180 + level * 140 + Math.pow(level, 1.4) * 40);
}
