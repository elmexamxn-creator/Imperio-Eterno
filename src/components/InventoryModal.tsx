import { useState } from 'react';
import { X, Gem, Check } from 'lucide-react';
import type { EquipmentItem, EquipmentSlot, GemItem, Rarity, StatKey } from '../types/game';

interface InventoryModalProps {
  equipped: Partial<Record<EquipmentSlot, string>>;
  inventory: EquipmentItem[];
  gems: GemItem[];
  displayName: string;
  lordLevel: number;
  onEquipItem: (item: EquipmentItem) => Promise<void>;
  onSocketGem: (itemId: string, gemId: string | null) => Promise<void>;
  onClose: () => void;
  busy: boolean;
}

const PORTRAIT_URL = '/src/assets/images/lord_portrait_sovereign_1797911513466.jpg';

const SLOT_LABELS: Record<EquipmentSlot, string> = {
  weapon: 'Arma',
  shield: 'Escudo',
  helmet: 'Casco',
  armor: 'Armadura',
  gloves: 'Guantes',
  boots: 'Botas',
  cloak: 'Capa',
  ring: 'Anillo',
  amulet: 'Amuleto',
};

const SLOT_ORDER: EquipmentSlot[] = [
  'helmet',
  'amulet',
  'cloak',
  'weapon',
  'armor',
  'shield',
  'gloves',
  'boots',
  'ring',
];

const RARITY_COLORS: Record<Rarity, string> = {
  Común: '#94A3B8',
  Raro: '#5B9BFF',
  Épico: '#B074F5',
  Legendario: '#E5B863',
};

const STAT_LABELS: Record<StatKey, string> = {
  attack: 'Ataque',
  defense: 'Defensa',
  gold: 'Oro',
  speed: 'Velocidad',
  recruiter: 'Reclutamiento',
};

