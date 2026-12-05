import {
  CARD_CATALOG,
  MAX_DECK_SIZE,
  MIN_DECK_SIZE,
  TIER_COSTS_XU,
  TIER_SELL_REFUND_XU,
  getCardDef,
} from "./cards.ts";
import { MAX_ALLIES, MAX_HAND_SIZE } from "./deck.ts";
import { SeededRng } from "./rng.ts";
import type { CardInstance, MatchState, Rarity, ShopOffer } from "./types.ts";

/** Locked 2026-12-04: VIP is NEVER sold in shop (61% / 29% / 10% / 0%). */
export const SHOP_ODDS: Readonly<Record<Rarity, number>> = {
  common: 0.61,
  rare: 0.29,
  epic: 0.10,
  vip: 0.0,
  awakened: 0.0,
};

export const WAVE_FREE_REWARD_ODDS: Readonly<Record<Rarity, number>> = {
  common: 0.70,
  rare: 0.25,
  epic: 0.05,
  vip: 0.0,
  awakened: 0.0,
};

export const ALLY_HIRE_COST_XU: Readonly<Record<"rifleman" | "engineer" | "shield", number>> = {
  rifleman: 40,
  engineer: 40,
  shield: 60,
};

export const WALL_REPAIR_COST_XU = 15;
export const WALL_REPAIR_AMOUNT = 25;

export function rollTierFromOdds(
  rng: SeededRng,
  odds: Readonly<Record<Rarity, number>> = SHOP_ODDS,
): Rarity {
  return rng.weightedPick(odds);
}

export function rollShopOffers(state: MatchState, rng: SeededRng): ShopOffer[] {
  const unlockedSet = state.unlockedCardIds ? new Set(state.unlockedCardIds) : null;
  let domainPool = Object.values(CARD_CATALOG).filter(
    (c) => c.domain === state.domain && c.baseTier !== "vip" && (!unlockedSet || unlockedSet.has(c.id)),
  );
  if (domainPool.length === 0) {
    domainPool = Object.values(CARD_CATALOG).filter((c) => c.domain === state.domain && c.baseTier !== "vip");
  }
  const byTier: Record<Rarity, typeof domainPool> = {
    common: domainPool.filter((c) => c.baseTier === "common"),
    rare: domainPool.filter((c) => c.baseTier === "rare"),
    epic: domainPool.filter((c) => c.baseTier === "epic"),
    vip: [],
    awakened: [],
  };

  const offers: ShopOffer[] = [];
  for (let i = 0; i < 3; i++) {
    const tier = rollTierFromOdds(rng, SHOP_ODDS);
    const pool = byTier[tier].length > 0 ? byTier[tier] : domainPool;
    const def = rng.pick(pool);
    offers.push({
      defId: def.id,
      tier,
      costXu: TIER_COSTS_XU[tier],
      sold: false,
    });
  }
  state.shopOffers = offers;
  return offers;
}

export function getRerollCostXu(rerollsUsed: number): number {
  return rerollsUsed === 0 ? 0 : rerollsUsed * 10;
}

export function rerollShop(state: MatchState, rng: SeededRng): { ok: boolean; costXu: number; error?: string } {
  if (state.phase !== "shop" && state.phase !== "prep") {
    return { ok: false, costXu: 0, error: "Trong trận không thể đổi mới bài" };
  }
  const cost = getRerollCostXu(state.rerollsThisShop);
  if (state.xu < cost) return { ok: false, costXu: cost, error: "Not enough xu to reroll" };
  state.xu -= cost;
  state.rerollsThisShop += 1;
  rollShopOffers(state, rng);
  state.events.push({ type: "SHOP_REROLLED", detail: { costXu: cost, rerolls: state.rerollsThisShop } });
  return { ok: true, costXu: cost };
}

export function buyShopCard(
  state: MatchState,
  offerIndex: number,
  replaceUid?: string,
): { ok: boolean; error?: string } {
  if (state.phase !== "shop" && state.phase !== "prep" && state.phase !== "wave") {
    return { ok: false, error: "Match already finished" };
  }
  const offer = state.shopOffers[offerIndex];
  if (!offer) return { ok: false, error: "Invalid offer index" };
  if (offer.sold) return { ok: false, error: "Offer already sold" };
  if (state.xu < offer.costXu) return { ok: false, error: "Not enough xu" };

  const def = getCardDef(offer.defId);
  if (def.domain !== state.domain) {
    return { ok: false, error: "Cross-domain offer rejected" };
  }

  // Replace an existing card only if replaceUid is given, or reject past MAX_DECK_SIZE (25)
  const totalCards = state.drawPile.length + state.discardPile.length + state.hand.length;
  if (replaceUid) {
    const allPiles = [state.drawPile, state.discardPile, state.hand];
    let removed = false;
    for (const pile of allPiles) {
      const idx = pile.findIndex((c) => c.uid === replaceUid);
      if (idx !== -1) {
        pile.splice(idx, 1);
        removed = true;
        break;
      }
    }
    if (!removed) return { ok: false, error: "Replacement card uid not found" };
  } else if (totalCards >= MAX_DECK_SIZE) {
    return { ok: false, error: `Deck đã đạt tối đa ${MAX_DECK_SIZE} lá (hãy chọn 1 lá để thay hoặc bán bớt)` };
  }

  state.xu -= offer.costXu;
  offer.sold = true;
  const bought: CardInstance = {
    uid: `c_${state.nextCardUid++}`,
    defId: offer.defId,
    tier: offer.tier,
    rechargeLeft: 0,
  };
  // Put newly purchased card straight into hand (or top of drawPile if hand is full 10/10)
  if (state.hand.length < MAX_HAND_SIZE) {
    state.hand.push(bought);
  } else {
    state.drawPile.push(bought);
  }
  state.events.push({ type: "CARD_BOUGHT", detail: { defId: offer.defId, tier: offer.tier, costXu: offer.costXu } });
  return { ok: true };
}

