import {
  CARD_CATALOG,
  NEXT_TIER,
  STAT_COMPOUND_MULT,
  TIER_MULTIPLIER,
  cardCombatDps,
  getCardDef,
} from "./cards.ts";
import { applyDamageToEnemy } from "./combat.ts";
import type { DamageOptions } from "./combat.ts";
import { SeededRng } from "./rng.ts";
import type {
  AllyKind,
  CardDef,
  CardInstance,
  EnemyEntity,
  MatchState,
  Rarity,
} from "./types.ts";

export const MAX_HAND_SIZE = 10;
export const HAND_DRAW_PER_WAVE = 5;
export const HAND_DRAW_TARGET = 5;
export const ENERGY_PER_TURN = 3;
export const MAX_ENERGY = 10;
export const MAX_ALLIES = 6;
export const EXTRA_DRAW_ENERGY_COST = 1;
export const ELEMENTAL_COMBO_BONUS = 1.25;

export function startWaveHand(state: MatchState, rng: SeededRng): void {
  state.playedElementsThisTurn = [];
  state.activeCardDps = 0;
  state.activePierceRatio = 0;
  state.pendingBurstDamage = 0;
  state.suppressionSlow = 1.0;
  state.mergesThisTurn = 0;

  // Recover +3 energy per turn up to cap 10 (file 06 section 3)
  state.energy = Math.min(MAX_ENERGY, state.energy + ENERGY_PER_TURN);

  // Tick down recharge on all cards in draw/hand/discard
  for (const c of [...state.drawPile, ...state.hand, ...state.discardPile]) {
    if (c.rechargeLeft > 0) c.rechargeLeft -= 1;
  }

  // Tick ally durations (Elite expires after 3 turns) & engineer repairs
  const survivingAllies = [];
  for (const ally of state.allies) {
    if (ally.kind === "engineer" && state.wall.hp > 0 && state.wall.hp < state.wall.maxHp) {
      const heal = Math.min(10, state.wall.maxHp - state.wall.hp);
      state.wall.hp += heal;
      state.quests.wallHealBuiltInMatch += heal;
    }
    if (ally.turnsRemaining !== null) {
      ally.turnsRemaining -= 1;
      if (ally.turnsRemaining <= 0) continue;
    }
    survivingAllies.push(ally);
  }
  state.allies = survivingAllies;

  // Anti-clog v2: always draw +5 new cards per wave (up to hand cap 10)
  for (let drawn = 0; drawn < HAND_DRAW_PER_WAVE && state.hand.length < MAX_HAND_SIZE; drawn++) {
    if (state.drawPile.length === 0) {
      if (state.discardPile.length === 0) break;
      state.drawPile = rng.shuffle([...state.discardPile]);
      state.discardPile = [];
    }
    const next = state.drawPile.pop();
    if (next) state.hand.push(next);
  }
}

export function drawExtraCard(
  state: MatchState,
  rng: SeededRng,
): { ok: boolean; card?: CardInstance; error?: string } {
  if (state.phase !== "wave") return { ok: false, error: "Chỉ rút thêm bài trong đợt quái" };
  if (state.hand.length >= MAX_HAND_SIZE) return { ok: false, error: "Tay đã đủ tối đa 10 lá" };
  if (state.energy < EXTRA_DRAW_ENERGY_COST) return { ok: false, error: "Không đủ năng lượng (cần 1 NL)" };

  if (state.drawPile.length === 0) {
    if (state.discardPile.length === 0) {
      return { ok: false, error: "Không còn bài để rút" };
    }
    state.drawPile = rng.shuffle([...state.discardPile]);
    state.discardPile = [];
  }

  const next = state.drawPile.pop();
  if (!next) return { ok: false, error: "Không còn bài để rút" };

  state.energy -= EXTRA_DRAW_ENERGY_COST;
  state.hand.push(next);
  state.events.push({ type: "CARD_DRAWN", detail: { uid: next.uid, defId: next.defId } });
  return { ok: true, card: next };
}

