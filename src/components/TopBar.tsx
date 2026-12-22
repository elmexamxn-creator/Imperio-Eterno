import {
  Coins,
  Users,
  Castle,
  Swords,
  Volume2,
  VolumeX,
  LogOut,
  Gift,
} from 'lucide-react';
import type { ActiveModal, LeagueTier, UserProfile } from '../types/game';
import { formatCompactNumber, formatDuration } from '../utils/mathFormatter';

interface TopBarProps {
  user: UserProfile;
  activeModal: ActiveModal;
  onSelectNav: (modal: ActiveModal) => void;
  goldDisplayed: number;
  goldPerHour: number;
  totalTroops: number;
  troopsPerHour: number;
  citiesCount: number;
  activeMarchesCount: number;
  league: LeagueTier;
  recruiterCooldownMs: number;
  recruiterRewardAmount: number;
  onClaimRecruiter: () => void;
  muted: boolean;
  onToggleMute: () => void;
  onSignOut: () => void;
  isLocalDemo: boolean;
}

const NAV_ITEMS: Array<{ id: ActiveModal; label: string }> = [
  { id: null, label: 'Mapa' },
  { id: 'skills', label: 'Habilidades' },
  { id: 'inventory', label: 'Equipo' },
  { id: 'stats', label: 'Reino' },
  { id: 'leagues', label: 'Ligas' },
];

