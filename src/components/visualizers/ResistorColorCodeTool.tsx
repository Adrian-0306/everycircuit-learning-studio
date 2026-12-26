import { useMemo, useState } from 'react';
import { formatEngineeringValue } from '../../engine/componentCatalog';

interface ColorBand {
  id: string;
  name: string;
  hex: string;
  textHex: string;
  digit?: number;
  multiplier?: number;
  tolerance?: number;
  tempCoeff?: string;
}

const COLOR_BANDS: ColorBand[] = [
  { id: 'black', name: 'Black', hex: '#1e1e20', textHex: '#f8fafc', digit: 0, multiplier: 1 },
  { id: 'brown', name: 'Brown', hex: '#7c3f1d', textHex: '#ffffff', digit: 1, multiplier: 10, tolerance: 1, tempCoeff: '100 ppm/K' },
  { id: 'red', name: 'Red', hex: '#dc2626', textHex: '#ffffff', digit: 2, multiplier: 100, tolerance: 2, tempCoeff: '50 ppm/K' },
  { id: 'orange', name: 'Orange', hex: '#ea580c', textHex: '#ffffff', digit: 3, multiplier: 1e3, tempCoeff: '15 ppm/K' },
  { id: 'yellow', name: 'Yellow', hex: '#eab308', textHex: '#111827', digit: 4, multiplier: 1e4, tempCoeff: '25 ppm/K' },
  { id: 'green', name: 'Green', hex: '#16a34a', textHex: '#ffffff', digit: 5, multiplier: 1e5, tolerance: 0.5 },
  { id: 'blue', name: 'Blue', hex: '#2563eb', textHex: '#ffffff', digit: 6, multiplier: 1e6, tolerance: 0.25 },
  { id: 'violet', name: 'Violet', hex: '#7c3aed', textHex: '#ffffff', digit: 7, multiplier: 1e7, tolerance: 0.1 },
  { id: 'grey', name: 'Grey', hex: '#64748b', textHex: '#ffffff', digit: 8, multiplier: 1e8, tolerance: 0.05 },
  { id: 'white', name: 'White', hex: '#f1f5f9', textHex: '#0f172a', digit: 9, multiplier: 1e9 },
  { id: 'gold', name: 'Gold', hex: '#d4a017', textHex: '#111827', multiplier: 0.1, tolerance: 5 },
  { id: 'silver', name: 'Silver', hex: '#9ca3af', textHex: '#111827', multiplier: 0.01, tolerance: 10 },
];

const BAND_BY_ID: Record<string, ColorBand> = Object.fromEntries(
  COLOR_BANDS.map((b) => [b.id, b]),
);

const DIGIT_BANDS = COLOR_BANDS.filter((b) => b.digit !== undefined);
const FIRST_DIGIT_BANDS = DIGIT_BANDS.filter((b) => b.digit !== 0);
const MULTIPLIER_BANDS = COLOR_BANDS.filter((b) => b.multiplier !== undefined);
const TOLERANCE_BANDS = COLOR_BANDS.filter((b) => b.tolerance !== undefined);

interface Preset {
  label: string;
  bands4: [string, string, string, string];
  bands5: [string, string, string, string, string];
}

