import { clearFrame, createFrame } from "../../../src/core/fx.js";
import { getCardDef } from "../sim/cards.ts";
import { BASE_X, TREX_WINDUP_S, WALL_X } from "../sim/combat.ts";
import type { AllyEntity, AllyKind, Domain, EnemyEntity, EnemyKind, MatchState, Rarity } from "../sim/types.ts";
import { AssetBank } from "./assets.ts";
import type { SpriteAssetKey, WeaponVisualId } from "./assets.ts";
import { FxPool } from "./fx-pool.ts";

export type { WeaponVisualId } from "./assets.ts";

export const RENDER_WIDTH = 1280;
export const RENDER_HEIGHT = 720;
export const VFX_WIDTH = 480;
export const VFX_HEIGHT = 270;
const VFX_SCALE = VFX_WIDTH / RENDER_WIDTH; // 0.375 exact 16:9 ratio

export const FLOOR_TOP_Y = 415;
export const FLOOR_BOT_Y = 655;
export const GROUND_Z_MIN = 0.08;
export const GROUND_Z_MAX = 0.92;
export const SHEAR_X = 42;

export interface WeaponHudInfo {
  readonly id: WeaponVisualId;
  readonly name: string;
  readonly tier: Rarity;
  readonly upgrades: number;
}

export interface PreviewCardInfo {
  readonly defId: string;
  readonly tier: Rarity;
}

export interface FloatingText {
  text: string;
  x: number;
  y: number;
  vy: number;
  color: string;
  life: number;
  maxLife: number;
  size: number;
}

type ProjectileKind =
  | "bullet"
  | "fire_pellet"
  | "plasma"
  | "fireball"
  | "ice_lance"
  | "meteor"
  | "dino_spit";

interface ActiveProjectile {
  kind: ProjectileKind;
  startX: number;
  startY: number;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  targetEnemyId: number;
  speed: number;
  delay: number;
  progress: number;
  totalDist: number;
  arcHeight: number;
  colorCore: string;
  colorGlow: string;
  trailLen: number;
  radius: number;
  impactFx?: string;
  impactSpeed?: number;
  shakeOnImpact?: readonly [number, number];
  impactDecal?: { kind: FloorDecal["kind"]; maxRx: number; color: string };
  impactDone: boolean;
}

interface ActiveBeam {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  life: number;
  maxLife: number;
  width: number;
  colorCore: string;
  colorGlow: string;
}

interface ActiveSlash {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  angleCenter: number;
  arcSpan: number;
  colorCore: string;
  colorGlow: string;
  life: number;
  maxLife: number;
}

interface ActiveDinoStrike {
  kind: "claw" | "jaws" | "ram" | "screech";
  x: number;
  y: number;
  scale: number;
  life: number;
  maxLife: number;
}

interface ActiveCastBurst {
  x: number;
  y: number;
  color: string;
  domain: Domain;
  tier: Rarity;
  life: number;
  maxLife: number;
}

interface ActiveMergeCelebration {
  x: number;
  y: number;
  tier: Rarity;
  defId: string;
  color: string;
  life: number;
  maxLife: number;
}

interface ShellCasing {
  x: number;
  y: number;
  floorY: number;
  vx: number;
  vy: number;
  color: string;
  life: number;
}

interface FloorDecal {
  kind: "fire" | "ice" | "lightning" | "arcane" | "defense" | "upgrade";
  x: number;
  y: number;
  maxRx: number;
  color: string;
  life: number;
  maxLife: number;
}

interface DrawableItem {
  readonly sortY: number;
  readonly draw: () => void;
}

const C_GOLD = "#ffe066";
const C_ICE = "#7ee8ff";
const C_FIRE = "#ff8c2e";
const C_VOLT = "#ffe84a";
const C_ARCANE = "#df8eff";
const C_RARE = "#58b4ec";
const C_HP_OK = "#47de72";
const C_HP_WARN = "#ffd23f";
const C_HP_BAD = "#ff4242";
const C_WHITE = "#ffffff";
const C_BRASS = "#e8c452";
const C_SHELL_RED = "#e84a40";
const C_AWAKENED = "#5ef2ff";

const TIER_RANK: Readonly<Record<Rarity, number>> = {
  common: 0,
  rare: 1,
  epic: 2,
  vip: 3,
  awakened: 4,
};

const WEAPON_DISPLAY_NAMES: Readonly<Record<WeaponVisualId, string>> = {
  w_rifle: "Súng trường",
  w_smg: "Tiểu liên",
  w_shotgun: "Shotgun",
  w_fire_shotgun: "Shotgun Lửa",
  w_sniper: "Súng tỉa Xuyên",
  w_heavy_cleave: "Kiếm nặng",
};

const DEFAULT_WEAPON_ASPECT: Readonly<Record<WeaponVisualId, number>> = {
  w_rifle: 2.75,
  w_smg: 2.35,
  w_shotgun: 3.05,
  w_fire_shotgun: 2.85,
  w_sniper: 3.35,
  w_heavy_cleave: 2.55,
};

const WEAPON_IDS_SET = new Set<string>([
  "w_rifle",
  "w_smg",
  "w_shotgun",
  "w_fire_shotgun",
  "w_sniper",
  "w_heavy_cleave",
]);

function toVfx(v: number): number {
  return Math.round(v * VFX_SCALE);
}

function tierHexColor(tier: Rarity): string {
  if (tier === "awakened") return C_AWAKENED;
  if (tier === "vip") return C_GOLD;
  if (tier === "epic") return C_ARCANE;
  if (tier === "rare") return C_RARE;
  return "#d4dae6";
}

export function laneZFromId(id: number, isBoss = false): number {
  if (isBoss) return 0.52;
  const frac = ((id * 0.6180339887) % 1 + 1) % 1;
  return GROUND_Z_MIN + frac * (GROUND_Z_MAX - GROUND_Z_MIN);
}

export function project25D(simX: number, z: number): { sx: number; floorY: number } {
  const cz = Math.max(0, Math.min(1, z));
  return {
    sx: Math.round(simX * 4.0 + (0.5 - cz) * SHEAR_X),
    floorY: Math.round(FLOOR_TOP_Y + cz * (FLOOR_BOT_Y - FLOOR_TOP_Y)),
  };
}

function compositeTransparentFast(
  frame: { w: number; h: number; color: Uint32Array; light: Uint32Array },
  out: Uint8ClampedArray,
): void {
  const n = frame.w * frame.h;
  const C = frame.color;
  const L = frame.light;
  const out32 = new Uint32Array(out.buffer);

  for (let i = 0; i < n; i++) {
    const c = C[i];
    const l = L[i] & 0xffffff;
    if (c === 0 && l === 0) {
      out32[i] = 0;
      continue;
    }

    const ca = c >>> 24;
    let r = c & 255;
    let g = (c >>> 8) & 255;
    let b = (c >>> 16) & 255;
    let a = ca;

    if (l !== 0) {
      if (a === 255) {
        r = Math.min(255, r + (l & 255));
        g = Math.min(255, g + ((l >>> 8) & 255));
        b = Math.min(255, b + ((l >>> 16) & 255));
      } else {
        const lr = l & 255;
        const lg = (l >>> 8) & 255;
        const lb = (l >>> 16) & 255;
        const pa = a / 255;
        const pr = r * pa + lr;
        const pg = g * pa + lg;
        const pb = b * pa + lb;
        const na = Math.min(1, Math.max(pa, Math.max(lr, lg, lb) / 255));
        if (na > 0) {
          r = Math.min(255, (pr / na) | 0);
          g = Math.min(255, (pg / na) | 0);
          b = Math.min(255, (pb / na) | 0);
          a = Math.min(255, (na * 255) | 0);
        }
      }
    }

    out32[i] = (a << 24) | (b << 16) | (g << 8) | r;
  }
}

export class GameRenderer {
  readonly width = RENDER_WIDTH;
  readonly height = RENDER_HEIGHT;
  readonly vfxWidth = VFX_WIDTH;
  readonly vfxHeight = VFX_HEIGHT;

  readonly vfxFrame = createFrame(VFX_WIDTH, VFX_HEIGHT);
  readonly vfxRgba = new Uint8ClampedArray(VFX_WIDTH * VFX_HEIGHT * 4);
  readonly fxPool = new FxPool();

  private vfxCanvas: HTMLCanvasElement | null = null;
  private vfxCtx: CanvasRenderingContext2D | null = null;
  private vfxImageData: ImageData | null = null;

  private floatingTexts: FloatingText[] = [];
  private casings: ShellCasing[] = [];
  private decals: FloorDecal[] = [];
  private projectiles: ActiveProjectile[] = [];
  private beams: ActiveBeam[] = [];
  private slashes: ActiveSlash[] = [];
  private dinoStrikes: ActiveDinoStrike[] = [];
  private castBursts: ActiveCastBurst[] = [];
  private mergeCelebrations: ActiveMergeCelebration[] = [];

  private knownEnemies = new Map<number, { sx: number; floorY: number; bodyY: number; footY: number }>();
  private knownAllies = new Map<number, { sx: number; floorY: number; kind: AllyKind }>();
  private enemyHitFlash = new Map<number, number>();
  private allyHitFlash = new Map<number, number>();
  private enemyAttackAnims = new Map<number, { t: number; dur: number; kind: EnemyKind }>();
  private allyActionAnims = new Map<number, { t: number; dur: number; kind: AllyKind }>();
  private weaponAspects = new Map<WeaponVisualId, number>();

  private hitTextSpread = 0;
  private animClock = 0;
  private heroLaneZ = 0.52;
  private prevHeroSimX = 40;
  private heroRunTimer = 0;
  private attackPoseTimer = 0;
  private meleePoseTimer = 0;
  private recoilTimer = 0;
  private heroMuzzleFlashTimer = 0;
  private heroMuzzleAngle = 0;
  private heroMuzzleColor = C_GOLD;
  private wallShakeTimer = 0;
  private baseHitFlash = 0;
  private castTintTimer = 0;
  private castTintColor = C_GOLD;
  private shakeTimer = 0;
  private shakeAmp = 0;
  private lastKnownWave = 0;
  private lastDomain: Domain = "weapon";
  private lastPlayedCard: { defId: string; tier: Rarity } | null = null;
  private volleyTimer = 0;

  private equippedWeapon: {
    id: WeaponVisualId;
    tier: Rarity;
    upgrades: number;
    flashTimer: number;
  } = { id: "w_rifle", tier: "common", upgrades: 0, flashTimer: 0 };

  getWeaponHudInfo(): WeaponHudInfo {
    return {
      id: this.equippedWeapon.id,
      name: WEAPON_DISPLAY_NAMES[this.equippedWeapon.id],
      tier: this.equippedWeapon.tier,
      upgrades: this.equippedWeapon.upgrades,
    };
  }

  get activeFloatingTexts(): readonly FloatingText[] {
    return this.floatingTexts;
  }

  get activeProjectilesCount(): number {
    return this.projectiles.length + this.beams.length + this.slashes.length;
  }

  get activeDinoStrikesCount(): number {
    return this.dinoStrikes.length + this.enemyAttackAnims.size;
  }

  get activeCastBurstsCount(): number {
    return this.castBursts.length;
  }

  get activeMergeCelebrationsCount(): number {
    return this.mergeCelebrations.length;
  }

  private defaultWeaponForDomain(domain: Domain): WeaponVisualId {
    if (domain === "weapon") return "w_rifle";
    if (domain === "defense") return "w_shotgun";
    if (domain === "spell") return "w_sniper";
    return "w_smg";
  }

  private ensureVfxSurface(): void {
    if (this.vfxCanvas || typeof document === "undefined") return;
    const c = document.createElement("canvas");
    c.width = VFX_WIDTH;
    c.height = VFX_HEIGHT;
    const ctx = c.getContext("2d");
    if (ctx) {
      this.vfxCanvas = c;
      this.vfxCtx = ctx;
      this.vfxImageData = ctx.createImageData(VFX_WIDTH, VFX_HEIGHT);
    }
  }

  reset(domain: Domain = "weapon"): void {
    this.fxPool.clear();
    this.floatingTexts = [];
    this.casings = [];
    this.decals = [];
    this.projectiles = [];
    this.beams = [];
    this.slashes = [];
    this.dinoStrikes = [];
    this.castBursts = [];
    this.mergeCelebrations = [];
    this.knownEnemies.clear();
    this.knownAllies.clear();
    this.enemyHitFlash.clear();
    this.allyHitFlash.clear();
    this.enemyAttackAnims.clear();
    this.allyActionAnims.clear();
    this.hitTextSpread = 0;
    this.heroLaneZ = 0.52;
    this.prevHeroSimX = 40;
    this.heroRunTimer = 0;
    this.attackPoseTimer = 0;
    this.meleePoseTimer = 0;
    this.recoilTimer = 0;
    this.heroMuzzleFlashTimer = 0;
    this.heroMuzzleAngle = 0;
    this.heroMuzzleColor = C_GOLD;
    this.wallShakeTimer = 0;
    this.baseHitFlash = 0;
    this.castTintTimer = 0;
    this.shakeTimer = 0;
    this.shakeAmp = 0;
    this.lastKnownWave = 0;
    this.lastDomain = domain;
    this.lastPlayedCard = null;
    this.volleyTimer = 0;
    this.equippedWeapon = {
      id: this.defaultWeaponForDomain(domain),
      tier: "common",
      upgrades: 0,
      flashTimer: 0,
    };
  }

  private addPopup(
    text: string,
    x: number,
    y: number,
    color: string,
    life = 0.85,
    size = 18,
  ): void {
    if (this.floatingTexts.length >= 26) this.floatingTexts.shift();
    this.floatingTexts.push({ text, x, y, vy: -46, color, life, maxLife: life, size });
  }

  private addDecal(
    kind: FloorDecal["kind"],
    x: number,
    y: number,
    maxRx: number,
    color: string,
    life = 0.55,
  ): void {
    if (this.decals.length >= 16) this.decals.shift();
    this.decals.push({ kind, x, y, maxRx, color, life, maxLife: life });
  }

  private spawnProjectile(opts: {
    kind: ProjectileKind;
    startX: number;
    startY: number;
    targetX: number;
    targetY: number;
    targetEnemyId?: number;
    speed: number;
    delay?: number;
    arcHeight?: number;
    colorCore: string;
    colorGlow: string;
    trailLen: number;
    radius: number;
    impactFx?: string;
    impactSpeed?: number;
    shakeOnImpact?: readonly [number, number];
    impactDecal?: { kind: FloorDecal["kind"]; maxRx: number; color: string };
  }): void {
    if (this.projectiles.length >= 72) this.projectiles.shift();
    const dist = Math.max(40, Math.hypot(opts.targetX - opts.startX, opts.targetY - opts.startY));
    this.projectiles.push({
      kind: opts.kind,
      startX: opts.startX,
      startY: opts.startY,
      x: opts.startX,
      y: opts.startY,
      targetX: opts.targetX,
      targetY: opts.targetY,
      targetEnemyId: opts.targetEnemyId ?? 0,
      speed: opts.speed,
      delay: opts.delay ?? 0,
      progress: 0,
      totalDist: dist,
      arcHeight: opts.arcHeight ?? 0,
      colorCore: opts.colorCore,
      colorGlow: opts.colorGlow,
      trailLen: opts.trailLen,
      radius: opts.radius,
      impactFx: opts.impactFx,
      impactSpeed: opts.impactSpeed,
      shakeOnImpact: opts.shakeOnImpact,
      impactDecal: opts.impactDecal,
      impactDone: false,
    });
  }

  private spawnBeam(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    width: number,
    colorCore: string,
    colorGlow: string,
    life = 0.18,
  ): void {
    if (this.beams.length >= 12) this.beams.shift();
    this.beams.push({ x0, y0, x1, y1, width, colorCore, colorGlow, life, maxLife: life });
  }

  private spawnSlashWave(
    x: number,
    y: number,
    vx: number,
    vy: number,
    radius: number,
    angleCenter: number,
    arcSpan: number,
    colorCore: string,
    colorGlow: string,
    life = 0.2,
  ): void {
    if (this.slashes.length >= 16) this.slashes.shift();
    this.slashes.push({ x, y, vx, vy, radius, angleCenter, arcSpan, colorCore, colorGlow, life, maxLife: life });
  }

