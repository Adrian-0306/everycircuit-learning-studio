import { useEffect, useMemo, useRef, useState } from 'react';
import { formatEngineeringValue } from '../../engine/componentCatalog';

const MU_0 = 4 * Math.PI * 1e-7;

function useIsDarkMode(): boolean {
  const [dark, setDark] = useState(() =>
    typeof document !== 'undefined'
      ? document.documentElement.classList.contains('dark')
      : true,
  );
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const obs = new MutationObserver(() => {
      setDark(document.documentElement.classList.contains('dark'));
    });
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => obs.disconnect();
  }, []);
  return dark;
}

export function MagneticCircuitVisualizer() {
  const isDark = useIsDarkMode();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [turns, setTurns] = useState(400); // N
  const [current, setCurrent] = useState(1.5); // I (A)
  const [lCoreCm, setLCoreCm] = useState(30); // l_core (cm)
  const [lGapMm, setLGapMm] = useState(1.0); // l_gap (mm)
  const [areaCm2, setAreaCm2] = useState(6); // A (cm^2)
  const [muR, setMuR] = useState(1200); // relative permeability
  const [dPhiDtMs, setDPhiDtMs] = useState(120); // dPhi/dt (mWb/s)

  const metrics = useMemo(() => {
    const lCore = lCoreCm * 1e-2;
    const lGap = lGapMm * 1e-3;
    const area = areaCm2 * 1e-4;
    const mmf = turns * current;
    const sCore = lCore / (MU_0 * muR * area);
    const sGap = lGap / (MU_0 * area);
    const sTotal = sCore + sGap;
    const flux = sTotal > 0 ? mmf / sTotal : 0; // Wb
    const bField = area > 0 ? flux / area : 0; // T
    // Soft-iron saturation model (Fröhlich/tanh curve) for B-H plot reference
    const bSat = 1.65;
    const hCoreLinear = bField / (MU_0 * muR);
    const hAt = lCore > 0 ? (mmf - (bField / MU_0) * lGap) / lCore : 0;
    const bNonlinear = bSat * Math.tanh((MU_0 * muR * Math.max(0, hAt)) / bSat);
    const emf = turns * (dPhiDtMs * 1e-3);
    const gapSharePct = sTotal > 0 ? (sGap / sTotal) * 100 : 0;

    return {
      lCore,
      lGap,
      area,
      mmf,
      sCore,
      sGap,
      sTotal,
      flux,
      bField,
      bSat,
      hCoreLinear,
      hAt,
      bNonlinear,
      emf,
      gapSharePct,
    };
  }, [turns, current, lCoreCm, lGapMm, areaCm2, muR, dPhiDtMs]);

  // Draw B-H magnetization curve on Canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = 380;
    const h = 230;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const bg = isDark ? '#060a10' : '#f8fafc';
    const grid = isDark ? '#162235' : '#e2e8f0';
    const axis = isDark ? '#475569' : '#64748b';
    const textCol = isDark ? '#cbd5e1' : '#334155';
    const curveCol = isDark ? '#22d3ee' : '#0284c7';
    const satLineCol = isDark ? '#f59e0b' : '#d97706';
    const dotCol = '#10b981';

    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    const pad = { left: 48, right: 20, top: 22, bottom: 38 };
    const pw = w - pad.left - pad.right;
    const ph = h - pad.top - pad.bottom;

    const hMax = Math.max(2500, Math.ceil(metrics.hAt * 1.25 / 500) * 500);
    const bMax = 2.0;

    const xOf = (hv: number) => pad.left + (Math.min(hMax, Math.max(0, hv)) / hMax) * pw;
    const yOf = (bv: number) => pad.top + ph - (Math.min(bMax, Math.max(0, bv)) / bMax) * ph;

    // Grid
    ctx.strokeStyle = grid;
    ctx.lineWidth = 1;
    for (let i = 0; i <= 5; i++) {
      const gx = pad.left + (i / 5) * pw;
      ctx.beginPath();
      ctx.moveTo(gx, pad.top);
      ctx.lineTo(gx, pad.top + ph);
      ctx.stroke();

      const gy = pad.top + (i / 5) * ph;
      ctx.beginPath();
      ctx.moveTo(pad.left, gy);
      ctx.lineTo(pad.left + pw, gy);
      ctx.stroke();
    }

    // Axes
    ctx.strokeStyle = axis;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(pad.left, pad.top);
    ctx.lineTo(pad.left, pad.top + ph);
    ctx.lineTo(pad.left + pw, pad.top + ph);
    ctx.stroke();

    // Saturation reference line (1.65 T)
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = satLineCol;
    ctx.lineWidth = 1;
    const ySat = yOf(metrics.bSat);
    ctx.beginPath();
    ctx.moveTo(pad.left, ySat);
    ctx.lineTo(pad.left + pw, ySat);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = satLineCol;
    ctx.font = '10px ui-monospace, monospace';
    ctx.fillText('Bsat ≈ 1.65 T', pad.left + pw - 80, ySat - 4);

    // Linear approximation line (constant μ_r)
    ctx.setLineDash([3, 3]);
    ctx.strokeStyle = isDark ? '#64748b' : '#94a3b8';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    const hLinEnd = Math.min(hMax, bMax / (MU_0 * muR));
    ctx.moveTo(xOf(0), yOf(0));
    ctx.lineTo(xOf(hLinEnd), yOf(MU_0 * muR * hLinEnd));
    ctx.stroke();
    ctx.setLineDash([]);

    // Nonlinear B-H curve
    ctx.strokeStyle = curveCol;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    const steps = 120;
    for (let i = 0; i <= steps; i++) {
      const hv = (i / steps) * hMax;
      const bv = metrics.bSat * Math.tanh((MU_0 * muR * hv) / metrics.bSat);
      if (i === 0) ctx.moveTo(xOf(hv), yOf(bv));
      else ctx.lineTo(xOf(hv), yOf(bv));
    }
    ctx.stroke();

    // Operating point dot on nonlinear curve
    const px = xOf(metrics.hAt);
    const py = yOf(metrics.bNonlinear);

    ctx.setLineDash([3, 3]);
    ctx.strokeStyle = dotCol;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(px, pad.top + ph);
    ctx.lineTo(px, py);
    ctx.lineTo(pad.left, py);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = dotCol;
    ctx.beginPath();
    ctx.arc(px, py, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = isDark ? '#ffffff' : '#0f172a';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Labels
    ctx.fillStyle = textCol;
    ctx.font = '10px ui-monospace, monospace';
    ctx.textAlign = 'right';
    for (let i = 0; i <= 4; i++) {
      const bv = (i / 4) * bMax;
      ctx.fillText(bv.toFixed(1), pad.left - 6, yOf(bv) + 3);
    }
    ctx.textAlign = 'center';
    for (let i = 0; i <= 4; i++) {
      const hv = (i / 4) * hMax;
      ctx.fillText(String(Math.round(hv)), xOf(hv), pad.top + ph + 14);
    }
    ctx.font = '11px ui-sans-serif, system-ui, sans-serif';
    ctx.fillText('Field Strength H (At/m)', pad.left + pw / 2, h - 8);

    ctx.save();
    ctx.translate(14, pad.top + ph / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.textAlign = 'center';
    ctx.fillText('Flux Density B (T)', 0, 0);
    ctx.restore();

    ctx.textAlign = 'left';
    ctx.font = '10px ui-monospace, monospace';
    ctx.fillStyle = dotCol;
    ctx.fillText(
      `Op: (${Math.round(metrics.hAt)} At/m, ${metrics.bNonlinear.toFixed(2)} T)`,
      pad.left + 8,
      pad.top + 12,
    );
  }, [isDark, metrics, muR]);

  const gapDeg = Math.min(28, lGapMm * 2.6);
  const animDuration = Math.max(0.45, 3.2 - Math.min(2.6, metrics.bField * 1.4));
  const coilTurnsShown = Math.min(10, Math.max(4, Math.round(turns / 180)));

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-5 shadow-sm text-slate-900 dark:text-slate-100">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <div>
          <h3 className="text-base font-semibold tracking-tight">
            Magnetic Circuit &amp; Faraday Induction Lab
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            John Bird Ch. 9–11 · Toroidal core with variable air gap, B-H curve saturation &amp; EMF.
          </p>
        </div>
        <span className="text-[11px] font-mono px-2.5 py-1 rounded-full bg-amber-100 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-300/60 dark:border-amber-700/50">
          Gap carries {metrics.gapSharePct.toFixed(0)}% of total reluctance
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-4">
        {/* Toroidal Core SVG */}
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 p-3 flex flex-col items-center justify-center">
          <svg viewBox="0 0 280 230" className="w-full max-w-[300px]" role="img" aria-label="Toroidal magnetic core with air gap and coil">
            <defs>
              <style>{`
                @keyframes fluxSpin {
                  from { stroke-dashoffset: 0; }
                  to { stroke-dashoffset: -40; }
                }
              `}</style>
            </defs>

            {/* Core ring with air gap cutout on the right side */}
            <circle
              cx="140"
              cy="115"
              r="72"
              fill="none"
              stroke={isDark ? '#334155' : '#64748b'}
              strokeWidth="30"
              strokeDasharray={`${2 * Math.PI * 72 * (1 - gapDeg / 360)} ${2 * Math.PI * 72 * (gapDeg / 360)}`}
              transform={`rotate(${gapDeg / 2} 140 115)`}
            />

            {/* Animated magnetic flux line */}
            <circle
              cx="140"
              cy="115"
              r="72"
              fill="none"
              stroke={isDark ? '#22d3ee' : '#0284c7'}
              strokeWidth="3"
              strokeDasharray="10 10"
              opacity={Math.min(1, 0.25 + metrics.bField * 0.55)}
              style={{
                animation: `fluxSpin ${animDuration}s linear infinite`,
              }}
            />

            {/* Copper coil windings along left side of toroid */}
            {Array.from({ length: coilTurnsShown }).map((_, i) => {
              const angle = ((115 + (i / Math.max(1, coilTurnsShown - 1)) * 130) * Math.PI) / 180;
              const x1 = 140 + 52 * Math.cos(angle);
              const y1 = 115 + 52 * Math.sin(angle);
              const x2 = 140 + 92 * Math.cos(angle);
              const y2 = 115 + 92 * Math.sin(angle);
              return (
                <line
                  key={i}
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke="#d97706"
                  strokeWidth="5"
                  strokeLinecap="round"
                />
              );
            })}

            {/* Current leads */}
            <path d="M 30 92 L 58 92" stroke="#f59e0b" strokeWidth="2.5" />
            <path d="M 30 138 L 58 138" stroke="#f59e0b" strokeWidth="2.5" />
            <text x="12" y="96" fontSize="11" fontFamily="ui-monospace, monospace" fill="#f59e0b">
              I+
            </text>
            <text x="12" y="142" fontSize="11" fontFamily="ui-monospace, monospace" fill="#f59e0b">
              I−
            </text>

            {/* Air gap label */}
            {lGapMm > 0 && (
              <>
                <line x1="212" y1="108" x2="232" y2="108" stroke="#ef4444" strokeWidth="1" />
                <line x1="212" y1="122" x2="232" y2="122" stroke="#ef4444" strokeWidth="1" />
                <text x="236" y="114" fontSize="10" fontFamily="ui-monospace, monospace" fill="#ef4444">
                  l_g
                </text>
                <text x="236" y="126" fontSize="9.5" fontFamily="ui-monospace, monospace" fill="#ef4444">
                  {lGapMm.toFixed(1)}mm
                </text>
              </>
            )}

            {/* Center label */}
            <text
              x="140"
              y="108"
              textAnchor="middle"
              fontSize="12"
              fontWeight="600"
              fontFamily="ui-monospace, monospace"
              className="fill-slate-800 dark:fill-slate-100"
            >
              Φ = {formatEngineeringValue(metrics.flux, 'Wb', 3)}
            </text>
            <text
              x="140"
              y="126"
              textAnchor="middle"
              fontSize="10.5"
              fontFamily="ui-monospace, monospace"
              className="fill-sky-600 dark:fill-cyan-400"
            >
              B = {metrics.bField.toFixed(3)} T
            </text>
            <text
              x="140"
              y="218"
              textAnchor="middle"
              fontSize="10.5"
              fontFamily="ui-sans-serif, system-ui, sans-serif"
              className="fill-slate-500 dark:fill-slate-400"
            >
              N = {turns} turns · μr = {muR} · A = {areaCm2} cm²
            </text>
          </svg>
        </div>

        {/* B-H Magnetization Curve Canvas */}
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 p-3 flex flex-col justify-center">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5 px-1">
            B–H Magnetization Curve (Soft Iron Reference)
          </div>
          <canvas
            ref={canvasRef}
            className="w-full h-auto rounded border border-slate-200 dark:border-slate-800"
          />
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5 px-1">
            Solid curve: nonlinear saturation · Dashed diagonal: linear μ₀μr slope · Green dot: core operating point.
          </div>
        </div>
      </div>

      {/* Metrics grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 mb-4">
        {[
          { label: 'MMF (N·I)', value: `${metrics.mmf.toFixed(1)} At` },
          { label: 'Core Rel. Sc', value: formatEngineeringValue(metrics.sCore, 'At/Wb', 3) },
          { label: 'Gap Rel. Sg', value: formatEngineeringValue(metrics.sGap, 'At/Wb', 3) },
          { label: 'Total Rel. S', value: formatEngineeringValue(metrics.sTotal, 'At/Wb', 3) },
          { label: 'Flux Φ', value: formatEngineeringValue(metrics.flux, 'Wb', 3) },
          { label: 'Faraday EMF', value: formatEngineeringValue(metrics.emf, 'V', 3), accent: true },
        ].map((m) => (
          <div
            key={m.label}
            className={`rounded-lg border p-2.5 ${
              m.accent
                ? 'border-sky-300 dark:border-cyan-700/70 bg-sky-50 dark:bg-cyan-950/35'
                : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50'
            }`}
          >
            <div className="text-[10.5px] uppercase tracking-wider text-slate-500 dark:text-slate-400 font-medium">
              {m.label}
            </div>
            <div className="text-sm font-mono font-bold mt-0.5">{m.value}</div>
          </div>
        ))}
      </div>

      {/* Sliders */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
        <SliderControl label="Turns (N)" value={turns} min={50} max={2000} step={10} display={`${turns}`} onChange={setTurns} />
        <SliderControl label="Current (I)" value={current} min={0.1} max={10} step={0.1} display={`${current.toFixed(1)} A`} onChange={setCurrent} />
        <SliderControl label="Core Length (l_c)" value={lCoreCm} min={5} max={100} step={1} display={`${lCoreCm} cm`} onChange={setLCoreCm} />
        <SliderControl label="Air Gap (l_g)" value={lGapMm} min={0} max={10} step={0.1} display={`${lGapMm.toFixed(1)} mm`} onChange={setLGapMm} />
        <SliderControl label="Core Area (A)" value={areaCm2} min={1} max={50} step={0.5} display={`${areaCm2} cm²`} onChange={setAreaCm2} />
        <SliderControl label="Rel. Perm. (μr)" value={muR} min={100} max={5000} step={50} display={`${muR}`} onChange={setMuR} />
        <SliderControl label="dΦ/dt" value={dPhiDtMs} min={0} max={500} step={5} display={`${dPhiDtMs} mWb/s`} onChange={setDPhiDtMs} />
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 px-3 py-2 flex flex-col justify-center">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Flux Density (Linear)</div>
          <div className="font-mono font-semibold text-sm">
            {metrics.bField.toFixed(3)} T {metrics.bField > metrics.bSat ? '⚠ Saturating' : ''}
          </div>
        </div>
      </div>
    </div>
  );
}

function SliderControl({
  label,
  value,
  min,
  max,
  step,
  display,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  display: string;
  onChange: (v: number) => void;
}) {
  return (
    <label className="block rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 px-3 py-2">
      <div className="flex items-center justify-between gap-2 mb-1">
        <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">{label}</span>
        <span className="font-mono text-[11px] font-semibold text-sky-600 dark:text-cyan-400">{display}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-sky-600 dark:accent-cyan-400 cursor-pointer"
      />
    </label>
  );
}