const PRESETS: Preset[] = [
  { label: '100 Ω', bands4: ['brown', 'black', 'brown', 'gold'], bands5: ['brown', 'black', 'black', 'black', 'brown'] },
  { label: '220 Ω', bands4: ['red', 'red', 'brown', 'gold'], bands5: ['red', 'red', 'black', 'black', 'brown'] },
  { label: '470 Ω', bands4: ['yellow', 'violet', 'brown', 'gold'], bands5: ['yellow', 'violet', 'black', 'black', 'brown'] },
  { label: '1 kΩ', bands4: ['brown', 'black', 'red', 'gold'], bands5: ['brown', 'black', 'black', 'brown', 'brown'] },
  { label: '4.7 kΩ', bands4: ['yellow', 'violet', 'red', 'gold'], bands5: ['yellow', 'violet', 'black', 'brown', 'brown'] },
  { label: '10 kΩ', bands4: ['brown', 'black', 'orange', 'gold'], bands5: ['brown', 'black', 'black', 'red', 'brown'] },
  { label: '47 kΩ', bands4: ['yellow', 'violet', 'orange', 'gold'], bands5: ['yellow', 'violet', 'black', 'red', 'brown'] },
  { label: '100 kΩ', bands4: ['brown', 'black', 'yellow', 'gold'], bands5: ['brown', 'black', 'black', 'orange', 'brown'] },
  { label: '1 MΩ', bands4: ['brown', 'black', 'green', 'gold'], bands5: ['brown', 'black', 'black', 'yellow', 'brown'] },
];

