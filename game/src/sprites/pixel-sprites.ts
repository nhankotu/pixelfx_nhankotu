import { PAL, hex, mix } from "../../../src/core/color.js";
import type { Rarity } from "../sim/types.ts";

export type WeaponVisualId =
  | "w_rifle"
  | "w_smg"
  | "w_shotgun"
  | "w_fire_shotgun"
  | "w_sniper"
  | "w_heavy_cleave";

export interface BakedSprite {
  readonly w: number;
  readonly h: number;
  readonly ox: number;
  readonly oy: number;
  readonly n: number;
  readonly xs: Int16Array;
  readonly ys: Int16Array;
  readonly colors: Uint32Array;
  readonly handX?: number;
  readonly handY?: number;
  readonly muzzleX?: number;
  readonly muzzleY?: number;
  readonly grid?: Uint32Array;
}

export interface PainterSurface {
  px(x: number, y: number, c: number): void;
  put?(sx: number, sy: number, c: number, a?: number): void;
  glow(x: number, y: number, r: number, c: number, k?: number): void;
}

const C_INK = hex("#0b0a10") >>> 0;
const C_WHITE = hex("#ffffff") >>> 0;

// ---- High-Resolution 3D Volumetric Z-Buffer Sprite Baker ----
const BW = 256;
const BH = 220;
const BX = 128;
const BY = 185;
const ZBUF = new Float32Array(BW * BH);
const PARTBUF = new Uint8Array(BW * BH);
const COLBUF = new Uint32Array(BW * BH);
const TOUCHED: number[] = [];

// Top-left directional key light (in screen-space Y-down: -Y is UP)
const L_NORM = Math.hypot(-0.54, -0.74, 0.44);
const LX = -0.54 / L_NORM;
const LY = -0.74 / L_NORM;
const LZ = 0.44 / L_NORM;

type Ramp6 = readonly [number, number, number, number, number, number];

function makeRamp6(darkHex: string, midHex: string, hiHex: string): Ramp6 {
  const d = hex(darkHex);
  const m = hex(midHex);
  const h = hex(hiHex);
  return [
    mix(d, C_INK, 0.35) >>> 0,
    d >>> 0,
    mix(d, m, 0.55) >>> 0,
    m >>> 0,
    mix(m, h, 0.58) >>> 0,
    h >>> 0,
  ];
}

function clearBuffer(): void {
  for (let i = 0; i < TOUCHED.length; i++) {
    const idx = TOUCHED[i];
    ZBUF[idx] = -1e6;
    PARTBUF[idx] = 0;
    COLBUF[idx] = 0;
  }
  TOUCHED.length = 0;
}

function plotPx(wx: number, wy: number, z: number, color: number, part: number): void {
  const gx = Math.round(wx) + BX;
  const gy = BY + Math.round(wy);
  if (gx < 1 || gx >= BW - 1 || gy < 1 || gy >= BH - 1) return;
  const idx = gy * BW + gx;
  if (PARTBUF[idx] === 0) {
    ZBUF[idx] = z;
    PARTBUF[idx] = part;
    COLBUF[idx] = color >>> 0;
    TOUCHED.push(idx);
  } else if (z >= ZBUF[idx]) {
    ZBUF[idx] = z;
    PARTBUF[idx] = part;
    COLBUF[idx] = color >>> 0;
  }
}

function shadeRamp6(ramp: Ramp6, dotL: number, bias = 0): number {
  const v = dotL + bias;
  if (v > 0.72) return ramp[5];
  if (v > 0.42) return ramp[4];
  if (v > 0.14) return ramp[3];
  if (v > -0.14) return ramp[2];
  if (v > -0.44) return ramp[1];
  return ramp[0];
}

function vEllipsoid(
  cx: number,
  cy: number,
  cz: number,
  rx: number,
  ry: number,
  rz: number,
  ramp: Ramp6,
  part: number,
  zBias = 0,
  ditherTex = 0.06,
): void {
  const x0 = Math.floor(cx - rx);
  const x1 = Math.ceil(cx + rx);
  const y0 = Math.floor(cy - ry);
  const y1 = Math.ceil(cy + ry);
  const invRx2 = 1 / (rx * rx + 1e-6);
  const invRy2 = 1 / (ry * ry + 1e-6);
  for (let wy = y0; wy <= y1; wy++) {
    for (let wx = x0; wx <= x1; wx++) {
      const dx = wx - cx;
      const dy = wy - cy;
      const q = dx * dx * invRx2 + dy * dy * invRy2;
      if (q > 1) continue;
      const dz = Math.sqrt(Math.max(0, 1 - q)) * rz;
      const nx = dx * invRx2;
      const ny = dy * invRy2;
      const nz = dz / (rz * rz + 1e-6);
      const nl = Math.hypot(nx, ny, nz) || 1;
      const dotL = (nx * LX + ny * LY + nz * LZ) / nl;
      const tex = ditherTex !== 0 ? (((wx ^ wy) & 1) ? ditherTex : -ditherTex) : 0;
      plotPx(wx, wy, cz + dz, shadeRamp6(ramp, dotL, zBias + tex), part);
    }
  }
}

function vCapsule(
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  ra: number,
  rb: number,
  ramp: Ramp6,
  part: number,
  zBias = 0,
  bulge = 0,
  ditherTex = 0.05,
): void {
  const dist = Math.hypot(bx - ax, by - ay, bz - az);
  const steps = Math.max(4, Math.ceil(dist / 0.55));
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const x = ax + (bx - ax) * u;
    const y = ay + (by - ay) * u;
    const z = az + (bz - az) * u;
    const r = ra + (rb - ra) * u + bulge * Math.sin(u * Math.PI);
    vEllipsoid(x, y, z, r, r, r, ramp, part, zBias, ditherTex);
  }
}

function vCone(
  bx: number,
  by: number,
  bz: number,
  tx: number,
  ty: number,
  tz: number,
  rBase: number,
  colDark: number,
  colMid: number,
  colTip: number,
  part: number,
): void {
  const steps = Math.max(4, Math.ceil(Math.hypot(tx - bx, ty - by, tz - bz) / 0.42));
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const r = Math.max(0.6, rBase * (1 - u * 0.88));
    const c = u > 0.65 ? colTip : u > 0.28 ? colMid : colDark;
    const x = bx + (tx - bx) * u;
    const y = by + (ty - by) * u;
    const z = bz + (tz - bz) * u;
    const x0 = Math.floor(x - r);
    const x1 = Math.ceil(x + r);
    const y0 = Math.floor(y - r);
    const y1 = Math.ceil(y + r);
    for (let wy = y0; wy <= y1; wy++) {
      for (let wx = x0; wx <= x1; wx++) {
        if ((wx - x) * (wx - x) + (wy - y) * (wy - y) <= r * r) {
          plotPx(wx, wy, z + r, c, part);
        }
      }
    }
  }
}

function vBoxBevel(
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  topCol: number,
  frontCol: number,
  sideCol: number,
  part: number,
): void {
  const topRows = Math.max(1, Math.round(Math.min(3, h * 0.35)));
  const sideCols = Math.max(1, Math.round(Math.min(3, w * 0.25)));
  for (let yy = 0; yy < h; yy++) {
    for (let xx = 0; xx < w; xx++) {
      const col = yy < topRows ? topCol : xx >= w - sideCols ? sideCol : frontCol;
      plotPx(x + xx, y + yy, z + d, col, part);
    }
  }
}