  private spawnDinoStrike(kind: ActiveDinoStrike["kind"], x: number, y: number, scale: number, life: number): void {
    if (this.dinoStrikes.length >= 24) this.dinoStrikes.shift();
    this.dinoStrikes.push({ kind, x, y, scale, life, maxLife: life });
  }

  private spawnCasing(x: number, y: number, floorY: number, isShotgunShell: boolean): void {
    if (this.casings.length >= 24) this.casings.shift();
    const jitter = Math.sin(this.animClock * 97 + x) * 28;
    this.casings.push({
      x,
      y,
      floorY,
      vx: -58 + jitter,
      vy: -120 - Math.abs(jitter),
      color: isShotgunShell ? C_SHELL_RED : C_BRASS,
      life: 0.9,
    });
  }

  private triggerShake(duration: number, amp: number): void {
    this.shakeTimer = Math.max(this.shakeTimer, duration);
    this.shakeAmp = Math.max(this.shakeAmp, amp);
  }

  private heroProjection(state: MatchState): { sx: number; floorY: number; drawFootY: number; muzzleYHint: number } {
    if (state.hero.onPlatform) {
      const sx = Math.round(145 + (state.hero.x - 16) * 0.45);
      const deckY = 242;
      return { sx, floorY: FLOOR_TOP_Y + 26, drawFootY: deckY, muzzleYHint: deckY - 56 };
    }
    const baseSX = Math.max(155, state.hero.x * 4.0);
    const cz = this.heroLaneZ;
    const sx = Math.round(baseSX + (0.5 - cz) * SHEAR_X);
    const floorY = Math.round(FLOOR_TOP_Y + cz * (FLOOR_BOT_Y - FLOOR_TOP_Y));
    return { sx, floorY, drawFootY: floorY, muzzleYHint: floorY - 68 };
  }

  private computeHeroGunTransform(
    state: MatchState,
    targetSX?: number,
    targetBodyY?: number,
  ): {
    heroH: number;
    runBob: number;
    meleeLunge: number;
    handX: number;
    handY: number;
    wWidth: number;
    wHeight: number;
    angle: number;
    recoilPx: number;
    muzzleX: number;
    muzzleY: number;
  } {
    const heroPos = this.heroProjection(state);
    const heroH = state.hero.onPlatform ? 108 : 126;
    const runBob = this.heroRunTimer > 0
      ? Math.abs(Math.sin(this.animClock * 16)) * -6
      : Math.sin(this.animClock * 3.5) * 1.5;
    const meleeLunge = this.meleePoseTimer > 0 ? 18 : 0;
    const handX = heroPos.sx + meleeLunge + heroH * 0.14;
    const handY = heroPos.drawFootY - heroH * 0.44 + runBob;
    const wHeight = this.equippedWeapon.id === "w_heavy_cleave" ? heroH * 0.34 : heroH * 0.24;
    const aspect = this.weaponAspects.get(this.equippedWeapon.id) ?? DEFAULT_WEAPON_ASPECT[this.equippedWeapon.id];
    const wWidth = aspect * wHeight;
    const rawAngle = targetSX !== undefined && targetBodyY !== undefined
      ? Math.atan2(targetBodyY - handY, Math.max(36, targetSX - handX))
      : 0;
    const angle = this.meleePoseTimer > 0 ? -0.35 : Math.max(-0.58, Math.min(0.62, rawAngle));
    const recoilPx = this.recoilTimer > 0 ? (this.recoilTimer / 0.12) * 8 : 0;
    const barrelReach = Math.max(24, wWidth * 0.80 - recoilPx);
    const muzzleX = handX + Math.cos(angle) * barrelReach;
    const muzzleY = handY + Math.sin(angle) * barrelReach;
    return {
      heroH,
      runBob,
      meleeLunge,
      handX,
      handY,
      wWidth,
      wHeight,
      angle,
      recoilPx,
      muzzleX,
      muzzleY,
    };
  }

  private enemyProjection(e: EnemyEntity): { sx: number; floorY: number; bodyY: number; footY: number } {
    const z = laneZFromId(e.id, e.isBoss);
    const { sx, floorY } = project25D(e.x, z);
    if (e.flying) {
      const bob = Math.round(Math.sin(this.animClock * 6.5 + e.id * 1.7) * 9);
      const airFootY = floorY - 175 + bob;
      return { sx, floorY, bodyY: airFootY - 46, footY: airFootY };
    }
    const midH = e.kind === "trex" ? 88 : e.kind === "ankylosaurus" ? 52 : 48;
    return { sx, floorY, bodyY: floorY - midH, footY: floorY };
  }

  private getSortedEnemies(state: MatchState): EnemyEntity[] {
    return [...state.enemies].sort((a, b) => a.x - b.x);
  }

  private resolveTargetSpot(
    state: MatchState,
    targetId: number | undefined,
    fallbackSX: number,
    fallbackY: number,
  ): { id: number; sx: number; bodyY: number; floorY: number } {
    if (targetId && targetId > 0) {
      const live = state.enemies.find((e) => e.id === targetId && e.hp > 0);
      if (live) {
        const p = this.enemyProjection(live);
        return { id: live.id, sx: p.sx, bodyY: p.bodyY, floorY: p.floorY };
      }
      const cached = this.knownEnemies.get(targetId);
      if (cached) {
        return { id: targetId, sx: cached.sx, bodyY: cached.bodyY, floorY: cached.floorY };
      }
    }
    const front = this.getSortedEnemies(state)[0];
    if (front) {
      const p = this.enemyProjection(front);
      return { id: front.id, sx: p.sx, bodyY: p.bodyY, floorY: p.floorY };
    }
    return { id: 0, sx: fallbackSX, bodyY: fallbackY, floorY: fallbackY + 40 };
  }

  private upgradeEquippedWeapon(newId: WeaponVisualId | null, newTier: Rarity, heroSX: number, heroFootY: number): void {
    const prevId = this.equippedWeapon.id;
    const prevTier = this.equippedWeapon.tier;
    const resolvedId = newId ?? prevId;
    const resolvedTier = TIER_RANK[newTier] >= TIER_RANK[prevTier] ? newTier : prevTier;
    const changed = resolvedId !== prevId || resolvedTier !== prevTier;

    this.equippedWeapon.id = resolvedId;
    this.equippedWeapon.tier = resolvedTier;
    this.equippedWeapon.upgrades += 1;
    this.equippedWeapon.flashTimer = 0.65;

    if (changed) {
      const label = resolvedTier === "awakened"
        ? `💎 THỨC TỈNH: ${WEAPON_DISPLAY_NAMES[resolvedId]}!`
        : resolvedTier === "vip"
          ? `VIP ${WEAPON_DISPLAY_NAMES[resolvedId]}!`
          : `NÂNG SÚNG: ${WEAPON_DISPLAY_NAMES[resolvedId]}!`;
      this.fxPool.spawn("ui/level-up", {
        x: toVfx(heroSX),
        y: toVfx(heroFootY),
        text: resolvedTier === "awakened" ? "AWAKENED!" : resolvedTier === "vip" ? "VIP GUN!" : "UPGRADE!",
        priority: 4,
        speed: 2.0,
      });
      this.fxPool.spawn("scifi/scanner", { x: toVfx(heroSX), y: toVfx(heroFootY), ttl: 0.45, speed: 2.0 });
      this.addDecal("upgrade", heroSX, heroFootY, 72, tierHexColor(resolvedTier), 0.7);
      this.addPopup(label, heroSX + 42, heroFootY - 135, tierHexColor(resolvedTier), 1.15, 22);
    }
  }

  private fireHeroBasicShot(state: MatchState, targetId: number): void {
    const heroPos = this.heroProjection(state);
    const tSpot = this.resolveTargetSpot(state, targetId, heroPos.sx + 480, heroPos.muzzleYHint);
    const gun = this.computeHeroGunTransform(state, tSpot.sx, tSpot.bodyY);
    const wid = this.equippedWeapon.id;
    const tier = this.equippedWeapon.tier;
    const isVip = tier === "vip" || tier === "awakened";

    this.attackPoseTimer = 0.14;
    this.recoilTimer = 0.08;
    this.heroMuzzleFlashTimer = 0.065;
    this.heroMuzzleAngle = gun.angle;
    this.heroMuzzleColor = wid === "w_sniper" || isVip ? C_ICE : wid === "w_fire_shotgun" ? C_FIRE : C_GOLD;

    if (wid === "w_sniper") {
      this.spawnBeam(gun.muzzleX, gun.muzzleY, tSpot.sx, tSpot.bodyY, isVip ? 8 : 6, C_WHITE, C_ICE, 0.22);
      this.fxPool.spawn("impacts/crit-hit", { x: toVfx(tSpot.sx), y: toVfx(tSpot.bodyY), speed: 1.35 });
      this.spawnCasing(gun.handX, gun.handY, heroPos.drawFootY, false);
      return;
    }

    if (wid === "w_heavy_cleave") {
      this.meleePoseTimer = 0.24;
      this.spawnSlashWave(
        gun.muzzleX + 12,
        gun.muzzleY,
        1050,
        Math.sin(gun.angle) * 320,
        48,
        gun.angle,
        1.55,
        C_WHITE,
        C_FIRE,
        0.24,
      );
      this.fxPool.spawn("impacts/hit-spark", { x: toVfx(tSpot.sx), y: toVfx(tSpot.bodyY), speed: 1.35 });
      return;
    }

    if (wid === "w_shotgun" || wid === "w_fire_shotgun") {
      const isFire = wid === "w_fire_shotgun";
      for (let i = 0; i < 4; i++) {
        const spreadY = (i - 1.5) * 16;
        this.spawnProjectile({
          kind: isFire ? "fire_pellet" : "bullet",
          startX: gun.muzzleX,
          startY: gun.muzzleY,
          targetX: tSpot.sx,
          targetY: tSpot.bodyY + spreadY,
          targetEnemyId: tSpot.id,
          speed: isFire ? 1180 : 1240,
          colorCore: C_WHITE,
          colorGlow: isFire ? C_FIRE : C_GOLD,
          trailLen: 44,
          radius: isFire ? 4.5 : 3.5,
          impactFx: i === 1 ? "impacts/hit-spark" : undefined,
          impactSpeed: 1.35,
        });
      }
      this.spawnCasing(gun.handX, gun.handY, heroPos.drawFootY, true);
      return;
    }

    if (wid === "w_smg") {
      for (let i = 0; i < 2; i++) {
        this.spawnProjectile({
          kind: isVip ? "plasma" : "bullet",
          startX: gun.muzzleX,
          startY: gun.muzzleY,
          targetX: tSpot.sx,
          targetY: tSpot.bodyY + (i === 0 ? -7 : 7),
          targetEnemyId: tSpot.id,
          speed: 1360,
          delay: i * 0.08,
          colorCore: C_WHITE,
          colorGlow: isVip ? C_ICE : C_GOLD,
          trailLen: 50,
          radius: 3.5,
          impactFx: i === 0 ? "impacts/hit-spark" : undefined,
          impactSpeed: 1.35,
        });
      }
      this.spawnCasing(gun.handX, gun.handY, heroPos.drawFootY, false);
      return;
    }

    // Default: w_rifle
    this.spawnProjectile({
      kind: isVip ? "plasma" : "bullet",
      startX: gun.muzzleX,
      startY: gun.muzzleY,
      targetX: tSpot.sx,
      targetY: tSpot.bodyY,
      targetEnemyId: tSpot.id,
      speed: 1320,
      colorCore: C_WHITE,
      colorGlow: isVip ? C_ICE : C_GOLD,
      trailLen: 58,
      radius: 4,
      impactFx: "impacts/hit-spark",
      impactSpeed: 1.35,
    });
    this.spawnCasing(gun.handX, gun.handY, heroPos.drawFootY, false);
  }

  private spawnWeaponShotVfx(
    weaponId: WeaponVisualId,
    tier: Rarity,
    state: MatchState,
    enemies: readonly EnemyEntity[],
  ): void {
    const heroPos = this.heroProjection(state);
    const sorted = [...enemies].sort((a, b) => a.x - b.x);
    const target = sorted[0];
    const tSpot = target
      ? { id: target.id, ...this.enemyProjection(target) }
      : { id: 0, ...project25D(Math.min(275, state.hero.x + 145), this.heroLaneZ), bodyY: heroPos.muzzleYHint, footY: heroPos.floorY };

    const gun = this.computeHeroGunTransform(state, tSpot.sx, tSpot.bodyY);
    const vxMuzzleX = toVfx(gun.muzzleX);
    const vxMuzzleY = toVfx(gun.muzzleY);

    this.attackPoseTimer = 0.22;
    this.recoilTimer = 0.12;
    this.heroMuzzleFlashTimer = 0.1;
    this.heroMuzzleAngle = gun.angle;
    this.heroMuzzleColor = weaponId === "w_sniper" ? C_ICE : weaponId === "w_fire_shotgun" ? C_FIRE : C_GOLD;

    if (weaponId === "w_fire_shotgun") {
      this.fxPool.spawn("projectiles/muzzle-shotgun", {
        x: vxMuzzleX, y: vxMuzzleY, height: 0, angle: gun.angle, ttl: 0.22, speed: 1.4,
      });
      this.fxPool.spawn("fire/fire-breath", {
        x: vxMuzzleX, y: vxMuzzleY, angle: gun.angle, ttl: 0.36, speed: 1.35,
      });
      for (let i = 0; i < 7; i++) {
        const hitTarget = sorted[i % Math.max(1, sorted.length)];
        const hp = hitTarget ? this.enemyProjection(hitTarget) : tSpot;
        this.spawnProjectile({
          kind: "fire_pellet",
          startX: gun.muzzleX,
          startY: gun.muzzleY,
          targetX: hp.sx,
          targetY: hp.bodyY + (i - 3) * 16,
          targetEnemyId: hitTarget?.id ?? 0,
          speed: 1220,
          delay: (i % 2) * 0.04,
          colorCore: C_WHITE,
          colorGlow: C_FIRE,
          trailLen: 54,
          radius: 5.5,
          impactFx: i === 3 ? "explosions/small-explosion" : undefined,
          impactSpeed: 1.3,
          impactDecal: i === 3 ? { kind: "fire", maxRx: 64, color: C_FIRE } : undefined,
        });
      }
      this.spawnCasing(gun.handX, gun.handY, heroPos.drawFootY, true);
      this.triggerShake(0.16, 5.5);
      return;
    }

    if (weaponId === "w_shotgun") {
      this.fxPool.spawn("projectiles/muzzle-shotgun", {
        x: vxMuzzleX, y: vxMuzzleY, height: 0, angle: gun.angle, ttl: 0.22, speed: 1.4,
      });
      for (let i = 0; i < 7; i++) {
        const hitTarget = sorted[i % Math.max(1, sorted.length)];
        const hp = hitTarget ? this.enemyProjection(hitTarget) : tSpot;
        this.spawnProjectile({
          kind: "bullet",
          startX: gun.muzzleX,
          startY: gun.muzzleY,
          targetX: hp.sx,
          targetY: hp.bodyY + (i - 3) * 18,
          targetEnemyId: hitTarget?.id ?? 0,
          speed: 1260,
          colorCore: C_WHITE,
          colorGlow: C_GOLD,
          trailLen: 56,
          radius: 4.5,
          impactFx: i === 3 ? "impacts/blunt-hit" : i % 3 === 0 ? "impacts/hit-spark" : undefined,
          impactSpeed: 1.35,
        });
      }
      this.spawnCasing(gun.handX, gun.handY, heroPos.drawFootY, true);
      this.triggerShake(0.14, 5);
      return;
    }

    if (weaponId === "w_sniper") {
      this.fxPool.spawn("projectiles/muzzle-pistol", {
        x: vxMuzzleX, y: vxMuzzleY, height: 0, angle: gun.angle, ttl: 0.2, speed: 1.4,
      });
      this.spawnBeam(gun.muzzleX, gun.muzzleY, tSpot.sx + 40, tSpot.bodyY, 12, C_WHITE, C_ICE, 0.34);
      for (const e of sorted.slice(0, 2)) {
        const ep = this.enemyProjection(e);
        this.fxPool.spawn("impacts/crit-hit", { x: toVfx(ep.sx), y: toVfx(ep.bodyY), speed: 1.25 });
      }
      this.fxPool.spawn("explosions/plasma-explosion", { x: toVfx(tSpot.sx), y: toVfx(tSpot.bodyY), speed: 1.25 });
      this.fxPool.spawn("impacts/ricochet", { x: toVfx(tSpot.sx + 26), y: toVfx(tSpot.floorY), speed: 1.3 });
      this.spawnCasing(gun.handX, gun.handY, heroPos.drawFootY, false);
      this.triggerShake(0.18, 6);
      return;
    }

    if (weaponId === "w_smg") {
      this.fxPool.spawn("projectiles/muzzle-smg", {
        x: vxMuzzleX, y: vxMuzzleY, height: 0, angle: gun.angle, ttl: 0.26, speed: 1.45,
      });
      for (let i = 0; i < 5; i++) {
        const hitTarget = sorted[i % Math.max(1, sorted.length)];
        const hp = hitTarget ? this.enemyProjection(hitTarget) : tSpot;
        this.spawnProjectile({
          kind: tier === "vip" ? "plasma" : "bullet",
          startX: gun.muzzleX,
          startY: gun.muzzleY,
          targetX: hp.sx,
          targetY: hp.bodyY + (i - 2) * 11,
          targetEnemyId: hitTarget?.id ?? 0,
          speed: 1380,
          delay: i * 0.055,
          colorCore: C_WHITE,
          colorGlow: tier === "vip" ? C_ICE : C_GOLD,
          trailLen: 58,
          radius: 4.5,
          impactFx: i % 2 === 0 ? "impacts/hit-spark" : undefined,
          impactSpeed: 1.35,
        });
      }
      this.spawnCasing(gun.handX, gun.handY, heroPos.drawFootY, false);
      return;
    }

    if (weaponId === "w_heavy_cleave") {
      this.meleePoseTimer = 0.34;
      this.spawnSlashWave(
        heroPos.sx + 74,
        heroPos.drawFootY - 46,
        620,
        0,
        82,
        0,
        1.9,
        C_WHITE,
        C_FIRE,
        0.32,
      );
      this.fxPool.spawn("melee/heavy-cleave", { x: toVfx(heroPos.sx + 68), y: toVfx(heroPos.drawFootY), speed: 1.25 });
      this.fxPool.spawn("melee/spin-slash", { x: toVfx(heroPos.sx + 54), y: toVfx(heroPos.drawFootY), speed: 1.25 });
      this.fxPool.spawn("impacts/crit-hit", { x: toVfx(tSpot.sx), y: toVfx(tSpot.bodyY), speed: 1.25 });
      this.triggerShake(0.18, 6);
      return;
    }

    // Default card burst: w_rifle
    this.fxPool.spawn("projectiles/muzzle-pistol", {
      x: vxMuzzleX, y: vxMuzzleY, height: 0, angle: gun.angle, ttl: 0.2, speed: 1.4,
    });
    for (let i = 0; i < 2; i++) {
      this.spawnProjectile({
        kind: tier === "vip" ? "plasma" : "bullet",
        startX: gun.muzzleX,
        startY: gun.muzzleY,
        targetX: tSpot.sx,
        targetY: tSpot.bodyY + (i === 0 ? -4 : 6),
        targetEnemyId: tSpot.id,
        speed: 1340,
        delay: i * 0.08,
        colorCore: C_WHITE,
        colorGlow: tier === "vip" ? C_ICE : C_GOLD,
        trailLen: 70,
        radius: 5.5,
        impactFx: i === 0 ? "impacts/crit-hit" : "impacts/hit-spark",
        impactSpeed: 1.35,
      });
    }
    this.spawnCasing(gun.handX, gun.handY, heroPos.drawFootY, false);
  }

