import { useState, useMemo } from 'react';
import { X, Swords, Shield, Clock, ArrowRight } from 'lucide-react';
import type { CityNode, ComputedBonuses } from '../types/game';
import {
  calculateCombat,
  computeDistance,
  computeMarchTimeSeconds,
  formatCompactNumber,
  formatDuration,
} from '../utils/mathFormatter';

interface MarchModalProps {
  sourceCity: CityNode;
  targetCity: CityNode;
  allPlayerCities: CityNode[];
  onChangeSource: (city: CityNode) => void;
  availableSourceTroops: number;
  projectedTargetTroops: number;
  bonuses: ComputedBonuses;
  currentUserId: string;
  onDispatch: (troopsToSend: number, marchSeconds: number, type: 'attack' | 'reinforce') => Promise<void>;
  onClose: () => void;
  busy: boolean;
}

export function MarchModal({
  sourceCity,
  targetCity,
  allPlayerCities,
  onChangeSource,
  availableSourceTroops,
  projectedTargetTroops,
  bonuses,
  currentUserId,
  onDispatch,
  onClose,
  busy,
}: MarchModalProps) {
  const [percent, setPercent] = useState(60);

  const isReinforce = targetCity.ownerId === currentUserId;
  const maxTroops = Math.max(1, Math.floor(availableSourceTroops));
  const troopsToSend = Math.max(1, Math.min(maxTroops, Math.round((maxTroops * percent) / 100)));

  const distance = useMemo(() => computeDistance(sourceCity, targetCity), [sourceCity, targetCity]);
  const marchSeconds = useMemo(
    () => computeMarchTimeSeconds(distance, bonuses.speed),
    [distance, bonuses.speed]
  );

  const guardianBonus = targetCity.ownerId === 'neutral' ? 0 : 12;
  const combat = useMemo(
    () =>
      calculateCombat(
        troopsToSend,
        bonuses.attack,
        projectedTargetTroops,
        targetCity.defenseBonus,
        guardianBonus
      ),
    [troopsToSend, bonuses.attack, projectedTargetTroops, targetCity.defenseBonus, guardianBonus]
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#06090F]/75 backdrop-blur-[2px] p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-[#121925] border border-[#2B384C] rounded-2xl shadow-2xl overflow-hidden animate-modal-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-5 border-b border-[#212D40] flex items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-[#F3F5F9]">
              {isReinforce ? 'Reforzar ciudad' : 'Lanzar ataque'}
            </h2>
            <p className="text-xs text-[#9AA8BD] mt-0.5 flex items-center gap-1.5">
              <span>{sourceCity.name}</span>
              <ArrowRight className="w-3 h-3 text-[#D4A14B]" />
              <span className="text-[#E6EBF2] font-medium">{targetCity.name}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar selector de marcha"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[#8E9EB5] hover:text-[#F3F5F9] hover:bg-[#1E293B] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {/* Selector de ciudad de origen si hay varias */}
          {allPlayerCities.length > 1 && (
            <label className="block space-y-1.5">
              <span className="text-xs text-[#9AA8BD]">Ciudad de origen</span>
              <select
                value={sourceCity.id}
                onChange={(e) => {
                  const found = allPlayerCities.find((c) => c.id === e.target.value);
                  if (found) onChangeSource(found);
                }}
                className="w-full px-3 py-2 rounded-lg bg-[#0D131D] border border-[#2A374C] text-sm text-[#E6EBF2] focus:outline-none focus:border-[#D4A14B]"
              >
                {allPlayerCities.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} (Nv.{c.level})
                  </option>
                ))}
              </select>
            </label>
          )}

          {/* Selector de porcentaje / tropas */}
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#9AA8BD]">Tropas a enviar</span>
              <span className="font-mono font-semibold text-[#F4F6FA] tabular-nums">
                {formatCompactNumber(troopsToSend)} / {formatCompactNumber(maxTroops)} ({percent}%)
              </span>
            </div>

            <input
              type="range"
              min={5}
              max={100}
              step={5}
              value={percent}
              onChange={(e) => setPercent(Number(e.target.value))}
              className="w-full cursor-pointer"
            />

            <div className="grid grid-cols-4 gap-2">
              {[25, 50, 75, 100].map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setPercent(val)}
                  className={`py-1.5 rounded-lg text-xs font-mono font-semibold border transition-colors cursor-pointer ${
                    percent === val
                      ? 'bg-[#D4A14B] text-[#0B1018] border-[#D4A14B]'
                      : 'bg-[#0D131D] text-[#B4C0D2] border-[#263348] hover:border-[#3A4D6A]'
                  }`}
                >
                  {val}%
                </button>
              ))}
            </div>
          </div>

          {/* Tiempo de marcha */}
          <div className="p-3 rounded-xl bg-[#0D131D] border border-[#202B3D] flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1.5 text-[#9AA8BD]">
              <Clock className="w-4 h-4 text-[#E5B863]" />
              Tiempo estimado de marcha
            </span>
            <span className="font-mono text-sm font-semibold text-[#F4D392] tabular-nums">
              {formatDuration(marchSeconds)}
            </span>
          </div>

          {/* Previsión de combate */}
          {!isReinforce && (
            <div className="p-4 rounded-xl bg-[#0D131D] border border-[#253247] space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 text-[#E06C6C] font-semibold">
                  <Swords className="w-3.5 h-3.5" />
                  Ataque (+{bonuses.attack}%)
                </span>
                <span className="inline-flex items-center gap-1.5 text-[#7CA7E8] font-semibold">
                  Defensa (+{targetCity.defenseBonus + guardianBonus}%)
                  <Shield className="w-3.5 h-3.5" />
                </span>
              </div>

              <div className="flex items-center justify-between font-mono text-base font-bold tabular-nums">
                <span className="text-[#F4F6FA]">{formatCompactNumber(combat.effectiveAttack)}</span>
                <span className="text-xs font-sans font-normal text-[#7E8EA5]">vs</span>
                <span className="text-[#F4F6FA]">{formatCompactNumber(combat.effectiveDefense)}</span>
              </div>

              <div className="h-2 w-full rounded-full bg-[#1C2636] overflow-hidden flex">
                <div
                  className="bg-[#2E9E6F] transition-all duration-150"
                  style={{
                    width: `${Math.min(
                      100,
                      Math.max(
                        8,
                        (combat.effectiveAttack /
                          Math.max(1, combat.effectiveAttack + combat.effectiveDefense)) *
                          100
                      )
                    )}%`,
                  }}
                />
                <div className="flex-1 bg-[#C84343]" />
              </div>

              <div className="flex items-center justify-between text-xs">
                <span
                  className={
                    combat.attackerWins ? 'text-[#5CC497] font-semibold' : 'text-[#E06C6C] font-semibold'
                  }
                >
                  {combat.attackerWins ? 'Victoria estimada' : 'Derrota estimada'}
                </span>
                <span className="text-[#9AA8BD] font-mono tabular-nums">
                  Sobreviven ~{formatCompactNumber(combat.survivingTroops)}
                </span>
              </div>
            </div>
          )}

          <button
            type="button"
            disabled={busy || availableSourceTroops < 1}
            onClick={() =>
              void onDispatch(troopsToSend, marchSeconds, isReinforce ? 'reinforce' : 'attack')
            }
            className={`w-full py-3 rounded-lg font-semibold text-sm transition-colors cursor-pointer disabled:opacity-50 ${
              isReinforce
                ? 'bg-[#2E9E6F] hover:bg-[#35B27E] text-[#06130E]'
                : 'bg-[#C84343] hover:bg-[#D95050] text-[#FFFFFF]'
            }`}
          >
            {busy
              ? 'Enviando...'
              : isReinforce
              ? `Enviar ${formatCompactNumber(troopsToSend)} refuerzos`
              : `Atacar con ${formatCompactNumber(troopsToSend)} tropas`}
          </button>
        </div>
      </div>
    </div>
  );
}