function finalizeVolumetricSprite(
  anchors?: { handX?: number; handY?: number; muzzleX?: number; muzzleY?: number },
  buildGrid = false,
): BakedSprite {
  // Smooth colored interior selvedge where parts overlap in depth (never muddy pure black speckles)
  const seamTargets: Array<{ idx: number; col: number }> = [];
  for (let i = 0; i < TOUCHED.length; i++) {
    const idx = TOUCHED[i];
    const pA = PARTBUF[idx];
    const zA = ZBUF[idx];
    for (const delta of [1, BW]) {
      const nIdx = idx + delta;
      const pB = PARTBUF[nIdx];
      if (pB === 0 || pB === pA) continue;
      const dz = ZBUF[nIdx] - zA;
      if (Math.abs(dz) > 2.8) {
        const farIdx = dz > 0 ? idx : nIdx;
        const base = COLBUF[farIdx];
        if (base !== C_INK && base !== C_WHITE) {
          seamTargets.push({ idx: farIdx, col: mix(base, C_INK, 0.48) >>> 0 });
        }
      }
    }
  }
  for (let i = 0; i < seamTargets.length; i++) {
    COLBUF[seamTargets[i].idx] = seamTargets[i].col;
  }

  // Crisp 1px outer dark silhouette outline
  const ring = new Set<number>();
  for (let i = 0; i < TOUCHED.length; i++) {
    const idx = TOUCHED[i];
    for (const d of [-1, 1, -BW, BW]) {
      const n = idx + d;
      if (PARTBUF[n] === 0) ring.add(n);
    }
  }

  const total = TOUCHED.length + ring.size;
  const xs = new Int16Array(total);
  const ys = new Int16Array(total);
  const colors = new Uint32Array(total);

  let minX = 1e9;
  let minY = 1e9;
  let maxX = -1e9;
  let maxY = -1e9;
  let k = 0;

  const pushIdx = (idx: number, col: number) => {
    const lx = (idx % BW) - BX;
    const ly = ((idx / BW) | 0) - BY;
    xs[k] = lx;
    ys[k] = ly;
    colors[k] = col >>> 0;
    if (lx < minX) minX = lx;
    if (lx > maxX) maxX = lx;
    if (ly < minY) minY = ly;
    if (ly > maxY) maxY = ly;
    k += 1;
  };

  for (let i = 0; i < TOUCHED.length; i++) {
    const idx = TOUCHED[i];
    pushIdx(idx, COLBUF[idx]);
  }
  for (const idx of ring) {
    pushIdx(idx, C_INK);
  }

  clearBuffer();

  if (total === 0) {
    return { w: 1, h: 1, ox: 0, oy: 0, n: 0, xs, ys, colors, ...anchors };
  }

  const w = maxX - minX + 1;
  const h = maxY - minY + 1;
  const ox = -minX;
  const oy = -minY;

  let grid: Uint32Array | undefined;
  if (buildGrid) {
    grid = new Uint32Array(w * h);
    for (let i = 0; i < k; i++) {
      grid[(ys[i] + oy) * w + (xs[i] + ox)] = colors[i];
    }
  }

  return { w, h, ox, oy, n: k, xs, ys, colors, grid, ...anchors };
}

// ---- High-Pixel 3/4 Humanoid Character Sculptor (~42x58 to 52x66 px, 1,200–1,900+ px) ----
const R_SKIN = makeRamp6("#8e4e34", "#d6926c", "#fce0c4");
const R_BOOT = makeRamp6("#18141c", "#3a2822", "#684838");
const R_GOLD = makeRamp6("#6e4308", "#d4981e", "#fff098");
const R_STEEL = makeRamp6("#222634", "#646d86", "#dce2f0");

interface HdUnitStyle {
  readonly armor: Ramp6;
  readonly trousers: Ramp6;
  readonly helmet: Ramp6;
  readonly trim: Ramp6;
  readonly visorCol: number;
  readonly coreCol: number;
  readonly capeRamp?: Ramp6;
  readonly scale?: number;
  readonly gear: "hero_gun" | "hero_slash_a" | "hero_slash_b" | "carbine" | "wrench" | "shield" | "elite_rifle";
}

const HERO_STYLE: HdUnitStyle = {
  armor: makeRamp6("#173668", "#2d68b8", "#8cd4ff"),
  trousers: makeRamp6("#161a2e", "#2c3454", "#55648a"),
  helmet: makeRamp6("#224482", "#3a7bd5", "#aee8ff"),
  trim: R_GOLD,
  visorCol: hex(PAL.ice[6]),
  coreCol: hex(PAL.ice[6]),
  capeRamp: makeRamp6("#4a0e18", "#a82430", "#f4524c"),
  scale: 1.04,
  gear: "hero_gun",
};

const RIFLEMAN_STYLE: HdUnitStyle = {
  armor: makeRamp6("#1f331c", "#426638", "#88b26a"),
  trousers: makeRamp6("#1c201a", "#3a4034", "#646e58"),
  helmet: makeRamp6("#243022", "#4c5c42", "#8ea47c"),
  trim: makeRamp6("#463218", "#785830", "#c2985c"),
  visorCol: hex(PAL.gold[5]),
  coreCol: hex(PAL.heal[4]),
  scale: 0.94,
  gear: "carbine",
};

const ENGINEER_STYLE: HdUnitStyle = {
  armor: makeRamp6("#4a2810", "#9c5c28", "#e8a852"),
  trousers: makeRamp6("#1e202c", "#3e4458", "#68728c"),
  helmet: makeRamp6("#7a4a0a", "#e89e18", "#fff08a"),
  trim: R_STEEL,
  visorCol: hex(PAL.ice[6]),
  coreCol: hex(PAL.heal[5]),
  scale: 0.94,
  gear: "wrench",
};

const SHIELD_STYLE: HdUnitStyle = {
  armor: makeRamp6("#202638", "#505d7c", "#a4b6d8"),
  trousers: makeRamp6("#151824", "#2e354a", "#525e7a"),
  helmet: makeRamp6("#1b3556", "#356aa0", "#8ec8f8"),
  trim: R_STEEL,
  visorCol: C_WHITE,
  coreCol: hex(PAL.ice[5]),
  scale: 1.0,
  gear: "shield",
};

const ELITE_STYLE: HdUnitStyle = {
  armor: makeRamp6("#261248", "#682ca8", "#d296ff"),
  trousers: makeRamp6("#280c18", "#5e1c30", "#9c344a"),
  helmet: makeRamp6("#6e4308", "#c8861c", "#fff098"),
  trim: R_GOLD,
  visorCol: hex(PAL.volt[5]),
  coreCol: hex(PAL.volt[6]),
  capeRamp: makeRamp6("#240d3a", "#5c2490", "#a65cf8"),
  scale: 1.0,
  gear: "elite_rifle",
};