  private spawnCardVfx(state: MatchState, defId: string, playedTier: Rarity): void {
    const def = getCardDef(defId);
    const fxId = def.fxHint ?? "impacts/hit-spark";
    const sorted = this.getSortedEnemies(state);
    const front = sorted[0];
    const heroPos = this.heroProjection(state);
    const targetProj = front
      ? { id: front.id, ...this.enemyProjection(front) }
      : {
          id: 0,
          ...project25D(Math.min(265, state.hero.x + 115), this.heroLaneZ),
          bodyY: heroPos.muzzleYHint,
          footY: heroPos.floorY,
        };

    // Universal tactile card activation ring & callout around Hero
    const castCol = def.element === "fire"
      ? C_FIRE
      : def.element === "ice"
        ? C_ICE
        : def.element === "lightning"
          ? C_ARCANE
          : def.domain === "soldier"
            ? C_HP_OK
            : tierHexColor(playedTier);
    if (this.castBursts.length >= 12) this.castBursts.shift();
    this.castBursts.push({
      x: heroPos.sx,
      y: heroPos.drawFootY - 40,
      color: castCol,
      domain: def.domain,
      tier: playedTier,
      life: 0.42,
      maxLife: 0.42,
    });
    this.fxPool.spawn("pickups/collect-burst", {
      x: toVfx(heroPos.sx),
      y: toVfx(heroPos.drawFootY - 40),
      speed: 1.8,
    });
    if (playedTier !== "common" || def.domain === "spell") {
      this.castTintTimer = 0.16;
      this.castTintColor = castCol;
    }
    this.addPopup(`⚡ ${def.name.toUpperCase()}!`, heroPos.sx + 26, heroPos.drawFootY - 144, castCol, 0.9, 19);

    if (def.domain === "weapon") {
      if (WEAPON_IDS_SET.has(def.id)) {
        this.upgradeEquippedWeapon(def.id as WeaponVisualId, playedTier, heroPos.sx, heroPos.drawFootY);
        this.spawnWeaponShotVfx(def.id as WeaponVisualId, playedTier, state, sorted);
      } else if (def.id === "w_marksman") {
        this.upgradeEquippedWeapon("w_sniper", playedTier, heroPos.sx, heroPos.drawFootY);
        const gun = this.computeHeroGunTransform(state, targetProj.sx, targetProj.bodyY);
        this.spawnBeam(gun.muzzleX, gun.muzzleY, targetProj.sx + 20, targetProj.bodyY, 7, C_WHITE, "#5cf59b", 0.24);
        this.fxPool.spawn("impacts/crit-hit", { x: toVfx(targetProj.sx), y: toVfx(targetProj.bodyY), speed: 1.35 });
      } else if (def.id === "w_railgun") {
        this.upgradeEquippedWeapon("w_sniper", playedTier, heroPos.sx, heroPos.drawFootY);
        const gun = this.computeHeroGunTransform(state, targetProj.sx, targetProj.bodyY);
        this.spawnBeam(gun.muzzleX, gun.muzzleY, RENDER_WIDTH - 24, targetProj.bodyY, 16, C_WHITE, C_AWAKENED, 0.38);
        this.fxPool.spawn("arcane/arcane-beam", { x: toVfx(heroPos.sx + 160), y: toVfx(heroPos.muzzleYHint), speed: 1.25 });
        this.fxPool.spawn("lightning/chain-lightning", { x: toVfx(targetProj.sx), y: toVfx(targetProj.floorY), speed: 1.25 });
        this.triggerShake(0.28, 7);
      } else {
        this.fxPool.spawn(fxId, { x: toVfx(heroPos.sx + 48), y: toVfx(heroPos.drawFootY), speed: 2.1 });
      }
      return;
    }

    if (def.domain === "spell") {
      const tx = toVfx(targetProj.sx);
      const ty = toVfx(targetProj.floorY);
      this.addDecal(
        def.element === "ice" ? "ice" : def.element === "lightning" ? "lightning" : "fire",
        targetProj.sx,
        targetProj.floorY,
        def.role === "vip_dragon" ? 148 : 88,
        def.element === "ice" ? C_ICE : def.element === "lightning" ? C_VOLT : C_FIRE,
        0.75,
      );

      if (def.role === "aoe_fire") {
        this.spawnProjectile({
          kind: "fireball",
          startX: heroPos.sx + 40,
          startY: heroPos.muzzleYHint,
          targetX: targetProj.sx,
          targetY: targetProj.bodyY,
          targetEnemyId: targetProj.id,
          speed: 980,
          arcHeight: 46,
          colorCore: C_WHITE,
          colorGlow: C_FIRE,
          trailLen: 72,
          radius: 14,
          impactFx: "explosions/small-explosion",
          impactSpeed: 1.25,
          shakeOnImpact: [0.22, 5.5],
          impactDecal: { kind: "fire", maxRx: 86, color: C_FIRE },
        });
        this.fxPool.spawn("fire/fire-ring", { x: tx, y: ty, speed: 1.28 });
      } else if (def.role === "pierce_ice") {
        this.spawnProjectile({
          kind: "ice_lance",
          startX: heroPos.sx + 44,
          startY: heroPos.muzzleYHint,
          targetX: targetProj.sx,
          targetY: targetProj.bodyY,
          targetEnemyId: targetProj.id,
          speed: 1260,
          colorCore: C_WHITE,
          colorGlow: C_ICE,
          trailLen: 78,
          radius: 11,
          impactFx: "ice/ice-spikes",
          impactSpeed: 1.28,
        });
        if (front) this.fxPool.spawn("ice/ice-shatter", { x: tx + 8, y: toVfx(targetProj.footY), speed: 1.25 });
      } else if (def.role === "freeze_nova") {
        this.fxPool.spawn("arcane/magic-circle-cast", { x: tx, y: ty, speed: 1.25 });
        this.fxPool.spawn("ice/frost-nova", { x: tx, y: ty, speed: 1.22 });
        this.fxPool.spawn("ice/snowflake-burst", { x: tx, y: ty - 10, speed: 1.25 });
        this.triggerShake(0.24, 6);
      } else if (def.role === "target_lightning") {
        const heavy = [...sorted].sort((a, b) => b.hp - a.hp)[0];
        const heavyProj = heavy ? this.enemyProjection(heavy) : targetProj;
        this.fxPool.spawn("lightning/lightning-strike", { x: toVfx(heavyProj.sx), y: toVfx(heavyProj.floorY), speed: 1.3 });
        this.fxPool.spawn("lightning/zap-hit", { x: toVfx(heavyProj.sx), y: toVfx(heavyProj.bodyY), speed: 1.32 });
        this.spawnBeam(heavyProj.sx, 20, heavyProj.sx, heavyProj.floorY, 10, C_WHITE, C_VOLT, 0.28);
        this.triggerShake(0.2, 5.5);
      } else if (def.role === "chain_lightning") {
        this.fxPool.spawn("lightning/chain-lightning", { x: toVfx(heroPos.sx + 48), y: toVfx(heroPos.drawFootY), speed: 1.3 });
        let prevX = heroPos.sx + 48;
        let prevY = heroPos.muzzleYHint;
        for (const e of sorted.slice(0, 3)) {
          const ep = this.enemyProjection(e);
          this.spawnBeam(prevX, prevY, ep.sx, ep.bodyY, 7, C_WHITE, C_ARCANE, 0.30);
          this.fxPool.spawn("lightning/zap-hit", { x: toVfx(ep.sx), y: toVfx(ep.footY), speed: 1.3 });
          prevX = ep.sx;
          prevY = ep.bodyY;
        }
        this.triggerShake(0.2, 5);
      } else if (def.role === "arcane_homing") {
        this.fxPool.spawn("arcane/spell-charge", { x: toVfx(heroPos.sx + 24), y: toVfx(heroPos.drawFootY), speed: 1.4 });
        for (let i = 0; i < 3; i++) {
          const ht = sorted[i % Math.max(1, sorted.length)];
          const hp = ht ? this.enemyProjection(ht) : targetProj;
          this.spawnProjectile({
            kind: "plasma",
            startX: heroPos.sx + 38,
            startY: heroPos.muzzleYHint - 10 + i * 8,
            targetX: hp.sx,
            targetY: hp.bodyY,
            targetEnemyId: ht?.id ?? 0,
            speed: 1080,
            arcHeight: i % 2 === 0 ? 34 : -26,
            delay: i * 0.06,
            colorCore: C_WHITE,
            colorGlow: C_ARCANE,
            trailLen: 72,
            radius: 7.5,
            impactFx: "arcane/mana-burst",
            impactSpeed: 1.35,
          });
        }
      } else if (def.role === "spell_buff") {
        this.fxPool.spawn("arcane/rune-circle", { x: toVfx(heroPos.sx), y: toVfx(heroPos.drawFootY), ttl: 0.72, speed: 1.25 });
        this.fxPool.spawn("holy/blessing", { x: toVfx(heroPos.sx), y: toVfx(heroPos.drawFootY), ttl: 0.72, speed: 1.25 });
      } else if (def.role === "vip_dragon") {
        const mx = Math.max(180, tx);
        for (let i = 0; i < 3; i++) {
          const dropX = Math.max(420, targetProj.sx + (i - 1) * 140);
          const dropY = i === 1 ? targetProj.floorY : FLOOR_TOP_Y + 90 + i * 55;
          this.spawnProjectile({
            kind: "meteor",
            startX: dropX - 240,
            startY: 36,
            targetX: dropX,
            targetY: dropY,
            speed: 1120,
            delay: i * 0.14,
            colorCore: C_WHITE,
            colorGlow: C_FIRE,
            trailLen: 124,
            radius: 22,
            impactFx: i === 1 ? "explosions/big-explosion" : "fire/flame-pillar",
            impactSpeed: 1.2,
            shakeOnImpact: [0.34, 8],
            impactDecal: { kind: "fire", maxRx: 145, color: C_FIRE },
          });
        }
        this.fxPool.spawn("fire/meteor", { x: mx, y: ty, speed: 1.25 });
        this.fxPool.spawn("fire/flame-pillar", { x: Math.max(150, mx - 36), y: toVfx(FLOOR_TOP_Y + 95), speed: 1.22 });
        this.fxPool.spawn("impacts/ground-slam", { x: mx, y: ty, speed: 1.22 });
        this.triggerShake(0.36, 8);
      } else {
        this.fxPool.spawn(fxId, { x: tx, y: ty, speed: 1.28 });
      }
      return;
    }

    if (def.domain === "soldier") {
      const lastAlly = state.allies[state.allies.length - 1];
      const allyProj = lastAlly ? project25D(lastAlly.x, laneZFromId(lastAlly.id)) : project25D(state.hero.x + 18, 0.5);
      this.fxPool.spawn(fxId, { x: toVfx(allyProj.sx), y: toVfx(allyProj.floorY), speed: 1.8 });
      this.fxPool.spawn("spawn/respawn-beam", { x: toVfx(allyProj.sx), y: toVfx(allyProj.floorY), speed: 1.7 });
      if (def.role === "summon_mech" || def.role === "summon_elite" || def.role === "summon_pair") {
        this.fxPool.spawn("scifi/warp-in", { x: toVfx(allyProj.sx), y: toVfx(allyProj.floorY), speed: 1.8 });
        if (def.role === "summon_mech") this.triggerShake(0.22, 5.5);
      } else if (def.role === "summon_repair") {
        this.fxPool.spawn("holy/heal-aoe", { x: toVfx(allyProj.sx), y: toVfx(allyProj.floorY), speed: 1.8 });
      }
      this.addDecal("arcane", allyProj.sx, allyProj.floorY, def.role === "summon_mech" ? 76 : 54, def.role === "summon_mech" ? C_GOLD : C_HP_OK, 0.6);
      return;
    }

    const wallCenter = project25D(WALL_X, 0.5);
    const trapEnt = state.traps[state.traps.length - 1];
    const trapPos = trapEnt ? project25D(trapEnt.x, laneZFromId(trapEnt.id)) : project25D(128, 0.5);

    if (def.role === "build_wall") {
      this.fxPool.spawn("impacts/shield-block", { x: toVfx(wallCenter.sx), y: toVfx(wallCenter.floorY), speed: 2.0 });
      this.addDecal("defense", wallCenter.sx, wallCenter.floorY, 72, "#e0c878", 0.6);
    } else if (def.role === "wall_ballista") {
      for (let i = 0; i < 2; i++) {
        const ht = sorted[i % Math.max(1, sorted.length)];
        const hp = ht ? this.enemyProjection(ht) : targetProj;
        this.spawnProjectile({
          kind: "bullet",
          startX: wallCenter.sx + 10,
          startY: wallCenter.floorY - 72 + i * 10,
          targetX: hp.sx,
          targetY: hp.bodyY,
          targetEnemyId: ht?.id ?? 0,
          speed: 1420,
          delay: i * 0.05,
          colorCore: C_WHITE,
          colorGlow: "#5cf59b",
          trailLen: 82,
          radius: 6,
          impactFx: "impacts/crit-hit",
          impactSpeed: 1.35,
        });
      }
    } else if (def.role === "tesla_overload") {
      this.fxPool.spawn("lightning/chain-lightning", { x: toVfx(wallCenter.sx + 40), y: toVfx(wallCenter.floorY - 40), speed: 1.35 });
      for (const e of sorted.slice(0, 5)) {
        const ep = this.enemyProjection(e);
        this.spawnBeam(wallCenter.sx + 8, wallCenter.floorY - 90, ep.sx, ep.bodyY, 9, C_WHITE, C_VOLT, 0.34);
        this.fxPool.spawn("lightning/zap-hit", { x: toVfx(ep.sx), y: toVfx(ep.bodyY), speed: 1.3 });
      }
      this.addDecal("lightning", wallCenter.sx + 80, wallCenter.floorY, 120, C_VOLT, 0.75);
      this.triggerShake(0.32, 7.5);
    } else if (def.role === "base_shield") {
      const fortCenter = project25D(BASE_X, 0.55);
      this.fxPool.spawn("scifi/force-field", { x: toVfx(fortCenter.sx + 24), y: toVfx(fortCenter.floorY), ttl: 0.7, speed: 2.0 });
      this.fxPool.spawn("holy/divine-shield", { x: toVfx(fortCenter.sx), y: toVfx(fortCenter.floorY - 24), ttl: 0.7, speed: 2.0 });
      this.addDecal("defense", fortCenter.sx + 24, fortCenter.floorY, 84, C_GOLD, 0.7);
    } else if (def.role === "knockback_slam") {
      this.fxPool.spawn("nature/quake", { x: toVfx(wallCenter.sx + 100), y: toVfx(wallCenter.floorY), speed: 2.0 });
      this.fxPool.spawn("impacts/ground-slam", { x: toVfx(wallCenter.sx + 72), y: toVfx(wallCenter.floorY), speed: 2.0 });
      this.triggerShake(0.24, 7);
    } else {
      this.fxPool.spawn(fxId, { x: toVfx(trapPos.sx), y: toVfx(trapPos.floorY), speed: 2.0 });
      this.addDecal("defense", trapPos.sx, trapPos.floorY, 52, def.role === "trap_mine" ? C_FIRE : "#6ee058", 0.55);
    }
  }

