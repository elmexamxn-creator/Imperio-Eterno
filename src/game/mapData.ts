/**
 * Datos semilla del continente continental (18 ciudades), facciones rivales,
 * equipamiento inicial RPG de 9 ranuras y gemas.
 */
import type { CityNode, EquipmentItem, GemItem, SeasonEntry } from '../types/game';
import { REALM_ID } from '../config/firebase';
import { getCityStats } from '../utils/mathFormatter';

export const MAP_WIDTH = 1600;
export const MAP_HEIGHT = 1000;

export const NEUTRAL_OWNER = {
  id: 'neutral',
  name: 'Guarnición Libre',
  color: '#64748B',
};

export const RIVAL_FACTIONS = [
  { id: 'rival_valkor', name: 'Duque Valkor', color: '#C84343' },
  { id: 'rival_mireya', name: 'Lady Mireya', color: '#6E66D4' },
  { id: 'rival_bronn', name: 'Conde Bronn', color: '#C97B2E' },
];

export const PLAYER_BANNER_COLOR = '#2E9E6F';

interface CitySeed {
  id: string;
  name: string;
  x: number;
  y: number;
  level: number;
  ownerType: 'player' | 'neutral' | 'valkor' | 'mireya' | 'bronn';
  troops: number;
  isCapital?: boolean;
  connections: string[];
}

const CITY_SEEDS: CitySeed[] = [
  // Bastión del Jugador (Suroeste fértil)
  {
    id: 'city_alborada',
    name: 'Ciudadela Alborada',
    x: 270,
    y: 720,
    level: 8,
    ownerType: 'player',
    troops: 680,
    isCapital: true,
    connections: ['city_vallegris', 'city_molino', 'city_encinar'],
  },
  {
    id: 'city_vallegris',
    name: 'Valle Gris',
    x: 410,
    y: 620,
    level: 4,
    ownerType: 'player',
    troops: 310,
    connections: ['city_alborada', 'city_encinar', 'city_cruceta', 'city_torrealta'],
  },
  {
    id: 'city_molino',
    name: 'Puerto Molino',
    x: 200,
    y: 520,
    level: 3,
    ownerType: 'neutral',
    troops: 140,
    connections: ['city_alborada', 'city_torrealta', 'city_bahia'],
  },
  {
    id: 'city_encinar',
    name: 'Bastión Encinar',
    x: 470,
    y: 800,
    level: 3,
    ownerType: 'neutral',
    troops: 120,
    connections: ['city_alborada', 'city_vallegris', 'city_salinas'],
  },
  // Frontera Central (Disputa por la Corona)
  {
    id: 'city_torrealta',
    name: 'Torre Alta',
    x: 440,
    y: 440,
    level: 5,
    ownerType: 'neutral',
    troops: 260,
    connections: ['city_molino', 'city_vallegris', 'city_cruceta', 'city_glaciar'],
  },
  {
    id: 'city_cruceta',
    name: 'Fuerte Cruceta',
    x: 690,
    y: 540,
    level: 7,
    ownerType: 'neutral',
    troops: 420,
    connections: ['city_vallegris', 'city_torrealta', 'city_solaris', 'city_salinas', 'city_ironhold'],
  },
  {
    id: 'city_salinas',
    name: 'Vega Salinas',
    x: 720,
    y: 810,
    level: 4,
    ownerType: 'neutral',
    troops: 210,
    connections: ['city_encinar', 'city_cruceta', 'city_dunas', 'city_roble'],
  },
  {
    id: 'city_bahia',
    name: 'Bahía Cuervo',
    x: 240,
    y: 260,
    level: 5,
    ownerType: 'mireya',
    troops: 390,
    connections: ['city_molino', 'city_glaciar', 'city_luna'],
  },
  // Dominio de Lady Mireya (Noroeste)
  {
    id: 'city_luna',
    name: 'Alcázar de Luna',
    x: 480,
    y: 190,
    level: 9,
    ownerType: 'mireya',
    troops: 620,
    isCapital: true,
    connections: ['city_bahia', 'city_glaciar', 'city_cumbre'],
  },
  {
    id: 'city_glaciar',
    name: 'Paso Glaciar',
    x: 610,
    y: 340,
    level: 5,
    ownerType: 'mireya',
    troops: 330,
    connections: ['city_bahia', 'city_luna', 'city_torrealta', 'city_solaris', 'city_cumbre'],
  },
  // Corazón Imperial
  {
    id: 'city_solaris',
    name: 'Trono Solaris',
    x: 860,
    y: 430,
    level: 10,
    ownerType: 'neutral',
    troops: 860,
    connections: ['city_cruceta', 'city_glaciar', 'city_cumbre', 'city_obsidiana', 'city_ironhold'],
  },
  {
    id: 'city_cumbre',
    name: 'Cumbre Plateada',
    x: 920,
    y: 220,
    level: 6,
    ownerType: 'neutral',
    troops: 370,
    connections: ['city_luna', 'city_glaciar', 'city_solaris', 'city_ceniza'],
  },
  // Dominio del Conde Bronn (Sur / Sureste)
  {
    id: 'city_roble',
    name: 'Villa Roble',
    x: 980,
    y: 780,
    level: 5,
    ownerType: 'bronn',
    troops: 360,
    connections: ['city_salinas', 'city_ironhold', 'city_dunas'],
  },
  {
    id: 'city_dunas',
    name: 'Alcazaba de Ámbar',
    x: 1240,
    y: 800,
    level: 8,
    ownerType: 'bronn',
    troops: 590,
    isCapital: true,
    connections: ['city_salinas', 'city_roble', 'city_forja', 'city_ironhold'],
  },
  {
    id: 'city_ironhold',
    name: 'Bastián de Hierro',
    x: 1040,
    y: 600,
    level: 6,
    ownerType: 'bronn',
    troops: 410,
    connections: ['city_cruceta', 'city_solaris', 'city_roble', 'city_dunas', 'city_forja', 'city_obsidiana'],
  },
  // Dominio del Duque Valkor (Noreste)
  {
    id: 'city_ceniza',
    name: 'Fortaleza Ceniza',
    x: 1240,
    y: 220,
    level: 7,
    ownerType: 'valkor',
    troops: 510,
    connections: ['city_cumbre', 'city_obsidiana', 'city_carmesi'],
  },
  {
    id: 'city_obsidiana',
    name: 'Aguja Obsidiana',
    x: 1210,
    y: 420,
    level: 6,
    ownerType: 'valkor',
    troops: 430,
    connections: ['city_solaris', 'city_ironhold', 'city_ceniza', 'city_carmesi', 'city_forja'],
  },
  {
    id: 'city_carmesi',
    name: 'Ciudadela Carmesí',
    x: 1410,
    y: 340,
    level: 10,
    ownerType: 'valkor',
    troops: 760,
    isCapital: true,
    connections: ['city_ceniza', 'city_obsidiana', 'city_forja'],
  },
  {
    id: 'city_forja',
    name: 'Forja del Dragón',
    x: 1360,
    y: 620,
    level: 5,
    ownerType: 'neutral',
    troops: 290,
    connections: ['city_obsidiana', 'city_carmesi', 'city_ironhold', 'city_dunas'],
  },
];

