import {
  CARD_CATALOG,
  NEXT_TIER,
  cardCombatDps,
  getCardDef,
} from "./cards.ts";
import { SeededRng } from "./rng.ts";
import type {
  AllyKind,
  CardDef,
  CardInstance,
  MatchState,
  Rarity,
} from "./types.ts";

export const MAX_HAND_SIZE = 7;
export const HAND_DRAW_TARGET = 5;
export const ENERGY_PER_TURN = 3;
export const MAX_ENERGY = 10;
export const MAX_ALLIES = 6;
export const ELEMENTAL_COMBO_BONUS = 1.25;

export function startWaveHand(state: MatchState, rng: SeededRng): void {
  state.playedElementsThisTurn = [];
  state.activeCardDps = 0;
  state.activePierceRatio = 0;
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

  // Draw up to 5 cards on hand (never exceeding max hand 7)
  while (state.hand.length < HAND_DRAW_TARGET && state.hand.length < MAX_HAND_SIZE) {
    if (state.drawPile.length === 0) {
      if (state.discardPile.length === 0) break;
      state.drawPile = rng.shuffle([...state.discardPile]);
      state.discardPile = [];
    }
    const next = state.drawPile.pop();
    if (next) state.hand.push(next);
  }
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

function spawnAllyFromCard(state: MatchState, def: CardDef, kind: AllyKind): void {
  const slotsToFill = Math.min(def.summonCount ?? 1, MAX_ALLIES - state.allies.length);
  for (let i = 0; i < slotsToFill; i++) {
    const specs: Record<AllyKind, { hp: number; dps: number; x: number; turns: number | null }> = {
      rifleman: { hp: 60, dps: 12, x: 36 + (state.allies.length % 3) * 10, turns: null },
      engineer: { hp: 80, dps: 0, x: 64, turns: null },
      shield: { hp: 150, dps: 6, x: 84, turns: null },
      elite: { hp: 200, dps: 25, x: 74, turns: 3 },
    };
    const s = specs[kind];
    state.allies.push({
      id: state.nextEntityId++,
      kind,
      x: s.x,
      hp: s.hp,
      maxHp: s.hp,
      dps: s.dps,
      attackCooldown: 0,
      turnsRemaining: s.turns,
    });
  }
}

function applySingleRoleEffect(state: MatchState, def: CardDef, tier: Rarity): void {
  switch (def.role) {
    case "spell_buff":
      state.hero.spellBuffTurns = Math.max(state.hero.spellBuffTurns, 2);
      break;
    case "freeze_nova":
      for (const e of state.enemies) {
        if (e.x <= 240) {
          e.frozenTimer = Math.max(e.frozenTimer, 2.0);
          e.windupTimer = 0;
          state.quests.frozenOrSlowedTotal += 1;
        }
      }
      if (state.quests.frozenOrSlowedTotal >= 50 && !state.quests.unlocked.m_frost_nova) {
        state.quests.unlocked.m_frost_nova = true;
        state.events.push({ type: "QUEST_UNLOCKED", detail: { questId: "m_frost_nova" } });
      }
      break;
    case "spread_fire":
    case "aoe_fire":
    case "vip_dragon":
      for (const e of state.enemies) {
        e.burnTimer = Math.max(e.burnTimer, 2.5);
        e.burnDps = Math.max(e.burnDps, tier === "vip" ? 18 : 6);
      }
      break;
    case "summon_ranged":
      spawnAllyFromCard(state, def, "rifleman");
      break;
    case "summon_pair":
      spawnAllyFromCard(state, def, "rifleman");
      break;
    case "summon_repair":
      spawnAllyFromCard(state, def, "engineer");
      break;
    case "summon_tank":
      spawnAllyFromCard(state, def, "shield");
      break;
    case "summon_elite":
      spawnAllyFromCard(state, def, "elite");
      break;
    case "command_buff":
      state.hero.soldierBuffTurns = Math.max(state.hero.soldierBuffTurns, 1);
      break;
    case "build_wall": {
      const add = Math.round(25 * (tier === "common" ? 1 : tier === "rare" ? 1.6 : 2.5));
      state.wall.hp = Math.min(state.wall.maxHp, state.wall.hp + add);
      state.quests.wallHealBuiltInMatch += add;
      if (state.quests.wallHealBuiltInMatch >= 200 && !state.quests.unlocked.d_mine) {
        state.quests.unlocked.d_mine = true;
        state.events.push({ type: "QUEST_UNLOCKED", detail: { questId: "d_mine" } });
      }
      break;
    }
    case "base_shield":
      state.baseHp = Math.min(state.maxBaseHp, state.baseHp + 40);
      break;
    case "trap_thorns":
      state.traps.push({
        id: state.nextEntityId++, kind: "thorns", x: 120 + (state.traps.length % 4) * 12,
        damage: 8, charges: 3, slowDuration: 0,
      });
      break;
    case "trap_mine":
      state.traps.push({
        id: state.nextEntityId++, kind: "mine", x: 132 + (state.traps.length % 4) * 12,
        damage: 32, charges: 1, slowDuration: 0,
      });
      break;
    case "trap_slow":
      state.traps.push({
        id: state.nextEntityId++, kind: "mud", x: 116 + (state.traps.length % 4) * 12,
        damage: 0, charges: 6, slowDuration: 2.0,
      });
      break;
    case "knockback_slam":
      for (const e of state.enemies) {
        if (!e.flying && e.x <= 150) {
          e.x = Math.min(310, e.x + 28);
          e.stunTimer = Math.max(e.stunTimer, 0.3);
          e.windupTimer = 0;
        }
      }
      break;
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

  const spellBoost = def.domain === "spell" && state.hero.spellBuffTurns > 0 ? 1.2 : 1.0;
  const addedDps = cardCombatDps(def, card.tier, comboMult) * spellBoost;
  const prevTotal = state.activeCardDps;
  const prevPierceDps = prevTotal * state.activePierceRatio;
  state.activeCardDps = prevTotal + addedDps;
  const newPierceDps = prevPierceDps + (def.pierceArmor ? addedDps : 0);
  state.activePierceRatio = state.activeCardDps > 0 ? newPierceDps / state.activeCardDps : 0;

  if (def.energyCost <= 2) {
    state.suppressionSlow = Math.max(0.84, state.suppressionSlow - 0.055);
  }

  applySingleRoleEffect(state, def, card.tier);

  card.rechargeLeft = def.recharge;
  state.discardPile.push(card);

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
