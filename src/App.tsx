import { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import {
  onAuthStateChanged,
  signInAnonymously,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import { Plus, Minus, Crosshair, Maximize2, Swords } from 'lucide-react';
import { auth, CURRENT_SEASON_ID, googleProvider, REALM_ID, testConnection } from './config/firebase';
import {
  claimRecruiterBonus,
  dispatchMarch,
  ensureRealmSeeded,
  ensureUserProfile,
  loadSeasonLeaderboard,
  persistEconomySnapshot,
  resetRealmForPlayer,
  resolveArrivedMarch,
  saveUserEquipment,
  saveUserSkills,
  subscribeActiveMarches,
  subscribeCities,
  syncSeasonEntry,
  upgradeCityLevel,
} from './game/firestoreService';
import {
  buildDefaultEquipped,
  buildSeedCities,
  buildStarterGems,
  buildStarterInventory,
  INITIAL_RIVAL_LEADERBOARD,
  PLAYER_BANNER_COLOR,
} from './game/mapData';
import {
  calculateRecruiterReward,
  getProjectedCityTroops,
  getRecruiterCooldownRemainingMs,
} from './game/economyTick';
import { WorldMapEngine } from './game/mapEngine';
import { soundFx } from './game/soundFx';
import {
  calculateCombat,
  computeUserTotalBonuses,
  formatCompactNumber,
  formatDuration,
  getCityStats,
  getLeagueFromPoints,
  getUpgradeCost,
  getXpForNextLevel,
} from './utils/mathFormatter';
import type {
  ActiveModal,
  CityNode,
  EquipmentItem,
  FloatingMapEvent,
  MarchEntity,
  SeasonEntry,
  SeasonInfo,
  StatKey,
  UserProfile,
} from './types/game';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthScreen } from './components/AuthScreen';
import { TopBar } from './components/TopBar';
import { CityModal } from './components/CityModal';
import { MarchModal } from './components/MarchModal';
import { SkillsModal } from './components/SkillsModal';
import { InventoryModal } from './components/InventoryModal';
import { KingdomStatsModal } from './components/KingdomStatsModal';
import { LeaguesModal } from './components/LeaguesModal';

function createLocalDemoUser(): UserProfile {
  const now = Date.now();
  return {
    uid: 'local_lord',
    displayName: 'Señor Invitado',
    bannerColor: PLAYER_BANNER_COLOR,
    gold: 4800,
    lordLevel: 3,
    lordXp: 120,
    skillPoints: 5,
    skills: { attack: 2, defense: 1, recruiter: 1, gold: 1, speed: 1 },
    equipped: buildDefaultEquipped(),
    inventory: buildStarterInventory(),
    gems: buildStarterGems(),
    lastRecruiterClaimMs: now - 31 * 60 * 1000,
    lastEconomyTickMs: now,
    realmId: REALM_ID,
  };
}

function ImperioEternoApp() {
  const [authReady, setAuthReady] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isLocalDemo, setIsLocalDemo] = useState(false);

  const [user, setUser] = useState<UserProfile | null>(null);
  const [cities, setCities] = useState<CityNode[]>([]);
  const [marches, setMarches] = useState<MarchEntity[]>([]);
  const [floatingEvents, setFloatingEvents] = useState<FloatingMapEvent[]>([]);

  const [activeModal, setActiveModal] = useState<ActiveModal>(null);
  const [selectedCityId, setSelectedCityId] = useState<string | null>(null);
  const [marchDraft, setMarchDraft] = useState<{ sourceId: string; targetId: string } | null>(null);

  const [season, setSeason] = useState<SeasonInfo>({
    id: CURRENT_SEASON_ID,
    title: 'Temporada I: Alba de Hierro',
    endsAtMs: Date.now() + 28 * 24 * 3600 * 1000,
    status: 'active',
  });
  const [leaderboard, setLeaderboard] = useState<SeasonEntry[]>(INITIAL_RIVAL_LEADERBOARD);

  const [nowMs, setNowMs] = useState(() => Date.now());
  const [busy, setBusy] = useState(false);
  const [muted, setMuted] = useState(false);
  const [toast, setToast] = useState<{ text: string; tone: 'gold' | 'win' | 'loss' } | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<WorldMapEngine | null>(null);
  const resolvingIdsRef = useRef<Set<string>>(new Set());
  const lastGoldSaveRef = useRef<number>(Date.now());
  const toastTimerRef = useRef<number | null>(null);
  const isLocalDemoRef = useRef(isLocalDemo);

  useEffect(() => {
    isLocalDemoRef.current = isLocalDemo;
  }, [isLocalDemo]);

  const showToast = useCallback((text: string, tone: 'gold' | 'win' | 'loss' = 'gold') => {
    setToast({ text, tone });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  const pushFloatingEvent = useCallback((x: number, y: number, text: string, color: string) => {
    const id = `${Date.now()}_${Math.random()}`;
    setFloatingEvents((prev) => [...prev.slice(-12), { id, x, y, text, color, createdAt: Date.now() }]);
  }, []);

  // Test inicial de conexión a Firestore
  useEffect(() => {
    void testConnection();
  }, []);

  // Gate de autenticación (se registra una sola vez)
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        setAuthReady(true);
        if (!isLocalDemoRef.current) {
          setUser(null);
          setCities([]);
          setMarches([]);
        }
        return;
      }

      setIsLocalDemo(false);
      setAuthError(null);
      try {
        const profile = await ensureUserProfile(fbUser);
        await ensureRealmSeeded(profile);
        setUser(profile);
        setAuthReady(true);
      } catch (err) {
        console.error('Error cargando perfil:', err);
        const raw = err instanceof Error ? err.message : '';
        if (raw.toLowerCase().includes('offline')) {
          setAuthError(
            'Tu navegador no pudo alcanzar Cloud Firestore (posible bloqueo de red, VPN o bloqueador de anuncios). Revisa tu conexión o pulsa "Probar mapa al instante (modo local)".'
          );
        } else {
          setAuthError('No se pudo cargar tu reino desde Firestore. Verifica conexión o permisos.');
        }
        setAuthReady(true);
      }
    });
    return unsub;
  }, []);

  // Suscripciones en vivo a ciudades y marchas (solo cuando auth está lista y hay usuario real)
  useEffect(() => {
    if (!authReady || !user || isLocalDemo) return;

    const unsubCities = subscribeCities((list) => {
      setCities(list);
    });
    const unsubMarches = subscribeActiveMarches((list) => {
      setMarches(list);
    });

    return () => {
      unsubCities();
      unsubMarches();
    };
  }, [authReady, user?.uid, isLocalDemo]);

  // Reloj local de 1s para actualizar proyección de recursos, marchas y cooldowns
  useEffect(() => {
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  // Cálculos derivados
  const bonuses = useMemo(() => computeUserTotalBonuses(user), [user]);
  const playerCities = useMemo(
    () => (user ? cities.filter((c) => c.ownerId === user.uid) : []),
    [cities, user]
  );

  const economyStats = useMemo(() => {
    if (!user) {
      return { goldDisplayed: 0, goldPerHour: 0, totalTroops: 0, troopsPerHour: 0 };
    }
    const goldMult = 1 + bonuses.gold / 100;
    const troopMult = 1 + bonuses.recruiter / 100;

    let goldPerHour = 0;
    let troopsPerHour = 0;
    let totalTroops = 0;

    for (const c of playerCities) {
      goldPerHour += Math.round(c.goldPerHour * goldMult);
      troopsPerHour += Math.round(c.troopsPerHour * troopMult);
      totalTroops += getProjectedCityTroops(c, nowMs, true, bonuses.recruiter);
    }

    const elapsedHours = Math.max(0, Math.min(24, (nowMs - user.lastEconomyTickMs) / 3_600_000));
    const goldDisplayed = user.gold + goldPerHour * elapsedHours;

    return { goldDisplayed, goldPerHour, totalTroops, troopsPerHour };
  }, [user, playerCities, bonuses, nowMs]);

  const kingdomPoints = useMemo(() => {
    if (!user) return 0;
    const totalLevels = playerCities.reduce((acc, c) => acc + c.level, 0);
    return Math.round(
      totalLevels * 180 + playerCities.length * 450 + economyStats.totalTroops * 0.4 + user.lordLevel * 120
    );
  }, [user, playerCities, economyStats.totalTroops]);

  const league = useMemo(() => getLeagueFromPoints(kingdomPoints), [kingdomPoints]);

  const recruiterCooldownMs = user
    ? getRecruiterCooldownRemainingMs(user.lastRecruiterClaimMs, nowMs)
    : 0;
  const recruiterRewardAmount = user
    ? calculateRecruiterReward(user, bonuses, playerCities.length)
    : 0;

  // Guardado periódico de oro (cada 30s) para ahorrar cuota de escrituras
  useEffect(() => {
    if (!user || isLocalDemo) return;
    if (nowMs - lastGoldSaveRef.current < 30_000) return;
    lastGoldSaveRef.current = nowMs;
    const rounded = Math.floor(economyStats.goldDisplayed);
    if (rounded > user.gold) {
      void persistEconomySnapshot(user.uid, rounded);
    }
  }, [nowMs, user, isLocalDemo, economyStats.goldDisplayed]);

  // Resolución automática de marchas cuando llegan a su destino
  useEffect(() => {
    if (!user) return;
    const arrived = marches.filter(
      (m) => m.status === 'marching' && m.arrivalAtMs <= nowMs && !resolvingIdsRef.current.has(m.id)
    );
    if (arrived.length === 0) return;

    arrived.forEach((march) => {
      resolvingIdsRef.current.add(march.id);
      const target = cities.find((c) => c.id === march.targetCityId);
      if (!target) {
        resolvingIdsRef.current.delete(march.id);
        return;
      }

      const projectedTarget = getProjectedCityTroops(
        target,
        nowMs,
        target.ownerId === user.uid,
        bonuses.recruiter
      );

      if (isLocalDemo) {
        // Resolución instantánea en modo local
        if (march.type === 'reinforce' || target.ownerId === march.ownerId) {
          setCities((prev) =>
            prev.map((c) =>
              c.id === target.id
                ? { ...c, troops: projectedTarget + march.troops, lastTickMs: nowMs }
                : c
            )
          );
          pushFloatingEvent(target.x, target.y, `+${formatCompactNumber(march.troops)} refuerzos`, '#5CC497');
          showToast(`Refuerzos llegaron a ${target.name}`, 'win');
          soundFx.playCoin();
        } else {
          const guardianBonus = target.ownerId === 'neutral' ? 0 : 12;
          const result = calculateCombat(
            march.troops,
            march.attackBonus,
            projectedTarget,
            target.defenseBonus,
            guardianBonus
          );
          if (result.attackerWins) {
            setCities((prev) =>
              prev.map((c) =>
                c.id === target.id
                  ? {
                      ...c,
                      ownerId: march.ownerId,
                      ownerName: march.ownerName,
                      ownerColor: march.ownerColor,
                      troops: result.survivingTroops,
                      lastTickMs: nowMs,
                    }
                  : c
              )
            );
            setUser((prev) => {
              if (!prev) return prev;
              let xp = prev.lordXp + 160 + target.level * 25;
              let lv = prev.lordLevel;
              let sp = prev.skillPoints;
              while (xp >= getXpForNextLevel(lv)) {
                xp -= getXpForNextLevel(lv);
                lv += 1;
                sp += 2;
              }
              return { ...prev, lordXp: xp, lordLevel: lv, skillPoints: sp };
            });
            pushFloatingEvent(target.x, target.y, '¡Conquistada!', '#E5B863');
            showToast(`Conquistaste ${target.name} (${formatCompactNumber(result.survivingTroops)} sobrevivientes)`, 'win');
            soundFx.playVictory();
          } else {
            setCities((prev) =>
              prev.map((c) =>
                c.id === target.id
                  ? { ...c, troops: result.survivingTroops, lastTickMs: nowMs }
                  : c
              )
            );
            pushFloatingEvent(target.x, target.y, 'Asedio repelido', '#E06C6C');
            showToast(`Tu ataque a ${target.name} fue repelido`, 'loss');
            soundFx.playDefeat();
          }
        }
        setMarches((prev) => prev.filter((m) => m.id !== march.id));
        resolvingIdsRef.current.delete(march.id);
        return;
      }

      void resolveArrivedMarch({
        march,
        targetGuardianBonusPct: 12,
        projectedTargetTroops: projectedTarget,
      })
        .then((res) => {
          if (res.outcome === 'victory_captured') {
            pushFloatingEvent(target.x, target.y, '¡Conquistada!', '#E5B863');
            showToast(`Conquistaste ${res.cityName} (${formatCompactNumber(res.survivors)} tropas)`, 'win');
            soundFx.playVictory();
            void syncSeasonEntry(user, cities);
          } else if (res.outcome === 'reinforced') {
            pushFloatingEvent(target.x, target.y, `+${formatCompactNumber(res.survivors)}`, '#5CC497');
            showToast(`Refuerzos llegaron a ${res.cityName}`, 'win');
            soundFx.playCoin();
          } else if (res.outcome === 'defeated') {
            pushFloatingEvent(target.x, target.y, 'Derrota', '#E06C6C');
            showToast(`Asedio repelido en ${res.cityName}`, 'loss');
            soundFx.playDefeat();
          }
        })
        .finally(() => {
          resolvingIdsRef.current.delete(march.id);
        });
    });
  }, [marches, nowMs, cities, user, bonuses.recruiter, isLocalDemo, pushFloatingEvent, showToast]);

  // Inicializar motor Canvas del mapa
  useEffect(() => {
    if (!user || !canvasRef.current) return;

    const engine = new WorldMapEngine(canvasRef.current, {
      onSelectCity: (city) => {
        soundFx.playClick();
        setSelectedCityId(city.id);
        setActiveModal('city');
      },
      onInitiateMarch: (source, target) => {
        soundFx.playClick();
        setSelectedCityId(source.id);
        setMarchDraft({ sourceId: source.id, targetId: target.id });
        setActiveModal('march');
      },
    });
    engineRef.current = engine;

    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, [user?.uid]);

  // Sincronizar estado hacia el motor Canvas sin recrearlo
  useEffect(() => {
    if (!engineRef.current || !user) return;
    engineRef.current.updateState({
      cities,
      marches,
      currentUserId: user.uid,
      recruiterBonusPct: bonuses.recruiter,
      selectedCityId,
      floatingEvents,
    });
  }, [cities, marches, user, bonuses.recruiter, selectedCityId, floatingEvents]);

  // Cargar clasificación al abrir Ligas
  useEffect(() => {
    if (activeModal !== 'leagues' || !user) return;
    if (isLocalDemo) {
      const me: SeasonEntry = {
        uid: user.uid,
        displayName: user.displayName,
        bannerColor: user.bannerColor,
        kingdomPoints,
        citiesCount: playerCities.length,
        totalTroops: economyStats.totalTroops,
        league,
      };
      const merged = [...INITIAL_RIVAL_LEADERBOARD, me].sort(
        (a, b) => b.kingdomPoints - a.kingdomPoints
      );
      setLeaderboard(merged);
      return;
    }

    void syncSeasonEntry(user, cities)
      .then(() => loadSeasonLeaderboard())
      .then(({ season: s, entries }) => {
        setSeason(s);
        setLeaderboard(entries);
      })
      .catch((err) => console.error('Error cargando ligas:', err));
  }, [activeModal, user, cities, isLocalDemo, kingdomPoints, playerCities.length, economyStats.totalTroops, league]);

  // Handlers de autenticación
  const handleGoogleLogin = async () => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'No se pudo iniciar sesión con Google.';
      setAuthError(message);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleAnonymousLogin = async () => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      await signInAnonymously(auth);
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/operation-not-allowed' || code === 'auth/admin-restricted-operation') {
        setAuthError(
          'El inicio anónimo está desactivado en Firebase Console (Authentication → Sign-in method → Anónimo). Actívalo o usa Google / modo local.'
        );
      } else {
        setAuthError('No se pudo conectar como invitado. Prueba con Google o modo local.');
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const handleEnterLocalDemo = () => {
    const demoUser = createLocalDemoUser();
    setIsLocalDemo(true);
    setUser(demoUser);
    setCities(buildSeedCities(demoUser.uid, demoUser.displayName, Date.now()));
    setMarches([]);
    setAuthReady(true);
    showToast('Modo local activo: conquista y prueba todas las mecánicas al instante.', 'gold');
  };

  const handleSignOut = async () => {
    soundFx.playClick();
    if (isLocalDemo) {
      setIsLocalDemo(false);
      setUser(null);
      setCities([]);
      setMarches([]);
      setActiveModal(null);
      return;
    }
    await signOut(auth);
    setActiveModal(null);
  };

  // Acciones de juego
  const handleUpgradeCity = async (city: CityNode, delta: 1 | 10 | 20) => {
    if (!user) return;
    const cost = getUpgradeCost(city.level, delta);
    if (economyStats.goldDisplayed < cost) {
      showToast('Oro insuficiente para subir de nivel.', 'loss');
      return;
    }
    setBusy(true);
    try {
      if (isLocalDemo) {
        const newLevel = city.level + delta;
        const stats = getCityStats(newLevel, city.isCapital);
        const now = Date.now();
        setCities((prev) =>
          prev.map((c) =>
            c.id === city.id
              ? {
                  ...c,
                  level: newLevel,
                  goldPerHour: stats.goldPerHour,
                  troopsPerHour: stats.troopsPerHour,
                  defenseBonus: stats.defenseBonus,
                }
              : c
          )
        );
        setUser((prev) => {
          if (!prev) return prev;
          let xp = prev.lordXp + delta * 35;
          let lv = prev.lordLevel;
          let sp = prev.skillPoints;
          while (xp >= getXpForNextLevel(lv)) {
            xp -= getXpForNextLevel(lv);
            lv += 1;
            sp += 2;
          }
          return {
            ...prev,
            gold: Math.max(0, Math.floor(economyStats.goldDisplayed - cost)),
            lastEconomyTickMs: now,
            lordXp: xp,
            lordLevel: lv,
            skillPoints: sp,
          };
        });
        soundFx.playCoin();
        pushFloatingEvent(city.x, city.y, `+${delta} Lv`, '#E5B863');
        showToast(`${city.name} alcanzó el nivel ${newLevel}.`, 'gold');
      } else {
        const res = await upgradeCityLevel(user.uid, city.id, delta, economyStats.goldDisplayed);
        setUser((prev) =>
          prev
            ? {
                ...prev,
                gold: res.newGold,
                lastEconomyTickMs: Date.now(),
                lordLevel: res.newLordLevel,
                lordXp: res.newLordXp,
                skillPoints: prev.skillPoints + res.gainedSkillPoints,
              }
            : prev
        );
        soundFx.playCoin();
        pushFloatingEvent(city.x, city.y, `+${delta} Lv`, '#E5B863');
        showToast(
          res.gainedSkillPoints > 0
            ? `${city.name} subió a Lv.${res.newLevel} (+${res.gainedSkillPoints} pts de habilidad)`
            : `${city.name} subió a nivel ${res.newLevel}.`,
          'gold'
        );
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo mejorar la ciudad.', 'loss');
    } finally {
      setBusy(false);
    }
  };

  const handleDispatchMarch = async (
    sourceCity: CityNode,
    targetCity: CityNode,
    troopsToSend: number,
    marchSeconds: number,
    type: 'attack' | 'reinforce'
  ) => {
    if (!user) return;
    setBusy(true);
    const projectedSource = getProjectedCityTroops(sourceCity, Date.now(), true, bonuses.recruiter);

    try {
      if (isLocalDemo) {
        const now = Date.now();
        const march: MarchEntity = {
          id: `march_${now}_${Math.random().toString(36).slice(2, 6)}`,
          realmId: REALM_ID,
          ownerId: user.uid,
          ownerName: user.displayName,
          ownerColor: user.bannerColor,
          sourceCityId: sourceCity.id,
          targetCityId: targetCity.id,
          troops: troopsToSend,
          attackBonus: bonuses.attack,
          startAtMs: now,
          arrivalAtMs: now + marchSeconds * 1000,
          type,
          status: 'marching',
          outcome: '',
        };
        setCities((prev) =>
          prev.map((c) =>
            c.id === sourceCity.id
              ? { ...c, troops: Math.max(0, projectedSource - troopsToSend), lastTickMs: now }
              : c
          )
        );
        setMarches((prev) => [...prev, march]);
      } else {
        await dispatchMarch({
          user,
          sourceCityId: sourceCity.id,
          targetCityId: targetCity.id,
          troopsToSend,
          projectedSourceTroops: projectedSource,
          attackBonusPct: bonuses.attack,
          marchSeconds,
          type,
        });
      }
      soundFx.playMarch();
      setActiveModal(null);
      setMarchDraft(null);
      showToast(
        `${type === 'attack' ? 'Ataque' : 'Refuerzo'} en marcha hacia ${targetCity.name} (${formatDuration(marchSeconds)})`,
        'gold'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error enviando tropas.', 'loss');
    } finally {
      setBusy(false);
    }
  };

  const handleAllocateSkill = async (key: StatKey) => {
    if (!user || user.skillPoints <= 0) return;
    const nextSkills = { ...user.skills, [key]: (user.skills[key] || 0) + 1 };
    const nextPoints = user.skillPoints - 1;
    setBusy(true);
    try {
      if (!isLocalDemo) {
        await saveUserSkills(user.uid, nextSkills, nextPoints);
      }
      setUser({ ...user, skills: nextSkills, skillPoints: nextPoints });
      soundFx.playClick();
    } finally {
      setBusy(false);
    }
  };

  const handleResetSkills = async () => {
    if (!user) return;
    const total = Object.values(user.skills).reduce((a, b) => a + b, 0);
    const resetSkills = { attack: 0, defense: 0, recruiter: 0, gold: 0, speed: 0 };
    const nextPoints = user.skillPoints + total;
    setBusy(true);
    try {
      if (!isLocalDemo) {
        await saveUserSkills(user.uid, resetSkills, nextPoints);
      }
      setUser({ ...user, skills: resetSkills, skillPoints: nextPoints });
      soundFx.playCoin();
      showToast(`Habilidades reiniciadas (+${total} puntos devueltos).`, 'gold');
    } finally {
      setBusy(false);
    }
  };

  const handleEquipItem = async (item: EquipmentItem) => {
    if (!user) return;
    const nextEquipped = { ...user.equipped, [item.slot]: item.id };
    setBusy(true);
    try {
      if (!isLocalDemo) {
        await saveUserEquipment(user.uid, nextEquipped, user.inventory);
      }
      setUser({ ...user, equipped: nextEquipped });
      soundFx.playClick();
      showToast(`Equipado: ${item.name}`, 'gold');
    } finally {
      setBusy(false);
    }
  };

  const handleSocketGem = async (itemId: string, gemId: string | null) => {
    if (!user) return;
    const nextInv = user.inventory.map((it) =>
      it.id === itemId ? { ...it, socketedGemId: gemId } : it
    );
    setBusy(true);
    try {
      if (!isLocalDemo) {
        await saveUserEquipment(user.uid, user.equipped, nextInv);
      }
      setUser({ ...user, inventory: nextInv });
      soundFx.playCoin();
    } finally {
      setBusy(false);
    }
  };

  const handleClaimRecruiter = async () => {
    if (!user || recruiterCooldownMs > 0 || playerCities.length === 0) return;
    const capital = playerCities.find((c) => c.isCapital) || playerCities[0];
    const now = Date.now();
    const projectedCap = getProjectedCityTroops(capital, now, true, bonuses.recruiter);

    setBusy(true);
    try {
      if (isLocalDemo) {
        setCities((prev) =>
          prev.map((c) =>
            c.id === capital.id
              ? { ...c, troops: projectedCap + recruiterRewardAmount, lastTickMs: now }
              : c
          )
        );
        setUser((prev) => (prev ? { ...prev, lastRecruiterClaimMs: now } : prev));
      } else {
        await claimRecruiterBonus(user.uid, capital.id, recruiterRewardAmount, projectedCap);
        setUser((prev) => (prev ? { ...prev, lastRecruiterClaimMs: now } : prev));
      }
      soundFx.playVictory();
      pushFloatingEvent(capital.x, capital.y, `+${formatCompactNumber(recruiterRewardAmount)} tropas`, '#5CC497');
      showToast(
        `Bonificación de Reclutador: +${formatCompactNumber(recruiterRewardAmount)} tropas en ${capital.name}.`,
        'win'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleResetMap = async () => {
    if (!user) return;
    setBusy(true);
    try {
      if (isLocalDemo) {
        setCities(buildSeedCities(user.uid, user.displayName, Date.now()));
        setMarches([]);
      } else {
        await resetRealmForPlayer(user);
      }
      soundFx.playCoin();
      setActiveModal(null);
      engineRef.current?.fitWorld();
      showToast('Mapa reiniciado con las 19 ciudades originales.', 'gold');
    } finally {
      setBusy(false);
    }
  };

  // Pantalla de carga inicial
  if (!authReady) {
    return (
      <div className="min-h-screen w-full bg-[#0B1018] flex items-center justify-center text-[#9AA8BD] text-sm">
        Preparando el continente...
      </div>
    );
  }

  // Pantalla de inicio de sesión
  if (!user) {
    return (
      <AuthScreen
        onGoogleLogin={handleGoogleLogin}
        onAnonymousLogin={handleAnonymousLogin}
        onEnterLocalDemo={handleEnterLocalDemo}
        authError={authError}
        loading={authLoading}
      />
    );
  }

  const selectedCity = selectedCityId ? cities.find((c) => c.id === selectedCityId) || null : null;
  const marchSource = marchDraft
    ? cities.find((c) => c.id === marchDraft.sourceId) || null
    : null;
  const marchTarget = marchDraft
    ? cities.find((c) => c.id === marchDraft.targetId) || null
    : null;

  const activePlayerMarches = marches.filter((m) => m.status === 'marching');

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#0B1018] select-none">
      {/* Canvas interactivo del mapa */}
      <canvas ref={canvasRef} className="block w-full h-full touch-none" />

      {/* Barra superior y recursos */}
      <TopBar
        user={user}
        activeModal={activeModal}
        onSelectNav={(m) => {
          soundFx.playClick();
          setActiveModal(m);
        }}
        goldDisplayed={economyStats.goldDisplayed}
        goldPerHour={economyStats.goldPerHour}
        totalTroops={economyStats.totalTroops}
        troopsPerHour={economyStats.troopsPerHour}
        citiesCount={playerCities.length}
        activeMarchesCount={activePlayerMarches.length}
        league={league}
        recruiterCooldownMs={recruiterCooldownMs}
        recruiterRewardAmount={recruiterRewardAmount}
        onClaimRecruiter={() => void handleClaimRecruiter()}
        muted={muted}
        onToggleMute={() => {
          soundFx.muted = !muted;
          setMuted(!muted);
        }}
        onSignOut={() => void handleSignOut()}
        isLocalDemo={isLocalDemo}
      />

      {/* Controles flotantes del mapa (esquina inferior izquierda) */}
      <div className="fixed bottom-4 left-4 z-20 flex flex-col gap-2">
        <div className="flex items-center gap-1 p-1 rounded-xl bg-[#0F1622]/90 backdrop-blur-md border border-[#233044] shadow-lg">
          <button
            type="button"
            onClick={() => engineRef.current?.zoomBy(1.22)}
            aria-label="Acercar mapa"
            className="w-9 h-9 rounded-lg flex items-center justify-center text-[#C4D0E0] hover:bg-[#1E2A3D] cursor-pointer"
          >
            <Plus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => engineRef.current?.zoomBy(0.82)}
            aria-label="Alejar mapa"
            className="w-9 h-9 rounded-lg flex items-center justify-center text-[#C4D0E0] hover:bg-[#1E2A3D] cursor-pointer"
          >
            <Minus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => engineRef.current?.recenterOnCapital()}
            aria-label="Centrar en capital"
            className="w-9 h-9 rounded-lg flex items-center justify-center text-[#E5B863] hover:bg-[#1E2A3D] cursor-pointer"
          >
            <Crosshair className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => engineRef.current?.fitWorld()}
            aria-label="Ver continente completo"
            className="w-9 h-9 rounded-lg flex items-center justify-center text-[#C4D0E0] hover:bg-[#1E2A3D] cursor-pointer"
          >
            <Maximize2 className="w-4 h-4" />
          </button>
        </div>

        <p className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0F1622]/85 border border-[#202B3D] text-[11px] text-[#9AA8BD]">
          <Swords className="w-3 h-3 text-[#D4A14B]" />
          Arrastra desde una ciudad propia hacia otra para atacar o reforzar
        </p>
      </div>

      {/* Notificación toast discreta */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-xl border text-xs font-semibold shadow-xl animate-modal-in ${
            toast.tone === 'win'
              ? 'bg-[#12271F] border-[#2E9E6F] text-[#9BF0CA]'
              : toast.tone === 'loss'
              ? 'bg-[#2A1417] border-[#C84343] text-[#F4B4B4]'
              : 'bg-[#181B24] border-[#D4A14B]/70 text-[#F4D392]'
          }`}
        >
          {toast.text}
        </div>
      )}

      {/* Modales */}
      {activeModal === 'city' && selectedCity && (
        <CityModal
          city={selectedCity}
          projectedTroops={getProjectedCityTroops(
            selectedCity,
            nowMs,
            selectedCity.ownerId === user.uid,
            bonuses.recruiter
          )}
          isPlayerOwned={selectedCity.ownerId === user.uid}
          goldAvailable={economyStats.goldDisplayed}
          bonuses={bonuses}
          onUpgrade={(delta) => handleUpgradeCity(selectedCity, delta)}
          onStartMarch={(src) => {
            const target = cities.find((c) => c.ownerId !== user.uid) || cities.find((c) => c.id !== src.id);
            if (!target) return;
            setMarchDraft({ sourceId: src.id, targetId: target.id });
            setActiveModal('march');
          }}
          onAttackThisCity={(target) => {
            const bestSource = playerCities
              .slice()
              .sort((a, b) => b.troops - a.troops)[0];
            if (!bestSource) return;
            setMarchDraft({ sourceId: bestSource.id, targetId: target.id });
            setActiveModal('march');
          }}
          hasPlayerCity={playerCities.length > 0}
          onClose={() => setActiveModal(null)}
          busy={busy}
        />
      )}

      {activeModal === 'march' && marchSource && marchTarget && (
        <MarchModal
          sourceCity={marchSource}
          targetCity={marchTarget}
          allPlayerCities={playerCities}
          onChangeSource={(c) => setMarchDraft({ sourceId: c.id, targetId: marchTarget.id })}
          availableSourceTroops={getProjectedCityTroops(
            marchSource,
            nowMs,
            true,
            bonuses.recruiter
          )}
          projectedTargetTroops={getProjectedCityTroops(
            marchTarget,
            nowMs,
            marchTarget.ownerId === user.uid,
            bonuses.recruiter
          )}
          bonuses={bonuses}
          currentUserId={user.uid}
          onDispatch={(troops, seconds, type) =>
            handleDispatchMarch(marchSource, marchTarget, troops, seconds, type)
          }
          onClose={() => setActiveModal(null)}
          busy={busy}
        />
      )}

      {activeModal === 'skills' && (
        <SkillsModal
          skills={user.skills}
          skillPoints={user.skillPoints}
          lordLevel={user.lordLevel}
          onAllocate={handleAllocateSkill}
          onReset={handleResetSkills}
          onClose={() => setActiveModal(null)}
          busy={busy}
        />
      )}

      {activeModal === 'inventory' && (
        <InventoryModal
          equipped={user.equipped}
          inventory={user.inventory}
          gems={user.gems}
          displayName={user.displayName}
          lordLevel={user.lordLevel}
          onEquipItem={handleEquipItem}
          onSocketGem={handleSocketGem}
          onClose={() => setActiveModal(null)}
          busy={busy}
        />
      )}

      {activeModal === 'stats' && (
        <KingdomStatsModal
          user={user}
          bonuses={bonuses}
          citiesCount={playerCities.length}
          goldDisplayed={economyStats.goldDisplayed}
          totalTroops={economyStats.totalTroops}
          goldPerHour={economyStats.goldPerHour}
          troopsPerHour={economyStats.troopsPerHour}
          league={league}
          recruiterCooldownMs={recruiterCooldownMs}
          recruiterRewardAmount={recruiterRewardAmount}
          onClaimRecruiter={() => void handleClaimRecruiter()}
          onClose={() => setActiveModal(null)}
        />
      )}

      {activeModal === 'leagues' && (
        <LeaguesModal
          season={season}
          entries={leaderboard}
          currentUserId={user.uid}
          onResetMap={handleResetMap}
          onClose={() => setActiveModal(null)}
          busy={busy}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ImperioEternoApp />
    </ErrorBoundary>
  );
}