function bakeHdHumanoid(
  pose: "idleA" | "idleB" | "runA" | "runB" | "shoot" | "slashA" | "slashB",
  style: HdUnitStyle,
): BakedSprite {
  clearBuffer();
  const s = style.scale ?? 1.0;
  const P = (v: number) => v * s;

  const crouch = pose === "shoot" ? 2.5 : pose === "slashA" ? 3 : pose === "slashB" ? 4.5 : pose === "idleB" ? 1 : pose === "runA" || pose === "runB" ? 2 : 0;
  const leanX = pose === "runA" || pose === "runB" ? 3 : pose === "shoot" ? -1.5 : pose === "slashB" ? 6 : pose === "slashA" ? 3 : 0.5;
  const footSwing = pose === "runA" ? 7 : pose === "runB" ? -7 : pose === "shoot" ? 4 : pose === "slashB" ? 6 : 0;

  const pelvisY = P(-23 + crouch * 0.7);
  const torsoY = P(-36 + crouch);
  const headY = P(-51 + crouch);
  const headX = P(leanX + 1.5);

  // Flowing 3/4 cape/scarf behind shoulders (hero & elite)
  if (style.capeRamp) {
    const wave = pose === "idleB" || pose === "runB" ? 2.5 : 0;
    vCapsule(P(leanX - 5), torsoY - P(2), -4, P(leanX - 15), torsoY + P(10 + wave), -7, P(5.2), P(7.4), style.capeRamp, 1, -0.25);
    vCapsule(P(leanX - 15), torsoY + P(10 + wave), -7, P(leanX - 20), torsoY + P(20 - wave * 0.6), -9, P(6.5), P(3.0), style.capeRamp, 1, -0.25);
  }

  // Far Leg (back Z) & Boot
  const fx = P(4 + footSwing * 0.7);
  const fz = -4.5;
  vCapsule(P(3), pelvisY, fz, fx, pelvisY + P(10), fz, P(4.2), P(3.4), style.trousers, 2, -0.18);
  vCapsule(fx, pelvisY + P(10), fz, fx + P(1.5), P(-3.5), fz, P(3.5), P(2.9), style.armor, 3, -0.18);
  vEllipsoid(fx + P(3.5), P(-2.2), fz + 0.5, P(4.8), P(2.6), P(3.2), R_BOOT, 4, -0.15);

  // Far Arm (supporting front grip or raised)
  const fHandX = pose === "slashA" ? P(10) : pose === "slashB" ? P(15) : P(13 + leanX * 0.4);
  const fHandY = pose === "slashA" ? torsoY - P(8) : pose === "slashB" ? torsoY + P(5) : torsoY + P(6);
  vCapsule(P(leanX + 5), torsoY - P(4), -5, fHandX, fHandY, -2, P(3.4), P(2.6), style.armor, 5, -0.2);

  // Pelvis & Utility Belt + Gold Buckle
  vEllipsoid(P(leanX), pelvisY, 0, P(7.6), P(5.4), P(6.2), style.trousers, 6);
  vEllipsoid(P(leanX + 0.5), pelvisY - P(3.5), 1.5, P(8.0), P(2.4), P(6.6), R_BOOT, 7);
  vBoxBevel(P(leanX + 2), pelvisY - P(5.2), 8.2, P(4), P(4), 3, style.trim[5], style.trim[3], style.trim[1], 7);

  // Sculpted 3/4 Chest Armor + Core Reactor Emblem + Backpack
  vEllipsoid(P(leanX - 7), torsoY + P(1), -4, P(4.4), P(7.2), P(4.5), style.trim, 8, -0.1); // field pack
  vEllipsoid(P(leanX + 0.5), torsoY + P(1), 1.5, P(8.8), P(9.4), P(7.6), style.armor, 9, 0.05);
  vEllipsoid(P(leanX + 2.5), torsoY - P(0.5), 6.2, P(5.4), P(5.2), P(4.2), style.armor, 9, 0.14);
  // Reactor core crystal on chest
  vEllipsoid(P(leanX + 4.5), torsoY - P(0.5), 10.6, 2.3, 2.5, 1.8, makeRamp6("#182040", "#58b4ec", "#ffffff"), 10, 0.3);
  plotPx(P(leanX + 4.5), torsoY - P(0.5), 14, style.coreCol, 10);

  // Scarf Collar
  if (style.capeRamp) {
    vEllipsoid(P(leanX + 0.5), torsoY - P(7.2), 3.2, P(7.5), P(3.0), P(6.4), style.capeRamp, 11, 0.12);
  }

  // Expressive 3/4 Head & Face + Detailed Helmet!
  // Exposed warm lower face + chin + glowing 2 eyes
  vEllipsoid(headX + P(1.2), headY + P(1.5), 3.0, P(7.4), P(7.8), P(7.0), R_SKIN, 12, 0.08, 0);
  // Sculpted 3/4 Armored Helmet Crown, Side Cheek Plates & Crest
  vEllipsoid(headX - P(0.4), headY - P(3.5), 2.5, P(9.0), P(6.6), P(8.4), style.helmet, 13, 0.14);
  vEllipsoid(headX - P(4.8), headY + P(1.0), 3.5, P(3.8), P(5.6), P(6.2), style.helmet, 13, 0.05); // ear/jaw guard
  vCapsule(headX - P(2), headY - P(10.5), 3.5, headX + P(6.5), headY - P(8.0), 6.5, P(2.4), P(1.5), style.trim, 14, 0.2); // helm crest
  // Helmet visor rim casting brow shadow & crisp 2 pixel eyes facing 3/4 right!
  vCapsule(headX - P(1), headY - P(3.8), 8.5, headX + P(8.5), headY - P(2.5), 8.5, P(1.9), P(1.5), style.trim, 14, 0.25);
  const eyeY = Math.round(headY + P(0.5));
  const nearEyeX = Math.round(headX + P(3.2));
  const farEyeX = Math.round(headX + P(6.8));
  for (const ex of [nearEyeX, farEyeX]) {
    plotPx(ex, eyeY, 20, C_INK, 15);
    plotPx(ex, eyeY + 1, 20, style.visorCol, 15);
    plotPx(ex + 1, eyeY, 21, C_WHITE, 15);
    plotPx(ex + 1, eyeY + 1, 20, C_INK, 15);
  }
  plotPx(Math.round(headX + P(5)), Math.round(headY + P(4.2)), 20, R_SKIN[1], 12); // nose/mouth line

  // Near Leg (front Z) + Metallic Knee-Guard + Heavy Boot
  const nx = P(-4 - footSwing * 0.75);
  const nz = 4.8;
  vCapsule(P(-3), pelvisY, nz, nx, pelvisY + P(10), nz, P(4.8), P(3.8), style.trousers, 16, 0.14);
  vEllipsoid(nx, pelvisY + P(9.5), nz + 3.2, P(3.2), P(2.8), P(2.6), style.trim, 17, 0.22); // knee pad
  vCapsule(nx, pelvisY + P(10), nz, nx + P(1.5), P(-3.5), nz, P(3.9), P(3.2), style.armor, 18, 0.16);
  vEllipsoid(nx + P(3.8), P(-2.2), nz + 1.0, P(5.4), P(2.9), P(3.6), R_BOOT, 19, 0.18);

  // Near Shoulder Pauldron + Armored Arm + Gauntlet Hand
  const shX = P(leanX - 3.2);
  const shY = torsoY - P(4.2);
  const handX = Math.round(
    pose === "slashA"
      ? P(12)
      : pose === "slashB"
        ? P(15)
        : pose === "shoot"
          ? P(9)
          : P(10 + leanX * 0.4),
  );
  const handY = Math.round(
    pose === "slashA"
      ? torsoY - P(10)
      : pose === "slashB"
        ? torsoY + P(6)
        : pose === "shoot"
          ? torsoY + P(6.5)
          : torsoY + P(7.5),
  );
  const elbowX = Math.round((shX + handX) * 0.5 - P(3.2));
  const elbowY = Math.round((shY + handY) * 0.5 + P(3.5));

  vEllipsoid(shX, shY, 6.2, P(5.8), P(4.8), P(5.2), style.trim, 20, 0.22);
  vCapsule(shX, shY, 6.0, elbowX, elbowY, 6.6, P(3.7), P(3.0), style.armor, 21, 0.16);
  vCapsule(elbowX, elbowY, 6.6, handX, handY, 7.6, P(3.3), P(2.8), style.armor, 22, 0.2);
  vEllipsoid(handX, handY, 8.2, P(3.2), P(3.0), P(3.0), style.trim, 23, 0.24);

  // Baked Unit Gear (for allies & hero melee slash frames)
  if (style.gear === "carbine" || style.gear === "elite_rifle") {
    const isElite = style.gear === "elite_rifle";
    const gx = handX;
    const gy = handY - 2;
    const len = isElite ? 28 : 23;
    const topC = isElite ? hex(PAL.volt[5]) : R_STEEL[4];
    const bodyC = isElite ? hex(PAL.arcane[4]) : R_STEEL[2];
    vBoxBevel(gx - 8, gy - 1, 10, 9, 4, 2, R_STEEL[3], R_STEEL[1], R_STEEL[0], 24);
    vBoxBevel(gx, gy - 3, 11, 14, 5, 3, R_STEEL[5], bodyC, R_STEEL[1], 24);
    vBoxBevel(gx + 13, gy - 2, 11, len - 12, 3, 2, topC, bodyC, R_STEEL[4], 24);
    vBoxBevel(gx + 6, gy + 2, 11, 4, 6, 2, topC, R_STEEL[2], R_STEEL[0], 24);
    if (isElite) {
      plotPx(gx + len + 1, gy - 2, 16, C_WHITE, 25);
      vBoxBevel(gx + 3, gy - 5, 12, 9, 2, 2, C_WHITE, hex(PAL.volt[5]), hex(PAL.arcane[3]), 25);
    }
  } else if (style.gear === "wrench") {
    const hx = handX + 1;
    const hy = handY - 1;
    vCapsule(hx, hy + 4, 9, hx + 6, hy - 18, 10, 2.0, 2.0, R_STEEL, 24, 0.2);
    vEllipsoid(hx + 7, hy - 21, 11, 5.2, 4.4, 3.2, R_GOLD, 25, 0.25);
    plotPx(hx + 7, hy - 22, 16, hex(PAL.ice[6]), 25);
  } else if (style.gear === "shield") {
    const sx = handX + 5;
    const syTop = Math.round(headY + P(8));
    const syBot = -2;
    const sh = syBot - syTop;
    const shieldRamp = makeRamp6("#1a2234", "#4d6086", "#c4dcf4");
    vBoxBevel(sx, syTop, 13, 13, sh, 4, shieldRamp[5], shieldRamp[3], shieldRamp[1], 24);
    vBoxBevel(sx + 2, syTop + 2, 16, 9, sh - 4, 2, R_STEEL[4], shieldRamp[2], shieldRamp[0], 24);
    // Glowing cyan ballistic viewport slit & rivets
    vBoxBevel(sx + 3, syTop + 6, 18, 7, 4, 2, C_WHITE, hex(PAL.ice[5]), hex(PAL.ice[3]), 25);
    for (const ry of [syTop + 3, syBot - 4]) {
      plotPx(sx + 2, ry, 20, R_GOLD[5], 25);
      plotPx(sx + 10, ry, 20, R_GOLD[5], 25);
    }
  } else if (style.gear === "hero_slash_a" || style.gear === "hero_slash_b") {
    const bladeRamp = makeRamp6("#1b4c80", "#58b4ec", "#ffffff");
    const up = style.gear === "hero_slash_a";
    const bx = handX + (up ? 2 : 6);
    const by = handY - (up ? 30 : -14);
    vCapsule(handX - 4, handY + 4, 10, handX + 1, handY - 1, 11, 1.8, 1.8, R_GOLD, 24);
    vCapsule(handX, handY - 2, 11, bx + 18, by, 13, 4.4, 1.8, bladeRamp, 25, 0.3);
  }

  return finalizeVolumetricSprite({ handX, handY });
}

