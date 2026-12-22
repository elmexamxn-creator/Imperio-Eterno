import { X, Gift } from 'lucide-react';
import type { ComputedBonuses, LeagueTier, UserProfile } from '../types/game';
import { formatCompactNumber, formatDuration, getXpForNextLevel } from '../utils/mathFormatter';

interface KingdomStatsModalProps {
  user: UserProfile;
  bonuses: ComputedBonuses;
  citiesCount: number;
  goldDisplayed: number;
  totalTroops: number;
  goldPerHour: number;
  troopsPerHour: number;
  league: LeagueTier;
  recruiterCooldownMs: number;
  recruiterRewardAmount: number;
  onClaimRecruiter: () => void;
  onClose: () => void;
}

const RADAR_STATS: Array<{ key: keyof ComputedBonuses; label: string }> = [
  { key: 'attack', label: 'Ataque' },
  { key: 'defense', label: 'Defensa' },
  { key: 'gold', label: 'Oro' },
  { key: 'speed', label: 'Velocidad' },
  { key: 'recruiter', label: 'Reclutamiento' },
];

export function KingdomStatsModal({
  user,
  bonuses,
  citiesCount,
  goldDisplayed,
  totalTroops,
  goldPerHour,
  troopsPerHour,
  league,
  recruiterCooldownMs,
  recruiterRewardAmount,
  onClaimRecruiter,
  onClose,
}: KingdomStatsModalProps) {
  const maxStat = Math.max(80, ...Object.values(bonuses));
  const cx = 150;
  const cy = 148;
  const radius = 92;

  const getPoint = (index: number, valueRatio: number): string => {
    const angle = -Math.PI / 2 + (index * 2 * Math.PI) / 5;
    const x = cx + Math.cos(angle) * radius * valueRatio;
    const y = cy + Math.sin(angle) * radius * valueRatio;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  };

  const dataPolygon = RADAR_STATS.map((s, i) =>
    getPoint(i, Math.max(0.12, Math.min(1, bonuses[s.key] / maxStat)))
  ).join(' ');

  const xpNeeded = getXpForNextLevel(user.lordLevel);
  const xpPct = Math.min(100, (user.lordXp / xpNeeded) * 100);
  const canClaim = recruiterCooldownMs <= 0 && citiesCount > 0;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#06090F]/76 backdrop-blur-[2px] p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl bg-[#121925] border border-[#2B384C] rounded-2xl shadow-2xl overflow-hidden animate-modal-in max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-5 border-b border-[#212D40] flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-bold text-[#F3F5F9]">Estadísticas del Reino</h2>
            <p className="text-xs text-[#9AA8BD] mt-0.5">
              {user.displayName} · Liga {league} · Señor Nivel {user.lordLevel}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar estadísticas"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[#8E9EB5] hover:text-[#F3F5F9] hover:bg-[#1E293B] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
          {/* Radar pentagonal de 5 estadísticas clave */}
          <div className="p-4 rounded-xl bg-[#0D131D] border border-[#202B3D] flex flex-col items-center">
            <svg viewBox="0 0 300 285" className="w-full max-w-[290px] h-auto" role="img" aria-label="Gráfico de radar de las 5 estadísticas clave">
              {[0.25, 0.5, 0.75, 1].map((scale) => (
                <polygon
                  key={scale}
                  points={RADAR_STATS.map((_, i) => getPoint(i, scale)).join(' ')}
                  fill="none"
                  stroke="#27354A"
                  strokeWidth="1"
                />
              ))}
              {RADAR_STATS.map((_, i) => {
                const outer = getPoint(i, 1).split(',');
                return (
                  <line
                    key={i}
                    x1={cx}
                    y1={cy}
                    x2={outer[0]}
                    y2={outer[1]}
                    stroke="#27354A"
                    strokeWidth="1"
                  />
                );
              })}

              <polygon
                points={dataPolygon}
                fill="rgba(212, 161, 75, 0.28)"
                stroke="#E5B863"
                strokeWidth="2.2"
              />

              {RADAR_STATS.map((s, i) => {
                const angle = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
                const lx = cx + Math.cos(angle) * (radius + 28);
                const ly = cy + Math.sin(angle) * (radius + 22);
                const pt = getPoint(i, Math.max(0.12, Math.min(1, bonuses[s.key] / maxStat))).split(',');
                return (
                  <g key={s.key}>
                    <circle cx={pt[0]} cy={pt[1]} r="4" fill="#F4D392" />
                    <text
                      x={lx}
                      y={ly - 4}
                      textAnchor="middle"
                      fill="#C8D3E3"
                      fontSize="11"
                      fontWeight="600"
                    >
                      {s.label}
                    </text>
                    <text
                      x={lx}
                      y={ly + 10}
                      textAnchor="middle"
                      fill="#E5B863"
                      fontSize="10.5"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      +{bonuses[s.key]}%
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Métricas globales y progreso del Señor */}
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3.5 rounded-xl bg-[#0D131D] border border-[#202B3D]">
                <p className="text-xs text-[#8E9EB5]">Ciudades</p>
                <p className="mt-1 font-mono text-xl font-bold text-[#F3F5F9] tabular-nums">
                  {citiesCount}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-[#0D131D] border border-[#202B3D]">
                <p className="text-xs text-[#8E9EB5]">Tropas totales</p>
                <p className="mt-1 font-mono text-xl font-bold text-[#5CC497] tabular-nums">
                  {formatCompactNumber(totalTroops)}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-[#0D131D] border border-[#202B3D]">
                <p className="text-xs text-[#8E9EB5]">Oro acumulado</p>
                <p className="mt-1 font-mono text-xl font-bold text-[#E5B863] tabular-nums">
                  {formatCompactNumber(goldDisplayed)}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-[#0D131D] border border-[#202B3D]">
                <p className="text-xs text-[#8E9EB5]">Producción / hora</p>
                <p className="mt-1 font-mono text-sm font-semibold text-[#F3F5F9] tabular-nums">
                  +{formatCompactNumber(goldPerHour)} oro
                </p>
                <p className="font-mono text-xs text-[#5CC497] tabular-nums">
                  +{formatCompactNumber(troopsPerHour)} tropas
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-[#0D131D] border border-[#202B3D] space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#9AA8BD]">Experiencia de Señor (Nv.{user.lordLevel})</span>
                <span className="font-mono text-[#E6EBF2] tabular-nums">
                  {formatCompactNumber(user.lordXp)} / {formatCompactNumber(xpNeeded)}
                </span>
              </div>
              <div className="h-2 rounded-full bg-[#1C2636] overflow-hidden">
                <div
                  className="h-full bg-[#D4A14B] transition-all duration-300"
                  style={{ width: `${xpPct}%` }}
                />
              </div>
            </div>

            <button
              type="button"
              disabled={!canClaim}
              onClick={onClaimRecruiter}
              className={`w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg text-sm font-semibold transition-colors ${
                canClaim
                  ? 'bg-[#2E9E6F] hover:bg-[#35B27E] text-[#07140E] cursor-pointer'
                  : 'bg-[#172030] text-[#7E8EA5] cursor-default'
              }`}
            >
              <Gift className="w-4 h-4" />
              {canClaim
                ? `Reclamar +${formatCompactNumber(recruiterRewardAmount)} tropas en capital`
                : `Próximo reclutamiento en ${formatDuration(recruiterCooldownMs / 1000)}`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