export function sellCard(state: MatchState, uid: string): { ok: boolean; refundXu: number; error?: string } {
  const totalCards = state.drawPile.length + state.discardPile.length + state.hand.length;
  if (totalCards <= MIN_DECK_SIZE) return { ok: false, refundXu: 0, error: `Cannot sell below ${MIN_DECK_SIZE} cards` };

  for (const pile of [state.hand, state.discardPile, state.drawPile]) {
    const idx = pile.findIndex((c) => c.uid === uid);
    if (idx !== -1) {
      const card = pile[idx];
      pile.splice(idx, 1);
      const refund = TIER_SELL_REFUND_XU[card.tier];
      state.xu += refund;
      return { ok: true, refundXu: refund };
    }
  }
  return { ok: false, refundXu: 0, error: "Card not found" };
}

/** 100 xu booster pack with 10-pack Epic pity (file 06 section 5.2). */
export function openCardPack(state: MatchState, rng: SeededRng): { ok: boolean; cards?: CardInstance[]; error?: string } {
  const packCost = 100;
  if (state.xu < packCost) return { ok: false, error: "Need 100 xu to open pack" };
  state.xu -= packCost;

  const domainPool = Object.values(CARD_CATALOG).filter(
    (c) => c.domain === state.domain && c.baseTier !== "vip",
  );
  const byTier: Record<Rarity, typeof domainPool> = {
    common: domainPool.filter((c) => c.baseTier === "common"),
    rare: domainPool.filter((c) => c.baseTier === "rare"),
    epic: domainPool.filter((c) => c.baseTier === "epic"),
    vip: [],
    awakened: [],
  };

  const out: CardInstance[] = [];
  let gotEpic = false;
  for (let i = 0; i < 3; i++) {
    let tier = rollTierFromOdds(rng, SHOP_ODDS);
    if (i === 2 && !gotEpic && state.packsOpenedWithoutEpic >= 9) {
      tier = "epic";
    }
    if (tier === "epic") gotEpic = true;
    const pool = byTier[tier].length > 0 ? byTier[tier] : domainPool;
    const def = rng.pick(pool);
    const inst: CardInstance = {
      uid: `c_${state.nextCardUid++}`,
      defId: def.id,
      tier,
      rechargeLeft: 0,
    };
    out.push(inst);
    state.discardPile.push(inst);
  }
  state.packsOpenedWithoutEpic = gotEpic ? 0 : state.packsOpenedWithoutEpic + 1;
  return { ok: true, cards: out };
}

export function hireAlly(
  state: MatchState,
  kind: "rifleman" | "engineer" | "shield",
): { ok: boolean; error?: string } {
  if (state.allies.length >= MAX_ALLIES) return { ok: false, error: "Max 6 allies on field" };
  const cost = ALLY_HIRE_COST_XU[kind];
  if (state.xu < cost) return { ok: false, error: "Not enough xu" };
  state.xu -= cost;

  const specs = {
    rifleman: { hp: 60, dps: 12, x: 40 },
    engineer: { hp: 80, dps: 0, x: 64 },
    shield: { hp: 150, dps: 6, x: 84 },
  }[kind];

  const allyPermMult = 1 + state.hero.permAllyBonus;
  const scaledHp = Math.round(specs.hp * allyPermMult);
  const scaledDps = Math.round(specs.dps * allyPermMult * 10) / 10;

  state.allies.push({
    id: state.nextEntityId++,
    kind,
    x: specs.x,
    hp: scaledHp,
    maxHp: scaledHp,
    dps: scaledDps,
    attackCooldown: 0,
    turnsRemaining: null,
  });
  return { ok: true };
}

export function repairWall(state: MatchState): { ok: boolean; error?: string } {
  if (state.xu < WALL_REPAIR_COST_XU) return { ok: false, error: "Not enough xu" };
  if (state.wall.hp >= state.wall.maxHp) return { ok: false, error: "Wall already full HP" };
  state.xu -= WALL_REPAIR_COST_XU;
  const added = Math.min(WALL_REPAIR_AMOUNT, state.wall.maxHp - state.wall.hp);
  state.wall.hp += added;
  state.quests.wallHealBuiltInMatch += added;
  if (state.quests.wallHealBuiltInMatch >= 200 && !state.quests.unlocked.d_mine) {
    state.quests.unlocked.d_mine = true;
    state.events.push({ type: "QUEST_UNLOCKED", detail: { questId: "d_mine" } });
  }
  return { ok: true };
}