// Hero 3/4 HD Poses
export const HERO_IDLE_A = bakeHdHumanoid("idleA", HERO_STYLE);
export const HERO_IDLE_B = bakeHdHumanoid("idleB", HERO_STYLE);
export const HERO_RUN_A = bakeHdHumanoid("runA", HERO_STYLE);
export const HERO_RUN_B = bakeHdHumanoid("runB", HERO_STYLE);
export const HERO_SHOOT = bakeHdHumanoid("shoot", HERO_STYLE);
export const HERO_ATTACK = HERO_SHOOT;
export const HERO_SLASH_A = bakeHdHumanoid("slashA", { ...HERO_STYLE, gear: "hero_slash_a" });
export const HERO_SLASH_B = bakeHdHumanoid("slashB", { ...HERO_STYLE, gear: "hero_slash_b" });

// 4 Allied Soldiers 3/4 HD Poses
export const ALLY_RIFLEMAN = bakeHdHumanoid("idleA", RIFLEMAN_STYLE);
export const ALLY_RIFLEMAN_B = bakeHdHumanoid("shoot", RIFLEMAN_STYLE);
export const ALLY_ENGINEER = bakeHdHumanoid("idleA", ENGINEER_STYLE);
export const ALLY_ENGINEER_B = bakeHdHumanoid("idleB", ENGINEER_STYLE);
export const ALLY_SHIELD = bakeHdHumanoid("idleA", SHIELD_STYLE);
export const ALLY_SHIELD_B = bakeHdHumanoid("shoot", SHIELD_STYLE);
export const ALLY_ELITE = bakeHdHumanoid("idleA", ELITE_STYLE);
export const ALLY_ELITE_B = bakeHdHumanoid("shoot", ELITE_STYLE);

// ---- 6 Weapons × 4 Rarity Tiers (Rich Multi-Pixel 3/4 Gun Models, 42–66 px long!) ----
interface WeaponTierStyle {
  readonly dark: number;
  readonly mid: number;
  readonly hi: number;
  readonly trim: number;
  readonly glow: number;
  readonly stock: number;
  readonly extraLen: number;
  readonly ramp: Ramp6;
}

const WEAPON_TIER_STYLES: Readonly<Record<Rarity, WeaponTierStyle>> = {
  common: {
    dark: hex(PAL.metal[1]),
    mid: hex(PAL.metal[4]),
    hi: hex(PAL.metal[6]),
    trim: hex(PAL.wood[4]),
    glow: hex(PAL.gold[4]),
    stock: hex(PAL.wood[3]),
    extraLen: 0,
    ramp: R_STEEL,
  },
  rare: {
    dark: hex("#18243c"),
    mid: hex(PAL.ice[3]),
    hi: hex(PAL.ice[5]),
    trim: hex(PAL.ice[6]),
    glow: C_WHITE,
    stock: hex(PAL.metal[3]),
    extraLen: 4,
    ramp: makeRamp6("#162648", "#3a7bd5", "#b8efff"),
  },
  epic: {
    dark: hex("#22103c"),
    mid: hex(PAL.arcane[3]),
    hi: hex(PAL.arcane[5]),
    trim: hex(PAL.arcane[6]),
    glow: C_WHITE,
    stock: hex(PAL.arcane[2]),
    extraLen: 8,
    ramp: makeRamp6("#22103c", "#7e38cf", "#eec8ff"),
  },
  vip: {
    dark: hex("#4d2704"),
    mid: hex(PAL.gold[4]),
    hi: hex(PAL.gold[6]),
    trim: C_WHITE,
    glow: hex(PAL.fire[5]),
    stock: hex(PAL.gold[2]),
    extraLen: 12,
    ramp: makeRamp6("#5a2d04", "#e09b1a", "#ffffff"),
  },
};