export function ResistorColorCodeTool() {
  const [mode, setMode] = useState<4 | 5>(4);
  const [d1, setD1] = useState('yellow');
  const [d2, setD2] = useState('violet');
  const [d3, setD3] = useState('black');
  const [mult, setMult] = useState('red');
  const [tol, setTol] = useState('gold');

  const calc = useMemo(() => {
    const b1 = BAND_BY_ID[d1]?.digit ?? 4;
    const b2 = BAND_BY_ID[d2]?.digit ?? 7;
    const b3 = BAND_BY_ID[d3]?.digit ?? 0;
    const m = BAND_BY_ID[mult]?.multiplier ?? 100;
    const t = BAND_BY_ID[tol]?.tolerance ?? 5;

    const sig = mode === 4 ? b1 * 10 + b2 : b1 * 100 + b2 * 10 + b3;
    const nominal = sig * m;
    const minVal = nominal * (1 - t / 100);
    const maxVal = nominal * (1 + t / 100);

    return { sig, m, t, nominal, minVal, maxVal };
  }, [mode, d1, d2, d3, mult, tol]);

  const applyPreset = (p: Preset) => {
    if (mode === 4) {
      setD1(p.bands4[0]);
      setD2(p.bands4[1]);
      setMult(p.bands4[2]);
      setTol(p.bands4[3]);
    } else {
      setD1(p.bands5[0]);
      setD2(p.bands5[1]);
      setD3(p.bands5[2]);
      setMult(p.bands5[3]);
      setTol(p.bands5[4]);
    }
  };

  const activeBands =
    mode === 4
      ? [
          { label: '1st', id: d1, x: 186, width: 20, role: 'Digit' },
          { label: '2nd', id: d2, x: 224, width: 20, role: 'Digit' },
          { label: 'Mult', id: mult, x: 262, width: 20, role: 'Multiplier' },
          { label: 'Tol', id: tol, x: 334, width: 18, role: 'Tolerance' },
        ]
      : [
          { label: '1st', id: d1, x: 174, width: 18, role: 'Digit' },
          { label: '2nd', id: d2, x: 206, width: 18, role: 'Digit' },
          { label: '3rd', id: d3, x: 238, width: 18, role: 'Digit' },
          { label: 'Mult', id: mult, x: 270, width: 18, role: 'Multiplier' },
          { label: 'Tol', id: tol, x: 336, width: 18, role: 'Tolerance' },
        ];

  const columns: Array<{
    key: string;
    title: string;
    selected: string;
    options: ColorBand[];
    onSelect: (id: string) => void;
    formatHint: (b: ColorBand) => string;
  }> = [
    {
      key: 'd1',
      title: '1st Digit',
      selected: d1,
      options: FIRST_DIGIT_BANDS,
      onSelect: setD1,
      formatHint: (b) => String(b.digit ?? ''),
    },
    {
      key: 'd2',
      title: '2nd Digit',
      selected: d2,
      options: DIGIT_BANDS,
      onSelect: setD2,
      formatHint: (b) => String(b.digit ?? ''),
    },
    ...(mode === 5
      ? [
          {
            key: 'd3',
            title: '3rd Digit',
            selected: d3,
            options: DIGIT_BANDS,
            onSelect: setD3,
            formatHint: (b: ColorBand) => String(b.digit ?? ''),
          },
        ]
      : []),
    {
      key: 'mult',
      title: 'Multiplier',
      selected: mult,
      options: MULTIPLIER_BANDS,
      onSelect: setMult,
      formatHint: (b) =>
        b.multiplier !== undefined ? `×${formatEngineeringValue(b.multiplier, '', 2)}` : '',
    },
    {
      key: 'tol',
      title: 'Tolerance',
      selected: tol,
      options: TOLERANCE_BANDS,
      onSelect: setTol,
      formatHint: (b) => (b.tolerance !== undefined ? `±${b.tolerance}%` : ''),
    },
  ];

  const bodyFill = mode === 4 ? 'url(#resBodyBeige)' : 'url(#resBodyBlue)';

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-5 shadow-sm text-slate-900 dark:text-slate-100">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h3 className="text-base font-semibold tracking-tight">
            Resistor Color Code Decoder
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            John Bird Ch. 5 · Click bands or use a common E12 preset for reverse lookup.
          </p>
        </div>
        <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 p-0.5 text-xs font-medium">
          <button
            type="button"
            onClick={() => setMode(4)}
            className={`px-3 py-1 rounded-md transition ${
              mode === 4
                ? 'bg-white dark:bg-slate-900 text-sky-600 dark:text-cyan-400 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            4-Band (Carbon)
          </button>
          <button
            type="button"
            onClick={() => setMode(5)}
            className={`px-3 py-1 rounded-md transition ${
              mode === 5
                ? 'bg-white dark:bg-slate-900 text-sky-600 dark:text-cyan-400 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            5-Band (Precision)
          </button>
        </div>
      </div>

      {/* Live SVG Resistor */}
      <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 p-3 mb-4">
        <svg viewBox="0 0 540 135" className="w-full max-w-2xl mx-auto block" role="img" aria-label="Resistor color bands diagram">
          <defs>
            <linearGradient id="leadMetal" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#f8fafc" />
              <stop offset="45%" stopColor="#94a3b8" />
              <stop offset="100%" stopColor="#475569" />
            </linearGradient>
            <linearGradient id="resBodyBeige" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#f6e6c8" />
              <stop offset="30%" stopColor="#e6c893" />
              <stop offset="78%" stopColor="#c79e61" />
              <stop offset="100%" stopColor="#946e38" />
            </linearGradient>
            <linearGradient id="resBodyBlue" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#7dd3fc" />
              <stop offset="30%" stopColor="#38bdf8" />
              <stop offset="78%" stopColor="#0284c7" />
              <stop offset="100%" stopColor="#0c4a6e" />
            </linearGradient>
            <linearGradient id="bandSheen" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.45" />
              <stop offset="28%" stopColor="#ffffff" stopOpacity="0.08" />
              <stop offset="75%" stopColor="#000000" stopOpacity="0.08" />
              <stop offset="100%" stopColor="#000000" stopOpacity="0.38" />
            </linearGradient>
          </defs>

          {/* Axial leads */}
          <rect x="20" y="55" width="500" height="12" rx="6" fill="url(#leadMetal)" />

          {/* Resistor ceramic body */}
          <path
            d="M 140 28 C 155 20, 170 20, 182 28 L 358 28 C 370 20, 385 20, 400 28 C 412 36, 412 86, 400 94 C 385 102, 370 102, 358 94 L 182 94 C 170 102, 155 102, 140 94 C 128 86, 128 36, 140 28 Z"
            fill={bodyFill}
            stroke="rgba(15,23,42,0.35)"
            strokeWidth="1.5"
          />

          {/* Painted color bands */}
          {activeBands.map((band) => {
            const info = BAND_BY_ID[band.id];
            const cx = band.x + band.width / 2;
            return (
              <g key={band.label}>
                <rect x={band.x} y="28" width={band.width} height="66" fill={info.hex} />
                <rect x={band.x} y="28" width={band.width} height="66" fill="url(#bandSheen)" />
                <line x1={cx} y1="96" x2={cx} y2="112" stroke="currentColor" strokeOpacity="0.35" strokeWidth="1.2" />
                <text
                  x={cx}
                  y="125"
                  textAnchor="middle"
                  className="fill-slate-600 dark:fill-slate-400"
                  fontSize="11"
                  fontFamily="ui-monospace, monospace"
                >
                  {band.label}: {info.name}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Readouts */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
        <div className="rounded-lg border border-sky-200 dark:border-cyan-800/70 bg-sky-50 dark:bg-cyan-950/30 p-3">
          <div className="text-[11px] uppercase tracking-wider text-sky-700 dark:text-cyan-400 font-medium">
            Nominal
          </div>
          <div className="text-lg font-mono font-bold text-slate-900 dark:text-white">
            {formatEngineeringValue(calc.nominal, 'Ω', 3)}
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 p-3">
          <div className="text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400 font-medium">
            Tolerance
          </div>
          <div className="text-lg font-mono font-bold">±{calc.t}%</div>
        </div>
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 p-3">
          <div className="text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400 font-medium">
            Min Value
          </div>
          <div className="text-base font-mono font-semibold">
            {formatEngineeringValue(calc.minVal, 'Ω', 4)}
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 p-3">
          <div className="text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400 font-medium">
            Max Value
          </div>
          <div className="text-base font-mono font-semibold">
            {formatEngineeringValue(calc.maxVal, 'Ω', 4)}
          </div>
        </div>
      </div>

      {/* Formula line */}
      <div className="text-xs font-mono text-slate-600 dark:text-slate-400 mb-4 px-1">
        Calculation: {calc.sig} × {formatEngineeringValue(calc.m, '', 2)} ={' '}
        <span className="text-sky-600 dark:text-cyan-400 font-semibold">
          {formatEngineeringValue(calc.nominal, 'Ω', 4)} ±{calc.t}%
        </span>
      </div>

      {/* Quick Reverse-Lookup Presets */}
      <div className="mb-4">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
          Quick Standard Values (Reverse Lookup)
        </div>
        <div className="flex flex-wrap gap-1.5">
          {PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => applyPreset(p)}
              className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:border-sky-400 dark:hover:border-cyan-500 hover:text-sky-600 dark:hover:text-cyan-300 text-xs font-mono transition"
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* Color Selector Columns */}
      <div className={`grid gap-3 ${mode === 4 ? 'grid-cols-2 md:grid-cols-4' : 'grid-cols-2 md:grid-cols-5'}`}>
        {columns.map((col) => (
          <div
            key={col.key}
            className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-2"
          >
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2 px-1">
              {col.title}
            </div>
            <div className="space-y-1 max-h-60 overflow-y-auto pr-0.5">
              {col.options.map((band) => {
                const isSelected = col.selected === band.id;
                return (
                  <button
                    key={band.id}
                    type="button"
                    onClick={() => col.onSelect(band.id)}
                    className={`w-full flex items-center justify-between gap-2 px-2 py-1 rounded text-xs transition border ${
                      isSelected
                        ? 'border-sky-500 dark:border-cyan-400 ring-1 ring-sky-400/50 bg-sky-50 dark:bg-cyan-950/40 font-semibold'
                        : 'border-transparent hover:bg-slate-200/70 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span className="flex items-center gap-1.5 min-w-0">
                      <span
                        className="w-3.5 h-3.5 rounded-sm shrink-0 border border-black/25"
                        style={{ backgroundColor: band.hex }}
                      />
                      <span className="truncate">{band.name}</span>
                    </span>
                    <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
                      {col.formatHint(band)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
