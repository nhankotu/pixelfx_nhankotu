import {
  CARD_CATALOG,
  buildStarterDeck,
  cardCombatDps,
  cardRating,
  getCardDef,
  validateDeck,
} from "./cards.ts";
import { makeEnemyBlueprint, stepCombat } from "./combat.ts";
import {
  findMergeablePairs,
  mergeCardsInHand,
  playCard,
  startWaveHand,
} from "./deck.ts";
import { createInitialQuests, getLevel } from "./levels.ts";
import { SeededRng } from "./rng.ts";
import {
  WAVE_FREE_REWARD_ODDS,
  buyShopCard,
  hireAlly,
  repairWall,
  rerollShop,
  rollShopOffers,
  rollTierFromOdds,
  sellCard,
} from "./shop.ts";
import type {
  CardInstance,
  Domain,
  EnemyKind,
  HeroInput,
  MatchState,
  PlayerAction,
  UnlockQuestId,
} from "./types.ts";

export interface CreateMatchOptions {
  levelId?: number;
  domain?: Domain;
  seed?: number;
  deckDefIds?: readonly string[];
  unlockedQuests?: Partial<Record<UnlockQuestId, boolean>>;
}

export function createMatch(options: CreateMatchOptions = {}): MatchState {
  const levelId = options.levelId ?? 1;
  const level = getLevel(levelId);
  const domain = options.domain ?? level.primaryDomain;
  const seed = options.seed ?? 42;
  const rng = new SeededRng(seed);

  let deck: CardInstance[];
  if (options.deckDefIds) {
    const errors = validateDeck(options.deckDefIds, domain);
    if (errors.length > 0) {
      throw new Error(`Invalid deck: ${errors.join("; ")}`);
    }
    deck = options.deckDefIds.map((defId, idx) => ({
      uid: `c_${idx + 1}`,
      defId,
      tier: getCardDef(defId).baseTier,
      rechargeLeft: 0,
    }));
  } else {
    deck = buildStarterDeck(domain, 1);
  }

  rng.shuffle(deck);

  const state: MatchState = {
    seed,
    levelId,
    domain,
    phase: "wave",
    wave: 0,
    totalWaves: level.totalWaves,
    elapsedTime: 0,
    waveTime: 0,
    baseHp: 600,
    maxBaseHp: 600,
    xu: 40,
    energy: 0,
    maxEnergy: 10,
    drawPile: deck,
    hand: [],
    discardPile: [],
    playedElementsThisTurn: [],
    activeCardDps: 0,
    activePierceRatio: 0,
    suppressionSlow: 1.0,
    hero: {
      x: 40,
      onPlatform: false,
      comboStep: 0,
      comboChainCount: 0,
      meleeCooldown: 0,
      shootCooldown: 0,
      hitStopTimer: 0,
      rangeBonus: 1.0,
      weaponBuffTurns: 0,
      spellBuffTurns: 0,
      soldierBuffTurns: 0,
    },
    wall: { hp: 40, maxHp: 120, x: 92 },
    allies: [],
    traps: [],
    enemies: [],
    pendingSpawns: [],
    shopOffers: [],
    rerollsThisShop: 0,
    packsOpenedWithoutEpic: 0,
    mergesThisTurn: 0,
    nextEntityId: 1,
    nextCardUid: deck.length + 1,
    quests: {
      unlocked: createInitialQuests(options.unlockedQuests),
      frozenOrSlowedTotal: 0,
      weaponKillsTotal: 0,
      mergesInMatch: 0,
      wallHealBuiltInMatch: 0,
      wonTenWaveMatch: false,
    },
    events: [],
  };

  startWave(state, rng);
  return state;
}