export function InventoryModal({
  equipped,
  inventory,
  gems,
  displayName,
  lordLevel,
  onEquipItem,
  onSocketGem,
  onClose,
  busy,
}: InventoryModalProps) {
  const [selectedItemId, setSelectedItemId] = useState<string | null>(
    equipped.weapon || inventory[0]?.id || null
  );
  const [imgFailed, setImgFailed] = useState(false);

  const itemById = new Map(inventory.map((i) => [i.id, i]));
  const gemById = new Map(gems.map((g) => [g.id, g]));
  const selectedItem = selectedItemId ? itemById.get(selectedItemId) : null;
  const equippedIds = new Set(Object.values(equipped).filter(Boolean));
  const bagItems = inventory.filter((it) => !equippedIds.has(it.id));

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#06090F]/76 backdrop-blur-[2px] p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl bg-[#121925] border border-[#2B384C] rounded-2xl shadow-2xl overflow-hidden animate-modal-in max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-5 border-b border-[#212D40] flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-bold text-[#F3F5F9]">Inventario y Equipamiento</h2>
            <p className="text-xs text-[#9AA8BD] mt-0.5">
              9 ranuras de equipo con gemas engarzables para potenciar las estadísticas del Señor.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar inventario"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[#8E9EB5] hover:text-[#F3F5F9] hover:bg-[#1E293B] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Columna Izquierda: Retrato y 9 ranuras */}
          <div className="lg:col-span-7 space-y-4">
            <div className="flex items-center gap-4 p-3.5 rounded-xl bg-[#0D131D] border border-[#202B3D]">
              <div className="w-16 h-16 rounded-xl overflow-hidden bg-[#1A2434] border border-[#D4A14B]/40 shrink-0">
                {!imgFailed ? (
                  <img
                    src={PORTRAIT_URL}
                    alt={displayName}
                    referrerPolicy="no-referrer"
                    onError={() => setImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center font-display text-lg text-[#D4A14B]">
                    {displayName.slice(0, 1)}
                  </div>
                )}
              </div>
              <div>
                <h3 className="font-display text-base font-bold text-[#F3F5F9]">{displayName}</h3>
                <p className="text-xs text-[#9AA8BD] mt-0.5">
                  Señor Nivel {lordLevel} · 9 ranuras activas
                </p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              {SLOT_ORDER.map((slot) => {
                const itemId = equipped[slot];
                const item = itemId ? itemById.get(itemId) : null;
                const gem = item?.socketedGemId ? gemById.get(item.socketedGemId) : null;
                const isSelected = item && item.id === selectedItemId;
                const rarityColor = item ? RARITY_COLORS[item.rarity] : '#2A374C';

                return (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => item && setSelectedItemId(item.id)}
                    className={`p-3 rounded-xl text-left border transition-colors cursor-pointer ${
                      isSelected ? 'bg-[#1B2638]' : 'bg-[#0D131D] hover:bg-[#151E2C]'
                    }`}
                    style={{ borderColor: isSelected ? '#D4A14B' : `${rarityColor}66` }}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[11px] text-[#8E9EB5]">{SLOT_LABELS[slot]}</span>
                      {gem && <Gem className="w-3 h-3" style={{ color: RARITY_COLORS[gem.rarity] }} />}
                    </div>
                    {item ? (
                      <>
                        <p
                          className="mt-1 text-xs font-semibold truncate"
                          style={{ color: rarityColor }}
                        >
                          {item.name}
                        </p>
                        <p className="mt-0.5 text-[11px] font-mono text-[#D6DEEA] tabular-nums">
                          +{item.bonusPct}% {STAT_LABELS[item.primaryStat]}
                        </p>
                      </>
                    ) : (
                      <p className="mt-1 text-xs text-[#5E6E85]">Vacía</p>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Columna Derecha: Inspector de pieza / Gemas y Mochila */}
          <div className="lg:col-span-5 space-y-5">
            {selectedItem && (
              <div className="p-4 rounded-xl bg-[#0D131D] border border-[#26344A] space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs text-[#8E9EB5]">
                      {SLOT_LABELS[selectedItem.slot]} · {selectedItem.rarity}
                    </p>
                    <h4
                      className="text-sm font-bold mt-0.5"
                      style={{ color: RARITY_COLORS[selectedItem.rarity] }}
                    >
                      {selectedItem.name}
                    </h4>
                  </div>
                  <span className="font-mono text-xs font-semibold text-[#F4D392] tabular-nums">
                    +{selectedItem.bonusPct}% {STAT_LABELS[selectedItem.primaryStat]}
                  </span>
                </div>

                {!equippedIds.has(selectedItem.id) && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void onEquipItem(selectedItem)}
                    className="w-full py-2 rounded-lg bg-[#D4A14B] hover:bg-[#E2B463] text-[#0B1018] text-xs font-semibold cursor-pointer disabled:opacity-50"
                  >
                    Equipar en {SLOT_LABELS[selectedItem.slot]}
                  </button>
                )}

                <div className="pt-2 border-t border-[#202B3D] space-y-2">
                  <div className="flex items-center justify-between text-xs text-[#9AA8BD]">
                    <span className="inline-flex items-center gap-1.5">
                      <Gem className="w-3.5 h-3.5 text-[#E5B863]" />
                      Engarce de gema
                    </span>
                    {selectedItem.socketedGemId && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void onSocketGem(selectedItem.id, null)}
                        className="text-[11px] text-[#E06C6C] hover:underline cursor-pointer"
                      >
                        Quitar
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 gap-1.5">
                    {gems.map((gem) => {
                      const isMountedHere = selectedItem.socketedGemId === gem.id;
                      const mountedElsewhere = inventory.some(
                        (it) => it.id !== selectedItem.id && it.socketedGemId === gem.id
                      );
                      return (
                        <button
                          key={gem.id}
                          type="button"
                          disabled={busy || mountedElsewhere}
                          onClick={() => void onSocketGem(selectedItem.id, isMountedHere ? null : gem.id)}
                          className={`px-2.5 py-2 rounded-lg border text-left flex items-center justify-between text-xs transition-colors ${
                            isMountedHere
                              ? 'bg-[#D4A14B]/18 border-[#D4A14B] text-[#F4D392]'
                              : mountedElsewhere
                              ? 'bg-[#0B1018] border-[#1D2838] text-[#5B6B82] cursor-not-allowed'
                              : 'bg-[#121925] border-[#253347] text-[#D6DEEA] hover:border-[#3A4F6D] cursor-pointer'
                          }`}
                        >
                          <span className="truncate">
                            {gem.name} · +{gem.bonusPct}% {STAT_LABELS[gem.stat]}
                          </span>
                          {isMountedHere && <Check className="w-3.5 h-3.5 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* Mochila */}
            <div className="space-y-2">
              <h4 className="text-xs font-semibold text-[#9AA8BD]">
                Mochila ({bagItems.length} piezas disponibles)
              </h4>
              <div className="space-y-2">
                {bagItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedItemId(item.id)}
                    className={`w-full p-3 rounded-xl border text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                      selectedItemId === item.id
                        ? 'bg-[#1B2638] border-[#D4A14B]'
                        : 'bg-[#0D131D] border-[#212D40] hover:border-[#344662]'
                    }`}
                  >
                    <div className="min-w-0">
                      <p
                        className="text-xs font-semibold truncate"
                        style={{ color: RARITY_COLORS[item.rarity] }}
                      >
                        {item.name}
                      </p>
                      <p className="text-[11px] text-[#8E9EB5]">
                        {SLOT_LABELS[item.slot]} · {item.rarity}
                      </p>
                    </div>
                    <span className="font-mono text-xs text-[#E6EBF2] tabular-nums whitespace-nowrap">
                      +{item.bonusPct}% {STAT_LABELS[item.primaryStat]}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