export function buildSeedCities(playerUid: string, playerName: string, nowMs = Date.now()): CityNode[] {
  return CITY_SEEDS.map((seed) => {
    let ownerId = NEUTRAL_OWNER.id;
    let ownerName = NEUTRAL_OWNER.name;
    let ownerColor = NEUTRAL_OWNER.color;

    if (seed.ownerType === 'player') {
      ownerId = playerUid;
      ownerName = playerName;
      ownerColor = PLAYER_BANNER_COLOR;
    } else if (seed.ownerType === 'valkor') {
      ownerId = RIVAL_FACTIONS[0].id;
      ownerName = RIVAL_FACTIONS[0].name;
      ownerColor = RIVAL_FACTIONS[0].color;
    } else if (seed.ownerType === 'mireya') {
      ownerId = RIVAL_FACTIONS[1].id;
      ownerName = RIVAL_FACTIONS[1].name;
      ownerColor = RIVAL_FACTIONS[1].color;
    } else if (seed.ownerType === 'bronn') {
      ownerId = RIVAL_FACTIONS[2].id;
      ownerName = RIVAL_FACTIONS[2].name;
      ownerColor = RIVAL_FACTIONS[2].color;
    }

    const stats = getCityStats(seed.level, Boolean(seed.isCapital));

    return {
      id: seed.id,
      realmId: REALM_ID,
      name: seed.name,
      x: seed.x,
      y: seed.y,
      level: seed.level,
      ownerId,
      ownerName,
      ownerColor,
      troops: seed.troops,
      goldPerHour: stats.goldPerHour,
      troopsPerHour: stats.troopsPerHour,
      defenseBonus: stats.defenseBonus,
      isCapital: Boolean(seed.isCapital),
      connections: seed.connections,
      lastTickMs: nowMs,
    };
  });
}

export function buildStarterGems(): GemItem[] {
  return [
    { id: 'gem_ruby_1', name: 'Rubí de Furia', stat: 'attack', bonusPct: 8, rarity: 'Raro' },
    { id: 'gem_sapphire_1', name: 'Zafiro Bastión', stat: 'defense', bonusPct: 9, rarity: 'Raro' },
    { id: 'gem_topaz_1', name: 'Topacio Real', stat: 'gold', bonusPct: 12, rarity: 'Épico' },
    { id: 'gem_emerald_1', name: 'Esmeralda Viva', stat: 'recruiter', bonusPct: 10, rarity: 'Común' },
    { id: 'gem_onyx_1', name: 'Ónice del Viento', stat: 'speed', bonusPct: 11, rarity: 'Legendario' },
  ];
}