function bakeWeapon(weaponId: WeaponVisualId, tier: Rarity): BakedSprite {
  clearBuffer();
  const s = WEAPON_TIER_STYLES[tier];
  const tierIdx = tier === "common" ? 0 : tier === "rare" ? 1 : tier === "epic" ? 2 : 3;

  // Pistol grip anchored at (0, 0), pointing right (+X)
  if (weaponId === "w_rifle") {
    const barrelLen = 27 + s.extraLen;
    vBoxBevel(-12, -2, 2, 12, 7, 3, s.hi, s.stock, s.dark, 1); // stock + cheek rest
    vBoxBevel(-2, 3, 2, 5, 8, 3, s.mid, s.dark, C_INK, 2); // grip
    vBoxBevel(0, -4, 3, 18, 7, 4, s.hi, s.mid, s.dark, 3); // receiver body
    vBoxBevel(8, 3, 3, 5, 8 + (tierIdx >= 2 ? 3 : 0), 3, s.trim, s.dark, C_INK, 4); // curved magazine
    vBoxBevel(17, -3, 3, barrelLen - 16, 4, 3, s.hi, s.mid, s.trim, 5); // long rifled barrel
    vBoxBevel(3, -7, 4, 10, 3, 3, s.trim, s.mid, s.dark, 6); // optic rail
    if (tierIdx >= 1) {
      vBoxBevel(4, -9, 5, 8, 3, 2, s.glow, s.trim, s.dark, 6); // holo sight + glowing core strip
      for (let x = 5; x < barrelLen; x += 3) plotPx(x, -2, 9, s.glow, 6);
    }
    if (tierIdx >= 2) {
      vBoxBevel(barrelLen - 4, -4, 5, 5, 6, 3, s.trim, s.glow, s.dark, 7); // compensator brake
    }
    if (tierIdx === 3) {
      vBoxBevel(barrelLen - 9, -7, 5, 8, 3, 2, C_WHITE, s.glow, s.trim, 7); // sovereign fin
    }
    return finalizeVolumetricSprite({ muzzleX: barrelLen + 3, muzzleY: -2 }, true);
  }

  if (weaponId === "w_smg") {
    const barrelLen = 21 + s.extraLen;
    vBoxBevel(-9, -2, 2, 9, 5, 3, s.mid, s.dark, C_INK, 1);
    vBoxBevel(-2, 3, 2, 5, 7, 3, s.mid, s.dark, C_INK, 2);
    vBoxBevel(0, -5, 3, 16, 8, 4, s.hi, s.mid, s.dark, 3);
    vEllipsoid(9, 6, 4, 5.2, 4.8, 3.5, s.ramp, 4, 0.15, 0); // chunky drum mag
    vBoxBevel(15, -3, 3, barrelLen - 14, 5, 3, s.trim, s.mid, s.dark, 5);
    if (tierIdx >= 1) {
      for (let x = 16; x < barrelLen; x += 2) plotPx(x, -2, 9, s.glow, 5);
    }
    return finalizeVolumetricSprite({ muzzleX: barrelLen + 2, muzzleY: -1 }, true);
  }

  if (weaponId === "w_shotgun") {
    const barrelLen = 28 + s.extraLen;
    vBoxBevel(-12, -1, 2, 13, 7, 3, s.hi, s.stock, s.dark, 1);
    vBoxBevel(-2, 3, 2, 5, 7, 3, s.mid, s.dark, C_INK, 2);
    vBoxBevel(0, -4, 3, 16, 7, 4, s.hi, s.mid, s.dark, 3);
    // Side shell saddle
    for (let sx = 4; sx <= 10; sx += 3) {
      vBoxBevel(sx, -2, 8, 2, 4, 2, C_WHITE, hex(PAL.blood[4]), hex(PAL.gold[4]), 4);
    }
    // Wide twin barrels + textured pump forend
    vBoxBevel(15, -4, 3, barrelLen - 14, 3, 3, s.hi, s.hi, s.trim, 5);
    vBoxBevel(15, -1, 3, barrelLen - 16, 3, 3, s.mid, s.dark, s.dark, 5);
    vBoxBevel(14, 2, 4, 11, 4, 3, s.trim, s.stock, s.dark, 6);
    if (tierIdx >= 2) {
      vBoxBevel(barrelLen - 3, -4, 5, 4, 7, 3, s.glow, s.trim, s.dark, 7);
    }
    return finalizeVolumetricSprite({ muzzleX: barrelLen + 3, muzzleY: -2 }, true);
  }

  if (weaponId === "w_fire_shotgun") {
    const barrelLen = 28 + s.extraLen;
    const fireRamp = makeRamp6(PAL.fire[1], PAL.fire[4], PAL.gold[5]);
    vBoxBevel(-12, -1, 2, 13, 7, 3, s.hi, s.stock, s.dark, 1);
    vBoxBevel(-2, 3, 2, 5, 7, 3, s.mid, s.dark, C_INK, 2);
    vBoxBevel(0, -4, 3, 16, 7, 4, s.hi, s.mid, s.dark, 3);
    vEllipsoid(17, 5, 5, 7.5, 3.6, 3.6, fireRamp, 4, 0.2, 0.04); // pressurized magma fuel canister
    vBoxBevel(15, -4, 3, barrelLen - 14, 6, 4, s.trim, hex(PAL.fire[4]), s.dark, 5);
    for (let x = 16; x < barrelLen - 2; x += 3) {
      vBoxBevel(x, -2, 8, 2, 3, 2, C_WHITE, hex(PAL.fire[6]), hex(PAL.fire[5]), 6);
    }
    plotPx(barrelLen + 2, -2, 10, hex(PAL.ice[6]), 6);
    plotPx(barrelLen + 3, -2, 10, C_WHITE, 6);
    return finalizeVolumetricSprite({ muzzleX: barrelLen + 4, muzzleY: -2 }, true);
  }

  if (weaponId === "w_sniper") {
    const barrelLen = 38 + s.extraLen;
    vBoxBevel(-14, -2, 2, 15, 7, 3, s.hi, s.stock, s.dark, 1);
    vBoxBevel(-2, 3, 2, 5, 8, 3, s.mid, s.dark, C_INK, 2);
    vBoxBevel(0, -4, 3, 19, 7, 4, s.hi, s.mid, s.dark, 3);
    vBoxBevel(10, 3, 3, 5, 9, 3, s.trim, s.dark, C_INK, 4);
    // Long high-powered scope with glowing blue-white lens
    vBoxBevel(3, -8, 4, 15, 4, 3, s.trim, s.mid, s.glow, 5);
    plotPx(17, -7, 9, s.glow, 5);
    plotPx(17, -6, 9, C_WHITE, 5);
    // Twin open electromagnetic railgun barrel
    vBoxBevel(18, -4, 3, barrelLen - 17, 2, 3, s.hi, s.mid, s.trim, 6);
    vBoxBevel(18, -1, 3, barrelLen - 19, 2, 3, s.mid, s.dark, s.trim, 6);
    for (let x = 19; x <= barrelLen; x += 3) {
      plotPx(x, -2, 9, s.glow, 6);
    }
    vBoxBevel(barrelLen - 4, -5, 5, 5, 7, 3, s.glow, s.trim, s.mid, 7);
    return finalizeVolumetricSprite({ muzzleX: barrelLen + 4, muzzleY: -2 }, true);
  }

  // w_heavy_cleave: Large 3/4 Plasma Greatblade
  const bladeLen = 36 + s.extraLen;
  vBoxBevel(-10, -1, 2, 11, 3, 3, s.stock, s.dark, C_INK, 1);
  vBoxBevel(-1, -6, 4, 5, 13, 4, hex(PAL.gold[6]), hex(PAL.gold[4]), hex(PAL.gold[2]), 2);
  vCapsule(5, 0, 5, bladeLen, 0, 5, 4.8, 1.4, s.ramp, 3, 0.25, 0, 0);
  for (let x = 8; x < bladeLen - 4; x++) {
    plotPx(x, 0, 11, s.glow, 4);
  }
  return finalizeVolumetricSprite({ muzzleX: bladeLen + 2, muzzleY: 0 }, true);
}

const WEAPON_IDS: readonly WeaponVisualId[] = [
  "w_rifle",
  "w_smg",
  "w_shotgun",
  "w_fire_shotgun",
  "w_sniper",
  "w_heavy_cleave",
];
const RARITIES: readonly Rarity[] = ["common", "rare", "epic", "vip"];
const WEAPON_CACHE = new Map<string, BakedSprite>();
for (const wid of WEAPON_IDS) {
  for (const tier of RARITIES) {
    WEAPON_CACHE.set(`${wid}:${tier}`, bakeWeapon(wid, tier));
  }
}

export function getWeaponSprite(weaponId: WeaponVisualId, tier: Rarity): BakedSprite {
  return WEAPON_CACHE.get(`${weaponId}:${tier}`) ?? WEAPON_CACHE.get("w_rifle:common")!;
}