export function canMerge(a: CardInstance, b: CardInstance): boolean {
  if (a.uid === b.uid) return false;
  if (a.defId !== b.defId) return false;
  if (a.tier !== b.tier) return false;
  return NEXT_TIER[a.tier] !== undefined;
}

export function findMergeablePairs(hand: readonly CardInstance[]): Array<[CardInstance, CardInstance]> {
  const pairs: Array<[CardInstance, CardInstance]> = [];
  for (let i = 0; i < hand.length; i++) {
    for (let j = i + 1; j < hand.length; j++) {
      if (canMerge(hand[i], hand[j])) {
        pairs.push([hand[i], hand[j]]);
      }
    }
  }
  return pairs;
}

export function mergeCardsInHand(
  state: MatchState,
  uidA: string,
  uidB: string,
): { ok: boolean; merged?: CardInstance; error?: string } {
  const idxA = state.hand.findIndex((c) => c.uid === uidA);
  const idxB = state.hand.findIndex((c) => c.uid === uidB);
  if (idxA === -1 || idxB === -1) {
    return { ok: false, error: "Card not in hand" };
  }
  const a = state.hand[idxA];
  const b = state.hand[idxB];
  if (!canMerge(a, b)) {
    return { ok: false, error: "Cards cannot be merged (must share defId, tier, and < VIP)" };
  }
  const nextTier = NEXT_TIER[a.tier] as Rarity;
  const hi = Math.max(idxA, idxB);
  const lo = Math.min(idxA, idxB);
  state.hand.splice(hi, 1);
  state.hand.splice(lo, 1);

  const merged: CardInstance = {
    uid: `c_${state.nextCardUid++}`,
    defId: a.defId,
    tier: nextTier,
    rechargeLeft: 0,
  };
  state.hand.push(merged);
  state.mergesThisTurn += 1;
  state.quests.mergesInMatch += 1;

  state.events.push({
    type: "CARD_MERGED",
    detail: { defId: merged.defId, newTier: merged.tier, mergesInMatch: state.quests.mergesInMatch },
  });

  if (state.quests.mergesInMatch >= 5 && !state.quests.unlocked.s_elite) {
    state.quests.unlocked.s_elite = true;
    state.events.push({ type: "QUEST_UNLOCKED", detail: { questId: "s_elite" } });
  }
  return { ok: true, merged };
}

export function canPlayCard(state: MatchState, uid: string): { ok: boolean; reason?: string } {
  if (state.phase !== "wave") return { ok: false, reason: "Can only play cards during wave" };
  const card = state.hand.find((c) => c.uid === uid);
  if (!card) return { ok: false, reason: "Card not in hand" };
  if (card.rechargeLeft > 0) return { ok: false, reason: "Card is still recharging" };
  const def = getCardDef(card.defId);
  if (def.energyCost > state.energy) return { ok: false, reason: "Not enough energy" };
  if (def.summonCount && state.allies.length >= MAX_ALLIES) {
    return { ok: false, reason: "Ally limit (6) reached" };
  }
  return { ok: true };
}

function spawnAllyFromCard(state: MatchState, def: CardDef, kind: AllyKind, tierScale = 1.0): void {
  const slotsToFill = Math.min(def.summonCount ?? 1, MAX_ALLIES - state.allies.length);
  for (let i = 0; i < slotsToFill; i++) {
    const specs: Record<AllyKind, { hp: number; dps: number; x: number; turns: number | null }> = {
      rifleman: { hp: 45, dps: 7.5, x: 36 + (state.allies.length % 3) * 10, turns: 2 },
      sniper: { hp: 45, dps: 11.5, x: 24 + (state.allies.length % 2) * 8, turns: 3 },
      engineer: { hp: 65, dps: 0, x: 64, turns: 3 },
      shield: { hp: 115, dps: 4, x: 84, turns: 3 },
      elite: { hp: 165, dps: 18, x: 74, turns: 3 },
      mech: { hp: 260, dps: 28, x: 80, turns: 3 },
    };
    const s = specs[kind];
    const allyPermMult = 1 + state.hero.permAllyBonus + state.hero.commandBonus;
    const scaledHp = Math.round(s.hp * tierScale * allyPermMult);
    const scaledDps = Math.round(s.dps * tierScale * allyPermMult * 10) / 10;
    state.allies.push({
      id: state.nextEntityId++,
      kind,
      x: s.x,
      hp: scaledHp,
      maxHp: scaledHp,
      dps: scaledDps,
      attackCooldown: 0,
      turnsRemaining: s.turns,
    });
  }
}

