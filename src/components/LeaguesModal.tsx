import { X, Trophy, RotateCcw } from 'lucide-react';
import type { LeagueTier, SeasonEntry, SeasonInfo } from '../types/game';
import { formatCompactNumber, formatDuration } from '../utils/mathFormatter';

interface LeaguesModalProps {
  season: SeasonInfo;
  entries: SeasonEntry[];
  currentUserId: string;
  onResetMap: () => Promise<void>;
  onClose: () => void;
  busy: boolean;
}

const LEAGUE_COLORS: Record<LeagueTier, string> = {
  Diamante: '#79C7FF',
  Oro: '#E5B863',
  Plata: '#C2CDD9',
  Bronce: '#C98A55',
};

const LEAGUE_THRESHOLDS: Array<{ tier: LeagueTier; minPoints: string }> = [
  { tier: 'Bronce', minPoints: '0+' },
  { tier: 'Plata', minPoints: '2K+' },
  { tier: 'Oro', minPoints: '5.5K+' },
  { tier: 'Diamante', minPoints: '12K+' },
];

export function LeaguesModal({
  season,
  entries,
  currentUserId,
  onResetMap,
  onClose,
  busy,
}: LeaguesModalProps) {
  const remainingSec = Math.max(0, (season.endsAtMs - Date.now()) / 1000);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#06090F]/76 backdrop-blur-[2px] p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-[#121925] border border-[#2B384C] rounded-2xl shadow-2xl overflow-hidden animate-modal-in max-h-[88vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-5 border-b border-[#212D40] flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-[#D4A14B]/15 text-[#E5B863] flex items-center justify-center">
              <Trophy className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-xl font-bold text-[#F3F5F9]">{season.title}</h2>
              <p className="text-xs text-[#9AA8BD] font-mono tabular-nums">
                Cierre estimado: {formatDuration(remainingSec)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar clasificación"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[#8E9EB5] hover:text-[#F3F5F9] hover:bg-[#1E293B] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-5">
          {/* Umbrales de ligas */}
          <div className="grid grid-cols-4 gap-2 text-center">
            {LEAGUE_THRESHOLDS.map(({ tier, minPoints }) => (
              <div
                key={tier}
                className="py-2.5 px-2 rounded-xl bg-[#0D131D] border border-[#202B3D]"
              >
                <p className="text-xs font-semibold" style={{ color: LEAGUE_COLORS[tier] }}>
                  {tier}
                </p>
                <p className="text-[11px] font-mono text-[#8E9EB5] tabular-nums">{minPoints} pts</p>
              </div>
            ))}
          </div>

          {/* Tabla de clasificación */}
          <div className="rounded-xl border border-[#212D40] overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#0D131D] text-[#8E9EB5] border-b border-[#212D40]">
                <tr>
                  <th className="py-2.5 px-3 font-medium">#</th>
                  <th className="py-2.5 px-3 font-medium">Señor</th>
                  <th className="py-2.5 px-3 font-medium text-right">Ciudades</th>
                  <th className="py-2.5 px-3 font-medium text-right">Liga</th>
                  <th className="py-2.5 px-3 font-medium text-right">Puntos</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1C2636]">
                {entries.map((entry, idx) => {
                  const isMe = entry.uid === currentUserId;
                  return (
                    <tr
                      key={entry.uid}
                      className={isMe ? 'bg-[#D4A14B]/10' : 'bg-[#121925]'}
                    >
                      <td className="py-3 px-3 font-mono text-[#9AA8BD] tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="py-3 px-3">
                        <span
                          className="font-semibold"
                          style={{ color: isMe ? '#F4D392' : entry.bannerColor }}
                        >
                          {entry.displayName}
                          {isMe ? ' (Tú)' : ''}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-[#D6DEEA] tabular-nums">
                        {entry.citiesCount}
                      </td>
                      <td
                        className="py-3 px-3 text-right font-semibold"
                        style={{ color: LEAGUE_COLORS[entry.league] }}
                      >
                        {entry.league}
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-semibold text-[#F4F6FA] tabular-nums">
                        {formatCompactNumber(entry.kingdomPoints)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#202B3D]">
            <p className="text-[11px] text-[#7E8EA5]">
              ¿Quieres reiniciar la partida de prueba con las 19 ciudades originales?
            </p>
            <button
              type="button"
              disabled={busy}
              onClick={() => void onResetMap()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1A2434] hover:bg-[#243248] border border-[#2D3C53] text-xs font-medium text-[#D6DEEA] cursor-pointer whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reiniciar mapa
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
