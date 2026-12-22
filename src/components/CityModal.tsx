import { useState } from 'react';
import { X, Shield, Coins, Users, Swords, Crown, ArrowUpCircle } from 'lucide-react';
import type { CityNode, ComputedBonuses } from '../types/game';
import { formatCompactNumber, getCityStats, getUpgradeCost } from '../utils/mathFormatter';

interface CityModalProps {
  city: CityNode;
  projectedTroops: number;
  isPlayerOwned: boolean;
  goldAvailable: number;
  bonuses: ComputedBonuses;
  onUpgrade: (delta: 1 | 10 | 20) => Promise<void>;
  onStartMarch: (sourceCity: CityNode) => void;
  onAttackThisCity: (targetCity: CityNode) => void;
  hasPlayerCity: boolean;
  onClose: () => void;
  busy: boolean;
}

const KEEP_ICON_URL = '/src/assets/images/city_keep_emblem_1797911514815.jpg';

export function CityModal({
  city,
  projectedTroops,
  isPlayerOwned,
  goldAvailable,
  bonuses,
  onUpgrade,
  onStartMarch,
  onAttackThisCity,
  hasPlayerCity,
  onClose,
  busy,
}: CityModalProps) {
  const [imgFailed, setImgFailed] = useState(false);

  const effectiveGoldPerHour = Math.round(
    city.goldPerHour * (isPlayerOwned ? 1 + bonuses.gold / 100 : 1)
  );
  const effectiveTroopsPerHour = Math.round(
    city.troopsPerHour * (isPlayerOwned ? 1 + bonuses.recruiter / 100 : 1)
  );

  const upgradeOptions: Array<{ delta: 1 | 10 | 20; label: string }> = [
    { delta: 1, label: '+1 Lv' },
    { delta: 10, label: '+10 Lv' },
    { delta: 20, label: '+20 Lv' },
  ];

  const nextLvStats = getCityStats(city.level + 1, city.isCapital);

  return (
    <div
      className="fixed inset-0 z-40 flex items-end sm:items-center justify-center bg-[#06090F]/72 backdrop-blur-[2px] p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-[#121925] border border-[#2B384C] rounded-2xl shadow-2xl overflow-hidden animate-modal-in"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabecera */}
        <div className="p-5 border-b border-[#212D40] flex items-start justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-14 h-14 rounded-xl overflow-hidden bg-[#1A2434] border border-[#2D3B51] shrink-0 flex items-center justify-center">
              {!imgFailed ? (
                <img
                  src={KEEP_ICON_URL}
                  alt={`Ciudadela ${city.name}`}
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <Shield className="w-7 h-7 text-[#D4A14B]" />
              )}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                {city.isCapital && <Crown className="w-4 h-4 text-[#E5B863] shrink-0" />}
                <h2 className="font-display text-lg font-bold text-[#F3F5F9] truncate">
                  {city.name}
                </h2>
              </div>
              <div className="mt-1 flex items-center gap-2 text-xs text-[#9AA8BD]">
                <span style={{ color: city.ownerColor }} className="font-semibold">
                  {isPlayerOwned ? 'Tu reino' : city.ownerName}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums text-[#E5B863]">Nivel {city.level}</span>
                {city.isCapital && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>Capital</span>
                  </>
                )}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar panel de ciudad"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[#8E9EB5] hover:text-[#F3F5F9] hover:bg-[#1E293B] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Estadísticas clave */}
        <div className="p-5 space-y-5">
          <div className="grid grid-cols-2 gap-3">
            <div className="p-3 rounded-xl bg-[#0D131D] border border-[#202B3D]">
              <div className="flex items-center gap-1.5 text-xs text-[#8E9EB5]">
                <Users className="w-3.5 h-3.5 text-[#5CC497]" />
                <span>Guarnición</span>
              </div>
              <p className="mt-1 font-mono text-lg font-semibold text-[#F3F5F9] tabular-nums">
                {formatCompactNumber(projectedTroops)}
              </p>
              <p className="text-[11px] font-mono text-[#7C8CA3] tabular-nums">
                +{formatCompactNumber(effectiveTroopsPerHour)}/h
              </p>
            </div>

            <div className="p-3 rounded-xl bg-[#0D131D] border border-[#202B3D]">
              <div className="flex items-center gap-1.5 text-xs text-[#8E9EB5]">
                <Shield className="w-3.5 h-3.5 text-[#7CA7E8]" />
                <span>Muros defensivos</span>
              </div>
              <p className="mt-1 font-mono text-lg font-semibold text-[#F3F5F9] tabular-nums">
                +{city.defenseBonus}%
              </p>
              <p className="text-[11px] font-mono text-[#7C8CA3] tabular-nums">
                Próximo: +{nextLvStats.defenseBonus}%
              </p>
            </div>

            <div className="col-span-2 p-3 rounded-xl bg-[#0D131D] border border-[#202B3D] flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs text-[#9AA8BD]">
                <Coins className="w-4 h-4 text-[#E5B863]" />
                <span>Producción de oro</span>
              </div>
              <div className="font-mono text-sm font-semibold text-[#F4D392] tabular-nums">
                +{formatCompactNumber(effectiveGoldPerHour)}/h
              </div>
            </div>
          </div>

          {/* Controles de mejora para ciudades propias */}
          {isPlayerOwned ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs text-[#9AA8BD]">
                <span className="inline-flex items-center gap-1.5 font-medium text-[#D6DEEA]">
                  <ArrowUpCircle className="w-3.5 h-3.5 text-[#E5B863]" />
                  Subir nivel de ciudad
                </span>
                <span className="font-mono tabular-nums text-[#E5B863]">
                  Oro: {formatCompactNumber(goldAvailable)}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                {upgradeOptions.map(({ delta, label }) => {
                  const cost = getUpgradeCost(city.level, delta);
                  const canAfford = goldAvailable >= cost;
                  return (
                    <button
                      key={delta}
                      type="button"
                      disabled={!canAfford || busy}
                      onClick={() => void onUpgrade(delta)}
                      className={`py-2.5 px-2 rounded-lg border text-center transition-colors ${
                        canAfford && !busy
                          ? 'bg-[#1D283A] hover:bg-[#27364E] border-[#D4A14B]/45 text-[#F4F6FA] cursor-pointer'
                          : 'bg-[#0F1520] border-[#202B3D] text-[#66768C] cursor-not-allowed'
                      }`}
                    >
                      <div className="text-xs font-bold">{label}</div>
                      <div className="mt-0.5 text-[11px] font-mono tabular-nums text-[#E5B863]">
                        {formatCompactNumber(cost)}
                      </div>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                disabled={projectedTroops < 2}
                onClick={() => onStartMarch(city)}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#2E9E6F] hover:bg-[#35B27E] disabled:opacity-50 text-[#06130E] font-semibold text-sm transition-colors cursor-pointer"
              >
                <Swords className="w-4 h-4" />
                Enviar tropas desde aquí
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-xs text-[#9AA8BD] leading-relaxed">
                Arrastra desde cualquiera de tus ciudades hacia <strong className="text-[#E6EBF2]">{city.name}</strong> o pulsa abajo para preparar el asedio.
              </p>
              <button
                type="button"
                disabled={!hasPlayerCity}
                onClick={() => onAttackThisCity(city)}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#C84343] hover:bg-[#D95050] disabled:opacity-50 text-[#FFFFFF] font-semibold text-sm transition-colors cursor-pointer"
              >
                <Swords className="w-4 h-4" />
                Planificar ataque
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
