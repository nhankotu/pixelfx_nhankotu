import {
  CARD_CATALOG,
  MAX_DECK_SIZE,
  TIER_MULTIPLIER,
  buildPresetDeck,
  buildStarterDeck,
  cardCombatDps,
  cardRating,
  getCardDef,
  validateDeck,
} from "./cards.ts";
import { makeEnemyBlueprint, stepCombat } from "./combat.ts";
import {
  MAX_HAND_SIZE,
  drawExtraCard,
  findMergeablePairs,
  mergeCardsInHand,
  playCard,
  startWaveHand,
} from "./deck.ts";
import { HERO_CATALOG, activateHeroSkill, computeHeroCombatProfile } from "./heroes.ts";
import { createInitialQuests, getLevel } from "./levels.ts";
import { SeededRng } from "./rng.ts";
import {
  WAVE_FREE_REWARD_ODDS,
  buyShopCard,
  getRerollCostXu,
  hireAlly,
  repairWall,
  rerollShop,
  rollShopOffers,
  rollTierFromOdds,
  sellCard,
} from "./shop.ts";
import type {
  CardInstance,
  DeckPreset,
  Domain,
  EnemyKind,
  HeroId,
  HeroInput,
  MatchState,
  PlayerAction,
  Rarity,
  UnlockQuestId,
} from "./types.ts";

export interface CreateMatchOptions {
  levelId?: number;
  domain?: Domain;
  seed?: number;
  heroId?: HeroId;
  heroLevel?: number;
  skinId?: string;
  preset?: DeckPreset;
  deckDefIds?: readonly string[];
  deckCards?: ReadonlyArray<{ defId: string; tier: Rarity }>;
  unlockedCardIds?: readonly string[];
  pressureOverride?: number;
  unlockedQuests?: Partial<Record<UnlockQuestId, boolean>>;
  startInPrep?: boolean;
}

function rollCampaignPressure(levelId: number, rng: SeededRng): number {
  if (levelId === 1) return rng.range(0.46, 0.58);
  if (levelId === 2) return rng.range(0.56, 0.72);
  if (levelId === 3) return rng.range(0.68, 0.88);
  if (levelId === 4) return rng.range(0.84, 1.08);
  if (levelId === 5) return rng.range(1.54, 3.26);
  const posInChapter = ((levelId - 1) % 5) + 1;
  if (posInChapter <= 2) return rng.range(0.95, 1.65);
  if (posInChapter <= 4) return rng.range(1.18, 2.15);
  return rng.range(1.42, 2.75);
}