function applyBurstHitList(
  state: MatchState,
  targets: EnemyEntity[],
  rawDamage: number,
  piercesArmor: boolean,
  isCrit: boolean,
  knockbackPx = 0,
  dmgOpts?: DamageOptions,
): void {
  if (targets.length === 0) {
    state.pendingBurstDamage += rawDamage;
    return;
  }
  for (const e of targets) {
    applyDamageToEnemy(state, e, rawDamage, piercesArmor, true, isCrit, dmgOpts);
    if (e.hp > 0 && knockbackPx > 0 && !e.flying) {
      e.x = Math.min(312, e.x + knockbackPx);
      e.windupTimer = 0;
    }
  }
}

function applySingleRoleEffect(
  state: MatchState,
  def: CardDef,
  tier: Rarity,
  comboMult: number,
  spellBoost: number,
): void {
  const tierScale = TIER_MULTIPLIER[tier] / TIER_MULTIPLIER[def.baseTier];
  const tierMult = TIER_MULTIPLIER[tier];
  const aliveFront = [...state.enemies].filter((e) => e.hp > 0).sort((a, b) => a.x - b.x);
  const tierBurstMult =
    tier === "awakened" ? 5.6 : tier === "vip" ? 3.8 : tier === "epic" ? 1.55 : tier === "rare" ? 1.32 : 1.0;
  const weaponPermMult = (1 + state.hero.permWeaponBonus + state.hero.tempWaveFirepower) * state.hero.firepowerMult;
  const burstPowerMult = comboMult * spellBoost * tierBurstMult;
  const cardDmgOpts: DamageOptions = {
    precision: def.precision,
    armorBreak: def.armorBreak,
    isCardOrHeroShot: true,
  };

  switch (def.role) {
    case "ranged_shot":
      applyBurstHitList(state, aliveFront.slice(0, 1), 22 * tierMult * comboMult * tierBurstMult * weaponPermMult, false, tier !== "common", 0, cardDmgOpts);
      break;
    case "rapid_shot":
      applyBurstHitList(state, aliveFront.slice(0, 2), 14 * tierMult * comboMult * tierBurstMult * weaponPermMult, false, tier !== "common", 0, cardDmgOpts);
      break;
    case "precision_shot": {
      const agileFirst = [...aliveFront].sort((a, b) => Number(b.evasion > 0) - Number(a.evasion > 0) || a.x - b.x);
      applyBurstHitList(state, agileFirst.slice(0, 2), 20 * tierMult * comboMult * tierBurstMult * weaponPermMult, false, true, 4, cardDmgOpts);
      break;
    }
    case "railgun_beam":
      applyBurstHitList(state, aliveFront.slice(0, 4), 120 * tierScale * comboMult * tierBurstMult * weaponPermMult, true, true, 16, cardDmgOpts);
      break;
    case "spread_shot": {
      const ground = aliveFront.filter((e) => !e.flying).slice(0, 3);
      applyBurstHitList(state, ground.length > 0 ? ground : aliveFront.slice(0, 3), 26 * tierMult * 0.625 * tierBurstMult * weaponPermMult, false, true, 10);
      break;
    }
    case "spread_fire": {
      const ground = aliveFront.filter((e) => !e.flying).slice(0, 3);
      const hits = ground.length > 0 ? ground : aliveFront.slice(0, 3);
      applyBurstHitList(state, hits, 27 * tierMult * 0.625 * comboMult * tierBurstMult * weaponPermMult, true, true, 8, cardDmgOpts);
      for (const e of state.enemies) {
        e.burnTimer = Math.max(e.burnTimer, 2.5);
        e.burnDps = Math.max(e.burnDps, Math.round(6 * tierScale * weaponPermMult * 10) / 10);
      }
      break;
    }
    case "melee_cleave": {
      const closeGround = aliveFront.filter((e) => !e.flying && e.x <= 165);
      applyBurstHitList(state, closeGround, 36 * tierMult * 0.625 * tierBurstMult * weaponPermMult * state.hero.meleeDmgMult, true, true, 18, cardDmgOpts);
      break;
    }
    case "pierce_shot": {
      const priority = [...state.enemies]
        .filter((e) => e.hp > 0)
        .sort((a, b) => Number(b.flying) - Number(a.flying) || Number(b.armorPhysical < 1) - Number(a.armorPhysical < 1) || b.hp - a.hp)
        .slice(0, 2);
      applyBurstHitList(state, priority, 54 * (tierMult / 2.5) * tierBurstMult * weaponPermMult, true, true, 6, cardDmgOpts);
      break;
    }
    case "arcane_homing": {
      const agileTargets = [...aliveFront].sort((a, b) => Number(b.evasion > 0) - Number(a.evasion > 0) || a.x - b.x).slice(0, 3);
      applyBurstHitList(state, agileTargets, 19 * tierMult * burstPowerMult, true, true, 0, cardDmgOpts);
      break;
    }
    case "aoe_fire": {
      const epicenter = aliveFront[0];
      const aoe = epicenter
        ? aliveFront.filter((e) => Math.abs(e.x - epicenter.x) <= 48)
        : [];
      applyBurstHitList(state, aoe, 22 * tierMult * burstPowerMult, true, tier !== "common");
      for (const e of state.enemies) {
        e.burnTimer = Math.max(e.burnTimer, 2.5);
        e.burnDps = Math.max(e.burnDps, Math.round(6 * tierScale * 10) / 10);
      }
      break;
    }
    case "pierce_ice": {
      const targets = aliveFront.slice(0, 3);
      applyBurstHitList(state, targets, 20 * tierMult * burstPowerMult, true, tier !== "common");
      for (const e of targets) {
        e.slowedTimer = Math.max(e.slowedTimer, 1.8);
      }
      break;
    }
    case "target_lightning": {
      const heavy = [...state.enemies].filter((e) => e.hp > 0).sort((a, b) => b.hp - a.hp).slice(0, 1);
      applyBurstHitList(state, heavy, 52 * (tierMult / 1.6) * burstPowerMult, true, true);
      if (heavy[0] && heavy[0].hp > 0) heavy[0].stunTimer = Math.max(heavy[0].stunTimer, 0.4);
      break;
    }
    case "chain_lightning": {
      const targets = aliveFront.slice(0, 3);
      applyBurstHitList(state, targets, 38 * (tierMult / 2.5) * burstPowerMult, true, true);
      for (const e of targets) {
        if (e.hp > 0) e.stunTimer = Math.max(e.stunTimer, 0.2);
      }
      break;
    }
    case "spell_buff": {
      const bonus = tier === "vip" ? 0.70 : tier === "epic" ? 0.50 : tier === "rare" ? 0.32 : 0.20;
      state.hero.spellBuffTurns = Math.max(state.hero.spellBuffTurns, 2);
      state.hero.spellBuffBonus = Math.max(state.hero.spellBuffBonus, bonus);
      break;
    }
    case "freeze_nova": {
      const targets = aliveFront.filter((e) => e.x <= 250);
      applyBurstHitList(state, targets, 36 * (tierMult / 2.5) * burstPowerMult, true, true);
      for (const e of state.enemies) {
        if (e.x <= 250) {
          e.frozenTimer = Math.max(e.frozenTimer, 2.2 * Math.min(1.5, tierScale));
          e.windupTimer = 0;
          state.quests.frozenOrSlowedTotal += 1;
        }
      }
      if (state.quests.frozenOrSlowedTotal >= 50 && !state.quests.unlocked.m_frost_nova) {
        state.quests.unlocked.m_frost_nova = true;
        state.events.push({ type: "QUEST_UNLOCKED", detail: { questId: "m_frost_nova" } });
      }
      break;
    }
    case "vip_dragon":
      applyBurstHitList(state, aliveFront, 145 * burstPowerMult, true, true, 12);
      for (const e of state.enemies) {
        e.burnTimer = Math.max(e.burnTimer, 3.0);
        e.burnDps = Math.max(e.burnDps, 18);
      }
      break;
    case "summon_ranged":
      spawnAllyFromCard(state, def, "rifleman", tierScale);
      break;
    case "summon_sniper":
      spawnAllyFromCard(state, def, "sniper", tierScale);
      break;
    case "summon_pair":
      spawnAllyFromCard(state, def, "rifleman", tierScale);
      break;
    case "summon_repair":
      spawnAllyFromCard(state, def, "engineer", tierScale);
      break;
    case "summon_tank":
      spawnAllyFromCard(state, def, "shield", tierScale);
      break;
    case "summon_elite":
      spawnAllyFromCard(state, def, "elite", tierScale);
      break;
    case "summon_mech":
      spawnAllyFromCard(state, def, "mech", tierScale);
      break;
    case "wall_ballista": {
      const armoredFirst = [...aliveFront].sort((a, b) => Number(b.armorPhysical < 1) - Number(a.armorPhysical < 1) || a.x - b.x);
      applyBurstHitList(state, armoredFirst.slice(0, 3), 42 * tierMult * tierBurstMult, true, true, 6, cardDmgOpts);
      break;
    }
    case "tesla_overload": {
      const targets = aliveFront.slice(0, 5);
      applyBurstHitList(state, targets, 88 * tierScale * tierBurstMult, true, true, 0, cardDmgOpts);
      for (const e of targets) {
        if (e.hp > 0) e.stunTimer = Math.max(e.stunTimer, 0.7);
      }
      break;
    }
    case "command_buff": {
      const bonus = tier === "vip" ? 0.90 : tier === "epic" ? 0.62 : tier === "rare" ? 0.40 : 0.25;
      state.hero.soldierBuffTurns = Math.max(state.hero.soldierBuffTurns, 1);
      state.hero.soldierBuffBonus = Math.max(state.hero.soldierBuffBonus, bonus);
      break;
    }
    case "build_wall": {
      const add = Math.round(25 * TIER_MULTIPLIER[tier]);
      state.wall.hp = Math.min(state.wall.maxHp, state.wall.hp + add);
      state.quests.wallHealBuiltInMatch += add;
      if (state.quests.wallHealBuiltInMatch >= 200 && !state.quests.unlocked.d_mine) {
        state.quests.unlocked.d_mine = true;
        state.events.push({ type: "QUEST_UNLOCKED", detail: { questId: "d_mine" } });
      }
      break;
    }
    case "base_shield":
      state.baseHp = Math.min(state.maxBaseHp, state.baseHp + Math.round(52 * tierScale));
      break;
    case "trap_thorns":
      state.traps.push({
        id: state.nextEntityId++, kind: "thorns", x: 120 + (state.traps.length % 4) * 12,
        damage: Math.round(8 * tierScale * 10) / 10,
        charges: 3 + (tier === "epic" ? 1 : tier === "vip" ? 2 : 0),
        slowDuration: 0,
      });
      break;
    case "trap_mine":
      state.traps.push({
        id: state.nextEntityId++, kind: "mine", x: 132 + (state.traps.length % 4) * 12,
        damage: Math.round(32 * tierScale * 10) / 10,
        charges: 1,
        slowDuration: 0,
      });
      break;
    case "trap_slow":
      state.traps.push({
        id: state.nextEntityId++, kind: "mud", x: 116 + (state.traps.length % 4) * 12,
        damage: 0,
        charges: 6 + (tier === "epic" ? 2 : tier === "vip" ? 4 : 0),
        slowDuration: Math.round(2.0 * tierScale * 10) / 10,
      });
      break;
    case "knockback_slam": {
      const closeGround = aliveFront.filter((e) => !e.flying && e.x <= 175);
      applyBurstHitList(state, closeGround, 34 * tierScale * tierBurstMult, true, true, Math.round(30 * Math.min(1.5, tierScale)));
      for (const e of closeGround) {
        if (e.hp > 0) e.stunTimer = Math.max(e.stunTimer, 0.4);
      }
      break;
    }
    case "perm_weapon_dmg": {
      const add = Math.round(0.12 * STAT_COMPOUND_MULT[tier] * 100) / 100;
      state.hero.permWeaponBonus = Math.round((state.hero.permWeaponBonus + add) * 100) / 100;
      state.events.push({
        type: "STAT_UPGRADED",
        detail: { domain: "weapon", label: `+${Math.round(add * 100)}% ST Vũ khí`, totalPct: Math.round(state.hero.permWeaponBonus * 100) },
      });
      break;
    }
    case "perm_spell_power": {
      const add = Math.round(0.10 * STAT_COMPOUND_MULT[tier] * 100) / 100;
      state.hero.permSpellBonus = Math.round((state.hero.permSpellBonus + add) * 100) / 100;
      state.events.push({
        type: "STAT_UPGRADED",
        detail: { domain: "spell", label: `+${Math.round(add * 100)}% Phép`, totalPct: Math.round(state.hero.permSpellBonus * 100) },
      });
      break;
    }
    case "perm_ally_boost": {
      const prevMult = 1 + state.hero.permAllyBonus;
      const add = Math.round(0.08 * STAT_COMPOUND_MULT[tier] * 100) / 100;
      state.hero.permAllyBonus = Math.round((state.hero.permAllyBonus + add) * 100) / 100;
      const ratio = (1 + state.hero.permAllyBonus) / prevMult;
      for (const ally of state.allies) {
        ally.maxHp = Math.round(ally.maxHp * ratio);
        ally.hp = Math.min(ally.maxHp, Math.round(ally.hp * ratio));
        ally.dps = Math.round(ally.dps * ratio * 10) / 10;
      }
      state.events.push({
        type: "STAT_UPGRADED",
        detail: { domain: "soldier", label: `+${Math.round(add * 100)}% Sức mạnh Lính`, totalPct: Math.round(state.hero.permAllyBonus * 100) },
      });
      break;
    }
    case "perm_defense_hp": {
      const mult = STAT_COMPOUND_MULT[tier];
      const wallAdd = Math.round(25 * mult);
      const baseAdd = Math.round(20 * mult);
      state.wall.maxHp += wallAdd;
      state.wall.hp = Math.min(state.wall.maxHp, state.wall.hp + wallAdd);
      state.maxBaseHp += baseAdd;
      state.baseHp = Math.min(state.maxBaseHp, state.baseHp + baseAdd);
      state.hero.permDefenseHp += wallAdd + baseAdd;
      state.quests.wallHealBuiltInMatch += wallAdd;
      if (state.quests.wallHealBuiltInMatch >= 200 && !state.quests.unlocked.d_mine) {
        state.quests.unlocked.d_mine = true;
        state.events.push({ type: "QUEST_UNLOCKED", detail: { questId: "d_mine" } });
      }
      state.events.push({
        type: "STAT_UPGRADED",
        detail: { domain: "defense", label: `+${wallAdd} Tường / +${baseAdd} Căn cứ`, totalHp: state.hero.permDefenseHp },
      });
      break;
    }
    default:
      break;
  }
}

