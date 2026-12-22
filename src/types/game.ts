export type Rarity = 'Común' | 'Raro' | 'Épico' | 'Legendario';

export type EquipmentSlot =
  | 'weapon'
  | 'shield'
  | 'helmet'
  | 'armor'
  | 'gloves'
  | 'boots'
  | 'cloak'
  | 'ring'
  | 'amulet';

export type StatKey = 'attack' | 'defense' | 'gold' | 'speed' | 'recruiter';

export type LeagueTier = 'Bronce' | 'Plata' | 'Oro' | 'Diamante';

export interface GemItem {
  id: string;
  name: string;
  stat: StatKey;
  bonusPct: number;
  rarity: Rarity;
}

export interface EquipmentItem {
  id: string;
  name: string;
  slot: EquipmentSlot;
  rarity: Rarity;
  primaryStat: StatKey;
  bonusPct: number;
  socketedGemId: string | null;
}

export interface SkillAllocation {
  attack: number;     // Temerario
  defense: number;    // Guardián
  recruiter: number;  // Reclutador
  gold: number;       // Tesorería
  speed: number;      // Vanguardia
}

export interface UserProfile {
  uid: string;
  displayName: string;
  bannerColor: string;
  gold: number;
  lordLevel: number;
  lordXp: number;
  skillPoints: number;
  skills: SkillAllocation;
  equipped: Partial<Record<EquipmentSlot, string>>;
  inventory: EquipmentItem[];
  gems: GemItem[];
  lastRecruiterClaimMs: number;
  lastEconomyTickMs: number;
  realmId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CityNode {
  id: string;
  realmId: string;
  name: string;
  x: number;
  y: number;
  level: number;
  ownerId: string;
  ownerName: string;
  ownerColor: string;
  troops: number;
  goldPerHour: number;
  troopsPerHour: number;
  defenseBonus: number;
  isCapital: boolean;
  connections: string[];
  lastTickMs: number;
  updatedAt?: unknown;
}

export type MarchType = 'attack' | 'reinforce';
export type MarchStatus = 'marching' | 'resolved';

export interface MarchEntity {
  id: string;
  realmId: string;
  ownerId: string;
  ownerName: string;
  ownerColor: string;
  sourceCityId: string;
  targetCityId: string;
  troops: number;
  attackBonus: number;
  startAtMs: number;
  arrivalAtMs: number;
  type: MarchType;
  status: MarchStatus;
  outcome: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SeasonInfo {
  id: string;
  title: string;
  endsAtMs: number;
  status: 'active' | 'ended';
}

export interface SeasonEntry {
  uid: string;
  displayName: string;
  bannerColor: string;
  kingdomPoints: number;
  citiesCount: number;
  totalTroops: number;
  league: LeagueTier;
  updatedAt?: unknown;
}

export interface ComputedBonuses {
  attack: number;    // % e.g. 24 = +24%
  defense: number;
  gold: number;
  speed: number;
  recruiter: number;
}

export interface CombatPreview {
  effectiveAttack: number;
  effectiveDefense: number;
  cityDefenseBonus: number;
  guardianBonus: number;
  attackerWins: boolean;
  survivingTroops: number;
  ratio: number;
}

export interface FloatingMapEvent {
  id: string;
  x: number;
  y: number;
  text: string;
  color: string;
  createdAt: number;
}

export type ActiveModal =
  | null
  | 'city'
  | 'march'
  | 'skills'
  | 'inventory'
  | 'stats'
  | 'leagues';