// ---- High-Pixel 3/4 Dinosaurs (1,200 to 4,200+ px each, crisp 6-tone scales + teeth + eyes!) ----
const R_RAPTOR_SKIN = makeRamp6(PAL.leaf[0], PAL.leaf[4], PAL.leaf[6]);
const R_RAPTOR_DARK = makeRamp6("#0b1912", PAL.leaf[2], PAL.leaf[4]);
const R_RAPTOR_BELLY = makeRamp6(PAL.earth[2], PAL.bone[4], PAL.bone[6]);
const R_RAPTOR_CREST = makeRamp6(PAL.fire[2], PAL.fire[5], PAL.gold[5]);

function bakeRaptor(frameIdx: 0 | 1): BakedSprite {
  clearBuffer();
  const stride = frameIdx === 0 ? 7.5 : -7.5;

  // Far leg
  vCapsule(2, -21, -5, 7 + stride * 0.5, -10, -5, 4.8, 2.9, R_RAPTOR_DARK, 1, -0.2);
  vCapsule(7 + stride * 0.5, -10, -5, 3 + stride, -2, -5, 2.9, 2.1, R_RAPTOR_DARK, 1, -0.2);
  vEllipsoid(1 + stride, -1.5, -5, 4.4, 2.0, 2.4, R_RAPTOR_DARK, 1, -0.2);

  // Muscular striped tail sweeping up-back
  vCapsule(9, -24, 0, 22, -27, -3, 6.0, 3.6, R_RAPTOR_SKIN, 2, 0.05);
  vCapsule(22, -27, -3, 36, -30, -5, 3.6, 1.4, R_RAPTOR_SKIN, 2, 0.08);
  for (const sx of [13, 21, 29]) {
    vEllipsoid(sx, -27 - (sx - 13) * 0.15, 1, 2.3, 3.0, 2.5, R_RAPTOR_DARK, 2);
  }

  // Lean hunter torso + pale chest/belly + dark tiger stripes
  vEllipsoid(0, -24, 1, 10.8, 7.6, 7.2, R_RAPTOR_SKIN, 3);
  vEllipsoid(-2, -21, 3, 7.6, 4.2, 5.4, R_RAPTOR_BELLY, 3, 0.08, 0);
  for (const sx of [-4, 1, 6]) {
    vEllipsoid(sx, -30, 2, 1.8, 3.2, 5.0, R_RAPTOR_DARK, 3);
  }

  // S-curved neck + sculpted 3/4 skull facing left-front
  vCapsule(-8, -28, 2, -16, -37, 4, 5.2, 3.8, R_RAPTOR_SKIN, 4);
  vEllipsoid(-19, -39, 6, 7.6, 4.8, 5.0, R_RAPTOR_SKIN, 5, 0.1);
  // Snout + snarling open jaw
  vCapsule(-21, -39, 6.5, -29, -37, 7.5, 3.6, 2.0, R_RAPTOR_SKIN, 5, 0.12);
  vCapsule(-20, -35, 6, -27, -33, 7, 2.4, 1.4, R_RAPTOR_DARK, 6);
  // Feathered crest plumes
  vCone(-17, -42, 4, -7, -49, 1, 2.8, R_RAPTOR_CREST[1], R_RAPTOR_CREST[3], R_RAPTOR_CREST[5], 7);
  vCone(-13, -41, 4, -5, -45, 1, 2.1, R_RAPTOR_CREST[1], R_RAPTOR_CREST[3], R_RAPTOR_CREST[5], 7);
  // Teeth & glowing predator eye
  for (let tx = -28; tx <= -21; tx += 2) {
    plotPx(tx, -36, 14, C_WHITE, 8);
    plotPx(tx, -35, 14, hex(PAL.bone[4]), 8);
  }
  plotPx(-20, -41, 16, C_INK, 8);
  plotPx(-20, -40, 16, hex(PAL.fire[5]), 8);
  plotPx(-21, -40, 16, hex(PAL.gold[5]), 8);
  plotPx(-21, -41, 16, C_WHITE, 8);

  // Near clawed forelimb & muscular near hind leg with sickle talon
  vCapsule(-7, -24, 7, -14, -19, 8, 2.3, 1.5, R_RAPTOR_SKIN, 9, 0.15);
  vCapsule(-1, -23, 6.5, 3 - stride * 0.65, -11, 7.5, 5.2, 3.0, R_RAPTOR_SKIN, 10, 0.18);
  vCapsule(3 - stride * 0.65, -11, 7.5, -1 - stride, -2, 8, 3.0, 2.1, R_RAPTOR_SKIN, 10, 0.18);
  vEllipsoid(-3 - stride, -1.5, 8, 4.9, 2.1, 2.7, R_RAPTOR_SKIN, 10, 0.18);
  vCone(-5 - stride, -2, 9, -9 - stride, -6, 10, 1.7, R_RAPTOR_DARK[1], hex(PAL.bone[4]), C_WHITE, 10);

  return finalizeVolumetricSprite();
}

const R_PTERO_BODY = makeRamp6(PAL.arcane[1], PAL.arcane[4], PAL.arcane[6]);
const R_PTERO_MEMB = makeRamp6("#1a1542", PAL.arcane[3], PAL.ice[5]);
const R_PTERO_DARK = makeRamp6("#120926", PAL.arcane[1], PAL.arcane[3]);
const R_PTERO_BONE = makeRamp6(PAL.earth[2], PAL.bone[4], PAL.bone[6]);

function bakePtero(flapDown: boolean): BakedSprite {
  clearBuffer();
  const upTip = flapDown ? -16 : -48;
  const downTip = flapDown ? -2 : -34;

  // Far banked wing
  vCapsule(0, -25, -4, 18, upTip - 3, -12, 4.2, 1.6, R_PTERO_DARK, 1, -0.2);
  vEllipsoid(13, (-25 + upTip) * 0.5, -9, 16.5, 9.0, 2.2, R_PTERO_DARK, 1, -0.2);

  // Sleek aerodynamic chest & short tail
  vEllipsoid(0, -25, 0, 11.0, 6.5, 5.8, R_PTERO_BODY, 2);
  vCapsule(9, -24, -1, 21, -22, -3, 2.8, 1.1, R_PTERO_BODY, 2);

  // Sweeping cranial crest + long toothed beak facing left-down
  vCapsule(-8, -28, 3, -19, -31, 5, 4.5, 3.0, R_PTERO_BODY, 3);
  vCone(-18, -31, 5, -40, -26, 7, 3.3, R_PTERO_BONE[1], R_PTERO_BONE[3], R_PTERO_BONE[5], 4);
  vCone(-15, -33, 4, -2, -45, 1, 4.0, R_PTERO_BODY[1], R_PTERO_BODY[4], hex(PAL.ice[6]), 4);
  plotPx(-20, -32, 16, C_INK, 5);
  plotPx(-20, -31, 16, hex(PAL.volt[5]), 5);
  plotPx(-21, -32, 16, C_WHITE, 5);

  // Huge near wing sweeping across 3/4 foreground with highlighted leading bone spar
  vCapsule(-1, -24, 5, 16, downTip, 13, 4.4, 1.8, R_PTERO_BONE, 6, 0.18);
  vEllipsoid(11, (-24 + downTip) * 0.5 + 2, 10, 18.5, 10.2, 2.5, R_PTERO_MEMB, 6, 0.12);
  vCapsule(16, downTip, 13, 30, downTip + (flapDown ? 8 : 14), 11, 2.8, 1.0, R_PTERO_MEMB, 6, 0.1);

  return finalizeVolumetricSprite();
}

const R_ANKY_SHELL = makeRamp6("#232532", PAL.stone[4], PAL.stone[6]);
const R_ANKY_SCUTE = makeRamp6(PAL.earth[1], PAL.stone[5], PAL.bone[5]);
const R_ANKY_BELLY = makeRamp6(PAL.earth[0], PAL.earth[2], PAL.earth[4]);
const R_ANKY_GOLD = makeRamp6(PAL.gold[1], PAL.gold[4], PAL.gold[6]);

