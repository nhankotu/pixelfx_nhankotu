import { MAX_ENERGY } from "./deck.ts";
import type {
  EnemyEntity,
  EnemyKind,
  HeroInput,
  MatchState,
} from "./types.ts";

export const CANVAS_WIDTH = 320;
export const CANVAS_HEIGHT = 180;
export const BASE_X = 48;
export const HERO_MIN_X = 16;
export const HERO_MAX_X = 88;
export const HERO_MOVE_SPEED = 110;
export const WALL_X = 92;
export const MELEE_REACH_PX = 48;
export const MELEE_COOLDOWN_S = 0.35;
export const SWEEP_KNOCKBACK_PX = 20;
export const TREX_WINDUP_S = 0.5;
export const BASE_SHOOT_RANGE = 224;
export const CARD_SELECT_TIME_SCALE = 0.25;
export const EMERGENCY_HP_RATIO = 0.3;
export const EMERGENCY_ENERGY_BONUS = 2;
export const EMERGENCY_KNOCKBACK_PX = 40;

export const ENEMY_BASE_STATS: Readonly<Record<EnemyKind, {
  hp: number;
  speed: number;
  biteDamage: number;
  flying: boolean;
  armorPhysical: number;
  evasion: number;
  rangedStopX: number;
  coinDrop: number;
  y: number;
}>> = {
  raptor: { hp: 10, speed: 48, biteDamage: 5, flying: false, armorPhysical: 1.0, evasion: 0.20, rangedStopX: 0, coinDrop: 2, y: 152 },
  spitter: { hp: 14, speed: 28, biteDamage: 4.5, flying: false, armorPhysical: 1.0, evasion: 0.20, rangedStopX: 124, coinDrop: 4, y: 150 },
  pachy: { hp: 32, speed: 35, biteDamage: 13, flying: false, armorPhysical: 0.42, evasion: 0, rangedStopX: 0, coinDrop: 8, y: 146 },
  trex: { hp: 60, speed: 17, biteDamage: 16, flying: false, armorPhysical: 1.0, evasion: 0, rangedStopX: 0, coinDrop: 10, y: 136 },
  pterodactyl: { hp: 15, speed: 32, biteDamage: 8, flying: true, armorPhysical: 1.0, evasion: 0.20, rangedStopX: 0, coinDrop: 2, y: 84 },
  ankylosaurus: { hp: 40, speed: 10, biteDamage: 12, flying: false, armorPhysical: 0.5, evasion: 0, rangedStopX: 0, coinDrop: 10, y: 148 },
};

export function makeEnemyBlueprint(
  kind: EnemyKind,
  hpScale: number,
  dpsScale: number,
  isBoss = false,
): Omit<EnemyEntity, "id"> {
  const s = ENEMY_BASE_STATS[kind];
  const bossMult = isBoss ? 3.5 : 1.0;
  const maxHp = Math.round(s.hp * hpScale * bossMult * 10) / 10;
  return {
    kind,
    isBoss,
    x: CANVAS_WIDTH,
    y: s.y,
    hp: maxHp,
    maxHp,
    speed: isBoss ? s.speed * 0.85 : s.speed,
    biteDamage: s.biteDamage * dpsScale * (isBoss ? 1.8 : 1.0),
    flying: s.flying,
    armorPhysical: s.armorPhysical,
    evasion: s.evasion,
    rangedStopX: s.rangedStopX,
    armorBrokenTimer: 0,
    windupTimer: 0,
    biteTimer: 0,
    frozenTimer: 0,
    slowedTimer: 0,
    burnTimer: 0,
    burnDps: 0,
    stunTimer: 0,
    coinDrop: isBoss ? 50 : s.coinDrop,
  };
}

function awardEnemyKill(state: MatchState, enemy: EnemyEntity): void {
  state.xu += enemy.coinDrop;
  if (state.domain === "weapon") {
    state.quests.weaponKillsTotal += 1;
    if (state.quests.weaponKillsTotal >= 100 && !state.quests.unlocked.w_sniper) {
      state.quests.unlocked.w_sniper = true;
      state.events.push({ type: "QUEST_UNLOCKED", detail: { questId: "w_sniper" } });
    }
  }
  state.events.push({
    type: "ENEMY_KILLED",
    detail: { id: enemy.id, kind: enemy.kind, isBoss: enemy.isBoss, xu: enemy.coinDrop },
  });
}

export interface DamageOptions {
  precision?: boolean;
  armorBreak?: boolean;
  isCardOrHeroShot?: boolean;
}

