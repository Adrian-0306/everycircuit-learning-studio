import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, Search, X } from 'lucide-react';
import { COMPONENT_LIST } from '../../engine/componentCatalog';
import type { ComponentCategory, ComponentType } from '../../engine/types';

export interface ComponentPaletteProps {
  activePlacementType: ComponentType | null;
  onSelectPlacementType: (type: ComponentType | null) => void;
  compact?: boolean;
}

const CATEGORY_ORDER: Array<{ key: ComponentCategory; label: string; accent: string }> = [
  { key: 'sources', label: 'Sources', accent: 'text-emerald-400' },
  { key: 'passive', label: 'Passive', accent: 'text-sky-400' },
  { key: 'meters_switches', label: 'Meters & Switches', accent: 'text-amber-400' },
  { key: 'semiconductors', label: 'Semiconductors', accent: 'text-rose-400' },
  { key: 'analog_ic', label: 'Analog ICs & Magnetics', accent: 'text-violet-400' },
  { key: 'digital', label: 'Digital Logic', accent: 'text-cyan-400' },
];

function MiniComponentIcon({ type }: { type: ComponentType }) {
  const s = 'currentColor';
  return (
    <svg
      width={30}
      height={20}
      viewBox="-15 -10 30 20"
      fill="none"
      stroke={s}
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="shrink-0"
    >
      {type === 'ground' && (
        <>
          <path d="M0 -8 V0 M-7 0 H7 M-4.5 3.5 H4.5 M-2 7 H2" />
        </>
      )}
      {type === 'dc_voltage' && (
        <>
          <path d="M0 -9 V-6 M0 6 V9 M-2.5 -2.5 H2.5 M0 -5 V0 M-2.5 3 H2.5" />
          <circle cx={0} cy={0} r={6} />
        </>
      )}
      {type === 'ac_voltage' && (
        <>
          <path d="M0 -9 V-6 M0 6 V9 M-3.5 0 C-2 -3.5 0 -3.5 0 0 C0 3.5 2 3.5 3.5 0" />
          <circle cx={0} cy={0} r={6} />
        </>
      )}
      {type === 'dc_current' && (
        <>
          <path d="M0 -9 V-6 M0 6 V9 M0 3.5 V-3 M-2.5 -0.5 L0 -3.5 L2.5 -0.5" />
          <circle cx={0} cy={0} r={6} />
        </>
      )}
      {type === 'clock' && (
        <>
          <rect x={-10} y={-6} width={16} height={12} rx={2} />
          <path d="M6 0 H12 M-7 3 V-3 H-3 V3 H1 V-3" />
        </>
      )}
      {type === 'resistor' && (
        <path d="M-13 0 H-8 L-6 -4 L-3 4 L0 -4 L3 4 L6 -4 L8 0 H13" />
      )}
      {type === 'potentiometer' && (
        <>
          <path d="M-13 2 H-8 L-6 -2 L-3 5 L0 -2 L3 5 L6 -2 L8 2 H13" />
          <path d="M0 -8 V-3 M-2.5 -5 L0 -2.5 L2.5 -5" />
        </>
      )}
      {type === 'capacitor' && (
        <path d="M-13 0 H-2.5 M2.5 0 H13 M-2.5 -6 V6 M2.5 -6 V6" />
      )}
      {type === 'inductor' && (
        <path d="M-13 1 H-9 A3 3 0 0 1 -3 1 A3 3 0 0 1 3 1 A3 3 0 0 1 9 1 H13" />
      )}
      {type === 'lamp' && (
        <>
          <path d="M-13 0 H-6 M6 0 H13 M-4 -4 L4 4 M-4 4 L4 -4" />
          <circle cx={0} cy={0} r={6} />
        </>
      )}
      {type === 'fuse' && (
        <>
          <path d="M-13 0 H-7 M7 0 H13 M-6 0 C-3 -4 0 -4 0 0 C0 4 3 4 6 0" />
          <rect x={-7} y={-4} width={14} height={8} rx={1.5} />
        </>
      )}
      {type === 'spst_switch' && (
        <>
          <path d="M-13 2 H-6 M6 2 H13 M-6 2 L5 -4" />
          <circle cx={-6} cy={2} r={1.4} fill="currentColor" />
          <circle cx={6} cy={2} r={1.4} fill="currentColor" />
        </>
      )}
      {type === 'spdt_switch' && (
        <>
          <path d="M-13 0 H-6 M6 -4 H13 M6 4 H13 M-6 0 L5 -3.5" />
          <circle cx={-6} cy={0} r={1.2} fill="currentColor" />
          <circle cx={6} cy={-4} r={1.2} fill="currentColor" />
          <circle cx={6} cy={4} r={1.2} fill="currentColor" />
        </>
      )}
      {type === 'voltmeter' && (
        <>
          <path d="M-13 0 H-6.5 M6.5 0 H13" />
          <circle cx={0} cy={0} r={6.5} />
          <path d="M-2.2 -2.5 L0 2.8 L2.2 -2.5" strokeWidth={1.3} />
        </>
      )}
      {type === 'ammeter' && (
        <>
          <path d="M-13 0 H-6.5 M6.5 0 H13" />
          <circle cx={0} cy={0} r={6.5} />
          <path d="M-2.2 2.8 L0 -2.8 L2.2 2.8 M-1.5 1 H1.5" strokeWidth={1.3} />
        </>
      )}
      {(type === 'diode' || type === 'led' || type === 'zener') && (
        <>
          <path d="M-12 0 H-4 M4 0 H12" />
          <path d="M-4 -4.5 L4 0 L-4 4.5 Z" />
          <path d={type === 'zener' ? 'M2 -6 L4 -4.5 V4.5 L6 6' : 'M4 -4.5 V4.5'} />
          {type === 'led' && <path d="M0 -5 L3.5 -8.5 M3.5 -4.5 L7 -8" strokeWidth={1.2} />}
        </>
      )}
      {(type === 'npn_bjt' || type === 'pnp_bjt') && (
        <>
          <circle cx={0} cy={0} r={7} opacity={0.5} />
          <path d="M-11 0 H-3 M-3 -4.5 V4.5 M-3 -2 L5 -6 V-9 M-3 2 L5 6 V9" />
          {type === 'npn_bjt' ? (
            <path d="M2 5.8 L4.6 5.8 L3.6 3.5" strokeWidth={1.2} />
          ) : (
            <path d="M0.5 2.5 L-1.8 2.5 L-0.8 4.8" strokeWidth={1.2} />
          )}
        </>
      )}
      {(type === 'nmos' || type === 'pmos') && (
        <>
          <circle cx={0} cy={0} r={7} opacity={0.5} />
          <path d="M-11 0 H-4 M-4 -4.5 V4.5 M-1.5 -4.5 V-2 M-1.5 -1 V1 M-1.5 2 V4.5 M-1.5 -3.5 H5 V-9 M-1.5 3.5 H5 V9" />
        </>
      )}
      {(type === 'opamp' || type === 'comparator') && (
        <>
          <path d="M-12 -3.5 H-6 M-12 3.5 H-6 M7 0 H12" />
          <path d="M-6 -7 L7 0 L-6 7 Z" />
          <path d="M-4 -3.2 H-1.8 M-2.9 -4.3 V-2.1 M-4 3.2 H-1.8" strokeWidth={1.1} />
        </>
      )}
      {type === 'transformer' && (
        <>
          <path d="M-12 -5 H-6 M-12 5 H-6 M6 -5 H12 M6 5 H12" />
          <path d="M-1 -7 V7 M1 -7 V7" />
          <path d="M-6 -5 A2 2.5 0 0 1 -6 0 A2 2.5 0 0 1 -6 5" />
          <path d="M6 -5 A2 2.5 0 0 0 6 0 A2 2.5 0 0 0 6 5" />
        </>
      )}
      {type === 'relay' && (
        <>
          <rect x={-9} y={-7} width={18} height={14} rx={1.5} />
          <path d="M-12 -3 H-9 M-12 3 H-9 M9 -4 H12 M9 0 H12 M9 4 H12 M-5 -4 V4 M2 0 L6.5 -3.5" />
        </>
      )}
      {type === 'logic_input' && (
        <>
          <rect x={-10} y={-6} width={16} height={12} rx={2} />
          <path d="M6 0 H12 M-2 -2.8 V2.8" />
        </>
      )}
      {type === 'not_gate' && (
        <>
          <path d="M-12 0 H-6 M6.5 0 H12" />
          <path d="M-6 -5.5 L2.5 0 L-6 5.5 Z" />
          <circle cx={4.5} cy={0} r={1.8} />
        </>
      )}
      {(type === 'and_gate' || type === 'nand_gate') && (
        <>
          <path d="M-12 -3 H-6 M-12 3 H-6 M7 0 H12" />
          <path d="M-6 -5.5 H-1 C4.5 -5.5 4.5 5.5 -1 5.5 H-6 Z" />
          {type === 'nand_gate' && <circle cx={5.5} cy={0} r={1.6} />}
        </>
      )}
      {(type === 'or_gate' || type === 'nor_gate' || type === 'xor_gate') && (
        <>
          <path d="M-12 -3 H-5 M-12 3 H-5 M7 0 H12" />
          {type === 'xor_gate' && <path d="M-8 -5.5 Q-4 0 -8 5.5" />}
          <path d="M-5.5 -5.5 Q-2 0 -5.5 5.5 Q1 5 5 0 Q1 -5 -5.5 -5.5 Z" />
          {type === 'nor_gate' && <circle cx={6.4} cy={0} r={1.6} />}
        </>
      )}
      {type === 'd_flipflop' && (
        <>
          <rect x={-7} y={-7} width={14} height={14} rx={1.5} />
          <path d="M-12 -3.5 H-7 M-12 3.5 H-7 M7 -3.5 H12 M7 3.5 H12 M-7 1.5 L-4.5 3.5 L-7 5.5" />
        </>
      )}
      {type === 'logic_led' && (
        <>
          <path d="M-12 0 H-4" />
          <circle cx={2.5} cy={0} r={6} />
          <circle cx={2.5} cy={0} r={2} fill="currentColor" />
        </>
      )}
      {type === 'seven_seg' && (
        <>
          <rect x={-7} y={-7.5} width={14} height={15} rx={1.5} />
          <path d="M-12 -4 H-7 M-12 -1.3 H-7 M-12 1.3 H-7 M-12 4 H-7 M-1 -4 H4 V4 H-1 Z M-1 0 H4" />
        </>
      )}
    </svg>
  );
}