export function buildStarterInventory(): EquipmentItem[] {
  return [
    {
      id: 'eq_sword_1',
      name: 'Mandoble de Alborada',
      slot: 'weapon',
      rarity: 'Épico',
      primaryStat: 'attack',
      bonusPct: 16,
      socketedGemId: 'gem_ruby_1',
    },
    {
      id: 'eq_shield_1',
      name: 'Égida de Granito',
      slot: 'shield',
      rarity: 'Raro',
      primaryStat: 'defense',
      bonusPct: 12,
      socketedGemId: null,
    },
    {
      id: 'eq_helmet_1',
      name: 'Yelmo del Soberano',
      slot: 'helmet',
      rarity: 'Común',
      primaryStat: 'defense',
      bonusPct: 7,
      socketedGemId: null,
    },
    {
      id: 'eq_armor_1',
      name: 'Coraza de Obsidiana',
      slot: 'armor',
      rarity: 'Legendario',
      primaryStat: 'defense',
      bonusPct: 24,
      socketedGemId: 'gem_sapphire_1',
    },
    {
      id: 'eq_gloves_1',
      name: 'Guanteletes de Asedio',
      slot: 'gloves',
      rarity: 'Común',
      primaryStat: 'attack',
      bonusPct: 6,
      socketedGemId: null,
    },
    {
      id: 'eq_boots_1',
      name: 'Grebas de Vanguardia',
      slot: 'boots',
      rarity: 'Raro',
      primaryStat: 'speed',
      bonusPct: 14,
      socketedGemId: null,
    },
    {
      id: 'eq_cloak_1',
      name: 'Capa de los Estandartes',
      slot: 'cloak',
      rarity: 'Épico',
      primaryStat: 'recruiter',
      bonusPct: 15,
      socketedGemId: null,
    },
    {
      id: 'eq_ring_1',
      name: 'Sello del Tesorero',
      slot: 'ring',
      rarity: 'Raro',
      primaryStat: 'gold',
      bonusPct: 14,
      socketedGemId: null,
    },
    {
      id: 'eq_amulet_1',
      name: 'Amuleto Solar',
      slot: 'amulet',
      rarity: 'Común',
      primaryStat: 'gold',
      bonusPct: 8,
      socketedGemId: null,
    },
    // Piezas extra en mochila para intercambiar
    {
      id: 'eq_sword_2',
      name: 'Lanza de Dragón',
      slot: 'weapon',
      rarity: 'Legendario',
      primaryStat: 'attack',
      bonusPct: 26,
      socketedGemId: null,
    },
    {
      id: 'eq_boots_2',
      name: 'Botas del Mensajero',
      slot: 'boots',
      rarity: 'Épico',
      primaryStat: 'speed',
      bonusPct: 20,
      socketedGemId: null,
    },
    {
      id: 'eq_ring_2',
      name: 'Anillo del Reclutador',
      slot: 'ring',
      rarity: 'Raro',
      primaryStat: 'recruiter',
      bonusPct: 13,
      socketedGemId: null,
    },
  ];
}

export function buildDefaultEquipped(): Partial<Record<EquipmentItem['slot'], string>> {
  return {
    weapon: 'eq_sword_1',
    shield: 'eq_shield_1',
    helmet: 'eq_helmet_1',
    armor: 'eq_armor_1',
    gloves: 'eq_gloves_1',
    boots: 'eq_boots_1',
    cloak: 'eq_cloak_1',
    ring: 'eq_ring_1',
    amulet: 'eq_amulet_1',
  };
}

export const INITIAL_RIVAL_LEADERBOARD: SeasonEntry[] = [
  {
    uid: 'rival_valkor',
    displayName: 'Duque Valkor',
    bannerColor: '#C84343',
    kingdomPoints: 13400,
    citiesCount: 3,
    totalTroops: 1700,
    league: 'Diamante',
  },
  {
    uid: 'rival_mireya',
    displayName: 'Lady Mireya',
    bannerColor: '#6E66D4',
    kingdomPoints: 6850,
    citiesCount: 3,
    totalTroops: 1340,
    league: 'Oro',
  },
  {
    uid: 'rival_bronn',
    displayName: 'Conde Bronn',
    bannerColor: '#C97B2E',
    kingdomPoints: 4120,
    citiesCount: 3,
    totalTroops: 1360,
    league: 'Plata',
  },
];