  private handleAllyAttack(state: MatchState, allyId: number, kind: AllyKind, targetId: number): void {
    const liveAlly = state.allies.find((a) => a.id === allyId);
    const cached = this.knownAllies.get(allyId);
    const aPos = liveAlly
      ? project25D(liveAlly.x, laneZFromId(liveAlly.id))
      : cached
        ? { sx: cached.sx, floorY: cached.floorY }
        : project25D(72, 0.5);

    this.allyActionAnims.set(allyId, { t: kind === "shield" ? 0.24 : 0.16, dur: kind === "shield" ? 0.24 : 0.16, kind });

    if (kind === "engineer") {
      const wallMid = project25D(WALL_X, 0.52);
      this.fxPool.spawn("impacts/hit-spark", { x: toVfx(wallMid.sx - 12), y: toVfx(wallMid.floorY - 42), speed: 2.2 });
      return;
    }

    const tSpot = this.resolveTargetSpot(state, targetId, aPos.sx + 260, aPos.floorY - 56);
    if (kind === "shield") {
      this.spawnSlashWave(aPos.sx + 38, aPos.floorY - 46, 520, 0, 44, 0, 1.5, C_WHITE, C_GOLD, 0.16);
      this.fxPool.spawn("impacts/blunt-hit", { x: toVfx(aPos.sx + 56), y: toVfx(aPos.floorY - 38), speed: 2.2 });
      return;
    }

    const isMech = kind === "mech";
    const isSniper = kind === "sniper";
    const isElite = kind === "elite" || isMech;
    const startX = aPos.sx + (isMech ? 48 : isElite ? 44 : 38);
    const startY = aPos.floorY - (isMech ? 74 : isElite ? 60 : 64);
    if (isSniper) {
      this.spawnBeam(startX, startY, tSpot.sx, tSpot.bodyY, 6, C_WHITE, "#5cf59b", 0.22);
      this.fxPool.spawn("impacts/crit-hit", { x: toVfx(tSpot.sx), y: toVfx(tSpot.bodyY), speed: 1.35 });
      return;
    }
    this.spawnProjectile({
      kind: isElite ? "plasma" : "bullet",
      startX,
      startY,
      targetX: tSpot.sx,
      targetY: tSpot.bodyY,
      targetEnemyId: tSpot.id,
      speed: isElite ? 1320 : 1220,
      colorCore: C_WHITE,
      colorGlow: isMech ? C_FIRE : isElite ? C_ICE : C_GOLD,
      trailLen: isElite ? 56 : 46,
      radius: isMech ? 6.5 : isElite ? 5 : 3.5,
      impactFx: isElite ? "lightning/zap-hit" : "impacts/hit-spark",
      impactSpeed: 1.35,
    });
  }

  private handleEnemyAttack(
    state: MatchState,
    enemyId: number,
    kind: EnemyKind,
    isBoss: boolean,
    targetKind: "wall" | "ally" | "base",
    targetId: number,
    damage: number,
  ): void {
    const live = state.enemies.find((e) => e.id === enemyId);
    const eProj = live
      ? this.enemyProjection(live)
      : this.knownEnemies.get(enemyId) ?? { ...project25D(WALL_X + 6, 0.5), bodyY: 470, footY: 515 };

    const dur = kind === "trex" ? 0.68 : 0.6;
    this.enemyAttackAnims.set(enemyId, { t: dur, dur, kind });

    const wallMid = project25D(WALL_X, 0.52);
    let strikeX = eProj.sx - 28;
    let strikeY = eProj.bodyY;

    if (targetKind === "wall") {
      this.wallShakeTimer = Math.max(this.wallShakeTimer, 0.28);
      strikeX = wallMid.sx + 10;
      strikeY = Math.max(FLOOR_TOP_Y - 20, Math.min(FLOOR_BOT_Y - 30, eProj.floorY - 46));
    } else if (targetKind === "ally") {
      if (targetId > 0) this.allyHitFlash.set(targetId, 0.2);
      const aSpot = this.knownAllies.get(targetId);
      if (aSpot) {
        strikeX = aSpot.sx + 14;
        strikeY = aSpot.floorY - 52;
      }
    } else {
      this.baseHitFlash = Math.max(this.baseHitFlash, 0.24);
      strikeX = 204;
      strikeY = 365;
      this.triggerShake(0.15, isBoss ? 6 : 3.5);
      this.addPopup(`-${damage}`, 206, 318, C_HP_BAD, 0.9, 19);
    }

    if (kind === "raptor") {
      this.spawnDinoStrike("claw", strikeX, strikeY, isBoss ? 1.45 : 1.12, 0.58);
      this.fxPool.spawn("melee/claw-swipe", {
        x: toVfx(eProj.sx + 18), y: toVfx(eProj.footY), flip: true, speed: 1.1,
      });
    } else if (kind === "trex") {
      this.spawnDinoStrike("jaws", strikeX, strikeY - 12, isBoss ? 1.5 : 1.22, 0.66);
      this.fxPool.spawn("impacts/ground-slam", { x: toVfx(strikeX), y: toVfx(eProj.floorY), speed: 1.15 });
      this.fxPool.spawn("impacts/crit-hit", { x: toVfx(strikeX), y: toVfx(strikeY), speed: 1.15 });
      this.triggerShake(0.24, isBoss ? 8 : 5.5);
    } else if (kind === "pachy") {
      this.spawnDinoStrike("ram", strikeX, eProj.floorY - 26, isBoss ? 1.5 : 1.18, 0.6);
      this.fxPool.spawn("impacts/blunt-hit", { x: toVfx(strikeX), y: toVfx(eProj.floorY - 26), speed: 1.2 });
      this.fxPool.spawn("explosions/dirt-explosion", { x: toVfx(strikeX), y: toVfx(eProj.floorY), speed: 1.15 });
      this.triggerShake(0.22, 5.5);
    } else if (kind === "spitter") {
      this.spawnProjectile({
        kind: "dino_spit",
        startX: eProj.sx - 34,
        startY: eProj.bodyY - 8,
        targetX: targetKind === "base" ? 204 : wallMid.sx,
        targetY: targetKind === "base" ? 364 : strikeY,
        speed: 860,
        arcHeight: 28,
        colorCore: "#eeffc4",
        colorGlow: "#72f542",
        trailLen: 72,
        radius: 10,
        impactFx: "nature/acid-splash",
        impactSpeed: 1.25,
        impactDecal: { kind: "defense", maxRx: 48, color: "#72f542" },
      });
    } else if (kind === "ankylosaurus") {
      this.spawnDinoStrike("ram", strikeX, eProj.floorY - 24, isBoss ? 1.45 : 1.14, 0.62);
      this.fxPool.spawn("explosions/dirt-explosion", { x: toVfx(strikeX), y: toVfx(eProj.floorY), speed: 1.15 });
      this.fxPool.spawn("impacts/blunt-hit", { x: toVfx(strikeX), y: toVfx(eProj.floorY - 24), speed: 1.15 });
      this.triggerShake(0.2, 5);
    } else {
      // Pterodactyl swoop-dives & screeches while launching a crackling toxic venom bolt into the Outpost Gate
      this.spawnDinoStrike("screech", eProj.sx - 44, eProj.bodyY + 8, isBoss ? 1.4 : 1.05, 0.56);
      this.spawnProjectile({
        kind: "dino_spit",
        startX: eProj.sx - 38,
        startY: eProj.bodyY + 8,
        targetX: 202,
        targetY: 362,
        speed: 820,
        arcHeight: -16,
        colorCore: "#eeffc4",
        colorGlow: "#7ee838",
        trailLen: 88,
        radius: 12,
        impactFx: "nature/acid-splash",
        impactSpeed: 1.2,
        impactDecal: { kind: "defense", maxRx: 58, color: "#7ee838" },
      });
    }
  }