export const ComponentPalette: React.FC<ComponentPaletteProps> = ({
  activePlacementType,
  onSelectPlacementType,
  compact = false,
}) => {
  const [query, setQuery] = useState('');
  const [collapsed, setCollapsed] = useState<Set<ComponentCategory>>(new Set());

  const grouped = useMemo(() => {
    const q = query.trim().toLowerCase();
    const map = new Map<ComponentCategory, typeof COMPONENT_LIST>();
    for (const cat of CATEGORY_ORDER) map.set(cat.key, []);

    for (const item of COMPONENT_LIST) {
      if (q) {
        const match =
          item.name.toLowerCase().includes(q) ||
          item.shortName.toLowerCase().includes(q) ||
          item.type.toLowerCase().includes(q) ||
          item.description.toLowerCase().includes(q);
        if (!match) continue;
      }
      map.get(item.category)?.push(item);
    }
    return map;
  }, [query]);

  const toggleCategory = (key: ComponentCategory) => {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  return (
    <aside
      className={`flex h-full flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-panel)] ${
        compact ? 'w-48' : 'w-56'
      } shrink-0`}
    >
      <div className="border-b border-[var(--border-subtle)] p-2">
        <div className="mb-1.5 flex items-center justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Components
          </span>
          <span className="font-mono text-[10px] text-[var(--text-muted)]">
            {COMPONENT_LIST.length}
          </span>
        </div>
        <div className="relative">
          <Search className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search parts..."
            className="w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] py-1 pl-7 pr-6 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none focus:border-cyan-400"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              aria-label="Clear search"
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-1.5">
        {CATEGORY_ORDER.map((cat) => {
          const items = grouped.get(cat.key) ?? [];
          if (items.length === 0) return null;
          const isOpen = query.trim().length > 0 || !collapsed.has(cat.key);
          return (
            <div key={cat.key} className="mb-1.5">
              <button
                type="button"
                onClick={() => toggleCategory(cat.key)}
                className="flex w-full items-center justify-between rounded px-1.5 py-1 text-left text-[10.5px] font-semibold uppercase tracking-wide text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
              >
                <span className={cat.accent}>{cat.label}</span>
                {isOpen ? (
                  <ChevronDown className="h-3 w-3 text-[var(--text-muted)]" />
                ) : (
                  <ChevronRight className="h-3 w-3 text-[var(--text-muted)]" />
                )}
              </button>

              {isOpen && (
                <div className="mt-0.5 grid grid-cols-2 gap-1">
                  {items.map((item) => {
                    const isActive = activePlacementType === item.type;
                    return (
                      <button
                        key={item.type}
                        type="button"
                        draggable
                        onDragStart={(e) => {
                          e.dataTransfer.setData('application/x-circuit-component', item.type);
                          e.dataTransfer.effectAllowed = 'copy';
                        }}
                        onClick={() =>
                          onSelectPlacementType(isActive ? null : item.type)
                        }
                        title={`${item.name}: ${item.description}`}
                        className={`flex flex-col items-center justify-center gap-0.5 rounded-md border px-1.5 py-1.5 text-center transition ${
                          isActive
                            ? 'border-cyan-400 bg-cyan-500/15 text-cyan-300 shadow-[0_0_8px_rgba(34,211,238,0.22)]'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)]/70 text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        <MiniComponentIcon type={item.type} />
                        <span className="w-full truncate text-[10px] font-medium leading-tight">
                          {item.shortName}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {activePlacementType && (
        <div className="border-t border-[var(--border-subtle)] bg-cyan-500/10 px-2.5 py-1.5 text-[10.5px] text-cyan-300">
          Click canvas to place •{' '}
          <kbd className="rounded bg-slate-800 px-1 font-mono text-[9.5px]">R</kbd> rotate •{' '}
          <kbd className="rounded bg-slate-800 px-1 font-mono text-[9.5px]">Esc</kbd> cancel
        </div>
      )}
    </aside>
  );
};