export function TopBar({
  user,
  activeModal,
  onSelectNav,
  goldDisplayed,
  goldPerHour,
  totalTroops,
  troopsPerHour,
  citiesCount,
  activeMarchesCount,
  league,
  recruiterCooldownMs,
  recruiterRewardAmount,
  onClaimRecruiter,
  muted,
  onToggleMute,
  onSignOut,
  isLocalDemo,
}: TopBarProps) {
  const canClaimRecruiter = recruiterCooldownMs <= 0 && citiesCount > 0;

  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-30 flex flex-col">
      {/* Encabezado principal: contrato limpio de 3 zonas */}
      <header className="pointer-events-auto h-14 px-5 md:px-6 bg-[#0B1018]/92 backdrop-blur-md border-b border-[#202B3D] flex items-center justify-between gap-6">
        {/* Zona 1: Marca */}
        <button
          type="button"
          onClick={() => onSelectNav(null)}
          className="font-display text-lg font-bold tracking-wide text-[#F3F5F9] hover:text-[#E5B863] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Imperio Eterno
        </button>

        {/* Zona 2: Navegación de 1 línea */}
        <nav className="hidden sm:flex items-center gap-5 md:gap-7 text-sm font-medium">
          {NAV_ITEMS.map((item) => {
            const isActive = activeModal === item.id;
            return (
              <button
                key={item.label}
                type="button"
                onClick={() => onSelectNav(item.id)}
                className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'border-[#D4A14B] text-[#F4D392]'
                    : 'border-transparent text-[#9BA8BC] hover:text-[#E6EBF2]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zona 3: Acciones de sesión */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Activar sonido' : 'Silenciar sonido'}
            className="w-9 h-9 rounded-lg flex items-center justify-center text-[#9BA8BC] hover:text-[#E6EBF2] hover:bg-[#182231] transition-colors cursor-pointer shrink-0"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#172130] hover:bg-[#223045] border border-[#2A374C] text-xs font-semibold text-[#D6DEEA] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <LogOut className="w-3.5 h-3.5" />
            {isLocalDemo ? 'Salir' : 'Cerrar sesión'}
          </button>
        </div>
      </header>

      {/* Barra flotante superior de recursos (tabular-nums) */}
      <div className="px-4 pt-2.5 flex flex-wrap items-center justify-between gap-2.5">
        <div className="pointer-events-auto flex flex-wrap items-center gap-x-5 gap-y-1.5 px-4 py-2 rounded-xl bg-[#0F1622]/92 backdrop-blur-md border border-[#233044] shadow-lg text-xs">
          <div className="flex items-center gap-2">
            <Coins className="w-3.5 h-3.5 text-[#E5B863] shrink-0" />
            <span className="font-mono font-semibold text-[#F4F6FA] tabular-nums">
              {formatCompactNumber(goldDisplayed)}
            </span>
            <span className="text-[#8E9EB5] font-mono tabular-nums">
              +{formatCompactNumber(goldPerHour)}/h
            </span>
          </div>

          <span className="text-[#2A384D]" aria-hidden="true">|</span>

          <div className="flex items-center gap-2">
            <Users className="w-3.5 h-3.5 text-[#5CC497] shrink-0" />
            <span className="font-mono font-semibold text-[#F4F6FA] tabular-nums">
              {formatCompactNumber(totalTroops)}
            </span>
            <span className="text-[#8E9EB5] font-mono tabular-nums">
              +{formatCompactNumber(troopsPerHour)}/h
            </span>
          </div>

          <span className="hidden md:inline text-[#2A384D]" aria-hidden="true">|</span>

          <div className="hidden md:flex items-center gap-2 text-[#C4D0E0]">
            <Castle className="w-3.5 h-3.5 text-[#9BA8BC] shrink-0" />
            <span className="font-mono tabular-nums">{citiesCount}</span>
            <span className="text-[#7D8DA4]">ciudades</span>
          </div>

          <span className="hidden md:inline text-[#2A384D]" aria-hidden="true">|</span>

          <div className="hidden md:flex items-center gap-2 text-[#C4D0E0]">
            <Swords className="w-3.5 h-3.5 text-[#E06C6C] shrink-0" />
            <span className="font-mono tabular-nums">{activeMarchesCount}</span>
            <span className="text-[#7D8DA4]">marchas</span>
          </div>

          <span className="hidden lg:inline text-[#2A384D]" aria-hidden="true">|</span>

          <div className="hidden lg:flex items-center gap-1.5 text-[#A5B3C7]">
            <span className="truncate max-w-[120px]">{user.displayName}</span>
            <span aria-hidden="true">·</span>
            <span>Nv.{user.lordLevel}</span>
            <span aria-hidden="true">·</span>
            <span className="text-[#E5B863]">{league}</span>
          </div>
        </div>

        {/* Botón de bonificación periódica del Reclutador */}
        <button
          type="button"
          disabled={!canClaimRecruiter}
          onClick={onClaimRecruiter}
          className={`pointer-events-auto inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 shadow-lg ${
            canClaimRecruiter
              ? 'bg-[#2E9E6F] hover:bg-[#35B27E] border-[#4AC893]/50 text-[#07140E] cursor-pointer'
              : 'bg-[#0F1622]/90 border-[#233044] text-[#8E9EB5] cursor-default'
          }`}
        >
          <Gift className="w-3.5 h-3.5 shrink-0" />
          {canClaimRecruiter ? (
            <span>Reclutar +{formatCompactNumber(recruiterRewardAmount)}</span>
          ) : (
            <span className="font-mono tabular-nums">
              Reclutador · {formatDuration(recruiterCooldownMs / 1000)}
            </span>
          )}
        </button>
      </div>

      {/* Navegación móvil compacta */}
      <nav className="pointer-events-auto sm:hidden mx-4 mt-2 flex items-center justify-between gap-1 p-1 rounded-lg bg-[#0F1622]/92 border border-[#233044] text-xs">
        {NAV_ITEMS.map((item) => {
          const isActive = activeModal === item.id;
          return (
            <button
              key={item.label}
              type="button"
              onClick={() => onSelectNav(item.id)}
              className={`flex-1 py-1.5 rounded-md font-medium transition-colors whitespace-nowrap cursor-pointer ${
                isActive ? 'bg-[#D4A14B] text-[#0B1018]' : 'text-[#A5B3C7]'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