export function applyDamageToEnemy(
  state: MatchState,
  enemy: EnemyEntity,
  rawDamage: number,
  piercesArmor: boolean,
  emitHit = false,
  isCrit = false,
  opts?: DamageOptions,
): void {
  const effectiveArmor = enemy.armorBrokenTimer > 0 ? 1.0 : enemy.armorPhysical;
  const armorMult = piercesArmor || opts?.armorBreak ? 1.0 : effectiveArmor;
  let dealt = rawDamage * armorMult;

  if (opts?.armorBreak && effectiveArmor < 1.0 && enemy.hp > 0) {
    dealt *= 1.35;
    if (enemy.armorBrokenTimer <= 0) {
      state.events.push({ type: "ARMOR_BROKEN", detail: { id: enemy.id, kind: enemy.kind } });
    }
    enemy.armorBrokenTimer = Math.max(enemy.armorBrokenTimer, 4.5);
  }

  const agile = enemy.evasion > 0 && enemy.frozenTimer <= 0 && enemy.slowedTimer <= 0 && enemy.stunTimer <= 0;
  if (agile && opts?.isCardOrHeroShot) {
    if (opts?.precision) {
      dealt *= 1.45;
      state.events.push({ type: "COUNTER_HIT", detail: { id: enemy.id, kind: enemy.kind, tag: "precision" } });
    } else if (enemy.kind !== "raptor") {
      dealt *= 1 - enemy.evasion * 0.5;
    }
  }

  enemy.hp -= dealt;
  if (emitHit && dealt >= 0.5) {
    state.events.push({
      type: "ENEMY_HIT",
      detail: {
        id: enemy.id,
        damage: Math.max(1, Math.round(dealt)),
        crit: isCrit,
        x: Math.round(enemy.x),
        kind: enemy.kind,
      },
    });
  }
  if (enemy.hp <= 0) {
    enemy.hp = 0;
    awardEnemyKill(state, enemy);
  }
}

/**
 * Hero 3-hit melee combo (upgraded snappy combat feel):
 * - Hit 1 & 2: 12 dmg cleave (up to 2 enemies); Hit 3: 24 dmg AoE + 0.2s stun + 0.06s hit-stop + pierces armor + +1 energy.
 * - After 3 full combos, unleashes wide sweep: 30 dmg + 20 px knockback.
 */
export function performHeroMelee(state: MatchState): boolean {
  if (state.hero.meleeCooldown > 0) return false;
  let targets = state.enemies
    .filter((e) => e.hp > 0 && Math.abs(e.x - state.hero.x) <= MELEE_REACH_PX && !e.flying)
    .sort((a, b) => a.x - b.x);
  if (targets.length === 0) {
    // Micro-lunge toward close ground enemies so pressing melee engages smoothly
    const nearEnemy = state.enemies
      .filter((e) => e.hp > 0 && !e.flying && e.x > state.hero.x && e.x <= state.hero.x + MELEE_REACH_PX + 14)
      .sort((a, b) => a.x - b.x)[0];
    if (nearEnemy) {
      state.hero.x = Math.min(HERO_MAX_X, state.hero.x + 14);
      targets = state.enemies
        .filter((e) => e.hp > 0 && Math.abs(e.x - state.hero.x) <= MELEE_REACH_PX && !e.flying)
        .sort((a, b) => a.x - b.x);
    }
  }
  if (targets.length === 0) return false;

  const target = targets[0];
  const step = state.hero.comboStep;
  const isThird = step === 2;
  const weaponPermMult = (1 + state.hero.permWeaponBonus) * state.hero.meleeDmgMult;
  const dmg = Math.round((isThird ? 24 : 12) * weaponPermMult);

  const cleaveTargets = isThird ? targets : targets.slice(0, 2);
  for (const e of cleaveTargets) {
    applyDamageToEnemy(state, e, dmg, isThird, true, isThird);
    if (isThird && e.hp > 0) {
      e.stunTimer = Math.max(e.stunTimer, 0.2);
      e.windupTimer = 0;
      e.x = Math.min(CANVAS_WIDTH - 8, e.x + 6);
    }
  }

  if (isThird) {
    state.hero.hitStopTimer = Math.max(state.hero.hitStopTimer, 0.06);
    state.energy = Math.min(MAX_ENERGY, state.energy + 1);
    state.hero.comboChainCount += 1;
  }

  state.events.push({
    type: "MELEE_HIT",
    detail: { step: step + 1, damage: dmg, stunned: isThird, targetId: target.id },
  });

  state.hero.comboStep = ((step + 1) % 3) as 0 | 1 | 2;
  state.hero.meleeCooldown = MELEE_COOLDOWN_S;

  if (state.hero.comboChainCount >= 3) {
    state.hero.comboChainCount = 0;
    const sweepDmg = Math.round(30 * weaponPermMult);
    for (const e of state.enemies) {
      if (e.hp > 0 && !e.flying && e.x >= state.hero.x - 14 && e.x <= state.hero.x + MELEE_REACH_PX + 18) {
        applyDamageToEnemy(state, e, sweepDmg, true, true, true);
        e.x = Math.min(CANVAS_WIDTH - 8, e.x + SWEEP_KNOCKBACK_PX);
        e.windupTimer = 0;
      }
    }
    state.events.push({ type: "MELEE_SWEEP", detail: { damage: sweepDmg, knockback: SWEEP_KNOCKBACK_PX } });
  }
  return true;
}

