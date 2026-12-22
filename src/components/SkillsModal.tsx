import { X, Swords, Shield, Users, Coins, Wind, RotateCcw, Plus } from 'lucide-react';
import type { SkillAllocation, StatKey } from '../types/game';

interface SkillsModalProps {
  skills: SkillAllocation;
  skillPoints: number;
  lordLevel: number;
  onAllocate: (key: StatKey) => Promise<void>;
  onReset: () => Promise<void>;
  onClose: () => void;
  busy: boolean;
}

const BRANCHES: Array<{
  key: StatKey;
  title: string;
  desc: string;
  bonusPerPoint: string;
  maxRank: number;
  color: string;
  icon: typeof Swords;
}> = [
  {
    key: 'attack',
    title: 'Temerario (Ataque)',
    desc: 'Incrementa el poder ofensivo de tus tropas en asedios y batallas.',
    bonusPerPoint: '+6% ataque / rango',
    maxRank: 15,
    color: '#E06C6C',
    icon: Swords,
  },
  {
    key: 'defense',
    title: 'Guardián (Defensa)',
    desc: 'Refuerza la guarnición defensiva junto con el bono de las murallas.',
    bonusPerPoint: '+6% defensa / rango',
    maxRank: 15,
    color: '#7CA7E8',
    icon: Shield,
  },
  {
    key: 'recruiter',
    title: 'Reclutador',
    desc: 'Acelera el reclutamiento por hora y la recompensa periódica en tu capital.',
    bonusPerPoint: '+10% reclutamiento / rango',
    maxRank: 15,
    color: '#5CC497',
    icon: Users,
  },
  {
    key: 'gold',
    title: 'Tesorería (Oro)',
    desc: 'Aumenta los impuestos y el oro producido por todas tus ciudades.',
    bonusPerPoint: '+8% oro / rango',
    maxRank: 15,
    color: '#E5B863',
    icon: Coins,
  },
  {
    key: 'speed',
    title: 'Vanguardia (Velocidad)',
    desc: 'Reduce el tiempo de viaje de todas tus marchas de ataque y refuerzo.',
    bonusPerPoint: '+7% velocidad / rango',
    maxRank: 15,
    color: '#B89BF2',
    icon: Wind,
  },
];

export function SkillsModal({
  skills,
  skillPoints,
  lordLevel,
  onAllocate,
  onReset,
  onClose,
  busy,
}: SkillsModalProps) {
  const spentPoints = Object.values(skills).reduce((a, b) => a + b, 0);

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
          <div>
            <h2 className="font-display text-xl font-bold text-[#F3F5F9]">Árbol de Habilidades</h2>
            <p className="text-xs text-[#9AA8BD] mt-1">
              Señor Nv.{lordLevel}
              <span className="mx-2" aria-hidden="true">·</span>
              <span className="text-[#E5B863] font-semibold font-mono tabular-nums">
                {skillPoints} puntos disponibles
              </span>
              <span className="mx-2" aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{spentPoints} asignados</span>
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={spentPoints === 0 || busy}
              onClick={() => void onReset()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1A2434] hover:bg-[#243248] border border-[#2D3C53] text-xs font-medium text-[#C8D3E3] disabled:opacity-40 cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reiniciar
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar habilidades"
              className="w-8 h-8 rounded-lg flex items-center justify-center text-[#8E9EB5] hover:text-[#F3F5F9] hover:bg-[#1E293B] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-5 overflow-y-auto space-y-3">
          {BRANCHES.map((branch) => {
            const Icon = branch.icon;
            const rank = skills[branch.key] || 0;
            const pct = Math.min(100, (rank / branch.maxRank) * 100);
            const canUpgrade = skillPoints > 0 && rank < branch.maxRank && !busy;

            return (
              <div
                key={branch.key}
                className="p-4 rounded-xl bg-[#0D131D] border border-[#212D40] flex flex-col sm:flex-row sm:items-center gap-4"
              >
                <div
                  className="w-11 h-11 rounded-lg flex items-center justify-center shrink-0"
                  style={{ backgroundColor: `${branch.color}1F`, color: branch.color }}
                >
                  <Icon className="w-5 h-5" />
                </div>

                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="text-sm font-semibold text-[#F3F5F9]">{branch.title}</h3>
                    <span className="font-mono text-xs tabular-nums" style={{ color: branch.color }}>
                      Rango {rank}/{branch.maxRank}
                    </span>
                  </div>
                  <p className="text-xs text-[#95A4B9] leading-relaxed">{branch.desc}</p>
                  <div className="pt-1 flex items-center gap-3">
                    <div className="flex-1 h-1.5 rounded-full bg-[#1C2636] overflow-hidden">
                      <div
                        className="h-full transition-all duration-200"
                        style={{ width: `${pct}%`, backgroundColor: branch.color }}
                      />
                    </div>
                    <span className="text-[11px] font-mono text-[#A5B3C7] whitespace-nowrap">
                      {branch.bonusPerPoint}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={!canUpgrade}
                  onClick={() => void onAllocate(branch.key)}
                  className={`inline-flex items-center justify-center gap-1 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    canUpgrade
                      ? 'bg-[#D4A14B] hover:bg-[#E2B463] text-[#0B1018] cursor-pointer'
                      : 'bg-[#172030] text-[#64748B] cursor-not-allowed'
                  }`}
                >
                  <Plus className="w-3.5 h-3.5" />
                  Mejorar
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