export function playCard(state: MatchState, uid: string): { ok: boolean; comboTriggered: boolean; error?: string } {
  const check = canPlayCard(state, uid);
  if (!check.ok) return { ok: false, comboTriggered: false, error: check.reason };

  const idx = state.hand.findIndex((c) => c.uid === uid);
  const card = state.hand[idx];
  const def = getCardDef(card.defId);

  state.hand.splice(idx, 1);
  state.energy -= def.energyCost;

  // Same-domain elemental combo check (AGENTS.md: only non-physical/non-support in same domain)
  let comboMult = 1.0;
  let comboTriggered = false;
  if (def.domain === state.domain && def.element !== "physical" && def.element !== "support") {
    const alreadyPlayedSameElement = state.playedElementsThisTurn.includes(def.element);
    state.playedElementsThisTurn.push(def.element);
    if (alreadyPlayedSameElement) {
      comboMult = ELEMENTAL_COMBO_BONUS;
      comboTriggered = true;
      state.events.push({ type: "COMBO_ELEMENT", detail: { element: def.element, bonus: 25 } });
    }
  }

  const spellBoost = def.domain === "spell"
    ? (1 + state.hero.permSpellBonus + state.hero.arcaneBonus) * (state.hero.spellBuffTurns > 0 ? 1 + state.hero.spellBuffBonus : 1.0)
    : 1.0;
  const domainPermMult = def.domain === "weapon"
    ? (1 + state.hero.permWeaponBonus + state.hero.tempWaveFirepower) * state.hero.firepowerMult
    : def.domain === "soldier"
      ? (1 + state.hero.permAllyBonus + state.hero.commandBonus)
      : 1.0;

  let addedDps = 0;
  if (def.consumeOnPlay) {
    applySingleRoleEffect(state, def, card.tier, comboMult, spellBoost);
    state.consumedCardsCount += 1;
  } else {
    state.hero.tempWaveFirepower = Math.max(
      state.hero.tempWaveFirepower,
      card.tier === "vip" || card.tier === "awakened" ? 0.25 : card.tier === "epic" ? 0.12 : 0.06,
    );
    state.hero.tempWaveTimer = Math.max(state.hero.tempWaveTimer, 3.5);
    // Summon cards deploy persistent AllyUnits; direct offensive cards deliver immediate Burst + sustained DPS
    const dpsContributionMult = def.summonCount
      ? (def.role === "summon_repair" ? 0.12 : card.tier === "vip" || card.tier === "awakened" ? 0.78 : 0.17)
      : def.domain === "weapon"
        ? 0.66
        : def.domain === "spell"
          ? (def.role === "spell_buff" ? 0.78 : 0.56)
          : 0.72;
    const tierSurge =
      card.tier === "awakened" ? 22.0 : card.tier === "vip" ? 16.0 : card.tier === "epic" ? 2.45 : card.tier === "rare" ? 1.92 : 0.62;
    addedDps = cardCombatDps(def, card.tier, comboMult) * spellBoost * domainPermMult * dpsContributionMult * tierSurge;
    const prevTotal = state.activeCardDps;
    const prevPierceDps = prevTotal * state.activePierceRatio;
    state.activeCardDps = prevTotal + addedDps;
    const newPierceDps = prevPierceDps + (def.pierceArmor ? addedDps : 0);
    state.activePierceRatio = state.activeCardDps > 0 ? newPierceDps / state.activeCardDps : 0;

    if (def.energyCost <= 2) {
      state.suppressionSlow = Math.max(0.84, state.suppressionSlow - 0.055);
    }

    applySingleRoleEffect(state, def, card.tier, comboMult, spellBoost);

    // File 06 section 6 / 07 V2: VIP & Awakened cards require >= 3 turns recharge after play
    card.rechargeLeft = card.tier === "vip" || card.tier === "awakened" ? Math.max(def.recharge, 3) : def.recharge;
    state.discardPile.push(card);
  }

  state.events.push({
    type: "CARD_PLAYED",
    detail: { defId: def.id, tier: card.tier, energyCost: def.energyCost, dpsAdded: Math.round(addedDps * 10) / 10 },
  });
  return { ok: true, comboTriggered };
}

export function getAllCardIdsForDomain(domain: MatchState["domain"]): string[] {
  return Object.values(CARD_CATALOG)
    .filter((c) => c.domain === domain)
    .map((c) => c.id);
}