export function stepCombat(state: MatchState, rawDt: number, input: HeroInput): void {
  if (state.phase !== "wave") return;
  if (state.events.length > 320) {
    state.events.splice(0, state.events.length - 160);
  }

  // Locked #3 (2026-12-04): slow motion (~25%) while holding/selecting cards or merging
  const dt = input.selectingCard ? rawDt * CARD_SELECT_TIME_SCALE : rawDt;

  state.elapsedTime += dt;
  state.waveTime += dt;

  // Hit-stop pauses combat motion cleanly for contact freeze frames
  if (state.hero.hitStopTimer > 0) {
    state.hero.hitStopTimer = Math.max(0, state.hero.hitStopTimer - dt);
    return;
  }

  // Spawn pending staggered enemies
  if (state.pendingSpawns.length > 0) {
    const remaining: typeof state.pendingSpawns = [];
    for (const p of state.pendingSpawns) {
      p.delay -= dt;
      if (p.delay <= 0) {
        state.enemies.push({ id: state.nextEntityId++, ...p.enemy });
      } else {
        remaining.push(p);
      }
    }
    state.pendingSpawns = remaining;
  }

  // Hero positioning (x: 16..80) and elevated platform (+20% range)
  state.hero.x = Math.max(HERO_MIN_X, Math.min(HERO_MAX_X, state.hero.x + input.moveDir * HERO_MOVE_SPEED * dt));
  state.hero.onPlatform = input.onPlatform;
  state.hero.rangeBonus = input.onPlatform ? 1.2 : 1.0;
  if (state.hero.meleeCooldown > 0) state.hero.meleeCooldown = Math.max(0, state.hero.meleeCooldown - dt);
  if (state.hero.shootCooldown > 0) state.hero.shootCooldown = Math.max(0, state.hero.shootCooldown - dt);
  if (state.hero.skillCooldown > 0) state.hero.skillCooldown = Math.max(0, state.hero.skillCooldown - dt);
  if (state.hero.tempWaveTimer > 0) {
    state.hero.tempWaveTimer = Math.max(0, state.hero.tempWaveTimer - dt);
    if (state.hero.tempWaveTimer === 0) state.hero.tempWaveFirepower = 0;
  }

  if (input.triggerMelee) {
    performHeroMelee(state);
  }

  // Active card + hero ranged + ally DPS distributed front-to-back within effective range
  const effectiveRange = BASE_SHOOT_RANGE * state.hero.rangeBonus;
  const allyBoost = (state.hero.soldierBuffTurns > 0 ? 1 + state.hero.soldierBuffBonus : 1.0) * (1 + state.hero.commandBonus);
  let allyDps = 0;
  const aliveSorted = state.enemies.filter((e) => e.hp > 0).sort((a, b) => a.x - b.x);
  for (const a of state.allies) {
    allyDps += a.dps * allyBoost;
    a.attackCooldown = Math.max(0, a.attackCooldown - dt);
    if (a.attackCooldown <= 0) {
      if (a.kind === "rifleman" || a.kind === "sniper" || a.kind === "elite" || a.kind === "mech") {
        const target = aliveSorted.find((e) => e.x - a.x <= effectiveRange);
        if (target) {
          state.events.push({
            type: "ALLY_ATTACK",
            detail: { allyId: a.id, kind: a.kind, targetId: target.id },
          });
          a.attackCooldown = a.kind === "mech" ? 0.34 : a.kind === "elite" ? 0.42 : a.kind === "sniper" ? 0.72 : 0.58;
        }
      } else if (a.kind === "shield") {
        const close = aliveSorted.find((e) => !e.flying && Math.abs(e.x - a.x) <= 22);
        if (close) {
          state.events.push({
            type: "ALLY_ATTACK",
            detail: { allyId: a.id, kind: "shield", targetId: close.id },
          });
          a.attackCooldown = 0.85;
        }
      } else if (a.kind === "engineer" && state.wall.hp > 0 && state.wall.hp < state.wall.maxHp) {
        state.events.push({
          type: "ALLY_ATTACK",
          detail: { allyId: a.id, kind: "engineer", targetId: 0 },
        });
        a.attackCooldown = 1.15;
      }
    }
  }

  // Discrete punchy hero gunshots scaled by Hero's base Firepower + temp wave buff
  if (input.triggerShoot && state.enemies.length > 0 && state.hero.shootCooldown <= 0) {
    const frontTarget = state.enemies
      .filter((e) => e.hp > 0 && e.x - state.hero.x <= effectiveRange)
      .sort((a, b) => a.x - b.x)[0];
    if (frontTarget) {
      const platformBonus = state.hero.onPlatform && frontTarget.flying ? 1.35 : 1.0;
      const weaponBoost =
        (state.hero.weaponBuffTurns > 0 ? 1.25 : 1.0) *
        (1 + state.hero.permWeaponBonus + state.hero.tempWaveFirepower) *
        state.hero.firepowerMult;
      const shotDmg = 3.0 * platformBonus * weaponBoost;
      applyDamageToEnemy(state, frontTarget, shotDmg, state.activePierceRatio >= 0.5, true, false);
      state.hero.shootCooldown = 0.40 / Math.max(0.5, state.hero.attackSpeedMult);
      state.events.push({ type: "HERO_SHOT", detail: { targetId: frontTarget.id } });
    }
  }

  // Flush any banked instant burst damage onto first spawned enemies
  if (state.pendingBurstDamage > 0 && state.enemies.length > 0) {
    const burstTargets = state.enemies
      .filter((e) => e.hp > 0 && e.x - state.hero.x <= effectiveRange)
      .sort((a, b) => a.x - b.x);
    if (burstTargets.length > 0) {
      const burst = state.pendingBurstDamage;
      state.pendingBurstDamage = 0;
      applyDamageToEnemy(state, burstTargets[0], burst, true, true, true);
    }
  }

  const heroPassiveDps = input.triggerShoot ? 0 : 1.5 * (1 + state.hero.permWeaponBonus);
  const totalDps = state.activeCardDps + allyDps + heroPassiveDps;

  if (totalDps > 0 && state.enemies.length > 0) {
    const inRange = state.enemies
      .filter((e) => e.hp > 0 && e.x - state.hero.x <= effectiveRange)
      .sort((a, b) => a.x - b.x);
    let dmgBudget = totalDps * dt;
    for (const e of inRange) {
      if (dmgBudget <= 0) break;
      const platformAirBonus = state.hero.onPlatform && e.flying ? 1.35 : 1.0;
      const effMult = (state.activePierceRatio * 1.0 + (1 - state.activePierceRatio) * e.armorPhysical) * platformAirBonus;
      const needed = e.hp / Math.max(0.1, effMult);
      if (dmgBudget >= needed) {
        dmgBudget -= needed;
        applyDamageToEnemy(state, e, e.hp, true);
      } else {
        applyDamageToEnemy(state, e, dmgBudget * effMult, true);
        dmgBudget = 0;
      }
    }
  }

  // Advance, burn, trap-check, and attack for each alive enemy
  for (const e of state.enemies) {
    if (e.hp <= 0) continue;

    if (e.burnTimer > 0) {
      e.burnTimer = Math.max(0, e.burnTimer - dt);
      applyDamageToEnemy(state, e, e.burnDps * dt, true);
      if (e.hp <= 0) continue;
    }

    if (e.frozenTimer > 0) {
      e.frozenTimer = Math.max(0, e.frozenTimer - dt);
      e.windupTimer = 0;
      continue;
    }
    if (e.stunTimer > 0) {
      e.stunTimer = Math.max(0, e.stunTimer - dt);
      e.windupTimer = 0;
      continue;
    }

    if (e.slowedTimer > 0) e.slowedTimer = Math.max(0, e.slowedTimer - dt);
    if (e.armorBrokenTimer > 0) e.armorBrokenTimer = Math.max(0, e.armorBrokenTimer - dt);

    const frontlineAlly = !e.flying
      ? state.allies.reduce<typeof state.allies[number] | null>(
          (best, cur) => (cur.hp > 0 && (!best || cur.x > best.x) ? cur : best),
          null,
        )
      : null;
    const stopX = e.flying
      ? BASE_X
      : e.rangedStopX > 0
        ? Math.max(WALL_X, e.rangedStopX)
        : state.wall.hp > 0
          ? WALL_X
          : frontlineAlly
            ? Math.max(BASE_X, frontlineAlly.x)
            : BASE_X;
    if (e.x > stopX) {
      e.biteTimer = 0;
      const slowMult = e.slowedTimer > 0 ? 0.5 : 1.0;
      const suppMult = e.flying ? 1.0 : state.suppressionSlow;
      e.x = Math.max(stopX, e.x - e.speed * slowMult * suppMult * dt);

      // Ground enemies trigger traps on their path
      if (!e.flying) {
        for (const t of state.traps) {
          if (t.charges <= 0) continue;
          if (Math.abs(e.x - t.x) <= 6) {
            t.charges -= 1;
            if (t.damage > 0) applyDamageToEnemy(state, e, t.damage, t.kind === "mine");
            if (t.slowDuration > 0) {
              e.slowedTimer = Math.max(e.slowedTimer, t.slowDuration);
              state.quests.frozenOrSlowedTotal += 1;
              if (state.quests.frozenOrSlowedTotal >= 50 && !state.quests.unlocked.m_frost_nova) {
                state.quests.unlocked.m_frost_nova = true;
                state.events.push({ type: "QUEST_UNLOCKED", detail: { questId: "m_frost_nova" } });
              }
            }
            if (e.hp <= 0) break;
          }
        }
      }
      if (e.hp <= 0) continue;
    }

    // At wall, frontline ally, or base: T-Rex requires 0.5s wind-up before biting (file 05 section 4)
    if (e.x <= stopX) {
      if (e.kind === "trex" && e.windupTimer < TREX_WINDUP_S) {
        e.windupTimer += dt;
        continue;
      }
      e.biteTimer -= dt;
      const dmg = e.biteDamage * dt;
      const targetKind: "wall" | "ally" | "base" = !e.flying && state.wall.hp > 0
        ? "wall"
        : !e.flying && frontlineAlly && frontlineAlly.hp > 0
          ? "ally"
          : "base";

      if (targetKind === "wall") {
        state.wall.hp = Math.max(0, state.wall.hp - dmg);
      } else if (targetKind === "ally" && frontlineAlly) {
        frontlineAlly.hp = Math.max(0, frontlineAlly.hp - dmg);
      } else {
        state.baseHp = Math.max(0, state.baseHp - dmg);

        // Locked #7 (2026-12-04): once per match emergency rescue when base HP drops below 30%
        if (state.baseHp > 0 && state.baseHp < state.maxBaseHp * EMERGENCY_HP_RATIO && !state.emergencyUsed) {
          state.emergencyUsed = true;
          const beforeEnergy = state.energy;
          state.energy = Math.min(MAX_ENERGY, state.energy + EMERGENCY_ENERGY_BONUS);
          let knockedBack = 0;
          for (const target of state.enemies) {
            if (target.hp > 0 && target.x <= WALL_X + 48) {
              target.x = Math.min(CANVAS_WIDTH - 8, target.x + EMERGENCY_KNOCKBACK_PX);
              target.stunTimer = Math.max(target.stunTimer, 0.4);
              target.windupTimer = 0;
              knockedBack += 1;
            }
          }
          state.events.push({
            type: "EMERGENCY_TRIGGERED",
            detail: {
              baseHp: Math.round(state.baseHp * 10) / 10,
              energyAdded: state.energy - beforeEnergy,
              knockedBack,
            },
          });
        }
      }

      if (e.biteTimer <= 0) {
        const period = e.kind === "raptor" ? 0.62 : e.kind === "pterodactyl" ? 0.78 : e.kind === "trex" ? 0.95 : 1.05;
        e.biteTimer = period;
        const hitAmt = Math.max(1, Math.round(e.biteDamage * period));
        state.events.push({
          type: "ENEMY_ATTACK",
          detail: {
            id: e.id,
            kind: e.kind,
            isBoss: e.isBoss,
            targetKind,
            targetId: targetKind === "ally" && frontlineAlly ? frontlineAlly.id : 0,
            damage: hitAmt,
          },
        });
        if (targetKind === "base") {
          state.events.push({ type: "BASE_DAMAGED", detail: { amount: hitAmt, baseHp: state.baseHp } });
        }
      }
    }
  }

  state.allies = state.allies.filter((a) => a.hp > 0);
  state.traps = state.traps.filter((t) => t.charges > 0);
  state.enemies = state.enemies.filter((e) => e.hp > 0);

  if (state.baseHp <= 0) {
    state.baseHp = 0;
    state.phase = "lost";
    state.events.push({ type: "MATCH_LOST", detail: { wave: state.wave } });
  }
}
