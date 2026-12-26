import { formatEngineeringValue } from '../engine/componentCatalog';
import {
  GRID_PX,
  type CircuitComponent,
  type ComponentSimState,
  type Rotation,
} from '../engine/types';
import { clamp } from './geometry';

export interface LedColorSpec {
  name: string;
  hex: string;
  core: string;
  glow: string;
}

export const LED_PALETTE: LedColorSpec[] = [
  { name: 'Red', hex: '#ef4444', core: '#fca5a5', glow: 'rgba(239, 68, 68, 0.9)' },
  { name: 'Green', hex: '#22c55e', core: '#bbf7d0', glow: 'rgba(34, 197, 94, 0.9)' },
  { name: 'Blue', hex: '#38bdf8', core: '#bae6fd', glow: 'rgba(56, 189, 248, 0.9)' },
  { name: 'Yellow', hex: '#facc15', core: '#fef08a', glow: 'rgba(250, 204, 21, 0.9)' },
  { name: 'Amber', hex: '#f59e0b', core: '#fde68a', glow: 'rgba(245, 158, 11, 0.9)' },
];

export function getLedColor(colorIdx: number | undefined): LedColorSpec {
  const idx = Math.round(colorIdx ?? 0);
  return LED_PALETTE[clamp(idx, 0, LED_PALETTE.length - 1)];
}

/**
 * Continuous voltage-to-color ramp:
 * -10 V (crimson #ef4444) -> 0 V (slate #94a3b8) -> +10 V (emerald #10b981)
 */
export function voltageToColor(voltage: number, alpha = 1): string {
  const v = Number.isFinite(voltage) ? clamp(voltage, -10, 10) : 0;
  let r: number;
  let g: number;
  let b: number;

  if (v >= 0) {
    const t = v / 10;
    // #94a3b8 (148,163,184) -> #10b981 (16,185,129)
    r = Math.round(148 + (16 - 148) * t);
    g = Math.round(163 + (185 - 163) * t);
    b = Math.round(184 + (129 - 184) * t);
  } else {
    const t = -v / 10;
    // #94a3b8 (148,163,184) -> #ef4444 (239,68,68)
    r = Math.round(148 + (239 - 148) * t);
    g = Math.round(163 + (68 - 163) * t);
    b = Math.round(184 + (68 - 184) * t);
  }

  return alpha < 1 ? `rgba(${r}, ${g}, ${b}, ${alpha})` : `rgb(${r}, ${g}, ${b})`;
}

export interface SymbolDrawOptions {
  selected?: boolean;
  hovered?: boolean;
  simTime?: number;
  ghost?: boolean;
}

const SLATE_FILL = '#0f172a';
const SLATE_FILL_ALT = '#141e30';
const STROKE_BODY = '#cbd5e1';
const STROKE_ACCENT = '#38bdf8';
const TEXT_LIGHT = '#e2e8f0';
const TEXT_MUTED = '#94a3b8';

const SEGMENT_MAP: number[] = [
  0x3f, // 0
  0x06, // 1
  0x5b, // 2
  0x4f, // 3
  0x66, // 4
  0x6d, // 5
  0x7d, // 6
  0x07, // 7
  0x7f, // 8
  0x6f, // 9
  0x77, // A
  0x7c, // b
  0x39, // C
  0x5e, // d
  0x79, // E
  0x71, // F
];

function drawLead(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  voltage: number,
  lineWidth = 2.4,
): void {
  ctx.save();
  ctx.strokeStyle = voltageToColor(voltage);
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.restore();
}

