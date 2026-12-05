import { createFx } from "../../../src/core/fx.js";
import { getFxModule } from "./fx-registry.ts";

export const MAX_ACTIVE_FX = 28;

interface FxInstance {
  readonly t: number;
  update(dt: number): void;
  draw(frame: unknown, layer: "back" | "front"): void;
  stop(): void;
  done(): boolean;
}

interface PooledFx {
  readonly id: string;
  readonly inst: FxInstance;
  readonly priority: number;
  readonly ttl: number;
  readonly speed: number;
  stopped: boolean;
}

function defaultPriority(id: string): number {
  if (id.startsWith("ui/")) return 4;
  if (id.startsWith("explosions/") || id.startsWith("fire/meteor") || id.startsWith("fire/flame-pillar")) return 3;
  if (id.startsWith("impacts/") || id.startsWith("melee/") || id.startsWith("lightning/") || id.startsWith("ice/frost-nova")) return 2;
  return 1;
}

function defaultSpeed(id: string): number {
  if (id === "projectiles/bullet-tracer") return 1.95;
  if (id.startsWith("projectiles/")) return 1.45;
  return 1.28;
}

function defaultTtl(id: string, isLoop: boolean): number {
  if (!isLoop) return Infinity;
  if (id === "projectiles/bullet-tracer") return 0.14;
  if (id.startsWith("projectiles/muzzle-")) return 0.22;
  if (id === "projectiles/plasma-shot") return 0.24;
  if (id === "ice/ice-lance") return 0.26;
  if (id.startsWith("projectiles/")) return 0.26;
  if (id === "fire/fireball" || id === "arcane/spell-charge") return 0.26;
  if (id === "arcane/arcane-beam") return 0.30;
  if (id === "fire/flamethrower") return 0.45;
  if (id === "scifi/scanner") return 0.55;
  if (id === "arcane/rune-circle") return 0.60;
  if (id === "scifi/force-field") return 0.70;
  return 0.50;
}

export interface SpawnFxOptions {
  x: number;
  y: number;
  flip?: boolean;
  angle?: number;
  seed?: number;
  light?: number;
  ttl?: number;
  priority?: number;
  speed?: number;
  [key: string]: unknown;
}

export class FxPool {
  private entries: PooledFx[] = [];
  private nextSeed = 1;

  get count(): number {
    return this.entries.length;
  }

  get activeIds(): readonly string[] {
    return this.entries.map((e) => e.id);
  }

  clear(): void {
    this.entries = [];
  }

  spawn(id: string, opts: SpawnFxOptions): boolean {
    const mod = getFxModule(id);
    if (!mod) return false;

    if (this.entries.length >= MAX_ACTIVE_FX) {
      let evictIdx = this.entries.findIndex((e) => e.priority <= 1);
      if (evictIdx === -1) evictIdx = this.entries.findIndex((e) => e.priority <= 2);
      if (evictIdx === -1) evictIdx = 0;
      this.entries.splice(evictIdx, 1);
    }

    const isLoop = Boolean(mod.meta?.loop);
    const { ttl, priority, speed, ...fxOpts } = opts;
    const inst = createFx(mod, {
      seed: opts.seed ?? this.nextSeed++,
      light: opts.light ?? 0.95,
      ...fxOpts,
    }) as FxInstance;

    this.entries.push({
      id,
      inst,
      priority: priority ?? defaultPriority(id),
      ttl: ttl ?? defaultTtl(id, isLoop),
      speed: speed ?? defaultSpeed(id),
      stopped: false,
    });
    return true;
  }

  update(dt: number): void {
    if (dt <= 0) return;
    const alive: PooledFx[] = [];
    for (const entry of this.entries) {
      entry.inst.update(dt * entry.speed);
      if (!entry.stopped && entry.inst.t >= entry.ttl) {
        entry.inst.stop();
        entry.stopped = true;
      }
      if (!entry.inst.done()) {
        alive.push(entry);
      }
    }
    this.entries = alive;
  }

  draw(frame: unknown, layer: "back" | "front"): void {
    for (const entry of this.entries) {
      entry.inst.draw(frame, layer);
    }
  }
}