function bakeAnky(frameIdx: 0 | 1): BakedSprite {
  clearBuffer();
  const s = frameIdx === 0 ? 4 : -4;

  // Far heavy legs
  vCapsule(-14, -12, -8, -14 + s, -2, -8, 5.2, 3.8, R_ANKY_BELLY, 1, -0.2);
  vCapsule(13, -12, -8, 13 - s, -2, -8, 5.2, 3.8, R_ANKY_BELLY, 1, -0.2);

  // Heavy armored tail + spiked bone club
  vCapsule(18, -18, 0, 34, -21, -3, 5.4, 2.9, R_ANKY_BELLY, 2);
  vEllipsoid(37, -21, -3, 6.6, 5.0, 5.2, R_ANKY_GOLD, 3, 0.16);
  vCone(38, -24, -3, 41, -30, -3, 2.2, hex(PAL.gold[3]), hex(PAL.bone[4]), C_WHITE, 3);

  // Massive domed carapace
  vEllipsoid(0, -19, 1, 24.5, 13.0, 13.0, R_ANKY_BELLY, 4);
  vEllipsoid(0, -24, 3, 22.5, 10.2, 12.2, R_ANKY_SHELL, 5, 0.12);

  // Rows of individual sculpted osteoderm armor scutes & pale flank spikes!
  for (const [ox, oy, oz] of [
    [-13, -30, 2], [-4, -33, 3], [4, -33, 3], [12, -30, 2],
    [-10, -24, 10], [-1, -25, 11], [8, -24, 10],
  ]) {
    vEllipsoid(ox, oy, oz, 3.8, 2.6, 2.8, R_ANKY_SCUTE, 6, 0.18, 0);
    vCone(ox, oy, oz + 1, ox - 1, oy - 7, oz + 3, 2.6, hex(PAL.stone[3]), hex(PAL.bone[4]), C_WHITE, 6);
  }
  // Horizontal flank defense spikes
  for (const fx of [-12, -4, 4, 12]) {
    vCone(fx, -18, 11, fx - 2, -16, 16, 2.5, hex(PAL.stone[3]), hex(PAL.bone[4]), C_WHITE, 6);
  }

  // Horned armored skull
  vEllipsoid(-25, -19, 5, 9.4, 6.8, 7.0, R_ANKY_SHELL, 7, 0.12);
  vCone(-21, -24, 3, -14, -32, 1, 3.0, hex(PAL.bone[2]), hex(PAL.bone[4]), C_WHITE, 7);
  vCone(-22, -21, 9, -16, -26, 12, 2.5, hex(PAL.bone[2]), hex(PAL.bone[4]), C_WHITE, 7);
  plotPx(-28, -20, 18, C_INK, 8);
  plotPx(-28, -19, 18, hex(PAL.gold[5]), 8);
  plotPx(-29, -20, 18, C_WHITE, 8);

  // Near sturdy pillar legs
  vCapsule(-15, -12, 8.5, -15 - s, -2, 9.2, 5.4, 4.4, R_ANKY_SHELL, 9, 0.2);
  vCapsule(12, -12, 8.5, 12 + s, -2, 9.2, 5.4, 4.4, R_ANKY_SHELL, 9, 0.2);

  return finalizeVolumetricSprite();
}

const R_TREX_RED = makeRamp6(PAL.blood[0], PAL.blood[4], PAL.blood[6]);
const R_TREX_DARK = makeRamp6("#1c060c", PAL.blood[2], PAL.blood[4]);
const R_TREX_BELLY = makeRamp6(PAL.earth[1], PAL.bone[3], PAL.bone[5]);
const R_TREX_ROAR = makeRamp6(PAL.fire[2], PAL.fire[5], "#ffffff");

function bakeTrex(pose: "walkA" | "walkB" | "windup"): BakedSprite {
  clearBuffer();
  const isWindup = pose === "windup";
  const stride = pose === "walkA" ? 9.5 : pose === "walkB" ? -9.5 : -3.5;
  const headY = isWindup ? -78 : -70;
  const headX = isWindup ? -26 : -32;

  // Far muscular leg
  vCapsule(4, -36, -10, 9 + stride * 0.55, -18, -10, 8.2, 4.8, R_TREX_DARK, 1, -0.2);
  vCapsule(9 + stride * 0.55, -18, -10, 3 + stride, -2, -10, 5.0, 3.8, R_TREX_DARK, 1, -0.2);
  vEllipsoid(1 + stride, -2, -10, 7.2, 2.8, 4.0, R_TREX_DARK, 1, -0.2);

  // Massive sweeping tail
  vCapsule(14, -39, 0, 35, -43, -6, 9.8, 5.4, R_TREX_RED, 2, 0.05);
  vCapsule(35, -43, -6, 56, -46, -11, 5.4, 1.8, R_TREX_RED, 2, 0.08);
  for (let i = 0; i < 6; i++) {
    vCone(-4 + i * 8, -54 + i * 1.5, -1, -2 + i * 8, -61 + i * 1.5, -1, 2.4, hex(PAL.blood[2]), hex(PAL.bone[4]), C_WHITE, 3);
  }

  // Towering ribcage + belly plates + battle scars
  vEllipsoid(2, -44, 1, 20.5, 15.6, 15.0, R_TREX_RED, 4);
  vEllipsoid(-4, -39, 7, 14.5, 9.5, 11.0, R_TREX_BELLY, 4, 0.08, 0.03);

  // Thick arched neck
  vCapsule(-12, -52, 3, headX + 9, headY + 5, 7, 10.6, 8.4, R_TREX_RED, 5);

  // Sculpted Apex Skull + Heavy Brow Horns + Snout
  vEllipsoid(headX, headY - 3, 8, 13.0, 8.6, 9.2, R_TREX_RED, 6, 0.12);
  vEllipsoid(headX - 11, headY - 2, 9.5, 8.4, 5.4, 7.0, R_TREX_RED, 6, 0.16);
  vEllipsoid(headX - 4, headY - 10, 11, 5.4, 2.6, 3.5, R_TREX_BELLY, 6, 0.2);

  // Lower jaw (drops wide during 0.5s windup roar!)
  const jawDrop = isWindup ? 14 : 5;
  vCapsule(headX - 1, headY + 3, 8.5, headX - 16, headY + jawDrop, 10, 4.8, 3.2, R_TREX_DARK, 7);
  if (isWindup) {
    vEllipsoid(headX - 7, headY + 6, 9.5, 6.5, 4.8, 4.6, R_TREX_ROAR, 7, 0.3, 0);
  }

  // Full rows of gleaming white fangs + blazing predator eye
  for (let tx = -17; tx <= -4; tx += 2) {
    plotPx(headX + tx, headY + 2, 20, C_WHITE, 8);
    plotPx(headX + tx, headY + 3, 20, hex(PAL.bone[5]), 8);
    if (isWindup) {
      plotPx(headX + tx, headY + jawDrop - 2, 20, C_WHITE, 8);
      plotPx(headX + tx, headY + jawDrop - 3, 20, hex(PAL.bone[4]), 8);
    }
  }
  const eyeColor = isWindup ? hex(PAL.fire[6]) : hex(PAL.gold[5]);
  for (const [ex, ey, ec] of [
    [headX - 3, headY - 7, C_INK],
    [headX - 4, headY - 7, eyeColor],
    [headX - 3, headY - 6, eyeColor],
    [headX - 4, headY - 6, hex(PAL.fire[5])],
    [headX - 5, headY - 7, C_WHITE],
  ]) {
    plotPx(ex, ey, 22, ec, 8);
  }

  // Tiny foreclaws + Massive near hind leg & 3-toed claws
  vCapsule(-12, -42, 12, -21, -36, 13.5, 3.0, 1.8, R_TREX_RED, 9, 0.15);
  vCapsule(1, -36, 10, 4 - stride * 0.65, -18, 12, 9.2, 5.4, R_TREX_RED, 10, 0.2);
  vCapsule(4 - stride * 0.65, -18, 12, -2 - stride, -2, 13, 5.6, 4.2, R_TREX_RED, 10, 0.2);
  vEllipsoid(-5 - stride, -2, 13, 8.2, 3.2, 4.8, R_TREX_RED, 10, 0.22);
  for (let c = 0; c < 3; c++) {
    vCone(-10 - stride + c * 2.5, -2, 14 + c, -15 - stride + c * 2.5, -2, 15 + c, 1.6, hex(PAL.bone[2]), hex(PAL.bone[4]), C_WHITE, 10);
  }

  return finalizeVolumetricSprite();
}

