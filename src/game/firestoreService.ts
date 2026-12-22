/**
 * Capa de servicios Cloud Firestore (lecturas acotadas, listeners seguros
 * y escrituras atómicas con manejo estructurado de errores).
 */
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import {
  CURRENT_SEASON_ID,
  db,
  ensureFirestoreOnline,
  handleFirestoreError,
  isOfflineError,
  OperationType,
  REALM_ID,
} from '../config/firebase';
import type {
  CityNode,
  EquipmentItem,
  EquipmentSlot,
  MarchEntity,
  SeasonEntry,
  SeasonInfo,
  SkillAllocation,
  UserProfile,
} from '../types/game';
import {
  buildDefaultEquipped,
  buildSeedCities,
  buildStarterGems,
  buildStarterInventory,
  INITIAL_RIVAL_LEADERBOARD,
  PLAYER_BANNER_COLOR,
} from './mapData';
import {
  calculateCombat,
  getCityStats,
  getLeagueFromPoints,
  getUpgradeCost,
  getXpForNextLevel,
} from '../utils/mathFormatter';

function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 128);
}

/** Inicializa o carga el perfil del Señor y aísla su email en `/private/info`. */
export async function ensureUserProfile(authUser: User): Promise<UserProfile> {
  const uid = authUser.uid;
  const userPath = `users/${uid}`;
  const nowMs = Date.now();

  try {
    // Garantiza que el token de Auth (incluido Anónimo) esté listo antes de consultar Firestore
    await authUser.getIdToken();
    await ensureFirestoreOnline();

    const ref = doc(db, 'users', uid);
    let snap;
    let lastErr: unknown;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        snap = await getDoc(ref);
        lastErr = undefined;
        break;
      } catch (err) {
        lastErr = err;
        if (!isOfflineError(err) || attempt === 2) break;
        await new Promise((r) => setTimeout(r, 900 * (attempt + 1)));
        await ensureFirestoreOnline();
      }
    }
    if (lastErr || !snap) {
      throw lastErr || new Error('No se pudo leer el perfil del usuario.');
    }

    if (snap.exists()) {
      return snap.data() as UserProfile;
    }

    const displayName = (
      authUser.displayName ||
      (authUser.isAnonymous ? `Señor ${uid.slice(0, 4).toUpperCase()}` : 'Señor de Alborada')
    ).slice(0, 64);

    const newProfile: UserProfile = {
      uid,
      displayName,
      bannerColor: PLAYER_BANNER_COLOR,
      gold: 4200,
      lordLevel: 3,
      lordXp: 120,
      skillPoints: 5,
      skills: {
        attack: 2,
        defense: 1,
        recruiter: 1,
        gold: 1,
        speed: 1,
      },
      equipped: buildDefaultEquipped(),
      inventory: buildStarterInventory(),
      gems: buildStarterGems(),
      lastRecruiterClaimMs: nowMs - 31 * 60 * 1000, // Disponible desde el inicio para probar
      lastEconomyTickMs: nowMs,
      realmId: REALM_ID,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    const batch = writeBatch(db);
    batch.set(ref, newProfile);

    // Aislamiento estricto de PII (email) en subcolección privada
    const privateRef = doc(db, 'users', uid, 'private', 'info');
    batch.set(privateRef, {
      uid,
      email: (authUser.email || '').slice(0, 160),
      updatedAt: serverTimestamp(),
    });

    await batch.commit();

    return {
      ...newProfile,
      createdAt: nowMs,
      updatedAt: nowMs,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }
}