export function createMatch(options: CreateMatchOptions = {}): MatchState {
  const levelId = options.levelId ?? 1;
  const level = getLevel(levelId);
  const domain = options.domain ?? level.primaryDomain;
  const seed = options.seed ?? 42;
  const rng = new SeededRng(seed);

  const heroId: HeroId = options.heroId ?? "ranger";
  const heroLevel = Math.max(1, Math.min(20, Math.floor(options.heroLevel ?? 1)));
  const skinId = options.skinId ?? "default";
  const heroDef = HERO_CATALOG[heroId] ?? HERO_CATALOG.ranger;
  const heroProfile = computeHeroCombatProfile(heroId, heroLevel);
  const unlockedCardIds = options.unlockedCardIds ? [...options.unlockedCardIds] : undefined;

  let deck: CardInstance[];
  if (options.deckCards) {
    const errors = validateDeck(options.deckCards.map((c) => c.defId), domain);
    if (errors.length > 0) {
      throw new Error(`Invalid deck: ${errors.join("; ")}`);
    }
    deck = options.deckCards.map((c, idx) => ({
      uid: `c_${idx + 1}`,
      defId: c.defId,
      tier: c.tier,
      rechargeLeft: 0,
    }));
  } else if (options.deckDefIds) {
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
  } else if (options.preset) {
    deck = buildPresetDeck(domain, options.preset, 1);
  } else {
    deck = buildStarterDeck(domain, 1, unlockedCardIds);
  }

  const matchPressure = options.pressureOverride ?? rollCampaignPressure(levelId, rng);
  rng.shuffle(deck);

  const maxBaseHp = 600 + heroProfile.baseHpBonus;
  const wallMaxHp = 120 + heroProfile.wallBonus;
  const wallStartHp = 40 + heroProfile.wallBonus;

  const state: MatchState = {
    seed,
    levelId,
    domain,
    phase: "wave",
    wave: 0,
    totalWaves: level.totalWaves,
    elapsedTime: 0,
    waveTime: 0,
    baseHp: maxBaseHp,
    maxBaseHp,
    xu: 40,
    energy: 0,
    maxEnergy: 10,
    drawPile: deck,
    hand: [],
    discardPile: [],
    playedElementsThisTurn: [],
    activeCardDps: 0,
    activePierceRatio: 0,
    pendingBurstDamage: 0,
    suppressionSlow: 1.0,
    hero: {
      heroId,
      heroLevel,
      skinId,
      x: 40,
      onPlatform: false,
      comboStep: 0,
      comboChainCount: 0,
      meleeCooldown: 0,
      shootCooldown: 0,
      hitStopTimer: 0,
      skillCooldown: 0,
      skillMaxCooldown: heroDef.skillCooldown,
      rangeBonus: 1.0,
      firepowerMult: heroProfile.firepowerMult,
      meleeDmgMult: heroProfile.meleeDmgMult,
      attackSpeedMult: heroProfile.attackSpeedMult,
      arcaneBonus: heroProfile.arcaneBonus,
      commandBonus: heroProfile.commandBonus,
      tempWaveFirepower: 0,
      tempWaveTimer: 0,
      weaponBuffTurns: 0,
      spellBuffTurns: 0,
      spellBuffBonus: 0.2,
      soldierBuffTurns: 0,
      soldierBuffBonus: 0.25,
      permWeaponBonus: 0,
      permSpellBonus: 0,
      permAllyBonus: 0,
      permDefenseHp: 0,
    },
    wall: { hp: wallStartHp, maxHp: wallMaxHp, x: 92 },
    allies: [],
    traps: [],
    enemies: [],
    pendingSpawns: [],
    shopOffers: [],
    rerollsThisShop: 0,
    packsOpenedWithoutEpic: 0,
    consumedCardsCount: 0,
    mergesThisTurn: 0,
    emergencyUsed: false,
    matchPressure,
    badDrawWaves: 0,
    nextEntityId: 1,
    nextCardUid: deck.length + 1,
    unlockedCardIds,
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

  rollShopOffers(state, new SeededRng((seed ^ 0x5f3759df) >>> 0));
  startWave(state, rng);
  if (options.startInPrep) {
    state.phase = "prep";
    state.events = state.events.filter((ev) => ev.type !== "WAVE_STARTED");
  }
  return state;
}

export function startWave(state: MatchState, rng: SeededRng): void {
  const level = getLevel(state.levelId);
  state.wave += 1;
  state.phase = "wave";
  state.waveTime = 0;
  state.hero.tempWaveFirepower = 0;
  state.hero.tempWaveTimer = 0;

  const waveDef = level.waves[state.wave - 1];
  const effectiveHpScale = waveDef.hpScale * state.matchPressure;
  const effectiveDpsScale = waveDef.dpsScale * state.matchPressure;
  const spawnList: Array<Omit<import("./types.ts").EnemyEntity, "id">> = [];
  const kinds: EnemyKind[] = ["raptor", "trex", "pterodactyl", "ankylosaurus", "spitter", "pachy"];
  for (const kind of kinds) {
    const count = waveDef.counts[kind] ?? 0;
    for (let i = 0; i < count; i++) {
      spawnList.push(makeEnemyBlueprint(kind, effectiveHpScale, effectiveDpsScale, false));
    }
  }
  if (waveDef.hasBoss) {
    const bossKind = level.bossKind ?? "trex";
    spawnList.push(makeEnemyBlueprint(bossKind, effectiveHpScale, effectiveDpsScale, true));
  }
  rng.shuffle(spawnList);

  const spawnSpan = Math.min(1.45, 0.70 + spawnList.length * 0.05);
  state.pendingSpawns = spawnList.map((enemy, idx) => ({
    delay: (idx / Math.max(1, spawnList.length)) * spawnSpan,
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

  // Free post-wave reward card when deck < 14 (goes directly to hand if room, else top of drawPile)
  const totalDeckCards = state.drawPile.length + state.discardPile.length + state.hand.length;
  if (totalDeckCards < 14) {
    const freeTier = rollTierFromOdds(rng, WAVE_FREE_REWARD_ODDS);
    const unlockedSet = state.unlockedCardIds ? new Set(state.unlockedCardIds) : null;
    const pool = Object.values(CARD_CATALOG).filter(
      (c) => c.domain === state.domain && c.baseTier !== "vip" && (!unlockedSet || unlockedSet.has(c.id)),
    );
    const safePool = pool.length > 0 ? pool : Object.values(CARD_CATALOG).filter((c) => c.domain === state.domain && c.baseTier !== "vip");
    const tierMatches = safePool.filter((c) => c.baseTier === freeTier);
    const picked = rng.pick(tierMatches.length > 0 ? tierMatches : safePool);
    const card: CardInstance = {
      uid: `c_${state.nextCardUid++}`,
      defId: picked.id,
      tier: freeTier,
      rechargeLeft: 0,
    };
    if (state.hand.length < MAX_HAND_SIZE) {
      state.hand.push(card);
    } else {
      state.drawPile.push(card);
    }
  }

  if (state.hero.weaponBuffTurns > 0) state.hero.weaponBuffTurns -= 1;
  if (state.hero.spellBuffTurns > 0) {
    state.hero.spellBuffTurns -= 1;
    if (state.hero.spellBuffTurns === 0) state.hero.spellBuffBonus = 0.2;
  }
  if (state.hero.soldierBuffTurns > 0) {
    state.hero.soldierBuffTurns -= 1;
    if (state.hero.soldierBuffTurns === 0) state.hero.soldierBuffBonus = 0.25;
  }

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
    case "DRAW_CARD":
      return drawExtraCard(state, rng);
    case "MERGE_CARDS":
      return mergeCardsInHand(state, action.uidA, action.uidB);
    case "USE_HERO_SKILL":
      return activateHeroSkill(state);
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
      if (state.phase === "prep") {
        state.phase = "wave";
        state.events.push({ type: "WAVE_STARTED", detail: { wave: state.wave, totalEnemies: state.pendingSpawns.length } });
        return { ok: true };
      }
      if (state.phase !== "shop") return { ok: false, error: "Not in shop or prep phase" };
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
  vipsMerged: number;
  emergencyTriggered: boolean;
  badLuckLoss: boolean;
  cardPlays: Record<string, number>;
  totalPlays: number;
  unlocked: Record<UnlockQuestId, boolean>;
} {
  const state = createMatch(options);
  const rng = new SeededRng((options.seed ?? 42) + 999);
  const maxSteps = 20000;
  let steps = 0;
  let lastWavePlayed = 0;
  let vipsMerged = 0;
  let totalPlays = 0;
  const cardPlays: Record<string, number> = {};
  const tierPriority: Record<Rarity, number> = { awakened: 4, vip: 3, epic: 2, rare: 1, common: 0 };

  const playReadyCards = (allowVipReserve: boolean) => {
    const ready = state.hand
      .filter((c) => c.rechargeLeft === 0)
      .sort((a, b) => {
        const tp = tierPriority[b.tier] - tierPriority[a.tier];
        if (tp !== 0) return tp;
        const da = getCardDef(a.defId);
        const db = getCardDef(b.defId);
        return cardCombatDps(db, b.tier) - cardCombatDps(da, a.tier);
      });
    const hasWaitingVip = allowVipReserve && ready.some((c) => c.tier === "vip" && getCardDef(c.defId).energyCost > state.energy);
    const reserve = hasWaitingVip && state.energy >= 2 ? 1 : 0;
    const played: CardInstance[] = [];
    for (const c of ready) {
      const def = getCardDef(c.defId);
      if (state.energy - def.energyCost < reserve) continue;
      const res = dispatchAction(state, { type: "PLAY_CARD", uid: c.uid }, rng);
      if (res.ok) {
        played.push(c);
        cardPlays[c.defId] = (cardPlays[c.defId] ?? 0) + 1;
        totalPlays += 1;
      }
    }
    return played;
  };

  while (state.phase !== "won" && state.phase !== "lost" && steps < maxSteps) {
    steps += 1;
    if (state.phase === "wave") {
      if (lastWavePlayed !== state.wave) {
        lastWavePlayed = state.wave;
        const totalDeck = state.drawPile.length + state.discardPile.length + state.hand.length;
        const pairs = findMergeablePairs(state.hand).sort((a, b) => {
          const ca = getCardDef(a[0].defId).consumeOnPlay ? 1 : 0;
          const cb = getCardDef(b[0].defId).consumeOnPlay ? 1 : 0;
          if (cb !== ca) return cb - ca;
          return tierPriority[b[0].tier] - tierPriority[a[0].tier];
        });
        if (pairs.length > 0 && (totalDeck > 10 || Boolean(getCardDef(pairs[0][0].defId).consumeOnPlay))) {
          const mRes = dispatchAction(state, { type: "MERGE_CARDS", uidA: pairs[0][0].uid, uidB: pairs[0][1].uid }, rng);
          if (mRes.ok && pairs[0][0].tier === "epic") {
            vipsMerged += 1;
          }
        }

        const allDeck = [...state.drawPile, ...state.discardPile, ...state.hand];
        const avgDeckRating = allDeck.reduce((s, c) => s + cardRating(getCardDef(c.defId), c.tier), 0) / Math.max(1, allDeck.length);
        const avgHandRating = state.hand.reduce((s, c) => s + cardRating(getCardDef(c.defId), c.tier), 0) / Math.max(1, state.hand.length);
        const handCountBefore = state.hand.length;

        const played = playReadyCards(true);
        const hasStrong = played.some((c) => c.tier === "epic" || c.tier === "vip" || c.tier === "awakened");
        if ((!hasStrong && avgHandRating < avgDeckRating * 0.65) || (played.length === 0 && handCountBefore > 0)) {
          state.badDrawWaves += 1;
        }
      } else {
        if (
          state.energy >= 2 &&
          state.hand.length < MAX_HAND_SIZE &&
          !state.hand.some((c) => c.rechargeLeft === 0 && getCardDef(c.defId).energyCost <= state.energy)
        ) {
          dispatchAction(state, { type: "DRAW_CARD" }, rng);
        }
        if (state.energy >= 1 && state.hand.some((c) => c.rechargeLeft === 0 && getCardDef(c.defId).energyCost <= state.energy)) {
          // Spend bonus energy gained mid-wave or freshly drawn card
          playReadyCards(false);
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
      const tryBuyUpgrade = (): boolean => {
        const allCards = [...state.drawPile, ...state.discardPile, ...state.hand];
        const weakest = allCards.reduce((w, cur) =>
          cardRating(getCardDef(cur.defId), cur.tier) < cardRating(getCardDef(w.defId), w.tier) ? cur : w,
        );
        const deckKeys = new Set(allCards.map((c) => `${c.defId}:${c.tier}`));
        const weakRating = cardRating(getCardDef(weakest.defId), weakest.tier);
        let bestIdx = -1;
        let bestScore = -1;
        for (let i = 0; i < state.shopOffers.length; i++) {
          const offer = state.shopOffers[i];
          if (offer.sold || state.xu < offer.costXu) continue;
          const def = getCardDef(offer.defId);
          const rating = cardRating(def, offer.tier);
          if (rating <= weakRating * 0.9) continue;
          const mergeBonus = deckKeys.has(`${offer.defId}:${offer.tier}`) ? 1.35 : 1.0;
          const permBonus = def.consumeOnPlay ? 1.45 : 1.0;
          const score = rating * mergeBonus * permBonus * (TIER_MULTIPLIER[offer.tier] > 1 ? 1.05 : 1.0);
          if (score > bestScore) {
            bestScore = score;
            bestIdx = i;
          }
        }
        if (bestIdx >= 0) {
          const replaceUid = allCards.length >= MAX_DECK_SIZE ? weakest.uid : undefined;
          return dispatchAction(state, { type: "BUY_SHOP_CARD", offerIndex: bestIdx, replaceUid }, rng).ok;
        }
        return false;
      };

      let bought = tryBuyUpgrade();
      if (!bought && state.xu >= 70 && getRerollCostXu(state.rerollsThisShop) === 0) {
        dispatchAction(state, { type: "REROLL_SHOP" }, rng);
        bought = tryBuyUpgrade();
      }
      if (!bought && state.domain === "defense" && state.wall.hp < state.wall.maxHp * 0.6 && state.xu >= 15) {
        dispatchAction(state, { type: "REPAIR_WALL" }, rng);
      }
      const maxBotAllies = state.baseHp < 320 ? 1 : 0;
      if (!bought && state.xu >= 50 && state.allies.length < maxBotAllies) {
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
    vipsMerged,
    emergencyTriggered: state.emergencyUsed,
    badLuckLoss: state.phase !== "won" && state.badDrawWaves >= 4,
    cardPlays,
    totalPlays,
    unlocked: { ...state.quests.unlocked },
  };
}