export function startWave(state: MatchState, rng: SeededRng): void {
  const level = getLevel(state.levelId);
  state.wave += 1;
  state.phase = "wave";
  state.waveTime = 0;

  const waveDef = level.waves[state.wave - 1];
  const spawnList: Array<Omit<import("./types.ts").EnemyEntity, "id">> = [];
  const kinds: EnemyKind[] = ["raptor", "trex", "pterodactyl", "ankylosaurus"];
  for (const kind of kinds) {
    const count = waveDef.counts[kind];
    for (let i = 0; i < count; i++) {
      spawnList.push(makeEnemyBlueprint(kind, waveDef.hpScale, waveDef.dpsScale, false));
    }
  }
  if (waveDef.hasBoss) {
    const bossKind = level.bossKind ?? "trex";
    spawnList.push(makeEnemyBlueprint(bossKind, waveDef.hpScale, waveDef.dpsScale, true));
  }
  rng.shuffle(spawnList);

  state.pendingSpawns = spawnList.map((enemy, idx) => ({
    delay: (idx / Math.max(1, spawnList.length)) * 1.4,
    enemy,
  }));

  startWaveHand(state, rng);
  state.events.push({ type: "WAVE_STARTED", detail: { wave: state.wave, totalEnemies: spawnList.length } });
}

function completeWave(state: MatchState, rng: SeededRng): void {
  // Wave reward: 20 + 5*wave xu + +20 base heal + 1 free card (70/25/5/0%)
  const rewardXu = 20 + 5 * state.wave;
  state.xu += rewardXu;
  state.baseHp = Math.min(state.maxBaseHp, state.baseHp + 20);

  if (state.wave === 3 && state.baseHp > state.maxBaseHp * 0.5 && !state.quests.unlocked.w_fire_shotgun) {
    state.quests.unlocked.w_fire_shotgun = true;
    state.events.push({ type: "QUEST_UNLOCKED", detail: { questId: "w_fire_shotgun" } });
  }

  // Free post-wave reward card
  const freeTier = rollTierFromOdds(rng, WAVE_FREE_REWARD_ODDS);
  const pool = Object.values(CARD_CATALOG).filter((c) => c.domain === state.domain && c.baseTier !== "vip");
  const tierMatches = pool.filter((c) => c.baseTier === freeTier);
  const picked = rng.pick(tierMatches.length > 0 ? tierMatches : pool);
  state.discardPile.push({
    uid: `c_${state.nextCardUid++}`,
    defId: picked.id,
    tier: freeTier,
    rechargeLeft: 0,
  });

  if (state.hero.weaponBuffTurns > 0) state.hero.weaponBuffTurns -= 1;
  if (state.hero.spellBuffTurns > 0) state.hero.spellBuffTurns -= 1;
  if (state.hero.soldierBuffTurns > 0) state.hero.soldierBuffTurns -= 1;

  state.events.push({ type: "WAVE_CLEARED", detail: { wave: state.wave, rewardXu } });

  if (state.wave >= state.totalWaves) {
    state.phase = "won";
    if (state.totalWaves >= 10 && !state.quests.unlocked.m_dragon_fire) {
      state.quests.wonTenWaveMatch = true;
      state.quests.unlocked.m_dragon_fire = true;
      state.events.push({ type: "QUEST_UNLOCKED", detail: { questId: "m_dragon_fire" } });
    }
    state.events.push({ type: "MATCH_WON", detail: { wave: state.wave, elapsedTime: Math.round(state.elapsedTime * 10) / 10 } });
    return;
  }

  state.phase = "shop";
  state.rerollsThisShop = 0;
  rollShopOffers(state, rng);
}

export function dispatchAction(
  state: MatchState,
  action: PlayerAction,
  rng: SeededRng,
): { ok: boolean; error?: string } {
  switch (action.type) {
    case "PLAY_CARD":
      return playCard(state, action.uid);
    case "MERGE_CARDS":
      return mergeCardsInHand(state, action.uidA, action.uidB);
    case "BUY_SHOP_CARD":
      return buyShopCard(state, action.offerIndex, action.replaceUid);
    case "SELL_CARD":
      return sellCard(state, action.uid);
    case "REROLL_SHOP":
      return rerollShop(state, rng);
    case "HIRE_ALLY":
      return hireAlly(state, action.kind);
    case "REPAIR_WALL":
      return repairWall(state);
    case "NEXT_WAVE":
      if (state.phase !== "shop") return { ok: false, error: "Not in shop phase" };
      startWave(state, rng);
      return { ok: true };
  }
}