  consumeEvents(state: MatchState): void {
    if (state.domain !== this.lastDomain) {
      this.lastDomain = state.domain;
      this.equippedWeapon.id = this.defaultWeaponForDomain(state.domain);
    }

    if (state.wave !== this.lastKnownWave) {
      this.lastKnownWave = state.wave;
      this.lastPlayedCard = null;
      this.volleyTimer = 0;
      if (state.phase === "wave") {
        this.addPopup(`ĐỢT ${state.wave}/${state.totalWaves}`, RENDER_WIDTH / 2, 92, C_GOLD, 1.25, 24);
      }
    }

    if (state.events.length === 0) return;
    const events = state.events.splice(0, state.events.length);
    const heroPos = this.heroProjection(state);

    for (const ev of events) {
      const d = ev.detail ?? {};
      switch (ev.type) {
        case "WAVE_STARTED":
          this.addPopup(`ĐỢT ${Number(d.wave ?? state.wave)}/${state.totalWaves}`, RENDER_WIDTH / 2, 92, C_GOLD, 1.25, 24);
          break;
        case "CARD_PLAYED": {
          const defId = String(d.defId ?? "");
          const tier = (String(d.tier ?? "common") as Rarity);
          if (defId) {
            this.lastPlayedCard = { defId, tier };
            this.volleyTimer = 1.15;
            this.spawnCardVfx(state, defId, tier);
          }
          this.attackPoseTimer = 0.28;
          this.recoilTimer = 0.14;
          break;
        }
        case "HERO_SHOT":
          this.fireHeroBasicShot(state, Number(d.targetId ?? 0));
          break;
        case "ALLY_ATTACK":
          this.handleAllyAttack(
            state,
            Number(d.allyId ?? 0),
            String(d.kind ?? "rifleman") as AllyKind,
            Number(d.targetId ?? 0),
          );
          break;
        case "ENEMY_ATTACK":
          this.handleEnemyAttack(
            state,
            Number(d.id ?? 0),
            String(d.kind ?? "raptor") as EnemyKind,
            Boolean(d.isBoss),
            (String(d.targetKind ?? "wall") as "wall" | "ally" | "base"),
            Number(d.targetId ?? 0),
            Number(d.damage ?? 5),
          );
          break;
        case "HERO_SKILL_CAST": {
          const sName = String(d.skillName ?? "KỸ NĂNG TƯỚNG");
          this.fxPool.spawn("arcane/magic-circle-cast", { x: toVfx(heroPos.sx), y: toVfx(heroPos.drawFootY), speed: 1.25 });
          this.fxPool.spawn("holy/holy-pillar", { x: toVfx(heroPos.sx + 20), y: toVfx(heroPos.drawFootY), speed: 1.2 });
          this.fxPool.spawn("ui/level-up", { x: toVfx(heroPos.sx), y: toVfx(heroPos.drawFootY - 36), speed: 1.3 });
          this.castTintTimer = 0.36;
          this.castTintColor = C_GOLD;
          this.triggerShake(0.28, 7.0);
          this.addPopup(`⚡ ${sName.toUpperCase()}!`, heroPos.sx + 70, heroPos.drawFootY - 150, C_GOLD, 1.35, 25);
          break;
        }
        case "COUNTER_HIT": {
          const eid = Number(d.id ?? 0);
          const cached = this.knownEnemies.get(eid);
          const px = cached ? cached.sx : heroPos.sx + 260;
          const py = cached ? cached.bodyY - 56 : heroPos.muzzleYHint - 42;
          this.addPopup("🎯 NGẮM CHUẨN +45%!", px, py, "#5cf59b", 0.85, 18);
          break;
        }
        case "ARMOR_BROKEN": {
          const eid = Number(d.id ?? 0);
          const cached = this.knownEnemies.get(eid);
          const px = cached ? cached.sx : heroPos.sx + 240;
          const py = cached ? cached.bodyY - 52 : heroPos.muzzleYHint - 40;
          this.fxPool.spawn("impacts/crit-hit", { x: toVfx(px), y: toVfx(py + 28), speed: 1.25 });
          this.addPopup("🔩 VỠ GIÁP!", px, py, C_FIRE, 1.05, 20);
          break;
        }
        case "COMBO_ELEMENT":
          this.fxPool.spawn("pickups/collect-burst", { x: toVfx(heroPos.sx + 32), y: toVfx(heroPos.drawFootY - 48), speed: 2.0 });
          this.addPopup("COMBO HỆ +25%!", heroPos.sx + 46, heroPos.drawFootY - 115, C_ARCANE, 1.0, 20);
          break;
        case "STAT_UPGRADED":
          this.fxPool.spawn("ui/level-up", { x: toVfx(heroPos.sx), y: toVfx(heroPos.drawFootY - 32), speed: 1.5 });
          this.addPopup(`⬆ ${String(d.label ?? "CƯỜNG HÓA!")} VĨNH VIỄN!`, heroPos.sx + 48, heroPos.drawFootY - 126, C_GOLD, 1.15, 21);
          break;
        case "CARD_MERGED": {
          const defId = String(d.defId ?? "");
          const newTier = (String(d.newTier ?? "rare") as Rarity);
          const mergeColor = tierHexColor(newTier);
          const maxLife = newTier === "awakened" ? 2.0 : newTier === "vip" ? 1.65 : newTier === "epic" ? 1.25 : 0.95;
          if (this.mergeCelebrations.length >= 6) this.mergeCelebrations.shift();
          this.mergeCelebrations.push({
            x: heroPos.sx + 20,
            y: heroPos.drawFootY - 36,
            tier: newTier,
            defId,
            color: mergeColor,
            life: maxLife,
            maxLife,
          });

          if (newTier === "awakened") {
            this.fxPool.spawn("holy/holy-pillar", { x: toVfx(heroPos.sx + 16), y: toVfx(heroPos.drawFootY), speed: 1.0 });
            this.fxPool.spawn("arcane/magic-circle-cast", { x: toVfx(heroPos.sx + 16), y: toVfx(heroPos.drawFootY), speed: 1.05 });
            this.fxPool.spawn("lightning/chain-lightning", { x: toVfx(heroPos.sx + 24), y: toVfx(heroPos.drawFootY - 24), speed: 1.1 });
            this.fxPool.spawn("ui/quest-complete", { x: toVfx(heroPos.sx + 16), y: toVfx(heroPos.drawFootY - 64), speed: 1.05 });
            this.castTintTimer = 0.55;
            this.castTintColor = C_AWAKENED;
            this.triggerShake(0.4, 9.0);
            this.addPopup("💎 THỨC TỈNH THẦN KHÍ CẤP 5!", heroPos.sx + 88, heroPos.drawFootY - 160, C_AWAKENED, 1.75, 27);
          } else if (newTier === "vip") {
            this.fxPool.spawn("holy/holy-pillar", { x: toVfx(heroPos.sx + 16), y: toVfx(heroPos.drawFootY), speed: 1.05 });
            this.fxPool.spawn("ui/quest-complete", { x: toVfx(heroPos.sx + 16), y: toVfx(heroPos.drawFootY - 60), speed: 1.1 });
            this.fxPool.spawn("fire/fire-ring", { x: toVfx(heroPos.sx + 16), y: toVfx(heroPos.drawFootY), speed: 1.15 });
            this.fxPool.spawn("holy/blessing", { x: toVfx(heroPos.sx + 16), y: toVfx(heroPos.drawFootY - 12), speed: 1.15 });
            this.castTintTimer = 0.45;
            this.castTintColor = C_GOLD;
            this.triggerShake(0.34, 8.0);
            this.addPopup("👑 ĐỘT PHÁ THẺ VIP TỐI THƯỢNG!", heroPos.sx + 80, heroPos.drawFootY - 154, C_GOLD, 1.55, 26);
          } else if (newTier === "epic") {
            this.fxPool.spawn("arcane/magic-circle-cast", { x: toVfx(heroPos.sx + 12), y: toVfx(heroPos.drawFootY), speed: 1.15 });
            this.fxPool.spawn("ui/level-up", { x: toVfx(heroPos.sx + 12), y: toVfx(heroPos.drawFootY - 24), speed: 1.18 });
            this.fxPool.spawn("arcane/mana-burst", { x: toVfx(heroPos.sx + 12), y: toVfx(heroPos.drawFootY - 36), speed: 1.2 });
            this.castTintTimer = 0.28;
            this.castTintColor = C_ARCANE;
            this.triggerShake(0.22, 5.5);
            this.addPopup("⚡ HỢP NHẤT ★★★ SỬ THI!", heroPos.sx + 68, heroPos.drawFootY - 144, C_ARCANE, 1.35, 23);
          } else {
            this.fxPool.spawn("arcane/mana-burst", { x: toVfx(heroPos.sx + 8), y: toVfx(heroPos.drawFootY - 36), speed: 1.25 });
            this.fxPool.spawn("pickups/collect-burst", { x: toVfx(heroPos.sx + 8), y: toVfx(heroPos.drawFootY - 36), speed: 1.25 });
            this.addPopup("✦ GỘP THÀNH CÔNG: ★★ HIẾM!", heroPos.sx + 56, heroPos.drawFootY - 134, C_RARE, 1.15, 20);
          }

          if (WEAPON_IDS_SET.has(defId)) {
            this.upgradeEquippedWeapon(defId as WeaponVisualId, newTier, heroPos.sx, heroPos.drawFootY);
          } else if (defId === "w_marksman" || defId === "w_railgun") {
            this.upgradeEquippedWeapon("w_sniper", newTier, heroPos.sx, heroPos.drawFootY);
          } else {
            this.upgradeEquippedWeapon(null, newTier, heroPos.sx, heroPos.drawFootY);
          }
          break;
        }
        case "ENEMY_HIT": {
          const eid = Number(d.id ?? 0);
          const dmg = Number(d.damage ?? 0);
          const isCrit = Boolean(d.crit);
          this.enemyHitFlash.set(eid, 0.11);
          const cached = this.knownEnemies.get(eid);
          const simX = Number(d.x ?? 160);
          const px = cached ? cached.sx : Math.round(simX * 4);
          const py = cached ? cached.bodyY - 26 : heroPos.muzzleYHint - 20;
          this.hitTextSpread = (this.hitTextSpread + 1) % 5;
          const ox = (this.hitTextSpread - 2) * 14;
          const label = isCrit ? `-${dmg} BẠO KÍCH!` : `-${dmg}`;
          this.addPopup(label, px + ox, py, isCrit ? C_GOLD : C_WHITE, isCrit ? 0.8 : 0.62, isCrit ? 22 : 17);
          break;
        }
        case "MELEE_HIT": {
          const step = Number(d.step ?? 1);
          this.meleePoseTimer = 0.24;
          this.spawnSlashWave(
            heroPos.sx + 54,
            heroPos.drawFootY - 44,
            680,
            0,
            step === 3 ? 68 : 50,
            0,
            step === 2 ? -1.8 : 1.8,
            C_WHITE,
            step === 3 ? C_GOLD : C_ICE,
            0.18,
          );
          if (step === 3) {
            this.fxPool.spawn("melee/heavy-cleave", { x: toVfx(heroPos.sx + 68), y: toVfx(heroPos.drawFootY), speed: 2.1 });
            this.fxPool.spawn("impacts/crit-hit", { x: toVfx(heroPos.sx + 105), y: toVfx(heroPos.drawFootY - 40), speed: 2.1 });
            this.triggerShake(0.14, 5.5);
            this.addPopup("+1 NL!", heroPos.sx + 30, heroPos.drawFootY - 122, C_GOLD, 0.8, 22);
          } else {
            this.fxPool.spawn(step === 2 ? "melee/double-slash" : "melee/sword-slash", {
              x: toVfx(heroPos.sx + 54),
              y: toVfx(heroPos.drawFootY - 22),
              speed: 2.2,
            });
            this.fxPool.spawn("impacts/hit-spark", { x: toVfx(heroPos.sx + 88), y: toVfx(heroPos.drawFootY - 36), speed: 2.2 });
          }
          break;
        }
        case "MELEE_SWEEP":
          this.meleePoseTimer = 0.28;
          this.spawnSlashWave(heroPos.sx + 64, heroPos.drawFootY - 48, 860, 0, 86, 0, 2.2, C_WHITE, C_GOLD, 0.22);
          this.fxPool.spawn("impacts/ground-slam", { x: toVfx(heroPos.sx + 92), y: toVfx(heroPos.drawFootY), speed: 2.0 });
          this.triggerShake(0.22, 6.5);
          this.addPopup("QUÉT RỘNG!", heroPos.sx + 64, heroPos.drawFootY - 130, C_GOLD, 0.95, 24);
          break;
        case "ENEMY_KILLED": {
          const xu = Number(d.xu ?? 2);
          const isBoss = Boolean(d.isBoss);
          const eid = Number(d.id ?? d.enemyId ?? 0);
          const cached = this.knownEnemies.get(eid);
          const killSX = cached ? cached.sx : Math.min(1140, heroPos.sx + 280);
          const killY = cached ? cached.floorY : heroPos.floorY;
          if (isBoss) {
            this.fxPool.spawn("explosions/big-explosion", { x: toVfx(killSX), y: toVfx(killY), speed: 1.9 });
            this.triggerShake(0.32, 8);
          } else if (d.kind === "pterodactyl") {
            this.fxPool.spawn("spawn/shatter-death", { x: toVfx(killSX), y: toVfx(cached ? cached.bodyY + 18 : killY - 96), speed: 2.1 });
          } else {
            this.fxPool.spawn("spawn/coin-drop", { x: toVfx(killSX), y: toVfx(killY), speed: 2.1 });
          }
          this.addPopup(`+${xu} xu`, killSX, (cached ? cached.bodyY - 42 : killY - 68), C_GOLD, 0.78, 17);
          break;
        }
        case "BASE_DAMAGED": {
          const baseSpot = project25D(BASE_X, 0.55);
          this.fxPool.spawn("impacts/hit-flash", { x: toVfx(baseSpot.sx), y: toVfx(baseSpot.floorY - 56), speed: 2.1 });
          break;
        }
        case "EMERGENCY_TRIGGERED": {
          const wallSpot = project25D(WALL_X, 0.5);
          const fortSpot = project25D(BASE_X, 0.55);
          this.fxPool.spawn("impacts/ground-slam", { x: toVfx(wallSpot.sx + 36), y: toVfx(wallSpot.floorY), speed: 2.0 });
          this.fxPool.spawn("holy/divine-shield", { x: toVfx(fortSpot.sx + 22), y: toVfx(fortSpot.floorY - 36), speed: 2.0 });
          this.triggerShake(0.3, 7);
          this.addPopup("CỨU NGUY +2 NL!", 480, 175, C_GOLD, 1.25, 25);
          break;
        }
        case "QUEST_UNLOCKED":
          this.fxPool.spawn("ui/quest-complete", { x: toVfx(RENDER_WIDTH / 2), y: toVfx(240), speed: 1.9 });
          this.addPopup(`MỞ KHÓA: ${String(d.questId ?? "").toUpperCase()}`, RENDER_WIDTH / 2, 145, C_GOLD, 1.35, 24);
          break;
        case "WAVE_CLEARED":
          this.fxPool.spawn("pickups/collect-burst", { x: toVfx(heroPos.sx), y: toVfx(heroPos.drawFootY - 42), speed: 2.0 });
          this.addPopup(`QUA ĐỢT +${Number(d.rewardXu ?? 0)} XU`, RENDER_WIDTH / 2, 210, C_GOLD, 1.1, 24);
          break;
        default:
          break;
      }
    }
  }

  private tickMapTimers(map: Map<number, number>, dt: number): void {
    for (const [id, left] of map.entries()) {
      if (left <= dt) map.delete(id);
      else map.set(id, left - dt);
    }
  }

  update(
    state: MatchState,
    simRawDt: number,
    selectingCard: boolean,
    _isShooting: boolean,
    unSlowedDt: number = simRawDt,
  ): void {
    const dt = Math.min(0.05, Math.max(0, simRawDt));
    const realDt = Math.min(0.05, Math.max(0, unSlowedDt));
    const entityDt = state.phase === "wave" && state.hero.hitStopTimer > 0
      ? 0
      : selectingCard && state.phase === "wave"
        ? dt * 0.25
        : dt;

    this.animClock += realDt;
    if (this.attackPoseTimer > 0) this.attackPoseTimer = Math.max(0, this.attackPoseTimer - realDt);
    if (this.meleePoseTimer > 0) this.meleePoseTimer = Math.max(0, this.meleePoseTimer - realDt);
    if (this.recoilTimer > 0) this.recoilTimer = Math.max(0, this.recoilTimer - realDt);
    if (this.heroMuzzleFlashTimer > 0) this.heroMuzzleFlashTimer = Math.max(0, this.heroMuzzleFlashTimer - realDt);
    if (this.wallShakeTimer > 0) this.wallShakeTimer = Math.max(0, this.wallShakeTimer - realDt);
    if (this.baseHitFlash > 0) this.baseHitFlash = Math.max(0, this.baseHitFlash - realDt);
    if (this.castTintTimer > 0) this.castTintTimer = Math.max(0, this.castTintTimer - realDt);
    if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - realDt);
    if (this.equippedWeapon.flashTimer > 0) {
      this.equippedWeapon.flashTimer = Math.max(0, this.equippedWeapon.flashTimer - realDt);
    }

    this.tickMapTimers(this.enemyHitFlash, realDt);
    this.tickMapTimers(this.allyHitFlash, realDt);

    for (const [id, anim] of this.enemyAttackAnims.entries()) {
      anim.t -= realDt;
      if (anim.t <= 0) this.enemyAttackAnims.delete(id);
    }
    for (const [id, anim] of this.allyActionAnims.entries()) {
      anim.t -= realDt;
      if (anim.t <= 0) this.allyActionAnims.delete(id);
    }

    if (Math.abs(state.hero.x - this.prevHeroSimX) > 0.15) {
      this.heroRunTimer = 0.14;
    } else if (this.heroRunTimer > 0) {
      this.heroRunTimer = Math.max(0, this.heroRunTimer - realDt);
    }
    this.prevHeroSimX = state.hero.x;

    const frontGround = this.getSortedEnemies(state).find((e) => !e.flying);
    const targetZ = frontGround ? Math.max(0.24, Math.min(0.76, laneZFromId(frontGround.id, frontGround.isBoss))) : 0.52;
    this.heroLaneZ += (targetZ - this.heroLaneZ) * Math.min(1, entityDt * 5.0);

    for (const a of state.allies) {
      const p = project25D(a.x, laneZFromId(a.id));
      this.knownAllies.set(a.id, { sx: p.sx, floorY: p.floorY, kind: a.kind });
    }
    for (const e of state.enemies) {
      const p = this.enemyProjection(e);
      this.knownEnemies.set(e.id, { sx: p.sx, floorY: p.floorY, bodyY: p.bodyY, footY: p.footY });
    }
    if (this.knownEnemies.size > 120) {
      const liveIds = new Set(state.enemies.map((e) => e.id));
      for (const k of this.knownEnemies.keys()) {
        if (!liveIds.has(k)) this.knownEnemies.delete(k);
      }
    }

    // Consume discrete simulation combat & attack events
    this.consumeEvents(state);

    // Sustained visual card volleys while activeCardDps > 0 during wave combat
    if (state.phase === "wave" && state.activeCardDps > 0 && state.enemies.length > 0 && this.lastPlayedCard) {
      this.volleyTimer -= entityDt;
      if (this.volleyTimer <= 0) {
        this.volleyTimer = 1.15;
        const def = getCardDef(this.lastPlayedCard.defId);
        const sorted = this.getSortedEnemies(state);
        const front = sorted[0];
        if (front) {
          const heroPos = this.heroProjection(state);
          const ep = this.enemyProjection(front);
          if (def.domain === "weapon") {
            const gun = this.computeHeroGunTransform(state, ep.sx, ep.bodyY);
            this.heroMuzzleFlashTimer = 0.08;
            this.heroMuzzleAngle = gun.angle;
            for (let i = 0; i < 2; i++) {
              this.spawnProjectile({
                kind: this.lastPlayedCard.tier === "vip" ? "plasma" : def.element === "fire" ? "fire_pellet" : "bullet",
                startX: gun.muzzleX,
                startY: gun.muzzleY,
                targetX: ep.sx,
                targetY: ep.bodyY + (i === 0 ? -6 : 6),
                targetEnemyId: front.id,
                speed: 1280,
                delay: i * 0.09,
                colorCore: C_WHITE,
                colorGlow: def.element === "fire" ? C_FIRE : this.lastPlayedCard.tier === "vip" ? C_ICE : C_GOLD,
                trailLen: 52,
                radius: 4,
                impactFx: i === 0 ? "impacts/hit-spark" : undefined,
                impactSpeed: 1.3,
              });
            }
          } else if (def.domain === "spell") {
            const boltColor = def.element === "ice" ? C_ICE : def.element === "lightning" ? C_ARCANE : C_FIRE;
            this.spawnProjectile({
              kind: def.element === "ice" ? "ice_lance" : "fireball",
              startX: heroPos.sx + 38,
              startY: heroPos.muzzleYHint,
              targetX: ep.sx,
              targetY: ep.bodyY,
              targetEnemyId: front.id,
              speed: 1080,
              arcHeight: def.element === "ice" ? 0 : 28,
              colorCore: C_WHITE,
              colorGlow: boltColor,
              trailLen: 60,
              radius: 9,
              impactFx: def.element === "ice" ? "ice/ice-shatter" : def.element === "lightning" ? "lightning/zap-hit" : "fire/fire-ring",
              impactSpeed: 1.25,
            });
          }
        }
      }
    }

