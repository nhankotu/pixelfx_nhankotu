/**
 * Deterministic Mulberry32 PRNG.
 * Enforces AGENTS.md: zero non-seeded RNG calls in gameplay/simulation.
 */
export class SeededRng {
  private state: number;

  constructor(seed: number) {
    this.state = (seed >>> 0) || 1;
  }

  /** Returns a float in [0, 1). */
  next(): number {
    this.state = (this.state + 0x6d2b79f5) | 0;
    let t = Math.imul(this.state ^ (this.state >>> 15), 1 | this.state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** Returns float in [min, max). */
  range(min: number, max: number): number {
    return min + this.next() * (max - min);
  }

  /** Returns integer in [min, max] inclusive. */
  int(min: number, max: number): number {
    return Math.floor(this.range(min, max + 1));
  }

  /** Picks one element uniformly from a non-empty array. */
  pick<T>(items: readonly T[]): T {
    if (items.length === 0) {
      throw new Error("Cannot pick from empty array");
    }
    return items[Math.floor(this.next() * items.length)];
  }

  /** In-place Fisher-Yates shuffle returning the array. */
  shuffle<T>(items: T[]): T[] {
    for (let i = items.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1));
      const tmp = items[i];
      items[i] = items[j];
      items[j] = tmp;
    }
    return items;
  }

  /** Picks a key according to non-negative weights. */
  weightedPick<K extends string>(weights: Readonly<Record<K, number>>): K {
    const entries = Object.entries(weights) as [K, number][];
    let total = 0;
    for (const [, w] of entries) {
      if (w > 0) total += w;
    }
    if (total <= 0) {
      throw new Error("Total weight must be positive");
    }
    const r = this.next() * total;
    let acc = 0;
    for (const [k, w] of entries) {
      if (w <= 0) continue;
      acc += w;
      if (r <= acc) return k;
    }
    return entries[entries.length - 1][0];
  }
}
