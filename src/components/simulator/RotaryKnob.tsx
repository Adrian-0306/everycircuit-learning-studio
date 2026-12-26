import React, { useEffect, useRef, useState } from 'react';
import { formatEngineeringValue } from '../../engine/componentCatalog';
import type { ParamSpec } from '../../engine/types';

const SI_MULT: Record<string, number> = {
  p: 1e-12,
  n: 1e-9,
  u: 1e-6,
  µ: 1e-6,
  μ: 1e-6,
  m: 1e-3,
  k: 1e3,
  K: 1e3,
  M: 1e6,
  G: 1e9,
};

/**
 * Parse an engineering-formatted string with optional SI prefix (p, n, u, μ, µ, m, k, M, G).
 */
export function parseEngineeringValue(raw: string): number | null {
  const cleaned = raw.trim().replace(/[ΩVAHFs°%\s]+$/g, '');
  if (!cleaned) return null;
  const m = /^([+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)\s*([pnuµμmkKMG])?$/.exec(
    cleaned,
  );
  if (!m) return null;
  const base = Number(m[1]);
  if (!Number.isFinite(base)) return null;
  const mult = m[2] ? SI_MULT[m[2]] ?? 1 : 1;
  const result = base * mult;
  return Number.isFinite(result) ? result : null;
}

function clampVal(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function valueToNorm(value: number, min: number, max: number, isLog: boolean): number {
  if (isLog && min > 0 && max > min) {
    const lv = Math.log10(clampVal(value, min, max));
    const lMin = Math.log10(min);
    const lMax = Math.log10(max);
    return clampVal((lv - lMin) / (lMax - lMin), 0, 1);
  }
  if (max <= min) return 0;
  return clampVal((value - min) / (max - min), 0, 1);
}

function normToValue(
  norm: number,
  min: number,
  max: number,
  isLog: boolean,
  step?: number,
): number {
  const t = clampVal(norm, 0, 1);
  if (isLog && min > 0 && max > min) {
    const lMin = Math.log10(min);
    const lMax = Math.log10(max);
    const raw = Math.pow(10, lMin + t * (lMax - lMin));
    return Number(raw.toPrecision(3));
  }
  const raw = min + t * (max - min);
  if (step && step > 0) {
    const snapped = Math.round(raw / step) * step;
    return Number(clampVal(snapped, min, max).toPrecision(6));
  }
  return Number(clampVal(raw, min, max).toPrecision(4));
}

function describeArc(
  cx: number,
  cy: number,
  r: number,
  startDeg: number,
  endDeg: number,
): string {
  const sRad = ((startDeg - 90) * Math.PI) / 180;
  const eRad = ((endDeg - 90) * Math.PI) / 180;
  const sx = cx + r * Math.cos(sRad);
  const sy = cy + r * Math.sin(sRad);
  const ex = cx + r * Math.cos(eRad);
  const ey = cy + r * Math.sin(eRad);
  const large = Math.abs(endDeg - startDeg) > 180 ? 1 : 0;
  return `M ${sx} ${sy} A ${r} ${r} 0 ${large} 1 ${ex} ${ey}`;
}

export interface RotaryKnobProps {
  spec: ParamSpec;
  value: number;
  onChange: (nextValue: number) => void;
  compact?: boolean;
}

export const RotaryKnob: React.FC<RotaryKnobProps> = ({
  spec,
  value,
  onChange,
  compact = false,
}) => {
  const [text, setText] = useState(() =>
    formatEngineeringValue(value, '', 3),
  );
  const [isEditing, setIsEditing] = useState(false);
  const dragRef = useRef<{
    startY: number;
    startNorm: number;
    pointerId: number;
  } | null>(null);

  useEffect(() => {
    if (!isEditing) {
      setText(formatEngineeringValue(value, '', 3));
    }
  }, [value, isEditing]);

  // Toggle control (e.g., SPST switch, Logic Input)
  if (spec.scale === 'toggle') {
    const opt0 = spec.options?.[0] ?? { label: 'Off', value: 0 };
    const opt1 = spec.options?.[1] ?? { label: 'On', value: 1 };
    const active = Math.abs(value - opt1.value) < Math.abs(value - opt0.value);
    return (
      <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2.5">
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <span className="text-[11px] font-medium text-[var(--text-secondary)]">
            {spec.label}
          </span>
          <span
            className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
              active
                ? 'bg-emerald-500/20 text-emerald-400'
                : 'bg-slate-500/20 text-[var(--text-muted)]'
            }`}
          >
            {active ? opt1.label : opt0.label}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {[opt0, opt1].map((opt) => {
            const isSel = Math.abs(value - opt.value) < 1e-6;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => onChange(opt.value)}
                className={`rounded-md px-2 py-1.5 text-xs font-medium transition ${
                  isSel
                    ? 'bg-cyan-500/20 text-cyan-300 ring-1 ring-cyan-400/50'
                    : 'bg-[var(--bg-panel)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  // Enum selector (e.g., Waveform, LED Color, SPDT Position)
  if (spec.scale === 'enum' && spec.options && spec.options.length > 0) {
    return (
      <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2.5">
        <div className="mb-1.5 text-[11px] font-medium text-[var(--text-secondary)]">
          {spec.label}
        </div>
        <div className="flex flex-wrap gap-1">
          {spec.options.map((opt) => {
            const isSel = Math.round(value) === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => onChange(opt.value)}
                className={`rounded-md px-2 py-1 text-[11px] font-medium transition ${
                  isSel
                    ? 'bg-cyan-500/20 text-cyan-300 ring-1 ring-cyan-400/50'
                    : 'bg-[var(--bg-panel)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  const isLog = spec.scale === 'log';
  const min = spec.min ?? (isLog ? 1e-6 : 0);
  const max = spec.max ?? (isLog ? 1e6 : 100);
  const norm = valueToNorm(value, min, max, isLog);

  // Arc spans -135° to +135° (270° total)
  const startAngle = -135;
  const endAngle = 135;
  const currentAngle = startAngle + norm * 270;
  const knobSize = compact ? 42 : 52;
  const cx = knobSize / 2;
  const cy = knobSize / 2;
  const rTrack = knobSize / 2 - 5;
  const ptrRad = ((currentAngle - 90) * Math.PI) / 180;
  const ptrX = cx + (rTrack - 6) * Math.cos(ptrRad);
  const ptrY = cy + (rTrack - 6) * Math.sin(ptrRad);

  const commitText = (raw: string) => {
    const parsed = parseEngineeringValue(raw);
    if (parsed !== null) {
      const clamped = clampVal(parsed, min, max);
      onChange(clamped);
      setText(formatEngineeringValue(clamped, '', 3));
    } else {
      setText(formatEngineeringValue(value, '', 3));
    }
    setIsEditing(false);
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      startY: e.clientY,
      startNorm: norm,
      pointerId: e.pointerId,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    const sensitivity = e.shiftKey ? 450 : 140;
    const deltaNorm = (d.startY - e.clientY) / sensitivity;
    const nextVal = normToValue(d.startNorm + deltaNorm, min, max, isLog, spec.step);
    onChange(nextVal);
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (dragRef.current?.pointerId === e.pointerId) {
      dragRef.current = null;
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const handleWheel = (e: React.WheelEvent<SVGSVGElement>) => {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 1 : -1;
    const stepNorm = e.shiftKey ? 0.006 : 0.025;
    const nextVal = normToValue(norm + delta * stepNorm, min, max, isLog, spec.step);
    onChange(nextVal);
  };

  return (
    <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2.5">
      <div className="mb-1 flex items-center justify-between gap-2">
        <span className="truncate text-[11px] font-medium text-[var(--text-secondary)]">
          {spec.label}
        </span>
        <span className="font-mono text-[10px] uppercase tracking-wide text-[var(--text-muted)]">
          {isLog ? 'LOG' : 'LIN'}
        </span>
      </div>

      <div className="flex items-center gap-2.5">
        <svg
          width={knobSize}
          height={knobSize}
          viewBox={`0 0 ${knobSize} ${knobSize}`}
          className="shrink-0 cursor-ns-resize select-none touch-none"
          role="slider"
          aria-label={spec.label}
          aria-valuemin={min}
          aria-valuemax={max}
          aria-valuenow={value}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onWheel={handleWheel}
        >
          {/* Background track arc */}
          <path
            d={describeArc(cx, cy, rTrack, startAngle, endAngle)}
            fill="none"
            stroke="#1e293b"
            strokeWidth={4}
            strokeLinecap="round"
          />
          {/* Active glow arc */}
          {norm > 0.005 && (
            <path
              d={describeArc(cx, cy, rTrack, startAngle, currentAngle)}
              fill="none"
              stroke="#22d3ee"
              strokeWidth={4}
              strokeLinecap="round"
              style={{ filter: 'drop-shadow(0 0 3px rgba(34,211,238,0.65))' }}
            />
          )}
          {/* Tactile dial cap */}
          <circle
            cx={cx}
            cy={cy}
            r={rTrack - 5}
            fill="#0f172a"
            stroke="#334155"
            strokeWidth={1.5}
          />
          {/* Pointer line */}
          <line
            x1={cx}
            y1={cy}
            x2={ptrX}
            y2={ptrY}
            stroke="#facc15"
            strokeWidth={2.2}
            strokeLinecap="round"
          />
          <circle cx={cx} cy={cy} r={2} fill="#94a3b8" />
        </svg>

        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex items-center gap-1">
            <input
              type="text"
              value={text}
              onFocus={() => setIsEditing(true)}
              onChange={(e) => setText(e.target.value)}
              onBlur={() => commitText(text)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  commitText(text);
                  e.currentTarget.blur();
                } else if (e.key === 'Escape') {
                  setText(formatEngineeringValue(value, '', 3));
                  setIsEditing(false);
                  e.currentTarget.blur();
                }
              }}
              className="w-full min-w-0 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2 py-1 font-mono text-xs text-[var(--text-primary)] outline-none focus:border-cyan-400"
              aria-label={`${spec.label} value`}
            />
            {spec.unit && (
              <span className="shrink-0 font-mono text-[11px] font-medium text-[var(--text-muted)]">
                {spec.unit}
              </span>
            )}
          </div>

          <input
            type="range"
            min={0}
            max={1000}
            value={Math.round(norm * 1000)}
            onChange={(e) => {
              const t = Number(e.target.value) / 1000;
              onChange(normToValue(t, min, max, isLog, spec.step));
            }}
            className="h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-slate-700 accent-cyan-400"
            aria-label={`${spec.label} slider`}
          />
        </div>
      </div>

      {spec.description && !compact && (
        <p className="mt-1.5 text-[10px] leading-snug text-[var(--text-muted)]">
          {spec.description}
        </p>
      )}
    </div>
  );
};