export function stepMatch(
  state: MatchState,
  dt: number,
  input: HeroInput,
  rng: SeededRng,
): void {
  if (state.phase !== "wave") return;
  stepCombat(state, dt, input);
  if (state.phase === "wave" && state.enemies.length === 0 && state.pendingSpawns.length === 0) {
    completeWave(state, rng);
  }
}

/** Runs an automated deterministic match using real engine + combat loop. */
export function runHeadlessBotMatch(options: CreateMatchOptions = {}): {
  won: boolean;
  waveReached: number;
  elapsedTime: number;
  baseHp: number;
  xu: number;
  merges: number;
  unlocked: Record<UnlockQuestId, boolean>;
} {
  const state = createMatch(options);
  const rng = new SeededRng((options.seed ?? 42) + 999);
  const maxSteps = 20000;
  let steps = 0;
  let lastWavePlayed = 0;

  while (state.phase !== "won" && state.phase !== "lost" && steps < maxSteps) {
    steps += 1;
    if (state.phase === "wave") {
      if (lastWavePlayed !== state.wave) {
        lastWavePlayed = state.wave;
        // Bot merges up to 1 pair per wave
        const pairs = findMergeablePairs(state.hand);
        if (pairs.length > 0) {
          dispatchAction(state, { type: "MERGE_CARDS", uidA: pairs[0][0].uid, uidB: pairs[0][1].uid }, rng);
        }
        // Bot plays best DPS-per-energy ready cards
        const sorted = [...state.hand]
          .filter((c) => c.rechargeLeft === 0)
          .sort((a, b) => {
            const da = getCardDef(a.defId);
            const db = getCardDef(b.defId);
            return cardCombatDps(db, b.tier) / db.energyCost - cardCombatDps(da, a.tier) / da.energyCost;
          });
        for (const c of sorted) {
          dispatchAction(state, { type: "PLAY_CARD", uid: c.uid }, rng);
        }
      }

      const closestGround = state.enemies.find((e) => !e.flying && e.x < 115);
      const hasFlying = state.enemies.some((e) => e.flying);
      const input: HeroInput = {
        moveDir: closestGround && state.hero.x < 78 ? 1 : (!closestGround && state.hero.x > 40 ? -1 : 0),
        onPlatform: hasFlying || !closestGround,
        triggerMelee: Boolean(closestGround),
        triggerShoot: true,
      };
      stepMatch(state, 0.1, input, rng);
    } else if (state.phase === "shop") {
      // Buy best affordable shop offer replacing weakest card in deck
      const allCards = [...state.drawPile, ...state.discardPile, ...state.hand];
      const weakest = allCards.reduce((w, cur) =>
        cardRating(getCardDef(cur.defId), cur.tier) < cardRating(getCardDef(w.defId), w.tier) ? cur : w,
      );
      let bought = false;
      for (let i = 0; i < state.shopOffers.length; i++) {
        const offer = state.shopOffers[i];
        const offerRating = cardRating(getCardDef(offer.defId), offer.tier);
        const weakRating = cardRating(getCardDef(weakest.defId), weakest.tier);
        if (!offer.sold && state.xu >= offer.costXu && offerRating > weakRating) {
          const res = dispatchAction(state, { type: "BUY_SHOP_CARD", offerIndex: i, replaceUid: weakest.uid }, rng);
          if (res.ok) {
            bought = true;
            break;
          }
        }
      }
      if (!bought && state.xu >= 40 && state.allies.length < 3) {
        dispatchAction(state, { type: "HIRE_ALLY", kind: "rifleman" }, rng);
      }
      dispatchAction(state, { type: "NEXT_WAVE" }, rng);
    }
  }

  return {
    won: state.phase === "won",
    waveReached: state.wave,
    elapsedTime: Math.round(state.elapsedTime * 10) / 10,
    baseHp: Math.round(state.baseHp * 10) / 10,
    xu: state.xu,
    merges: state.quests.mergesInMatch,
    unlocked: { ...state.quests.unlocked },
  };
}