export const RAPTOR_A = bakeRaptor(0);
export const RAPTOR_B = bakeRaptor(1);
export const PTERO_A = bakePtero(false);
export const PTERO_B = bakePtero(true);
export const ANKY_A = bakeAnky(0);
export const ANKY_B = bakeAnky(1);
export const TREX_A = bakeTrex("walkA");
export const TREX_B = bakeTrex("walkB");
export const TREX_WINDUP = bakeTrex("windup");

// ---- 3/4 High-Pixel Traps ----
function bakeTrap(kind: "thorns" | "mine" | "mud"): BakedSprite {
  clearBuffer();
  if (kind === "thorns") {
    const baseR = makeRamp6(PAL.earth[0], PAL.earth[2], PAL.wood[3]);
    vEllipsoid(0, -3, 0, 19, 5.5, 2.5, baseR, 1);
    for (const [tx, ty] of [[-12, -2], [-5, -5], [2, -3], [9, -2], [-8, 1], [6, 1]]) {
      vCone(tx, ty, 4, tx - 2, ty - 12, 6, 2.6, hex(PAL.leaf[2]), hex(PAL.leaf[4]), hex(PAL.bone[5]), 2);
    }
    return finalizeVolumetricSprite();
  }
  if (kind === "mine") {
    vEllipsoid(0, -4, 1, 14, 5.2, 4.0, R_STEEL, 1);
    vEllipsoid(0, -7, 5, 5.2, 2.8, 3.0, makeRamp6(PAL.fire[1], PAL.fire[4], PAL.gold[5]), 2);
    plotPx(0, -8, 12, C_WHITE, 2);
    plotPx(-1, -7, 12, C_WHITE, 2);
    return finalizeVolumetricSprite();
  }
  vEllipsoid(0, -4, 0, 22, 7.2, 2.0, makeRamp6(PAL.poison[0], PAL.earth[2], PAL.poison[4]), 1);
  vEllipsoid(-6, -5, 3, 2.6, 1.4, 1.2, makeRamp6(PAL.poison[2], PAL.poison[4], PAL.poison[5]), 2);
  vEllipsoid(6, -3, 3, 2.2, 1.2, 1.0, makeRamp6(PAL.poison[2], PAL.poison[4], PAL.poison[5]), 2);
  return finalizeVolumetricSprite();
}

export const TRAP_THORNS = bakeTrap("thorns");
export const TRAP_MINE = bakeTrap("mine");
export const TRAP_MUD = bakeTrap("mud");

// ---- Drawing Helpers ----
export interface FrameTarget {
  readonly w: number;
  readonly h: number;
  readonly ox: number;
  readonly oy: number;
  readonly color: Uint32Array;
}

export function drawBakedSpriteFrame(
  frame: FrameTarget,
  sp: BakedSprite,
  originX: number,
  originY: number,
  tint?: number,
): void {
  const ox = Math.round(originX) - frame.ox;
  const oy = Math.round(originY) - frame.oy;
  const fw = frame.w;
  const fh = frame.h;
  const C = frame.color;
  const xs = sp.xs;
  const ys = sp.ys;
  const cols = sp.colors;
  const n = sp.n;

  if (tint !== undefined) {
    const tc = tint >>> 0;
    for (let i = 0; i < n; i++) {
      const sx = ox + xs[i];
      const sy = oy + ys[i];
      if (sx >= 0 && sx < fw && sy >= 0 && sy < fh) {
        C[sy * fw + sx] = tc;
      }
    }
    return;
  }

  for (let i = 0; i < n; i++) {
    const sx = ox + xs[i];
    const sy = oy + ys[i];
    if (sx >= 0 && sx < fw && sy >= 0 && sy < fh) {
      C[sy * fw + sx] = cols[i];
    }
  }
}

export function drawBakedSprite(
  p: PainterSurface,
  sp: BakedSprite,
  originX: number,
  originY: number,
  opts?: { tint?: number; flip?: boolean },
): void {
  const ox = Math.round(originX);
  const oy = Math.round(originY);
  const tint = opts?.tint;
  const flip = Boolean(opts?.flip);
  for (let i = 0; i < sp.n; i++) {
    const dx = flip ? -sp.xs[i] : sp.xs[i];
    p.px(ox + dx, oy + sp.ys[i], tint !== undefined ? tint : sp.colors[i]);
  }
}

export function drawAimedWeapon(
  p: PainterSurface,
  weapon: BakedSprite,
  handX: number,
  handY: number,
  angleRad: number,
  recoilPx = 0,
): { muzzleX: number; muzzleY: number } {
  const cos = Math.cos(angleRad);
  const sin = Math.sin(angleRad);
  const anchorX = handX - cos * recoilPx;
  const anchorY = handY - sin * recoilPx;

  const mx = (weapon.muzzleX ?? weapon.w - weapon.ox) * cos - (weapon.muzzleY ?? 0) * sin + anchorX;
  const my = (weapon.muzzleX ?? weapon.w - weapon.ox) * sin + (weapon.muzzleY ?? 0) * cos + anchorY;

  if (!weapon.grid) {
    drawBakedSprite(p, weapon, anchorX, anchorY);
    return { muzzleX: Math.round(mx), muzzleY: Math.round(my) };
  }

  const lx0 = -weapon.ox;
  const ly0 = -weapon.oy;
  const lx1 = lx0 + weapon.w;
  const ly1 = ly0 + weapon.h;
  let sx0 = Infinity;
  let sy0 = Infinity;
  let sx1 = -Infinity;
  let sy1 = -Infinity;
  for (const cx of [lx0, lx1]) {
    for (const cy of [ly0, ly1]) {
      const rx = cx * cos - cy * sin + anchorX;
      const ry = cx * sin + cy * cos + anchorY;
      if (rx < sx0) sx0 = rx;
      if (rx > sx1) sx1 = rx;
      if (ry < sy0) sy0 = ry;
      if (ry > sy1) sy1 = ry;
    }
  }

  const X0 = Math.floor(sx0) - 1;
  const X1 = Math.ceil(sx1) + 1;
  const Y0 = Math.floor(sy0) - 1;
  const Y1 = Math.ceil(sy1) + 1;

  for (let sy = Y0; sy <= Y1; sy++) {
    for (let sx = X0; sx <= X1; sx++) {
      const dx = sx + 0.5 - anchorX;
      const dy = sy + 0.5 - anchorY;
      const lx = dx * cos + dy * sin;
      const ly = -dx * sin + dy * cos;
      const gx = Math.floor(lx + weapon.ox + 0.5);
      const gy = Math.floor(ly + weapon.oy + 0.5);
      if (gx < 0 || gy < 0 || gx >= weapon.w || gy >= weapon.h) continue;
      const c = weapon.grid[gy * weapon.w + gx];
      if (c) p.px(sx, sy, c);
    }
  }

  return { muzzleX: Math.round(mx), muzzleY: Math.round(my) };
}