function drawUprightText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  rotation: Rotation,
  flipX: boolean | undefined,
  opts?: {
    font?: string;
    color?: string;
    align?: CanvasTextAlign;
    baseline?: CanvasTextBaseline;
  },
): void {
  ctx.save();
  ctx.translate(x, y);
  if (flipX) ctx.scale(-1, 1);
  ctx.rotate((-rotation * Math.PI) / 180);
  ctx.font = opts?.font ?? '600 10px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillStyle = opts?.color ?? TEXT_LIGHT;
  ctx.textAlign = opts?.align ?? 'center';
  ctx.textBaseline = opts?.baseline ?? 'middle';
  ctx.fillText(text, 0, 0);
  ctx.restore();
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function strokeAndFillBody(
  ctx: CanvasRenderingContext2D,
  strokeColor: string,
  fillColor = SLATE_FILL,
  lineWidth = 2,
): void {
  ctx.fillStyle = fillColor;
  ctx.fill();
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = lineWidth;
  ctx.stroke();
}

function drawGlowCircle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  color: string,
  intensity: number,
): void {
  if (intensity <= 0.02) return;
  const g = ctx.createRadialGradient(x, y, radius * 0.1, x, y, radius);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.save();
  ctx.globalAlpha = clamp(intensity, 0, 1);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawSevenSegment(
  ctx: CanvasRenderingContext2D,
  mask: number,
  cx: number,
  cy: number,
  color: LedColorSpec,
  active: boolean,
): void {
  const w = 18;
  const h = 16;
  const t = 2.8;
  const offColor = 'rgba(51, 65, 85, 0.35)';

  const segs: Array<[number, number, number, number]> = [
    [cx - w / 2 + 2, cy - h - t / 2, w - 4, t], // a (top)
    [cx + w / 2 - t / 2, cy - h + 2, t, h - 3], // b (top-right)
    [cx + w / 2 - t / 2, cy + 1, t, h - 3], // c (bot-right)
    [cx - w / 2 + 2, cy + h - t / 2, w - 4, t], // d (bottom)
    [cx - w / 2 - t / 2, cy + 1, t, h - 3], // e (bot-left)
    [cx - w / 2 - t / 2, cy - h + 2, t, h - 3], // f (top-left)
    [cx - w / 2 + 2, cy - t / 2, w - 4, t], // g (middle)
  ];

  ctx.save();
  for (let i = 0; i < 7; i++) {
    const lit = (mask & (1 << i)) !== 0;
    const [x, y, sw, sh] = segs[i];
    if (lit && active) {
      ctx.shadowColor = color.hex;
      ctx.shadowBlur = 10;
      ctx.fillStyle = color.hex;
    } else {
      ctx.shadowBlur = 0;
      ctx.fillStyle = offColor;
    }
    roundRectPath(ctx, x, y, sw, sh, 1.4);
    ctx.fill();
  }
  ctx.restore();
}

export function drawComponentSymbol(
  ctx: CanvasRenderingContext2D,
  comp: CircuitComponent,
  sim: ComponentSimState | undefined,
  opts: SymbolDrawOptions = {},
): void {
  const G = GRID_PX;
  const pv = sim?.pinVoltages ?? {};
  const extra = sim?.extra ?? {};
  const strokeBase = opts.selected
    ? '#22d3ee'
    : opts.hovered
      ? '#7dd3fc'
      : STROKE_BODY;

  ctx.save();
  if (opts.ghost) {
    ctx.globalAlpha = 0.6;
  }

  ctx.translate(comp.x * G, comp.y * G);
  ctx.rotate((comp.rotation * Math.PI) / 180);
  if (comp.flipX) {
    ctx.scale(-1, 1);
  }

  // Selection halo under symbol
  if (opts.selected && !opts.ghost) {
    ctx.save();
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.32)';
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, 1.35 * G, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  switch (comp.type) {
    // ===================== SOURCES (5) =====================
    case 'ground': {
      drawLead(ctx, 0, -G, 0, -2, pv.gnd ?? 0);
      ctx.strokeStyle = voltageToColor(0);
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-14, -2);
      ctx.lineTo(14, -2);
      ctx.moveTo(-9, 5);
      ctx.lineTo(9, 5);
      ctx.moveTo(-4, 12);
      ctx.lineTo(4, 12);
      ctx.stroke();
      break;
    }

    case 'dc_voltage': {
      const vp = pv.p ?? comp.params.voltage ?? 0;
      const vn = pv.n ?? 0;
      drawLead(ctx, 0, -2 * G, 0, -18, vp);
      drawLead(ctx, 0, 18, 0, 2 * G, vn);

      ctx.beginPath();
      ctx.arc(0, 0, 18, 0, Math.PI * 2);
      strokeAndFillBody(ctx, strokeBase, SLATE_FILL, 2.2);

      // Battery / + / - markings
      ctx.strokeStyle = '#10b981';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-4.5, -7.5);
      ctx.lineTo(4.5, -7.5);
      ctx.moveTo(0, -12);
      ctx.lineTo(0, -3);
      ctx.stroke();

      ctx.strokeStyle = '#ef4444';
      ctx.beginPath();
      ctx.moveTo(-4.5, 8);
      ctx.lineTo(4.5, 8);
      ctx.stroke();
      break;
    }

    case 'ac_voltage': {
      const vp = pv.p ?? 0;
      const vn = pv.n ?? 0;
      const wf = Math.round(comp.params.waveform ?? 0);
      drawLead(ctx, 0, -2 * G, 0, -18, vp);
      drawLead(ctx, 0, 18, 0, 2 * G, vn);

      ctx.beginPath();
      ctx.arc(0, 0, 18, 0, Math.PI * 2);
      strokeAndFillBody(ctx, strokeBase, SLATE_FILL, 2.2);

      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      if (wf === 1) {
        // Square
        ctx.moveTo(-10, 5);
        ctx.lineTo(-10, -5);
        ctx.lineTo(0, -5);
        ctx.lineTo(0, 5);
        ctx.lineTo(10, 5);
        ctx.lineTo(10, -5);
      } else if (wf === 2) {
        // Triangle
        ctx.moveTo(-10, 5);
        ctx.lineTo(-5, -5);
        ctx.lineTo(5, 5);
        ctx.lineTo(10, -5);
      } else if (wf === 3) {
        // Sawtooth
        ctx.moveTo(-10, 5);
        ctx.lineTo(0, -5);
        ctx.lineTo(0, 5);
        ctx.lineTo(10, -5);
      } else {
        // Sine
        ctx.moveTo(-10, 0);
        ctx.bezierCurveTo(-6, -11, -2, -11, 0, 0);
        ctx.bezierCurveTo(2, 11, 6, 11, 10, 0);
      }
      ctx.stroke();
      break;
    }

    case 'dc_current': {
      const vp = pv.p ?? 0;
      const vn = pv.n ?? 0;
      drawLead(ctx, 0, -2 * G, 0, -18, vp);
      drawLead(ctx, 0, 18, 0, 2 * G, vn);

      ctx.beginPath();
      ctx.arc(0, 0, 18, 0, Math.PI * 2);
      strokeAndFillBody(ctx, strokeBase, SLATE_FILL, 2.2);

      // Upward current arrow pointing to +
      ctx.strokeStyle = '#facc15';
      ctx.fillStyle = '#facc15';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(0, 10);
      ctx.lineTo(0, -9);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(0, -11);
      ctx.lineTo(-5, -3);
      ctx.lineTo(5, -3);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'clock': {
      const vout = pv.out ?? 0;
      const isHigh = vout > 2.5;
      drawLead(ctx, 18, 0, 2 * G, 0, vout);
      roundRectPath(ctx, -26, -15, 44, 30, 5);
      strokeAndFillBody(
        ctx,
        isHigh ? '#10b981' : strokeBase,
        isHigh ? '#0d2621' : SLATE_FILL,
        2,
      );

      // Square pulse glyph
      ctx.strokeStyle = isHigh ? '#34d399' : '#38bdf8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-18, 6);
      ctx.lineTo(-18, -6);
      ctx.lineTo(-9, -6);
      ctx.lineTo(-9, 6);
      ctx.lineTo(0, 6);
      ctx.lineTo(0, -6);
      ctx.lineTo(9, -6);
      ctx.lineTo(9, 6);
      ctx.stroke();
      break;
    }

    // ===================== PASSIVE (6) =====================
    case 'resistor': {
      const va = pv.a ?? 0;
      const vb = pv.b ?? 0;
      drawLead(ctx, -2 * G, 0, -21, 0, va);
      drawLead(ctx, 21, 0, 2 * G, 0, vb);

      const grad = ctx.createLinearGradient(-21, 0, 21, 0);
      grad.addColorStop(0, voltageToColor(va));
      grad.addColorStop(1, voltageToColor(vb));

      ctx.strokeStyle = opts.selected ? '#22d3ee' : grad;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-21, 0);
      ctx.lineTo(-17, -7.5);
      ctx.lineTo(-10, 7.5);
      ctx.lineTo(-3.5, -7.5);
      ctx.lineTo(3.5, 7.5);
      ctx.lineTo(10, -7.5);
      ctx.lineTo(17, 7.5);
      ctx.lineTo(21, 0);
      ctx.stroke();
      break;
    }

    case 'potentiometer': {
      const va = pv.a ?? 0;
      const vb = pv.b ?? 0;
      const vw = pv.wiper ?? (va + vb) / 2;
      const wiper = clamp(comp.params.wiper ?? 0.5, 0, 1);
      const wiperX = -18 + wiper * 36;

      drawLead(ctx, -2 * G, 0, -21, 0, va);
      drawLead(ctx, 21, 0, 2 * G, 0, vb);

      const grad = ctx.createLinearGradient(-21, 0, 21, 0);
      grad.addColorStop(0, voltageToColor(va));
      grad.addColorStop(1, voltageToColor(vb));

      ctx.strokeStyle = opts.selected ? '#22d3ee' : grad;
      ctx.lineWidth = 2.3;
      ctx.beginPath();
      ctx.moveTo(-21, 0);
      ctx.lineTo(-17, -7);
      ctx.lineTo(-10, 7);
      ctx.lineTo(-3.5, -7);
      ctx.lineTo(3.5, 7);
      ctx.lineTo(10, -7);
      ctx.lineTo(17, 7);
      ctx.lineTo(21, 0);
      ctx.stroke();

      // Wiper lead routed from (0, -2G) cleanly to wiperX
      drawLead(ctx, 0, -2 * G, 0, -22, vw);
      drawLead(ctx, 0, -22, wiperX, -22, vw);
      drawLead(ctx, wiperX, -22, wiperX, -9, vw);

      // Arrowhead pointing onto resistor track
      ctx.fillStyle = voltageToColor(vw);
      ctx.beginPath();
      ctx.moveTo(wiperX, -6.5);
      ctx.lineTo(wiperX - 4.5, -13);
      ctx.lineTo(wiperX + 4.5, -13);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'capacitor': {
      const va = pv.a ?? 0;
      const vb = pv.b ?? 0;
      drawLead(ctx, -2 * G, 0, -6, 0, va);
      drawLead(ctx, 6, 0, 2 * G, 0, vb);

      ctx.lineWidth = 3.2;
      ctx.strokeStyle = voltageToColor(va);
      ctx.beginPath();
      ctx.moveTo(-6, -15);
      ctx.lineTo(-6, 15);
      ctx.stroke();

      ctx.strokeStyle = voltageToColor(vb);
      ctx.beginPath();
      ctx.moveTo(6, -15);
      ctx.lineTo(6, 15);
      ctx.stroke();

      // Subtle dielectric electric-field glow proportional to voltage difference
      const eField = clamp(Math.abs(va - vb) / 10, 0, 1);
      if (eField > 0.08) {
        ctx.fillStyle = `rgba(56, 189, 248, ${eField * 0.28})`;
        ctx.fillRect(-4.5, -13, 9, 26);
      }
      break;
    }

    case 'inductor': {
      const va = pv.a ?? 0;
      const vb = pv.b ?? 0;
      drawLead(ctx, -2 * G, 0, -22, 0, va);
      drawLead(ctx, 22, 0, 2 * G, 0, vb);

      const grad = ctx.createLinearGradient(-22, 0, 22, 0);
      grad.addColorStop(0, voltageToColor(va));
      grad.addColorStop(1, voltageToColor(vb));

      ctx.strokeStyle = opts.selected ? '#22d3ee' : grad;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      for (let i = 0; i < 4; i++) {
        const cx = -16.5 + i * 11;
        ctx.arc(cx, 0, 5.5, Math.PI, 0, false);
      }
      ctx.stroke();

      // Subtle magnetic aura when carrying current
      const mag = clamp(Math.abs(sim?.current ?? 0) * 12, 0, 1);
      if (mag > 0.05) {
        ctx.save();
        ctx.strokeStyle = `rgba(167, 139, 250, ${mag * 0.45})`;
        ctx.lineWidth = 1.4;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(-18, -11);
        ctx.lineTo(18, -11);
        ctx.stroke();
        ctx.restore();
      }
      break;
    }

    case 'lamp': {
      const va = pv.a ?? 0;
      const vb = pv.b ?? 0;
      const rated = Math.max(0.01, comp.params.ratedPower ?? 1);
      const brightness =
        typeof extra.brightness === 'number'
          ? clamp(extra.brightness, 0, 1)
          : clamp(Math.abs(sim?.power ?? 0) / rated, 0, 1);

      if (brightness > 0.02) {
        drawGlowCircle(ctx, 0, 0, 24 + brightness * 24, 'rgba(253, 224, 71, 0.85)', brightness * 0.78);
      }

      drawLead(ctx, -2 * G, 0, -16, 0, va);
      drawLead(ctx, 16, 0, 2 * G, 0, vb);

      ctx.beginPath();
      ctx.arc(0, 0, 16, 0, Math.PI * 2);
      const bulbFill =
        brightness > 0.05
          ? `rgba(254, 240, 138, ${0.14 + brightness * 0.55})`
          : SLATE_FILL;
      strokeAndFillBody(ctx, brightness > 0.2 ? '#fde047' : strokeBase, bulbFill, 2);

      // Filament cross & glowing coil
      ctx.strokeStyle = brightness > 0.15 ? '#fef08a' : '#64748b';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-11, -11);
      ctx.lineTo(11, 11);
      ctx.moveTo(-11, 11);
      ctx.lineTo(11, -11);
      ctx.stroke();
      break;
    }

    case 'fuse': {
      const va = pv.a ?? 0;
      const vb = pv.b ?? 0;
      const blown = Boolean(extra.blown);
      drawLead(ctx, -2 * G, 0, -18, 0, va);
      drawLead(ctx, 18, 0, 2 * G, 0, vb);

      roundRectPath(ctx, -18, -9, 36, 18, 4);
      strokeAndFillBody(
        ctx,
        blown ? '#ef4444' : strokeBase,
        blown ? '#2a1215' : SLATE_FILL,
        1.8,
      );

      if (blown) {
        // Broken filament gap with red warning tint
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-16, 0);
        ctx.lineTo(-5, -3);
        ctx.moveTo(5, 3);
        ctx.lineTo(16, 0);
        ctx.stroke();
      } else {
        // Intact S-curve wire
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-16, 0);
        ctx.bezierCurveTo(-8, -7, 0, -7, 0, 0);
        ctx.bezierCurveTo(0, 7, 8, 7, 16, 0);
        ctx.stroke();
      }
      break;
    }

    // ===================== METERS & SWITCHES (4) =====================
    case 'spst_switch': {
      const va = pv.a ?? 0;
      const vb = pv.b ?? 0;
      const closed = (comp.params.closed ?? 1) >= 0.5;
      drawLead(ctx, -2 * G, 0, -14, 0, va);
      drawLead(ctx, 14, 0, 2 * G, 0, vb);

      // Subtle interactive pill background
      roundRectPath(ctx, -19, -18, 38, 28, 7);
      ctx.fillStyle = closed ? 'rgba(16, 185, 129, 0.08)' : 'rgba(148, 163, 184, 0.06)';
      ctx.fill();

      // Contact blade
      ctx.strokeStyle = closed ? '#10b981' : '#f59e0b';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-14, 0);
      if (closed) {
        ctx.lineTo(14, 0);
      } else {
        ctx.lineTo(11, -13);
      }
      ctx.stroke();

      // Terminal dots
      for (const [tx, v] of [
        [-14, va],
        [14, vb],
      ] as const) {
        ctx.beginPath();
        ctx.arc(tx, 0, 4, 0, Math.PI * 2);
        strokeAndFillBody(ctx, voltageToColor(v), SLATE_FILL, 2);
      }
      break;
    }

    case 'spdt_switch': {
      const vcom = pv.com ?? 0;
      const vno = pv.no ?? 0;
      const vnc = pv.nc ?? 0;
      const isNo = (comp.params.position ?? 0) >= 0.5;

      drawLead(ctx, -2 * G, 0, -14, 0, vcom);
      drawLead(ctx, 14, -G, 2 * G, -G, vno);
      drawLead(ctx, 14, G, 2 * G, G, vnc);

      ctx.strokeStyle = '#10b981';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-14, 0);
      ctx.lineTo(13, isNo ? -G + 1 : G - 1);
      ctx.stroke();

      for (const [tx, ty, v] of [
        [-14, 0, vcom],
        [14, -G, vno],
        [14, G, vnc],
      ] as const) {
        ctx.beginPath();
        ctx.arc(tx, ty, 3.8, 0, Math.PI * 2);
        strokeAndFillBody(ctx, voltageToColor(v), SLATE_FILL, 2);
      }
      break;
    }

    case 'voltmeter': {
      const va = pv.a ?? 0;
      const vb = pv.b ?? 0;
      const vDiff = sim ? (pv.a ?? 0) - (pv.b ?? 0) : 0;
      drawLead(ctx, -2 * G, 0, -19, 0, va);
      drawLead(ctx, 19, 0, 2 * G, 0, vb);

      ctx.beginPath();
      ctx.arc(0, 0, 19, 0, Math.PI * 2);
      strokeAndFillBody(ctx, opts.selected ? '#22d3ee' : '#38bdf8', '#0c192b', 2.2);

      drawUprightText(ctx, 'V', 0, -6.5, comp.rotation, comp.flipX, {
        font: '700 10px ui-sans-serif, system-ui, sans-serif',
        color: '#38bdf8',
      });
      drawUprightText(
        ctx,
        formatEngineeringValue(vDiff, 'V', 2),
        0,
        5.5,
        comp.rotation,
        comp.flipX,
        {
          font: '600 8.5px ui-monospace, SFMono-Regular, Menlo, monospace',
          color: '#e2e8f0',
        },
      );
      break;
    }

    case 'ammeter': {
      const va = pv.a ?? 0;
      const vb = pv.b ?? 0;
      const curr = sim?.current ?? 0;
      drawLead(ctx, -2 * G, 0, -19, 0, va);
      drawLead(ctx, 19, 0, 2 * G, 0, vb);

      ctx.beginPath();
      ctx.arc(0, 0, 19, 0, Math.PI * 2);
      strokeAndFillBody(ctx, opts.selected ? '#22d3ee' : '#f59e0b', '#1c1917', 2.2);

      drawUprightText(ctx, 'A', 0, -6.5, comp.rotation, comp.flipX, {
        font: '700 10px ui-sans-serif, system-ui, sans-serif',
        color: '#fbbf24',
      });
      drawUprightText(
        ctx,
        formatEngineeringValue(curr, 'A', 2),
        0,
        5.5,
        comp.rotation,
        comp.flipX,
        {
          font: '600 8.5px ui-monospace, SFMono-Regular, Menlo, monospace',
          color: '#fef3c7',
        },
      );
      break;
    }

    // ===================== SEMICONDUCTORS (7) =====================
    case 'diode': {
      const va = pv.a ?? 0;
      const vk = pv.k ?? 0;
      drawLead(ctx, -2 * G, 0, -10, 0, va);
      drawLead(ctx, 10, 0, 2 * G, 0, vk);

      ctx.beginPath();
      ctx.moveTo(-10, -10);
      ctx.lineTo(10, 0);
      ctx.lineTo(-10, 10);
      ctx.closePath();
      strokeAndFillBody(ctx, strokeBase, SLATE_FILL_ALT, 2);

      ctx.strokeStyle = voltageToColor(vk);
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(10, -10);
      ctx.lineTo(10, 10);
      ctx.stroke();
      break;
    }

    case 'led': {
      const va = pv.a ?? 0;
      const vk = pv.k ?? 0;
      const ledColor = getLedColor(comp.params.color);
      const brightness =
        typeof extra.brightness === 'number'
          ? clamp(extra.brightness, 0, 1)
          : clamp((sim?.current ?? 0) / 0.02, 0, 1);

      if (brightness > 0.02) {
        drawGlowCircle(ctx, 0, 0, 24 + brightness * 28, ledColor.glow, brightness * 0.85);
      }

      drawLead(ctx, -2 * G, 0, -10, 0, va);
      drawLead(ctx, 10, 0, 2 * G, 0, vk);

      ctx.beginPath();
      ctx.moveTo(-10, -10);
      ctx.lineTo(10, 0);
      ctx.lineTo(-10, 10);
      ctx.closePath();
      ctx.fillStyle = brightness > 0.05 ? ledColor.hex : SLATE_FILL_ALT;
      ctx.globalAlpha = opts.ghost ? 0.6 : brightness > 0.05 ? 0.45 + brightness * 0.55 : 1;
      ctx.fill();
      ctx.globalAlpha = opts.ghost ? 0.6 : 1;
      ctx.strokeStyle = brightness > 0.15 ? ledColor.core : strokeBase;
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.strokeStyle = brightness > 0.15 ? ledColor.hex : voltageToColor(vk);
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(10, -10);
      ctx.lineTo(10, 10);
      ctx.stroke();

      // Emission arrows
      ctx.strokeStyle = brightness > 0.1 ? ledColor.core : '#64748b';
      ctx.lineWidth = 1.5;
      for (const ox of [-2, 5]) {
        ctx.beginPath();
        ctx.moveTo(ox, -11);
        ctx.lineTo(ox + 6, -18);
        ctx.moveTo(ox + 6, -18);
        ctx.lineTo(ox + 2, -17.5);
        ctx.moveTo(ox + 6, -18);
        ctx.lineTo(ox + 5.5, -14);
        ctx.stroke();
      }
      break;
    }

    case 'zener': {
      const va = pv.a ?? 0;
      const vk = pv.k ?? 0;
      drawLead(ctx, -2 * G, 0, -10, 0, va);
      drawLead(ctx, 10, 0, 2 * G, 0, vk);

      ctx.beginPath();
      ctx.moveTo(-10, -10);
      ctx.lineTo(10, 0);
      ctx.lineTo(-10, 10);
      ctx.closePath();
      strokeAndFillBody(ctx, strokeBase, SLATE_FILL_ALT, 2);

      // Bent Zener cathode bar
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(5, -13);
      ctx.lineTo(10, -10);
      ctx.lineTo(10, 10);
      ctx.lineTo(15, 13);
      ctx.stroke();
      break;
    }

    case 'npn_bjt':
    case 'pnp_bjt': {
      const isPnp = comp.type === 'pnp_bjt';
      const vb = pv.b ?? 0;
      const vc = pv.c ?? 0;
      const ve = pv.e ?? 0;

      // Subtle transistor envelope circle
      ctx.beginPath();
      ctx.arc(0, 0, 21, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
      ctx.fill();
      ctx.strokeStyle = opts.selected ? '#22d3ee' : '#334155';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Base lead
      drawLead(ctx, -2 * G, 0, -8, 0, vb);
      // Collector & Emitter leads to pins (1,-2) and (1,2)
      drawLead(ctx, 20, -2 * G, 20, -16, vc);
      drawLead(ctx, -7, -6, 20, -16, vc);
      drawLead(ctx, 20, 16, 20, 2 * G, ve);
      drawLead(ctx, -7, 6, 20, 16, ve);

      // Vertical base bar
      ctx.strokeStyle = strokeBase;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(-8, -13);
      ctx.lineTo(-8, 13);
      ctx.stroke();

      // Emitter arrow
      ctx.fillStyle = voltageToColor(ve);
      ctx.beginPath();
      if (isPnp) {
        // Arrow pointing inward toward base
        ctx.moveTo(-3, 7.5);
        ctx.lineTo(5, 5.5);
        ctx.lineTo(2, 13.5);
      } else {
        // Arrow pointing outward toward emitter
        ctx.moveTo(14, 13.5);
        ctx.lineTo(5.5, 14.5);
        ctx.lineTo(9, 7);
      }
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'nmos':
    case 'pmos': {
      const isP = comp.type === 'pmos';
      const vg = pv.g ?? 0;
      const vd = pv.d ?? 0;
      const vs = pv.s ?? 0;

      ctx.beginPath();
      ctx.arc(0, 0, 21, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
      ctx.fill();
      ctx.strokeStyle = opts.selected ? '#22d3ee' : '#334155';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Insulated gate
      drawLead(ctx, -2 * G, 0, -11, 0, vg);
      ctx.strokeStyle = voltageToColor(vg);
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-11, -12);
      ctx.lineTo(-11, 12);
      ctx.stroke();

      // Broken channel segments (enhancement mode)
      ctx.strokeStyle = strokeBase;
      ctx.lineWidth = 2.5;
      for (const cy of [-10, 0, 10]) {
        ctx.beginPath();
        ctx.moveTo(-5, cy - 3);
        ctx.lineTo(-5, cy + 3);
        ctx.stroke();
      }

      // Drain / Source leads to (1, -2) and (1, 2)
      drawLead(ctx, -5, -10, 20, -10, vd);
      drawLead(ctx, 20, -10, 20, -2 * G, vd);
      drawLead(ctx, -5, 10, 20, 10, vs);
      drawLead(ctx, 20, 10, 20, 2 * G, vs);
      drawLead(ctx, -5, 0, 20, 0, vs, 1.8);
      drawLead(ctx, 20, 0, 20, 10, vs, 1.8);

      // Substrate direction arrow
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      if (isP) {
        ctx.moveTo(8, 0);
        ctx.lineTo(1, -4);
        ctx.lineTo(1, 4);
      } else {
        ctx.moveTo(-4, 0);
        ctx.lineTo(3, -4);
        ctx.lineTo(3, 4);
      }
      ctx.closePath();
      ctx.fill();
      break;
    }

    // ===================== ANALOG ICs & MAGNETICS (4) =====================
    case 'opamp':
    case 'comparator': {
      const vinp = pv.inp ?? 0;
      const vinn = pv.inn ?? 0;
      const vout = pv.out ?? 0;
      const isCmp = comp.type === 'comparator';

      drawLead(ctx, -2 * G, -G, -20, -G, vinp);
      drawLead(ctx, -2 * G, G, -20, G, vinn);
      drawLead(ctx, 24, 0, 2 * G, 0, vout);

      ctx.beginPath();
      ctx.moveTo(-20, -32);
      ctx.lineTo(24, 0);
      ctx.lineTo(-20, 32);
      ctx.closePath();
      strokeAndFillBody(ctx, isCmp ? '#a78bfa' : strokeBase, SLATE_FILL, 2.2);

      // + and - signs
      drawUprightText(ctx, '+', -12, -G, comp.rotation, comp.flipX, {
        font: '700 12px ui-monospace, monospace',
        color: '#10b981',
      });
      drawUprightText(ctx, '−', -12, G, comp.rotation, comp.flipX, {
        font: '700 12px ui-monospace, monospace',
        color: '#ef4444',
      });

      if (isCmp) {
        // Hysteresis / step glyph
        ctx.strokeStyle = '#c4b5fd';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-3, 5);
        ctx.lineTo(2, 5);
        ctx.lineTo(2, -5);
        ctx.lineTo(8, -5);
        ctx.stroke();
      }
      break;
    }

    case 'transformer': {
      const vp1 = pv.p1 ?? 0;
      const vp2 = pv.p2 ?? 0;
      const vs1 = pv.s1 ?? 0;
      const vs2 = pv.s2 ?? 0;

      drawLead(ctx, -2 * G, -2 * G, -16, -2 * G, vp1);
      drawLead(ctx, -16, -2 * G, -16, -24, vp1);
      drawLead(ctx, -2 * G, 2 * G, -16, 2 * G, vp2);
      drawLead(ctx, -16, 24, -16, 2 * G, vp2);

      drawLead(ctx, 16, -2 * G, 2 * G, -2 * G, vs1);
      drawLead(ctx, 16, -2 * G, 16, -24, vs1);
      drawLead(ctx, 16, 2 * G, 2 * G, 2 * G, vs2);
      drawLead(ctx, 16, 24, 16, 2 * G, vs2);

      // Iron core bars
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-2.5, -28);
      ctx.lineTo(-2.5, 28);
      ctx.moveTo(2.5, -28);
      ctx.lineTo(2.5, 28);
      ctx.stroke();

      // Primary winding (left)
      ctx.strokeStyle = voltageToColor((vp1 + vp2) / 2);
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      for (let i = 0; i < 4; i++) {
        const cy = -18 + i * 12;
        ctx.arc(-16, cy, 6, -Math.PI / 2, Math.PI / 2, false);
      }
      ctx.stroke();

      // Secondary winding (right)
      ctx.strokeStyle = voltageToColor((vs1 + vs2) / 2);
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      for (let i = 0; i < 4; i++) {
        const cy = -18 + i * 12;
        ctx.arc(16, cy, 6, Math.PI / 2, -Math.PI / 2, false);
      }
      ctx.stroke();

      // Polarity dots
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(-22, -24, 2.5, 0, Math.PI * 2);
      ctx.arc(22, -24, 2.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'relay': {
      const vc1 = pv.c1 ?? 0;
      const vc2 = pv.c2 ?? 0;
      const vcom = pv.com ?? 0;
      const vno = pv.no ?? 0;
      const vnc = pv.nc ?? 0;
      const energized = Boolean(extra.energized);

      // Package box
      roundRectPath(ctx, -28, -46, 56, 92, 6);
      strokeAndFillBody(
        ctx,
        energized ? '#10b981' : strokeBase,
        energized ? '#0a1f1c' : SLATE_FILL,
        1.9,
      );

      // Coil leads
      drawLead(ctx, -2 * G, -G, -28, -G, vc1);
      drawLead(ctx, -2 * G, G, -28, G, vc2);
      drawLead(ctx, -28, -G, -16, -G, vc1, 1.8);
      drawLead(ctx, -28, G, -16, G, vc2, 1.8);

      // Coil symbol
      ctx.strokeStyle = energized ? '#34d399' : '#38bdf8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < 3; i++) {
        const cy = -13 + i * 13;
        ctx.arc(-16, cy, 6.5, -Math.PI / 2, Math.PI / 2, false);
      }
      ctx.stroke();

      // Dashed magnetic coupling line
      ctx.save();
      ctx.strokeStyle = energized ? 'rgba(52, 211, 153, 0.7)' : 'rgba(100, 116, 139, 0.45)';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(-6, 0);
      ctx.lineTo(12, 0);
      ctx.stroke();
      ctx.restore();

      // Switch leads
      drawLead(ctx, 28, -2 * G, 2 * G, -2 * G, vno);
      drawLead(ctx, 28, 0, 2 * G, 0, vcom);
      drawLead(ctx, 28, 2 * G, 2 * G, 2 * G, vnc);

      // Contact terminals inside box
      drawLead(ctx, 18, -2 * G, 28, -2 * G, vno, 1.8);
      drawLead(ctx, 18, 2 * G, 28, 2 * G, vnc, 1.8);
      drawLead(ctx, 6, 0, 28, 0, vcom, 1.8);

      // Armature lever
      ctx.strokeStyle = energized ? '#10b981' : '#f59e0b';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(6, 0);
      ctx.lineTo(18, energized ? -2 * G + 2 : 2 * G - 2);
      ctx.stroke();

      for (const [cx, cy] of [
        [18, -2 * G],
        [18, 2 * G],
        [6, 0],
      ] as const) {
        ctx.beginPath();
        ctx.arc(cx, cy, 3, 0, Math.PI * 2);
        strokeAndFillBody(ctx, '#94a3b8', SLATE_FILL, 1.4);
      }
      break;
    }

    // ===================== DIGITAL LOGIC (10) =====================
    case 'logic_input': {
      const state = (comp.params.state ?? 0) >= 0.5;
      const vout = pv.out ?? (state ? 5 : 0);
      drawLead(ctx, 18, 0, 2 * G, 0, vout);

      roundRectPath(ctx, -26, -15, 44, 30, 6);
      strokeAndFillBody(
        ctx,
        state ? '#10b981' : strokeBase,
        state ? '#064e3b' : '#1e293b',
        2.2,
      );

      if (state) {
        drawGlowCircle(ctx, -4, 0, 24, 'rgba(16, 185, 129, 0.45)', 0.6);
      }

      drawUprightText(ctx, state ? '1' : '0', -4, 0.5, comp.rotation, comp.flipX, {
        font: '800 15px ui-monospace, SFMono-Regular, Menlo, monospace',
        color: state ? '#6ee7b7' : '#cbd5e1',
      });
      break;
    }

    case 'not_gate': {
      const vin = pv.in ?? 0;
      const vout = pv.out ?? 0;
      drawLead(ctx, -2 * G, 0, -18, 0, vin);
      drawLead(ctx, 16, 0, 2 * G, 0, vout);

      ctx.beginPath();
      ctx.moveTo(-18, -15);
      ctx.lineTo(7, 0);
      ctx.lineTo(-18, 15);
      ctx.closePath();
      strokeAndFillBody(ctx, strokeBase, SLATE_FILL, 2);

      ctx.beginPath();
      ctx.arc(11.5, 0, 4.5, 0, Math.PI * 2);
      strokeAndFillBody(ctx, strokeBase, SLATE_FILL, 2);
      break;
    }

    case 'and_gate':
    case 'nand_gate': {
      const isNeg = comp.type === 'nand_gate';
      const v1 = pv.in1 ?? 0;
      const v2 = pv.in2 ?? 0;
      const vout = pv.out ?? 0;

      drawLead(ctx, -2 * G, -G, -20, -G, v1);
      drawLead(ctx, -2 * G, G, -20, G, v2);
      drawLead(ctx, isNeg ? 20 : 18, 0, 2 * G, 0, vout);

      ctx.beginPath();
      ctx.moveTo(-20, -26);
      ctx.lineTo(-6, -26);
      ctx.bezierCurveTo(18, -26, 18, 26, -6, 26);
      ctx.lineTo(-20, 26);
      ctx.closePath();
      strokeAndFillBody(ctx, strokeBase, SLATE_FILL, 2);

      if (isNeg) {
        ctx.beginPath();
        ctx.arc(16, 0, 4.5, 0, Math.PI * 2);
        strokeAndFillBody(ctx, strokeBase, SLATE_FILL, 2);
      }

      drawUprightText(ctx, isNeg ? 'NAND' : 'AND', -6, 0.5, comp.rotation, comp.flipX, {
        font: '700 8px ui-sans-serif, system-ui, sans-serif',
        color: TEXT_MUTED,
      });
      break;
    }

    case 'or_gate':
    case 'nor_gate': {
      const isNeg = comp.type === 'nor_gate';
      const v1 = pv.in1 ?? 0;
      const v2 = pv.in2 ?? 0;
      const vout = pv.out ?? 0;

      drawLead(ctx, -2 * G, -G, -15, -G, v1);
      drawLead(ctx, -2 * G, G, -15, G, v2);
      drawLead(ctx, isNeg ? 22 : 16, 0, 2 * G, 0, vout);

      ctx.beginPath();
      ctx.moveTo(-22, -26);
      ctx.quadraticCurveTo(-8, 0, -22, 26);
      ctx.quadraticCurveTo(2, 24, 15, 0);
      ctx.quadraticCurveTo(2, -24, -22, -26);
      ctx.closePath();
      strokeAndFillBody(ctx, strokeBase, SLATE_FILL, 2);

      if (isNeg) {
        ctx.beginPath();
        ctx.arc(19.5, 0, 4.5, 0, Math.PI * 2);
        strokeAndFillBody(ctx, strokeBase, SLATE_FILL, 2);
      }
      break;
    }

    case 'xor_gate': {
      const v1 = pv.in1 ?? 0;
      const v2 = pv.in2 ?? 0;
      const vout = pv.out ?? 0;

      drawLead(ctx, -2 * G, -G, -20, -G, v1);
      drawLead(ctx, -2 * G, G, -20, G, v2);
      drawLead(ctx, 18, 0, 2 * G, 0, vout);

      // Extra XOR input curve
      ctx.strokeStyle = strokeBase;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-25, -26);
      ctx.quadraticCurveTo(-11, 0, -25, 26);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(-18, -26);
      ctx.quadraticCurveTo(-4, 0, -18, 26);
      ctx.quadraticCurveTo(5, 24, 18, 0);
      ctx.quadraticCurveTo(5, -24, -18, -26);
      ctx.closePath();
      strokeAndFillBody(ctx, strokeBase, SLATE_FILL, 2);
      break;
    }

    case 'd_flipflop': {
      const vd = pv.d ?? 0;
      const vclk = pv.clk ?? 0;
      const vq = pv.q ?? 0;
      const vqb = pv.qb ?? 0;

      drawLead(ctx, -2 * G, -G, -26, -G, vd);
      drawLead(ctx, -2 * G, G, -26, G, vclk);
      drawLead(ctx, 26, -G, 2 * G, -G, vq);
      drawLead(ctx, 26, G, 2 * G, G, vqb);

      roundRectPath(ctx, -26, -34, 52, 68, 6);
      strokeAndFillBody(ctx, strokeBase, SLATE_FILL, 2.2);

      // Clock triangle notch
      ctx.strokeStyle = STROKE_ACCENT;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-26, G - 6);
      ctx.lineTo(-18, G);
      ctx.lineTo(-26, G + 6);
      ctx.stroke();

      drawUprightText(ctx, 'D', -16, -G, comp.rotation, comp.flipX, {
        font: '700 10px ui-monospace, monospace',
        color: TEXT_LIGHT,
      });
      drawUprightText(ctx, 'Q', 16, -G, comp.rotation, comp.flipX, {
        font: '700 10px ui-monospace, monospace',
        color: vq > 2.5 ? '#34d399' : TEXT_MUTED,
      });
      drawUprightText(ctx, 'Q̅', 15, G, comp.rotation, comp.flipX, {
        font: '700 10px ui-monospace, monospace',
        color: vqb > 2.5 ? '#34d399' : TEXT_MUTED,
      });
      drawUprightText(ctx, 'FF', 0, 0, comp.rotation, comp.flipX, {
        font: '700 9px ui-sans-serif, system-ui, sans-serif',
        color: '#64748b',
      });
      break;
    }

    case 'logic_led': {
      const vin = pv.in ?? 0;
      const ledColor = getLedColor(comp.params.color ?? 1);
      const isOn = typeof extra.on === 'boolean' ? extra.on : vin > 2.5;
      const brightness =
        typeof extra.brightness === 'number'
          ? clamp(extra.brightness, 0, 1)
          : isOn
            ? 1
            : clamp(vin / 5, 0, 0.35);

      drawLead(ctx, -2 * G, 0, -14, 0, vin);

      if (brightness > 0.08) {
        drawGlowCircle(ctx, 4, 0, 28, ledColor.glow, brightness * 0.85);
      }

      ctx.beginPath();
      ctx.arc(4, 0, 16, 0, Math.PI * 2);
      strokeAndFillBody(
        ctx,
        isOn ? ledColor.core : strokeBase,
        isOn ? ledColor.hex : '#111827',
        2.2,
      );

      drawUprightText(ctx, isOn ? '1' : '0', 4, 0.5, comp.rotation, comp.flipX, {
        font: '800 12px ui-monospace, SFMono-Regular, Menlo, monospace',
        color: isOn ? '#052e16' : '#64748b',
      });
      break;
    }

    case 'seven_seg': {
      const vb3 = pv.b3 ?? 0;
      const vb2 = pv.b2 ?? 0;
      const vb1 = pv.b1 ?? 0;
      const vb0 = pv.b0 ?? 0;
      const ledColor = getLedColor(comp.params.color ?? 0);

      drawLead(ctx, -2 * G, -2 * G, -26, -2 * G, vb3);
      drawLead(ctx, -2 * G, -G, -26, -G, vb2);
      drawLead(ctx, -2 * G, G, -26, G, vb1);
      drawLead(ctx, -2 * G, 2 * G, -26, 2 * G, vb0);

      roundRectPath(ctx, -26, -46, 52, 92, 6);
      strokeAndFillBody(ctx, strokeBase, '#05080f', 2.2);

      // Compute mask from extra or live voltages
      let digit =
        (vb3 > 2.5 ? 8 : 0) |
        (vb2 > 2.5 ? 4 : 0) |
        (vb1 > 2.5 ? 2 : 0) |
        (vb0 > 2.5 ? 1 : 0);
      let mask = SEGMENT_MAP[digit] ?? 0;
      if (typeof extra.segmentMask === 'number') {
        mask = extra.segmentMask;
      }

      // Pin bit labels
      drawUprightText(ctx, '8', -19, -2 * G, comp.rotation, comp.flipX, {
        font: '600 8px ui-monospace, monospace',
        color: vb3 > 2.5 ? ledColor.hex : '#475569',
      });
      drawUprightText(ctx, '4', -19, -G, comp.rotation, comp.flipX, {
        font: '600 8px ui-monospace, monospace',
        color: vb2 > 2.5 ? ledColor.hex : '#475569',
      });
      drawUprightText(ctx, '2', -19, G, comp.rotation, comp.flipX, {
        font: '600 8px ui-monospace, monospace',
        color: vb1 > 2.5 ? ledColor.hex : '#475569',
      });
      drawUprightText(ctx, '1', -19, 2 * G, comp.rotation, comp.flipX, {
        font: '600 8px ui-monospace, monospace',
        color: vb0 > 2.5 ? ledColor.hex : '#475569',
      });

      drawSevenSegment(ctx, mask, 6, 0, ledColor, sim !== undefined || digit > 0);
      break;
    }
  }

  ctx.restore();
}