    // Advance traveling projectiles
    const aliveProjectiles: ActiveProjectile[] = [];
    for (const proj of this.projectiles) {
      if (proj.targetEnemyId > 0) {
        const live = state.enemies.find((e) => e.id === proj.targetEnemyId && e.hp > 0);
        if (live) {
          const ep = this.enemyProjection(live);
          proj.targetX = ep.sx;
          if (proj.kind !== "fireball" && proj.kind !== "meteor") {
            proj.targetY = ep.bodyY;
          }
        }
      }

      if (proj.delay > 0) {
        proj.delay -= realDt;
        aliveProjectiles.push(proj);
        continue;
      }

      proj.totalDist = Math.max(40, Math.hypot(proj.targetX - proj.startX, proj.targetY - proj.startY));
      proj.progress = Math.min(1, proj.progress + (proj.speed * realDt) / proj.totalDist);
      proj.x = proj.startX + (proj.targetX - proj.startX) * proj.progress;
      proj.y = proj.startY + (proj.targetY - proj.startY) * proj.progress - Math.sin(proj.progress * Math.PI) * proj.arcHeight;

      if (proj.progress >= 1) {
        if (!proj.impactDone) {
          proj.impactDone = true;
          if (proj.impactFx) {
            this.fxPool.spawn(proj.impactFx, {
              x: toVfx(proj.x),
              y: toVfx(proj.y),
              speed: proj.impactSpeed ?? 2.2,
            });
          }
          if (proj.shakeOnImpact) this.triggerShake(proj.shakeOnImpact[0], proj.shakeOnImpact[1]);
          if (proj.impactDecal) {
            this.addDecal(proj.impactDecal.kind, proj.x, proj.targetY + 24, proj.impactDecal.maxRx, proj.impactDecal.color, 0.65);
          }
        }
        continue;
      }
      aliveProjectiles.push(proj);
    }
    this.projectiles = aliveProjectiles;

    // Advance beams, slash waves, and dinosaur strike overlays
    this.beams = this.beams.filter((b) => {
      b.life -= realDt;
      return b.life > 0;
    });

    const nextSlashes: ActiveSlash[] = [];
    for (const s of this.slashes) {
      s.life -= realDt;
      if (s.life <= 0) continue;
      s.x += s.vx * realDt;
      s.y += s.vy * realDt;
      nextSlashes.push(s);
    }
    this.slashes = nextSlashes;

    this.dinoStrikes = this.dinoStrikes.filter((ds) => {
      ds.life -= realDt;
      return ds.life > 0;
    });

    this.castBursts = this.castBursts.filter((cb) => {
      cb.life -= realDt;
      return cb.life > 0;
    });

    this.mergeCelebrations = this.mergeCelebrations.filter((mc) => {
      mc.life -= realDt;
      return mc.life > 0;
    });

    this.fxPool.update(realDt);

    const nextCasings: ShellCasing[] = [];
    for (const sc of this.casings) {
      sc.life -= realDt;
      if (sc.life <= 0) continue;
      sc.x += sc.vx * realDt;
      sc.y += sc.vy * realDt;
      sc.vy += 540 * realDt;
      if (sc.y >= sc.floorY) {
        sc.y = sc.floorY;
        sc.vy = -Math.abs(sc.vy) * 0.38;
        sc.vx *= 0.55;
      }
      nextCasings.push(sc);
    }
    this.casings = nextCasings;

    const nextDecals: FloorDecal[] = [];
    for (const d of this.decals) {
      d.life -= realDt;
      if (d.life > 0) nextDecals.push(d);
    }
    this.decals = nextDecals;