/** Verifica si el mapa ya tiene ciudades y, si no, siembra las 19 ciudades iniciales y temporada. */
export async function ensureRealmSeeded(user: UserProfile): Promise<void> {
  const citiesPath = 'cities';
  try {
    const citiesQuery = query(
      collection(db, citiesPath),
      where('realmId', '==', REALM_ID),
      limit(1)
    );
    const existingSnap = await getDocs(citiesQuery);
    const nowMs = Date.now();

    if (existingSnap.empty) {
      const batch = writeBatch(db);
      const seedCities = buildSeedCities(user.uid, user.displayName, nowMs);
      for (const city of seedCities) {
        batch.set(doc(db, 'cities', city.id), {
          ...city,
          updatedAt: serverTimestamp(),
        });
      }

      const seasonRef = doc(db, 'seasons', CURRENT_SEASON_ID);
      const seasonDoc: SeasonInfo = {
        id: CURRENT_SEASON_ID,
        title: 'Temporada I: Alba de Hierro',
        endsAtMs: nowMs + 28 * 24 * 3600 * 1000,
        status: 'active',
      };
      batch.set(seasonRef, seasonDoc);

      await batch.commit();
    }

    // Asegura entrada inicial en la temporada del usuario
    const entryRef = doc(db, 'seasons', CURRENT_SEASON_ID, 'entries', user.uid);
    const entrySnap = await getDoc(entryRef);
    if (!entrySnap.exists()) {
      await setDoc(entryRef, {
        uid: user.uid,
        displayName: user.displayName.slice(0, 64),
        bannerColor: user.bannerColor,
        kingdomPoints: 2450,
        citiesCount: 2,
        totalTroops: 990,
        league: getLeagueFromPoints(2450),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, citiesPath);
  }
}

/** Reinicia / reclama el mapa de prueba con acción explícita del usuario. */
export async function resetRealmForPlayer(user: UserProfile): Promise<void> {
  const nowMs = Date.now();
  try {
    const batch = writeBatch(db);
    const seedCities = buildSeedCities(user.uid, user.displayName, nowMs);
    for (const city of seedCities) {
      batch.set(doc(db, 'cities', city.id), {
        ...city,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'cities');
  }
}

export function subscribeCities(
  onUpdate: (cities: CityNode[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const q = query(
    collection(db, 'cities'),
    where('realmId', '==', REALM_ID),
    limit(50)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list: CityNode[] = [];
      snapshot.forEach((d) => {
        list.push(d.data() as CityNode);
      });
      list.sort((a, b) => a.name.localeCompare(b.name));
      onUpdate(list);
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, 'cities');
    }
  );
}

export function subscribeActiveMarches(
  onUpdate: (marches: MarchEntity[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const q = query(
    collection(db, 'marches'),
    where('realmId', '==', REALM_ID),
    where('status', '==', 'marching'),
    limit(60)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list: MarchEntity[] = [];
      snapshot.forEach((d) => {
        list.push(d.data() as MarchEntity);
      });
      onUpdate(list);
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, 'marches');
    }
  );
}

export async function loadSeasonLeaderboard(): Promise<{
  season: SeasonInfo;
  entries: SeasonEntry[];
}> {
  const path = `seasons/${CURRENT_SEASON_ID}/entries`;
  try {
    const seasonSnap = await getDoc(doc(db, 'seasons', CURRENT_SEASON_ID));
    const season: SeasonInfo = seasonSnap.exists()
      ? (seasonSnap.data() as SeasonInfo)
      : {
          id: CURRENT_SEASON_ID,
          title: 'Temporada I: Alba de Hierro',
          endsAtMs: Date.now() + 28 * 24 * 3600 * 1000,
          status: 'active',
        };

    const entriesSnap = await getDocs(query(collection(db, path), limit(50)));
    const entries: SeasonEntry[] = [];
    entriesSnap.forEach((d) => entries.push(d.data() as SeasonEntry));

    // Incorpora los señores rivales del mapa si no están registrados
    const ids = new Set(entries.map((e) => e.uid));
    for (const rival of INITIAL_RIVAL_LEADERBOARD) {
      if (!ids.has(rival.uid)) {
        entries.push(rival);
      }
    }

    entries.sort((a, b) => b.kingdomPoints - a.kingdomPoints);
    return { season, entries };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function syncSeasonEntry(
  user: UserProfile,
  cities: CityNode[]
): Promise<void> {
  const owned = cities.filter((c) => c.ownerId === user.uid);
  const totalLevels = owned.reduce((acc, c) => acc + c.level, 0);
  const totalTroops = owned.reduce((acc, c) => acc + Math.floor(c.troops), 0);
  const kingdomPoints = Math.round(totalLevels * 180 + owned.length * 450 + totalTroops * 0.4 + user.lordLevel * 120);
  const path = `seasons/${CURRENT_SEASON_ID}/entries/${user.uid}`;
  try {
    await setDoc(doc(db, 'seasons', CURRENT_SEASON_ID, 'entries', user.uid), {
      uid: user.uid,
      displayName: user.displayName.slice(0, 64),
      bannerColor: user.bannerColor,
      kingdomPoints,
      citiesCount: owned.length,
      totalTroops,
      league: getLeagueFromPoints(kingdomPoints),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/** Sube de nivel una ciudad (+1, +10, +20) descontando oro en una transacción atómica. */
export async function upgradeCityLevel(
  userId: string,
  cityId: string,
  delta: 1 | 10 | 20,
  currentDisplayedGold: number
): Promise<{ newGold: number; newLevel: number; gainedSkillPoints: number; newLordLevel: number; newLordXp: number }> {
  const cityPath = `cities/${cityId}`;
  try {
    return await runTransaction(db, async (tx) => {
      const userRef = doc(db, 'users', userId);
      const cityRef = doc(db, 'cities', cityId);
      const [userSnap, citySnap] = await Promise.all([tx.get(userRef), tx.get(cityRef)]);

      if (!userSnap.exists() || !citySnap.exists()) {
        throw new Error('Ciudad o perfil no encontrado.');
      }

      const user = userSnap.data() as UserProfile;
      const city = citySnap.data() as CityNode;

      if (city.ownerId !== userId) {
        throw new Error('Solo puedes mejorar ciudades de tu reino.');
      }

      const cost = getUpgradeCost(city.level, delta);
      const availableGold = Math.max(user.gold, Math.floor(currentDisplayedGold));
      if (availableGold < cost) {
        throw new Error('Oro insuficiente para esta mejora.');
      }

      const nowMs = Date.now();
      const newLevel = city.level + delta;
      const stats = getCityStats(newLevel, city.isCapital);
      const newGold = Math.max(0, Math.floor(availableGold - cost));

      // Ganancia de XP por desarrollo urbano
      let newLordXp = user.lordXp + delta * 35;
      let newLordLevel = user.lordLevel;
      let gainedSkillPoints = 0;
      while (newLordXp >= getXpForNextLevel(newLordLevel)) {
        newLordXp -= getXpForNextLevel(newLordLevel);
        newLordLevel += 1;
        gainedSkillPoints += 2;
      }

      tx.update(cityRef, {
        level: newLevel,
        goldPerHour: stats.goldPerHour,
        troopsPerHour: stats.troopsPerHour,
        defenseBonus: stats.defenseBonus,
        updatedAt: serverTimestamp(),
      });

      tx.update(userRef, {
        gold: newGold,
        lordXp: newLordXp,
        lordLevel: newLordLevel,
        skillPoints: user.skillPoints + gainedSkillPoints,
        lastEconomyTickMs: nowMs,
        updatedAt: serverTimestamp(),
      });

      return { newGold, newLevel, gainedSkillPoints, newLordLevel, newLordXp };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, cityPath);
  }
}

/** Envía tropas desde una ciudad aliada a otra ciudad y crea el registro de marcha en Firestore. */
export async function dispatchMarch(params: {
  user: UserProfile;
  sourceCityId: string;
  targetCityId: string;
  troopsToSend: number;
  projectedSourceTroops: number;
  attackBonusPct: number;
  marchSeconds: number;
  type: 'attack' | 'reinforce';
}): Promise<MarchEntity> {
  const marchId = sanitizeId(`march_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
  const marchPath = `marches/${marchId}`;
  const nowMs = Date.now();

  try {
    return await runTransaction(db, async (tx) => {
      const sourceRef = doc(db, 'cities', params.sourceCityId);
      const sourceSnap = await tx.get(sourceRef);
      if (!sourceSnap.exists()) {
        throw new Error('Ciudad de origen no encontrada.');
      }
      const source = sourceSnap.data() as CityNode;
      if (source.ownerId !== params.user.uid) {
        throw new Error('La ciudad de origen no te pertenece.');
      }

      const availableTroops = Math.max(source.troops, Math.floor(params.projectedSourceTroops));
      const troops = Math.max(1, Math.min(Math.floor(params.troopsToSend), Math.floor(availableTroops)));
      const remaining = Math.max(0, Math.floor(availableTroops - troops));

      const marchData: MarchEntity = {
        id: marchId,
        realmId: REALM_ID,
        ownerId: params.user.uid,
        ownerName: params.user.displayName.slice(0, 64),
        ownerColor: params.user.bannerColor,
        sourceCityId: params.sourceCityId,
        targetCityId: params.targetCityId,
        troops,
        attackBonus: params.attackBonusPct,
        startAtMs: nowMs,
        arrivalAtMs: nowMs + params.marchSeconds * 1000,
        type: params.type,
        status: 'marching',
        outcome: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      tx.update(sourceRef, {
        troops: remaining,
        lastTickMs: nowMs,
        updatedAt: serverTimestamp(),
      });

      tx.set(doc(db, 'marches', marchId), marchData);

      return { ...marchData, createdAt: nowMs, updatedAt: nowMs };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, marchPath);
  }
}

/** Resuelve una marcha llegada al destino (combate o refuerzo) de forma atómica. */
export async function resolveArrivedMarch(params: {
  march: MarchEntity;
  targetGuardianBonusPct: number;
  projectedTargetTroops: number;
}): Promise<{ outcome: string; captured: boolean; cityName: string; survivors: number }> {
  const marchPath = `marches/${params.march.id}`;
  const nowMs = Date.now();

  try {
    return await runTransaction(db, async (tx) => {
      const marchRef = doc(db, 'marches', params.march.id);
      const targetRef = doc(db, 'cities', params.march.targetCityId);
      const [marchSnap, targetSnap] = await Promise.all([tx.get(marchRef), tx.get(targetRef)]);

      if (!marchSnap.exists() || !targetSnap.exists()) {
        return { outcome: 'ignored', captured: false, cityName: '', survivors: 0 };
      }

      const liveMarch = marchSnap.data() as MarchEntity;
      if (liveMarch.status === 'resolved') {
        return { outcome: 'already_resolved', captured: false, cityName: '', survivors: 0 };
      }

      const target = targetSnap.data() as CityNode;
      const defenderTroops = Math.max(target.troops, Math.floor(params.projectedTargetTroops));

      if (liveMarch.type === 'reinforce' || target.ownerId === liveMarch.ownerId) {
        const total = defenderTroops + liveMarch.troops;
        tx.update(targetRef, {
          troops: total,
          lastTickMs: nowMs,
          updatedAt: serverTimestamp(),
        });
        tx.update(marchRef, {
          status: 'resolved',
          outcome: 'reinforced',
          updatedAt: serverTimestamp(),
        });
        return {
          outcome: 'reinforced',
          captured: false,
          cityName: target.name,
          survivors: liveMarch.troops,
        };
      }

      const guardianBonus = target.ownerId === 'neutral' ? 0 : params.targetGuardianBonusPct;
      const result = calculateCombat(
        liveMarch.troops,
        liveMarch.attackBonus,
        defenderTroops,
        target.defenseBonus,
        guardianBonus
      );

      if (result.attackerWins) {
        tx.update(targetRef, {
          ownerId: liveMarch.ownerId,
          ownerName: liveMarch.ownerName,
          ownerColor: liveMarch.ownerColor,
          troops: result.survivingTroops,
          lastTickMs: nowMs,
          updatedAt: serverTimestamp(),
        });
        tx.update(marchRef, {
          status: 'resolved',
          outcome: 'victory_captured',
          updatedAt: serverTimestamp(),
        });

        // Otorga XP al atacante por la conquista
        const attackerRef = doc(db, 'users', liveMarch.ownerId);
        const attackerSnap = await tx.get(attackerRef);
        if (attackerSnap.exists()) {
          const u = attackerSnap.data() as UserProfile;
          let xp = u.lordXp + 160 + target.level * 25;
          let lv = u.lordLevel;
          let sp = u.skillPoints;
          while (xp >= getXpForNextLevel(lv)) {
            xp -= getXpForNextLevel(lv);
            lv += 1;
            sp += 2;
          }
          tx.update(attackerRef, {
            lordXp: xp,
            lordLevel: lv,
            skillPoints: sp,
            updatedAt: serverTimestamp(),
          });
        }

        return {
          outcome: 'victory_captured',
          captured: true,
          cityName: target.name,
          survivors: result.survivingTroops,
        };
      }

      tx.update(targetRef, {
        troops: result.survivingTroops,
        lastTickMs: nowMs,
        updatedAt: serverTimestamp(),
      });
      tx.update(marchRef, {
        status: 'resolved',
        outcome: 'defeated',
        updatedAt: serverTimestamp(),
      });

      return {
        outcome: 'defeated',
        captured: false,
        cityName: target.name,
        survivors: result.survivingTroops,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, marchPath);
  }
}

export async function saveUserSkills(
  uid: string,
  skills: SkillAllocation,
  skillPoints: number
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      skills,
      skillPoints,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveUserEquipment(
  uid: string,
  equipped: Partial<Record<EquipmentSlot, string>>,
  inventory: EquipmentItem[]
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      equipped,
      inventory,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function claimRecruiterBonus(
  uid: string,
  capitalCityId: string,
  troopsToAdd: number,
  projectedCapitalTroops: number
): Promise<void> {
  const path = `users/${uid}`;
  const nowMs = Date.now();
  try {
    await runTransaction(db, async (tx) => {
      const userRef = doc(db, 'users', uid);
      const cityRef = doc(db, 'cities', capitalCityId);
      const [userSnap, citySnap] = await Promise.all([tx.get(userRef), tx.get(cityRef)]);
      if (!userSnap.exists() || !citySnap.exists()) return;
      const city = citySnap.data() as CityNode;
      if (city.ownerId !== uid) return;

      tx.update(cityRef, {
        troops: Math.floor(Math.max(city.troops, projectedCapitalTroops) + troopsToAdd),
        lastTickMs: nowMs,
        updatedAt: serverTimestamp(),
      });
      tx.update(userRef, {
        lastRecruiterClaimMs: nowMs,
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function persistEconomySnapshot(
  uid: string,
  newGold: number
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      gold: Math.max(0, Math.floor(newGold)),
      lastEconomyTickMs: Date.now(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    // No interrumpir juego si el usuario cerró sesión durante el sync
    console.warn('No se pudo guardar snapshot de economía:', error);
  }
}