    const alivePopups: FloatingText[] = [];
    for (const ft of this.floatingTexts) {
      ft.life -= realDt;
      ft.y += ft.vy * realDt;
      if (ft.life > 0) alivePopups.push(ft);
    }
    this.floatingTexts = alivePopups;
  }

  /** Renders active pixelfx buffer standalone at 480x270 RGBA for headless verification tests. */
  renderVfxLayerOnly(): Uint8ClampedArray {
    clearFrame(this.vfxFrame);
    this.fxPool.draw(this.vfxFrame, "back");
    this.fxPool.draw(this.vfxFrame, "front");
    compositeTransparentFast(this.vfxFrame, this.vfxRgba);
    return this.vfxRgba;
  }

  private drawShadow(ctx: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number, alpha = 0.42): void {
    ctx.save();
    ctx.fillStyle = `rgba(12, 8, 16, ${alpha})`;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawHpBar(ctx: CanvasRenderingContext2D, cx: number, topY: number, w: number, ratio: number, color: string): void {
    const x = Math.round(cx - w / 2);
    const y = Math.round(topY);
    const cl = Math.max(0, Math.min(1, ratio));
    ctx.fillStyle = "#0e0b16";
    ctx.fillRect(x - 1, y - 1, w + 2, 8);
    ctx.fillStyle = "#261f33";
    ctx.fillRect(x, y, w, 6);
    if (cl > 0) {
      ctx.fillStyle = color;
      ctx.fillRect(x, y, Math.max(2, Math.round(w * cl)), 6);
    }
  }

  private drawMuzzleStar(ctx: CanvasRenderingContext2D, mx: number, my: number, angle: number, color: string, scale: number): void {
    ctx.save();
    ctx.translate(mx, my);
    ctx.rotate(angle);
    ctx.globalCompositeOperation = "lighter";
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    ctx.arc(4 * scale, 0, 14 * scale, 0, Math.PI * 2);
    ctx.fill();

    // Directional cone + star lobes right at muzzle tip
    ctx.globalAlpha = 0.95;
    ctx.fillStyle = C_WHITE;
    ctx.beginPath();
    ctx.moveTo(0, -4 * scale);
    ctx.lineTo(26 * scale, 0);
    ctx.lineTo(0, 4 * scale);
    ctx.lineTo(-4 * scale, 0);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = color;
    ctx.lineWidth = 2.5 * scale;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(18 * scale, -10 * scale);
    ctx.moveTo(0, 0);
    ctx.lineTo(18 * scale, 10 * scale);
    ctx.stroke();
    ctx.restore();
  }

  private drawActiveCombatVfx(ctx: CanvasRenderingContext2D): void {
    // 1. Rail / lightning beams
    for (const b of this.beams) {
      const k = Math.max(0, b.life / b.maxLife);
      ctx.save();
      ctx.lineCap = "round";
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = 0.72 * k;
      ctx.strokeStyle = b.colorGlow;
      ctx.shadowColor = b.colorGlow;
      ctx.shadowBlur = 16;
      ctx.lineWidth = b.width * (0.7 + 0.6 * k);
      ctx.beginPath();
      ctx.moveTo(b.x0, b.y0);
      ctx.lineTo(b.x1, b.y1);
      ctx.stroke();

      ctx.globalAlpha = k;
      ctx.strokeStyle = b.colorCore;
      ctx.lineWidth = Math.max(2, b.width * 0.42 * k);
      ctx.beginPath();
      ctx.moveTo(b.x0, b.y0);
      ctx.lineTo(b.x1, b.y1);
      ctx.stroke();
      ctx.restore();
    }

    // 2. Traveling projectiles
    for (const p of this.projectiles) {
      if (p.delay > 0) continue;
      const dx = p.targetX - p.startX;
      const dy = p.targetY - p.startY - Math.cos(p.progress * Math.PI) * p.arcHeight * Math.PI * 0.45;
      const ang = Math.atan2(dy, dx);
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const tailLen = Math.min(p.trailLen, Math.max(18, Math.hypot(p.x - p.startX, p.y - p.startY) * 0.85));

      ctx.save();
      ctx.lineCap = "round";

      if (p.kind === "bullet" || p.kind === "fire_pellet" || p.kind === "plasma") {
        // Long fiery/plasma streak + pointed white-hot slug nose
        const grad = ctx.createLinearGradient(p.x, p.y, p.x - ca * tailLen, p.y - sa * tailLen);
        grad.addColorStop(0, C_WHITE);
        grad.addColorStop(0.25, p.colorGlow);
        grad.addColorStop(1, "rgba(255, 140, 46, 0)");

        ctx.strokeStyle = grad;
        ctx.shadowColor = p.colorGlow;
        ctx.shadowBlur = p.kind === "plasma" ? 14 : 8;
        ctx.lineWidth = p.radius * 1.45;
        ctx.beginPath();
        ctx.moveTo(p.x - ca * tailLen, p.y - sa * tailLen);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();

        ctx.fillStyle = C_WHITE;
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, p.radius * 1.9, p.radius * 0.85, ang, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === "ice_lance") {
        const grad = ctx.createLinearGradient(p.x, p.y, p.x - ca * tailLen, p.y - sa * tailLen);
        grad.addColorStop(0, C_WHITE);
        grad.addColorStop(0.4, C_ICE);
        grad.addColorStop(1, "rgba(126, 232, 255, 0)");
        ctx.strokeStyle = grad;
        ctx.shadowColor = C_ICE;
        ctx.shadowBlur = 14;
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.moveTo(p.x - ca * tailLen, p.y - sa * tailLen);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();

        // Faceted ice spearhead
        ctx.translate(p.x, p.y);
        ctx.rotate(ang);
        ctx.fillStyle = C_ICE;
        ctx.strokeStyle = "#0e2238";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(16, 0);
        ctx.lineTo(-10, -7);
        ctx.lineTo(-5, 0);
        ctx.lineTo(-10, 7);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        // Fireball / Meteor / Pterodactyl Dino Spit
        const grad = ctx.createLinearGradient(p.x, p.y, p.x - ca * tailLen, p.y - sa * tailLen);
        grad.addColorStop(0, p.colorCore);
        grad.addColorStop(0.35, p.colorGlow);
        grad.addColorStop(1, "rgba(0,0,0,0)");
        ctx.strokeStyle = grad;
        ctx.shadowColor = p.colorGlow;
        ctx.shadowBlur = 16;
        ctx.lineWidth = p.radius * 1.35;
        ctx.beginPath();
        ctx.moveTo(p.x - ca * tailLen, p.y - sa * tailLen);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();

        ctx.fillStyle = p.colorGlow;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = p.colorCore;
        ctx.beginPath();
        ctx.arc(p.x + ca * 2, p.y + sa * 2, p.radius * 0.55, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 3. Crescent sword/shield slash waves
    for (const s of this.slashes) {
      const k = Math.max(0, s.life / s.maxLife);
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.globalAlpha = k;
      ctx.strokeStyle = s.colorGlow;
      ctx.shadowColor = s.colorGlow;
      ctx.shadowBlur = 14;
      ctx.lineWidth = 10 * k + 3;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(0, 0, s.radius, s.angleCenter - Math.abs(s.arcSpan) * 0.5, s.angleCenter + Math.abs(s.arcSpan) * 0.5);
      ctx.stroke();

      ctx.strokeStyle = s.colorCore;
      ctx.lineWidth = 4 * k + 1.5;
      ctx.beginPath();
      ctx.arc(2, 0, s.radius, s.angleCenter - Math.abs(s.arcSpan) * 0.4, s.angleCenter + Math.abs(s.arcSpan) * 0.4);
      ctx.stroke();
      ctx.restore();
    }

    // 4. Heavy Dinosaur Signature Strikes (130-180px Claw / Jaws / Ram / Screech)
    for (const ds of this.dinoStrikes) {
      const u = 1 - Math.max(0, ds.life / ds.maxLife);
      const alpha = Math.max(0, 1 - Math.max(0, u - 0.5) / 0.5);
      ctx.save();
      ctx.translate(ds.x, ds.y);
      ctx.scale(ds.scale, ds.scale);
      ctx.globalAlpha = alpha;
      ctx.lineCap = "round";

      if (ds.kind === "claw") {
        const sweep = Math.min(1, u / 0.34);
        ctx.shadowColor = "#ff3618";
        ctx.shadowBlur = 18;
        // 3 tapered curved crescent claw-rip blades
        for (let i = 0; i < 3; i++) {
          const ox = (i - 1) * 18;
          const oy = (i - 1) * 15;
          const x0 = 42 + ox;
          const y0 = -38 + oy;
          const x1 = x0 - 88 * sweep;
          const y1 = y0 + 72 * sweep;
          const mx = (x0 + x1) * 0.5 - 12;
          const my = (y0 + y1) * 0.5 - 12;

          // Bold outer fiery-crimson crescent stroke + filled tapered crescent body
          ctx.fillStyle = "#ff451e";
          ctx.beginPath();
          ctx.moveTo(x0, y0);
          ctx.quadraticCurveTo(mx - 6, my - 6, x1, y1);
          ctx.quadraticCurveTo(mx + 6, my + 4, x0, y0);
          ctx.fill();

          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = Math.max(2, 5.5 * (1 - u * 0.55));
          ctx.beginPath();
          ctx.moveTo(x0 - 4, y0 + 3);
          ctx.quadraticCurveTo(mx - 1, my - 1, x1, y1);
          ctx.stroke();

          // Starburst glint at leading claw tip
          if (sweep > 0.25) {
            ctx.fillStyle = "#fff8d6";
            ctx.beginPath();
            ctx.arc(x1, y1, 5.5 * (1 - u * 0.6), 0, Math.PI * 2);
            ctx.fill();
          }
        }
        // Flying radial crimson/orange sparks
        for (let s = 0; s < 10; s++) {
          const a = Math.PI * 0.65 + (s - 4.5) * 0.22;
          const dist = 16 + u * (54 + (s % 3) * 18);
          ctx.fillStyle = s % 2 === 0 ? "#ffe066" : "#ff5226";
          ctx.beginPath();
          ctx.arc(Math.cos(a) * dist, Math.sin(a) * dist, 3.2 * (1 - u * 0.7), 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (ds.kind === "jaws") {
        // Giant 180px T-Rex chomp jaws clamping onto crimson-white starburst & ground crack
        const clampPhase = Math.min(1, u / 0.36);
        const gap = 58 * (1 - Math.pow(clampPhase, 1.9));
        ctx.shadowColor = "#ff2424";
        ctx.shadowBlur = 20;
        for (const dir of [-1, 1] as const) {
          ctx.save();
          ctx.translate(0, dir * gap);
          // Curved crimson gum arch
          ctx.strokeStyle = "#8a1118";
          ctx.lineWidth = 10;
          ctx.beginPath();
          ctx.moveTo(-48, 0);
          ctx.quadraticCurveTo(0, -dir * 14, 48, 0);
          ctx.stroke();
          // Ivory-white interlocking fangs
          ctx.fillStyle = "#fff1d6";
          ctx.strokeStyle = "#4d0b0e";
          ctx.lineWidth = 2.8;
          for (const [idx, fx] of [-36, -16, 4, 24, 42].entries()) {
            const fangH = idx % 2 === 0 ? 30 : 22;
            ctx.beginPath();
            ctx.moveTo(fx - 9, 0);
            ctx.lineTo(fx, -dir * fangH);
            ctx.lineTo(fx + 9, 0);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
          }
          ctx.restore();
        }
        if (clampPhase >= 0.75) {
          const r = 24 + (u - 0.25) * 110;
          ctx.strokeStyle = "#ff4226";
          ctx.lineWidth = 6 * (1 - u * 0.65);
          ctx.beginPath();
          ctx.ellipse(0, 10, r, r * 0.48, 0, 0, Math.PI * 2);
          ctx.stroke();

          ctx.fillStyle = "#ffffff";
          ctx.beginPath();
          ctx.ellipse(0, 0, 28 * (1 - u * 0.7), 12 * (1 - u * 0.7), 0, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (ds.kind === "ram") {
        // Ankylosaurus 160px seismic impact dome + dual shockwaves + flying rock/wood chunks
        const r = 22 + u * 86;
        ctx.shadowColor = "#ff8c2e";
        ctx.shadowBlur = 18;
        ctx.fillStyle = "rgba(255, 175, 58, 0.26)";
        ctx.beginPath();
        ctx.ellipse(0, 0, r * 0.6, r * 0.85, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = "#ffb838";
        ctx.lineWidth = 8 * (1 - u * 0.6);
        ctx.beginPath();
        ctx.ellipse(0, 0, r * 0.56, r * 0.96, 0, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.ellipse(0, 0, r * 0.36, r * 0.68, 0, 0, Math.PI * 2);
        ctx.stroke();

        for (let c = 0; c < 8; c++) {
          const ca = (c / 8) * Math.PI * 2;
          const dist = 14 + u * 72;
          ctx.fillStyle = c % 2 === 0 ? "#8a5a3c" : "#ffe066";
          ctx.fillRect(Math.cos(ca) * dist - 4, Math.sin(ca) * dist * 0.7 - 4, 8, 6);
        }
      } else {
        // Pterodactyl sonic acoustic screech rings radiating down-left from beak
        for (let w = 0; w < 2; w++) {
          const ku = Math.max(0, u - w * 0.16);
          if (ku <= 0) continue;
          const r = 16 + ku * 68;
          ctx.strokeStyle = w === 0 ? "#a4ff58" : "#c87eff";
          ctx.shadowColor = ctx.strokeStyle;
          ctx.shadowBlur = 14;
          ctx.lineWidth = 5 * (1 - u * 0.55);
          ctx.beginPath();
          ctx.arc(0, 0, r, Math.PI * 0.55, Math.PI * 1.15);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    // 5. Card Activation Hero Surges (expanding 2.5D runic shockwave + energy pillar)
    for (const cb of this.castBursts) {
      const u = 1 - Math.max(0, cb.life / cb.maxLife);
      const alpha = Math.max(0, 1 - u * 0.9);
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = alpha;
      const rx = 28 + u * (cb.tier === "vip" ? 135 : 96);
      ctx.strokeStyle = cb.color;
      ctx.shadowColor = cb.color;
      ctx.shadowBlur = 18;
      ctx.lineWidth = 5 * (1 - u * 0.6);
      ctx.beginPath();
      ctx.ellipse(cb.x, cb.y + 38, rx, rx * 0.34, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Upward vertical light pillar flare behind Hero
      const pillarW = 54 * (1 - u * 0.75);
      const grad = ctx.createLinearGradient(cb.x, cb.y + 42, cb.x, cb.y - 140);
      grad.addColorStop(0, cb.color);
      grad.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = grad;
      ctx.globalAlpha = alpha * 0.45;
      ctx.fillRect(cb.x - pillarW * 0.5, cb.y - 140, pillarW, 182);
      ctx.restore();
    }

    // 6. Tier-Scaled Card Merge Celebrations (Rare -> Epic -> VIP)
    for (const mc of this.mergeCelebrations) {
      const u = 1 - Math.max(0, mc.life / mc.maxLife);
      const alpha = Math.max(0, 1 - u * 0.85);
      ctx.save();
      ctx.globalCompositeOperation = "lighter";

      const isVip = mc.tier === "vip";
      const isEpic = mc.tier === "epic";
      const maxR = isVip ? 210 : isEpic ? 155 : 105;

      // Vertical ascending light pillar
      const pillarW = (isVip ? 148 : isEpic ? 92 : 52) * (1 - u * 0.55);
      const pillarH = isVip ? 420 : isEpic ? 310 : 210;
      const grad = ctx.createLinearGradient(mc.x, mc.y + 44, mc.x, mc.y - pillarH);
      grad.addColorStop(0, mc.color);
      grad.addColorStop(0.45, mc.color);
      grad.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = grad;
      ctx.globalAlpha = alpha * (isVip ? 0.62 : isEpic ? 0.5 : 0.36);
      ctx.fillRect(mc.x - pillarW * 0.5, mc.y - pillarH, pillarW, pillarH + 44);

      // Ground runic shockwave ring(s)
      const ringCount = isVip ? 3 : isEpic ? 2 : 1;
      for (let r = 0; r < ringCount; r++) {
        const ru = Math.max(0, Math.min(1, u - r * 0.14));
        if (ru <= 0) continue;
        const rx = 26 + ru * maxR;
        ctx.globalAlpha = alpha * (1 - r * 0.18);
        ctx.strokeStyle = r === 0 ? C_WHITE : mc.color;
        ctx.shadowColor = mc.color;
        ctx.shadowBlur = isVip ? 24 : 16;
        ctx.lineWidth = (isVip ? 6 : 4) * (1 - ru * 0.55);
        ctx.beginPath();
        ctx.ellipse(mc.x, mc.y + 38, rx, rx * 0.35, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Rotating arcane geometric star + rising motes for Epic & VIP
      if (isEpic || isVip) {
        const spin = u * Math.PI * (isVip ? 2.4 : 1.5);
        const starR = (isVip ? 78 : 54) * Math.sin(Math.min(1, u * 1.3) * Math.PI * 0.85);
        const pts = isVip ? 8 : 6;
        ctx.globalAlpha = alpha * 0.9;
        ctx.strokeStyle = isVip ? C_GOLD : C_ARCANE;
        ctx.lineWidth = isVip ? 3.5 : 2.5;
        ctx.beginPath();
        for (let i = 0; i < pts; i++) {
          const a0 = spin + (i / pts) * Math.PI * 2;
          const a1 = a0 + Math.PI / pts;
          ctx.moveTo(mc.x + Math.cos(a0) * starR, mc.y + 24 + Math.sin(a0) * starR * 0.38);
          ctx.lineTo(mc.x + Math.cos(a1) * (starR * 0.55), mc.y + 24 + Math.sin(a1) * (starR * 0.55) * 0.38);
        }
        ctx.stroke();

        // Rising luminous sparks / crown rays
        const moteCount = isVip ? 12 : 7;
        for (let m = 0; m < moteCount; m++) {
          const ma = spin * 0.6 + (m / moteCount) * Math.PI * 2;
          const mx = mc.x + Math.cos(ma) * (18 + u * (isVip ? 84 : 52));
          const my = mc.y + 34 - u * (isVip ? 210 : 140) - (m % 3) * 16;
          ctx.fillStyle = m % 2 === 0 ? C_WHITE : mc.color;
          ctx.beginPath();
          ctx.arc(mx, my, isVip ? 4.2 : 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.restore();
    }
  }

  private drawDecalsAndPreview(
    ctx: CanvasRenderingContext2D,
    state: MatchState,
    previewCard: PreviewCardInfo | null | undefined,
  ): void {
    for (const d of this.decals) {
      const progress = 1 - d.life / d.maxLife;
      const rx = Math.max(16, d.maxRx * (0.45 + 0.55 * progress));
      const ry = Math.max(7, rx * 0.34);
      const a = Math.max(0.15, d.life / d.maxLife) * 0.65;
      ctx.save();
      ctx.globalAlpha = a;
      ctx.strokeStyle = d.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(d.x, d.y, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    if (previewCard && state.phase === "wave") {
      const def = getCardDef(previewCard.defId);
      const heroPos = this.heroProjection(state);
      const front = this.getSortedEnemies(state)[0];
      const tProj = front ? this.enemyProjection(front) : { ...project25D(220, 0.5), bodyY: 470, footY: 515 };
      const pulse = 0.6 + 0.4 * Math.sin(this.animClock * 10);

      ctx.save();
      if (def.domain === "weapon") {
        const col = def.element === "fire" ? C_FIRE : tierHexColor(previewCard.tier);
        ctx.strokeStyle = col;
        const gun = this.computeHeroGunTransform(state, tProj.sx, tProj.bodyY);
        if (def.role === "spread_shot" || def.role === "spread_fire") {
          ctx.globalAlpha = 0.55 * pulse;
          ctx.lineWidth = 3;
          for (const spread of [-0.2, 0, 0.2]) {
            ctx.beginPath();
            ctx.moveTo(gun.muzzleX, gun.muzzleY);
            ctx.lineTo(gun.muzzleX + Math.cos(spread) * 380, gun.muzzleY + Math.sin(spread) * 380);
            ctx.stroke();
          }
        } else if (def.role === "melee_cleave") {
          ctx.globalAlpha = 0.45 * pulse;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.ellipse(heroPos.sx + 84, heroPos.drawFootY, 92, 30, 0, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          ctx.globalAlpha = 0.65 * pulse;
          ctx.lineWidth = 3;
          ctx.setLineDash([8, 6]);
          ctx.beginPath();
          ctx.moveTo(gun.muzzleX, gun.muzzleY);
          ctx.lineTo(tProj.sx, tProj.bodyY);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.beginPath();
          ctx.ellipse(tProj.sx, tProj.floorY, 34, 12, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      } else if (def.domain === "spell") {
        const col = def.element === "ice" ? C_ICE : def.element === "lightning" ? C_VOLT : C_FIRE;
        const rx = def.role === "vip_dragon" ? 155 : def.role === "freeze_nova" ? 120 : 72;
        ctx.globalAlpha = 0.55 * pulse;
        ctx.strokeStyle = col;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(tProj.sx, tProj.floorY, rx, rx * 0.34, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else if (def.domain === "soldier") {
        const deployPos = project25D(72, 0.5);
        ctx.globalAlpha = 0.55 * pulse;
        ctx.strokeStyle = C_HP_OK;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(deployPos.sx, deployPos.floorY, 48, 16, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        const defPos = def.role === "build_wall" || def.role === "knockback_slam"
          ? project25D(WALL_X + (def.role === "knockback_slam" ? 28 : 0), 0.5)
          : project25D(128, 0.5);
        ctx.globalAlpha = 0.55 * pulse;
        ctx.strokeStyle = C_GOLD;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(defPos.sx, defPos.floorY, 64, 22, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  private drawSpriteImage(
    ctx: CanvasRenderingContext2D,
    img: HTMLImageElement | null,
    cx: number,
    footY: number,
    targetH: number,
    opts?: {
      tilt?: number;
      scaleX?: number;
      scaleY?: number;
      flashWhite?: boolean;
      tintCol?: string;
      offsetX?: number;
      offsetY?: number;
    },
  ): void {
    if (!img) return;
    const scale = targetH / img.naturalHeight;
    const w = img.naturalWidth * scale;
    const h = targetH;
    const dx = cx + (opts?.offsetX ?? 0);
    const dy = footY + (opts?.offsetY ?? 0);

    ctx.save();
    ctx.translate(dx, dy);
    if (opts?.scaleX !== undefined || opts?.scaleY !== undefined) {
      ctx.scale(opts?.scaleX ?? 1, opts?.scaleY ?? 1);
    }
    if (opts?.tilt) ctx.rotate(opts.tilt);
    if (opts?.flashWhite) {
      ctx.filter = "brightness(2.0) contrast(1.15)";
    } else if (opts?.tintCol) {
      ctx.shadowColor = opts.tintCol;
      ctx.shadowBlur = 14;
    }
    ctx.drawImage(img, -w / 2, -h, w, h);
    ctx.restore();
  }

  renderToCanvas(
    ctx: CanvasRenderingContext2D,
    assets: AssetBank,
    state: MatchState,
    selectingCard: boolean,
    previewCard?: PreviewCardInfo | null,
  ): void {
    const levelChapter = state.levelId <= 5 ? 1 : state.levelId <= 10 ? 2 : state.levelId <= 15 ? 3 : 4;
    ctx.save();
    ctx.imageSmoothingEnabled = true;

    if (this.shakeTimer > 0) {
      const sx = Math.round((Math.sin(this.animClock * 95) || 1) * this.shakeAmp);
      const sy = Math.round(Math.cos(this.animClock * 115) * Math.max(1, this.shakeAmp - 1));
      ctx.translate(sx, sy);
    }

    // 1. Prehistoric 1280x720 diorama background
    const bg = assets.getBg();
    if (bg) {
      ctx.drawImage(bg, 0, 0, RENDER_WIDTH, RENDER_HEIGHT);
    } else {
      ctx.fillStyle = "#2b1c14";
      ctx.fillRect(0, 0, RENDER_WIDTH, RENDER_HEIGHT);
    }
    if (levelChapter > 1) {
      ctx.save();
      ctx.fillStyle = levelChapter === 2
        ? "rgba(24, 52, 84, 0.14)"
        : levelChapter === 3
          ? "rgba(68, 28, 92, 0.14)"
          : "rgba(38, 12, 8, 0.16)";
      ctx.fillRect(0, 0, RENDER_WIDTH, RENDER_HEIGHT);
      ctx.restore();
    }

    // Brief subtle sky/arena pulse on Rare/Epic/VIP or Spell card casts
    if (this.castTintTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.11, (this.castTintTimer / 0.16) * 0.11);
      ctx.fillStyle = this.castTintColor;
      ctx.fillRect(0, 0, RENDER_WIDTH, RENDER_HEIGHT);
      ctx.restore();
    }

    // Base impact flash near skull gate
    if (this.baseHitFlash > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.45, (this.baseHitFlash / 0.16) * 0.45);
      ctx.fillStyle = "#ff4242";
      ctx.beginPath();
      ctx.ellipse(205, 365, 58, 72, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 2. Base HP indicator near outpost gate
    const baseRatio = state.baseHp / Math.max(1, state.maxBaseHp);
    const baseCol = baseRatio > 0.5 ? C_HP_OK : baseRatio > 0.3 ? C_HP_WARN : C_HP_BAD;
    this.drawHpBar(ctx, 212, 300, 96, baseRatio, baseCol);

    // 3. Floor decals & 2.5D card hover preview
    this.drawDecalsAndPreview(ctx, state, previewCard);

    // 4. Depth-sorted drawables
    const drawables: DrawableItem[] = [];

    for (const t of state.traps) {
      const { sx, floorY } = project25D(t.x, laneZFromId(t.id));
      const key: SpriteAssetKey = t.kind === "thorns" ? "trap_thorns" : t.kind === "mine" ? "trap_mine" : "trap_mud";
      drawables.push({
        sortY: floorY - 3,
        draw: () => {
          const img = assets.getSprite(key);
          const th = t.kind === "mud" ? 44 : 58;
          this.drawShadow(ctx, sx, floorY, 26, 9, 0.35);
          this.drawSpriteImage(ctx, img, sx, floorY + 8, th);
        },
      });
    }

    // Spiked-log Barricade with impact jolt
    const wallTop = project25D(WALL_X, 0.34);
    const wallBot = project25D(WALL_X, 0.72);
    const wallMid = project25D(WALL_X, 0.53);
    const wallRatio = state.wall.hp / Math.max(1, state.wall.maxHp);
    const wallCol = wallRatio > 0.5 ? C_RARE : wallRatio > 0.25 ? C_GOLD : C_HP_BAD;
    const wallJolt = this.wallShakeTimer > 0 ? Math.sin(this.animClock * 90) * 5 : 0;
    for (const [idx, wp] of [wallTop, wallBot].entries()) {
      drawables.push({
        sortY: wp.floorY,
        draw: () => {
          if (state.wall.hp > 0) {
            this.drawShadow(ctx, wp.sx + 4, wp.floorY + 2, 46, 14, 0.42);
            this.drawSpriteImage(ctx, assets.getSprite("barricade"), wp.sx, wp.floorY + 12, 132, {
              offsetX: wallJolt,
              tilt: wallRatio < 0.3 ? -0.05 : this.wallShakeTimer > 0 ? -0.03 : 0,
              flashWhite: this.wallShakeTimer > 0.1,
            });
            if (idx === 0) {
              this.drawHpBar(ctx, wallMid.sx, wp.floorY - 128, 72, wallRatio, wallCol);
            }
          } else {
            this.drawShadow(ctx, wp.sx, wp.floorY, 24, 8, 0.32);
          }
        },
      });
    }

    // Allies with shooting recoil / shield slam / wrench swing
    for (const a of state.allies) {
      const { sx, floorY } = project25D(a.x, laneZFromId(a.id));
      const key = (
        a.kind === "sniper" ? "ally_rifleman" : a.kind === "mech" ? "ally_elite" : `ally_${a.kind}`
      ) as SpriteAssetKey;
      const bob = Math.sin(this.animClock * 5 + a.id) * 2.5;
      const actAnim = this.allyActionAnims.get(a.id);
      let actOffX = 0;
      let actTilt = 0;
      if (actAnim) {
        const u = 1 - actAnim.t / actAnim.dur;
        if (actAnim.kind === "shield") {
          actOffX = Math.sin(u * Math.PI) * 16;
          actTilt = Math.sin(u * Math.PI) * 0.1;
        } else if (actAnim.kind === "engineer") {
          actTilt = Math.sin(u * Math.PI) * 0.16;
        } else {
          actOffX = -Math.sin(u * Math.PI) * 6;
        }
      }
      drawables.push({
        sortY: floorY,
        draw: () => {
          const targetH = a.kind === "mech" ? 142 : a.kind === "elite" ? 118 : 108;
          this.drawShadow(ctx, sx, floorY, a.kind === "mech" ? 34 : 24, a.kind === "mech" ? 11 : 8, 0.44);
          this.drawSpriteImage(ctx, assets.getSprite(key), sx, floorY + 6, targetH, {
            offsetX: actOffX,
            offsetY: bob,
            tilt: actTilt,
            flashWhite: (this.allyHitFlash.get(a.id) ?? 0) > 0,
            tintCol: a.kind === "mech" ? "#ffbe3b" : a.kind === "sniper" ? "#5cf59b" : undefined,
          });
          if (actAnim && (actAnim.kind === "rifleman" || actAnim.kind === "sniper" || actAnim.kind === "elite" || actAnim.kind === "mech") && actAnim.t > actAnim.dur * 0.55) {
            const isElite = actAnim.kind === "elite" || actAnim.kind === "mech";
            this.drawMuzzleStar(
              ctx,
              sx + actOffX + (isElite ? 44 : 38),
              floorY - (a.kind === "mech" ? 74 : isElite ? 60 : 64),
              0,
              a.kind === "mech" ? C_FIRE : a.kind === "sniper" ? "#5cf59b" : isElite ? C_ICE : C_GOLD,
              a.kind === "mech" ? 0.92 : 0.72,
            );
          }
          this.drawHpBar(ctx, sx, floorY - targetH - 6, a.kind === "mech" ? 56 : 46, a.hp / Math.max(1, a.maxHp), a.kind === "mech" ? C_GOLD : C_HP_OK);
        },
      });
    }

    // Hero + Aimed Weapon + Aligned Muzzle Flash
    const heroPos = this.heroProjection(state);
    const frontEnemy = this.getSortedEnemies(state)[0];
    const tFrontProj = frontEnemy ? this.enemyProjection(frontEnemy) : null;
    drawables.push({
      sortY: state.hero.onPlatform ? 245 : heroPos.floorY,
      draw: () => {
        const gun = this.computeHeroGunTransform(state, tFrontProj?.sx, tFrontProj?.bodyY);
        if (!state.hero.onPlatform) {
          this.drawShadow(ctx, heroPos.sx, heroPos.drawFootY, 28, 9, 0.48);
        }

        const heroTilt = this.meleePoseTimer > 0 ? 0.14 : this.attackPoseTimer > 0 ? -0.04 : 0;
        const wTier = this.equippedWeapon.tier;

        if (wTier === "awakened" || wTier === "epic" || wTier === "vip" || this.equippedWeapon.flashTimer > 0) {
          ctx.save();
          ctx.globalAlpha = wTier === "awakened" ? 0.36 : 0.28;
          ctx.fillStyle = this.equippedWeapon.flashTimer > 0 ? C_WHITE : tierHexColor(wTier);
          ctx.beginPath();
          ctx.arc(heroPos.sx + gun.meleeLunge, heroPos.drawFootY - gun.heroH * 0.52, gun.heroH * 0.48, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        if (state.hero.tempWaveTimer > 0) {
          ctx.save();
          ctx.strokeStyle = C_GOLD;
          ctx.lineWidth = 3;
          ctx.globalAlpha = 0.55 + 0.25 * Math.sin(this.animClock * 10);
          ctx.beginPath();
          ctx.ellipse(heroPos.sx, heroPos.drawFootY + 2, 34, 12, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        const heroSpriteKey: SpriteAssetKey = state.hero.heroId === "brawler"
          ? "hero_brawler"
          : state.hero.heroId === "mage"
            ? "hero_mage"
            : state.hero.heroId === "commander"
              ? "hero_commander"
              : "hero";
        this.drawSpriteImage(ctx, assets.getSprite(heroSpriteKey), heroPos.sx, heroPos.drawFootY + 6, gun.heroH, {
          offsetX: gun.meleeLunge,
          offsetY: gun.runBob,
          tilt: heroTilt,
        });

        const weapImg = assets.getSprite(this.equippedWeapon.id);
        if (weapImg) {
          const realAspect = weapImg.naturalWidth / Math.max(1, weapImg.naturalHeight);
          this.weaponAspects.set(this.equippedWeapon.id, realAspect);
          const drawW = realAspect * gun.wHeight;

          ctx.save();
          ctx.translate(
            gun.handX - Math.cos(gun.angle) * gun.recoilPx,
            gun.handY - Math.sin(gun.angle) * gun.recoilPx,
          );
          ctx.rotate(gun.angle);
          if (wTier === "awakened" || wTier === "vip" || wTier === "epic") {
            ctx.shadowColor = tierHexColor(wTier);
            ctx.shadowBlur = wTier === "awakened" ? 14 : 10;
          }
          ctx.drawImage(weapImg, -drawW * 0.18, -gun.wHeight * 0.55, drawW, gun.wHeight);
          ctx.restore();
        }

        if (this.heroMuzzleFlashTimer > 0) {
          const flashScale = 0.8 + (this.heroMuzzleFlashTimer / 0.1) * 0.55;
          this.drawMuzzleStar(ctx, gun.muzzleX, gun.muzzleY, this.heroMuzzleAngle, this.heroMuzzleColor, flashScale);
        }

        if (state.hero.onPlatform) {
          ctx.save();
          ctx.font = "bold 14px 'Segoe UI', system-ui, sans-serif";
          ctx.textAlign = "center";
          ctx.lineWidth = 3;
          ctx.strokeStyle = "#0e0b16";
          ctx.fillStyle = C_ICE;
          ctx.strokeText("BỆ CAO +20% TẦM", heroPos.sx, heroPos.drawFootY - gun.heroH - 6);
          ctx.fillText("BỆ CAO +20% TẦM", heroPos.sx, heroPos.drawFootY - gun.heroH - 6);
          ctx.restore();
        }
      },
    });

    // Dinosaurs with anticipation coil, bespoke *_atk pose sprites, squash/stretch, & roar shockwaves
    for (const e of state.enemies) {
      const proj = this.enemyProjection(e);
      const sortY = e.flying ? FLOOR_BOT_Y + 60 + proj.floorY * 0.01 : proj.floorY;
      drawables.push({
        sortY,
        draw: () => {
          const baseKey: SpriteAssetKey = e.kind === "raptor"
            ? "raptor"
            : e.kind === "spitter"
              ? "spitter"
              : e.kind === "pachy"
                ? "pachy"
                : e.kind === "trex"
                  ? "trex"
                  : e.kind === "pterodactyl"
                    ? "ptero"
                    : "anky";
          const atkKey: SpriteAssetKey = `${baseKey}_atk` as SpriteAssetKey;
          const baseH = e.kind === "trex"
            ? 185
            : e.kind === "ankylosaurus"
              ? 114
              : e.kind === "pterodactyl"
                ? 116
                : e.kind === "pachy"
                  ? 108
                  : e.kind === "spitter"
                    ? 102
                    : 96;
          const targetH = e.isBoss ? Math.round(baseH * 1.28) : baseH;

          const shadowRx = e.kind === "trex" ? (e.isBoss ? 72 : 56) : e.kind === "ankylosaurus" || e.kind === "pachy" ? 44 : 28;
          this.drawShadow(ctx, proj.sx, proj.floorY, shadowRx, Math.round(shadowRx * 0.28), e.flying ? 0.34 : 0.46);

          const isFlashing = (this.enemyHitFlash.get(e.id) ?? 0) > 0;
          const strideSpeed = e.kind === "raptor" ? 12 : e.kind === "pterodactyl" ? 9 : 6;
          let strideBob = e.frozenTimer > 0 || e.stunTimer > 0 ? 0 : Math.abs(Math.sin(this.animClock * strideSpeed + e.id)) * -4.5;
          let lungeX = 0;
          let scaleX = 1;
          let scaleY = 1;
          let biteTilt = e.kind === "trex" && e.windupTimer > 0 ? 0.18 * Math.min(1, e.windupTimer / TREX_WINDUP_S) : 0;
          let inStrikePose = false;
          let telegraphEye = false;

          if (e.kind === "trex" && e.windupTimer > 0) {
            const wr = Math.min(1, e.windupTimer / TREX_WINDUP_S);
            lungeX = 14 * wr;
            scaleX = 0.94;
            scaleY = 1.07;
            // Expanding crimson roar rings during T-Rex wind-up
            ctx.save();
            ctx.strokeStyle = "#ff4226";
            ctx.lineWidth = 3;
            ctx.globalAlpha = 0.72 * (1 - wr * 0.4);
            ctx.beginPath();
            ctx.arc(proj.sx - 28, proj.footY - targetH * 0.72, 20 + wr * 52, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }

          const atk = this.enemyAttackAnims.get(e.id);
          if (atk) {
            const u = 1 - atk.t / atk.dur;
            const maxLunge = atk.kind === "trex"
              ? 44
              : atk.kind === "pachy"
                ? 42
                : atk.kind === "ankylosaurus" || atk.kind === "raptor"
                  ? 36
                  : atk.kind === "spitter"
                    ? 20
                    : 30;
            if (u < 0.16) {
              const a = u / 0.16;
              lungeX += 12 * a;
              biteTilt += 0.12 * a;
              scaleX = 1 - 0.1 * a;
              scaleY = 1 + 0.09 * a;
              telegraphEye = true;
            } else if (u < 0.74) {
              inStrikePose = true;
              const k = Math.min(1, (u - 0.16) / 0.18);
              lungeX -= maxLunge * k;
              scaleX = 1 + 0.13 * k;
              scaleY = 1 - 0.07 * k;
              biteTilt -= 0.14 * k;
              if (atk.kind === "pterodactyl") strideBob += 30 * k;
            } else {
              const rec = 1 - (u - 0.74) / 0.26;
              lungeX -= maxLunge * rec;
              scaleX = 1 + 0.08 * rec;
              scaleY = 1 - 0.04 * rec;
              biteTilt -= 0.08 * rec;
              if (atk.kind === "pterodactyl") strideBob += 22 * rec;
            }
          }

          const img = (inStrikePose ? assets.getSprite(atkKey) : null) ?? assets.getSprite(baseKey);
          const statusTint = e.frozenTimer > 0
            ? C_ICE
            : e.stunTimer > 0
              ? C_VOLT
              : e.burnTimer > 0
                ? C_FIRE
                : e.slowedTimer > 0
                  ? "#78e068"
                  : e.kind === "trex" && e.windupTimer > 0
                    ? "#ff3838"
                    : undefined;

          this.drawSpriteImage(ctx, img, proj.sx, proj.footY + 6, targetH, {
            offsetX: lungeX,
            offsetY: strideBob,
            tilt: biteTilt,
            scaleX,
            scaleY,
            flashWhite: isFlashing,
            tintCol: statusTint,
          });

          if (telegraphEye) {
            ctx.save();
            ctx.fillStyle = "#ffe066";
            ctx.shadowColor = "#ff3618";
            ctx.shadowBlur = 12;
            ctx.beginPath();
            ctx.arc(proj.sx + lungeX - 18, proj.footY - targetH * 0.78, 7, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }

          if (e.isBoss) {
            ctx.save();
            ctx.font = "bold 16px 'Segoe UI', system-ui, sans-serif";
            ctx.textAlign = "center";
            ctx.lineWidth = 4;
            ctx.strokeStyle = "#0e0b16";
            ctx.fillStyle = C_GOLD;
            ctx.strokeText("BOSS", proj.sx + lungeX, proj.footY - targetH - 22);
            ctx.fillText("BOSS", proj.sx + lungeX, proj.footY - targetH - 22);
            ctx.restore();
          }

          if (e.kind === "trex" && e.windupTimer > 0) {
            const wRatio = Math.min(1, e.windupTimer / TREX_WINDUP_S);
            this.drawHpBar(ctx, proj.sx + lungeX, proj.footY - targetH - 18, 72, wRatio, C_FIRE);
            ctx.save();
            ctx.font = "bold 15px 'Segoe UI', system-ui, sans-serif";
            ctx.textAlign = "center";
            ctx.lineWidth = 3;
            ctx.strokeStyle = "#0e0b16";
            ctx.fillStyle = C_HP_BAD;
            ctx.strokeText("SẮP CẮN!", proj.sx + lungeX, proj.footY - targetH - 26);
            ctx.fillText("SẮP CẮN!", proj.sx + lungeX, proj.footY - targetH - 26);
            ctx.restore();
          }

          const hpRatio = e.hp / Math.max(1, e.maxHp);
          const barW = e.isBoss ? 86 : e.kind === "trex" ? 72 : e.kind === "ankylosaurus" || e.kind === "pachy" ? 60 : 44;
          this.drawHpBar(ctx, proj.sx + lungeX, proj.footY - targetH - 6, barW, hpRatio, e.isBoss ? C_GOLD : C_HP_BAD);

          if (e.armorBrokenTimer > 0) {
            ctx.save();
            ctx.font = "bold 12px 'Segoe UI', system-ui, sans-serif";
            ctx.textAlign = "center";
            ctx.lineWidth = 3;
            ctx.strokeStyle = "#0e0b16";
            ctx.fillStyle = C_FIRE;
            ctx.strokeText("🔓 VỠ GIÁP", proj.sx + lungeX, proj.footY - targetH - 12);
            ctx.fillText("🔓 VỠ GIÁP", proj.sx + lungeX, proj.footY - targetH - 12);
            ctx.restore();
          } else if (e.armorPhysical < 1) {
            ctx.save();
            ctx.font = "bold 11px 'Segoe UI', system-ui, sans-serif";
            ctx.textAlign = "center";
            ctx.lineWidth = 3;
            ctx.strokeStyle = "#0e0b16";
            ctx.fillStyle = "#c8d0e0";
            ctx.strokeText("🛡️ GIÁP", proj.sx + lungeX, proj.footY - targetH - 12);
            ctx.fillText("🛡️ GIÁP", proj.sx + lungeX, proj.footY - targetH - 12);
            ctx.restore();
          } else if (e.evasion > 0 && (e.kind === "spitter" || e.kind === "pterodactyl")) {
            ctx.save();
            ctx.font = "bold 11px 'Segoe UI', system-ui, sans-serif";
            ctx.textAlign = "center";
            ctx.lineWidth = 3;
            ctx.strokeStyle = "#0e0b16";
            ctx.fillStyle = "#5cf59b";
            ctx.strokeText("⚡ NHANH", proj.sx + lungeX, proj.footY - targetH - 12);
            ctx.fillText("⚡ NHANH", proj.sx + lungeX, proj.footY - targetH - 12);
            ctx.restore();
          }
        },
      });
    }

    drawables.sort((a, b) => a.sortY - b.sortY);
    for (const d of drawables) d.draw();

    // 5. Shell casings & crisp Canvas 2D traveling bullets / beams / slashes / dino strikes
    for (const sc of this.casings) {
      ctx.fillStyle = sc.color;
      ctx.fillRect(Math.round(sc.x), Math.round(sc.y), 6, 3);
    }
    this.drawActiveCombatVfx(ctx);

    // 6. Fast 480x270 pixelfx VFX overlay (skipped when fxPool is empty)
    if (this.fxPool.count > 0) {
      this.ensureVfxSurface();
      if (this.vfxCanvas && this.vfxCtx && this.vfxImageData) {
        const rgba = this.renderVfxLayerOnly();
        this.vfxImageData.data.set(rgba);
        this.vfxCtx.putImageData(this.vfxImageData, 0, 0);
        const prevSmooth = ctx.imageSmoothingEnabled;
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(this.vfxCanvas, 0, 0, RENDER_WIDTH, RENDER_HEIGHT);
        ctx.imageSmoothingEnabled = prevSmooth;
      }
    }

    // 7. Crisp Vietnamese floating combat text & slow-mo banner
    for (const ft of this.floatingTexts) {
      const alpha = Math.max(0, Math.min(1, ft.life / 0.26));
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = `800 ${ft.size}px 'Segoe UI', system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.lineWidth = 4;
      ctx.lineJoin = "round";
      ctx.strokeStyle = "#0e0b16";
      ctx.fillStyle = ft.color;
      ctx.strokeText(ft.text, Math.round(ft.x), Math.round(ft.y));
      ctx.fillText(ft.text, Math.round(ft.x), Math.round(ft.y));
      ctx.restore();
    }

    if (state.phase === "wave" && selectingCard) {
      ctx.save();
      ctx.font = "800 16px 'Segoe UI', system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.lineWidth = 4;
      ctx.strokeStyle = "#0e0b16";
      ctx.fillStyle = C_ICE;
      ctx.strokeText("NGẮM CHẬM 25% — BẤM BÀI ĐỂ BẮN NGAY", RENDER_WIDTH / 2, 28);
      ctx.fillText("NGẮM CHẬM 25% — BẤM BÀI ĐỂ BẮN NGAY", RENDER_WIDTH / 2, 28);
      ctx.restore();
    }

    ctx.restore();
  }
}

export type { AllyEntity };
