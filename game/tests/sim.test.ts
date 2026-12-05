import test from "node:test";
import assert from "node:assert/strict";
import {
  CARD_CATALOG,
  CARD_SELECT_TIME_SCALE,
  EMERGENCY_ENERGY_BONUS,
  EMERGENCY_HP_RATIO,
  LEVELS,
  MAX_ALLIES,
  MAX_DECK_SIZE,
  MAX_ENERGY,
  MAX_HAND_SIZE,
  MIN_DECK_SIZE,
  SHOP_ODDS,
  STARTER_DECK_SIZE,
  STAT_COMPOUND_MULT,
  SeededRng,
  TREX_WINDUP_S,
  WALL_X,
  buildPresetDeck,
  buildStarterDeck,
  canMerge,
  createMatch,
  dispatchAction,
  getCardDef,
  getLevel,
  hireAlly,
  makeEnemyBlueprint,
  openCardPack,
  performHeroMelee,
  previewWave,
  rerollShop,
  rollShopOffers,
  rollTierFromOdds,
  runHeadlessBotMatch,
  stepCombat,
  stepMatch,
  validateCardCatalog,
  validateDeck,
} from "../src/sim/index.ts";

test("1. Determinism: SeededRng and full bot match are 100% reproducible", () => {
  const rngA = new SeededRng(12345);
  const rngB = new SeededRng(12345);
  for (let i = 0; i < 50; i++) {
    assert.equal(rngA.next(), rngB.next());
  }

  const run1 = runHeadlessBotMatch({ levelId: 1, domain: "weapon", seed: 777 });
  const run2 = runHeadlessBotMatch({ levelId: 1, domain: "weapon", seed: 777 });
  assert.deepEqual(run1, run2);
});

test("2. AGENTS.md discipline: 36 single-purpose cards, domain isolation, currency xu", () => {
  assert.equal(Object.keys(CARD_CATALOG).length, 36);
  assert.deepEqual(validateCardCatalog(), []);

  // Starter decks for all 4 domains pass strict validation (12 cards within 8..25 range)
  for (const domain of ["weapon", "spell", "soldier", "defense"] as const) {
    const starter = buildStarterDeck(domain);
    assert.equal(starter.length, STARTER_DECK_SIZE);
    assert.ok(starter.length >= MIN_DECK_SIZE && starter.length <= MAX_DECK_SIZE);
    assert.deepEqual(validateDeck(starter.map((c) => c.defId), domain), []);
  }

  // Mixing cross-domain cards must fail
  const mixed = buildStarterDeck("weapon").map((c) => c.defId);
  mixed[0] = "m_fireball";
  const errs = validateDeck(mixed, "weapon");
  assert.ok(errs.length > 0);
  assert.throws(() => createMatch({ levelId: 1, domain: "weapon", deckDefIds: mixed }));
});

test("3. Deck, Hand (+5 drawn / 10 max), Active Draw, Consume Stat Cards & Elemental Combo +25%", () => {
  const state = createMatch({ levelId: 11, domain: "spell", seed: 42 });
  assert.equal(state.hand.length, 5);
  assert.equal(state.energy, 3);
  assert.equal(MAX_HAND_SIZE, 10);

  // Hold 4 cards, NEXT_WAVE draws +5 -> 9 cards (does not stop at 5); holding 7 -> caps at 10
  state.hand.splice(4);
  assert.equal(state.hand.length, 4);
  state.energy = 9;
  state.phase = "shop";
  dispatchAction(state, { type: "NEXT_WAVE" }, new SeededRng(42));
  assert.equal(state.energy, MAX_ENERGY);
  assert.equal(state.hand.length, 9);

  // Active draw (1 energy) draws 1 card up to 10
  const drawRes = dispatchAction(state, { type: "DRAW_CARD" }, new SeededRng(42));
  assert.equal(drawRes.ok, true);
  assert.equal(state.energy, 9);
  assert.equal(state.hand.length, MAX_HAND_SIZE);

  // Buying a shop card grows deck without replacing when < MAX_DECK_SIZE and goes straight to hand/top
  state.hand.pop();
  state.phase = "shop";
  state.xu = 200;
  rollShopOffers(state, new SeededRng(42));
  const handBeforeBuy = state.hand.length;
  const buyRes = dispatchAction(state, { type: "BUY_SHOP_CARD", offerIndex: 0 }, new SeededRng(42));
  assert.equal(buyRes.ok, true);
  assert.equal(state.hand.length, handBeforeBuy + 1);

  // Permanent stat consume card: merged rare grants 2.5x common compound bonus and is consumed (not discarded)
  state.phase = "wave";
  state.energy = 5;
  state.discardPile = [];
  state.hand = [
    { uid: "st1", defId: "m_mana_tome", tier: "common", rechargeLeft: 0 },
    { uid: "st2", defId: "m_mana_tome", tier: "common", rechargeLeft: 0 },
  ];
  assert.equal(dispatchAction(state, { type: "MERGE_CARDS", uidA: "st1", uidB: "st2" }, new SeededRng(1)).ok, true);
  assert.equal(state.hand.length, 1);
  assert.equal(state.hand[0].tier, "rare");
  assert.equal(dispatchAction(state, { type: "PLAY_CARD", uid: state.hand[0].uid }, new SeededRng(1)).ok, true);
  assert.equal(state.consumedCardsCount, 1);
  assert.equal(state.discardPile.length, 0);
  assert.ok(Math.abs(state.hero.permSpellBonus - 0.10 * STAT_COMPOUND_MULT.rare) < 0.001);

  // Elemental combo: playing 2 fire spells in same domain grants +25% on second
  state.energy = 10;
  state.hand = [
    { uid: "f1", defId: "m_fireball", tier: "common", rechargeLeft: 0 },
    { uid: "f2", defId: "m_fireball", tier: "common", rechargeLeft: 0 },
    { uid: "nova", defId: "m_frost_nova", tier: "epic", rechargeLeft: 0 },
  ];
  const r1 = dispatchAction(state, { type: "PLAY_CARD", uid: "f1" }, new SeededRng(1));
  assert.equal(r1.ok, true);
  const dpsAfterFirst = state.activeCardDps;

  const r2 = dispatchAction(state, { type: "PLAY_CARD", uid: "f2" }, new SeededRng(1));
  assert.equal(r2.ok, true);
  const secondDelta = state.activeCardDps - dpsAfterFirst;
  assert.ok(Math.abs(secondDelta - dpsAfterFirst * 1.25) < 0.01);

  // Recharge enforcement on Frost Nova (recharge = 1)
  const r3 = dispatchAction(state, { type: "PLAY_CARD", uid: "nova" }, new SeededRng(1));
  assert.equal(r3.ok, true);
  const recharged = state.discardPile.find((c) => c.uid === "nova");
  assert.equal(recharged?.rechargeLeft, getCardDef("m_frost_nova").recharge);
});

test("4. Merge 2->1 progression (common->rare->epic->vip->awakened) & s_elite 5-merge quest", () => {
  const state = createMatch({ levelId: 18, domain: "spell", seed: 10 });
  state.hand = [
    { uid: "a1", defId: "m_fireball", tier: "common", rechargeLeft: 0 },
    { uid: "a2", defId: "m_fireball", tier: "common", rechargeLeft: 0 },
    { uid: "b1", defId: "m_fireball", tier: "rare", rechargeLeft: 0 },
    { uid: "c1", defId: "m_ice_lance", tier: "common", rechargeLeft: 0 },
  ];

  // Different name or tier cannot merge
  assert.equal(canMerge(state.hand[0], state.hand[2]), false);
  assert.equal(canMerge(state.hand[0], state.hand[3]), false);
  assert.equal(canMerge(state.hand[0], state.hand[1]), true);

  // Merge common -> rare -> epic -> vip + trigger 5-merge quest
  for (let i = 0; i < 4; i++) {
    state.hand.push(
      { uid: `x${i}a`, defId: "m_fireball", tier: "common", rechargeLeft: 0 },
      { uid: `x${i}b`, defId: "m_fireball", tier: "common", rechargeLeft: 0 },
    );
    const res = dispatchAction(state, { type: "MERGE_CARDS", uidA: `x${i}a`, uidB: `x${i}b` }, new SeededRng(1));
    assert.equal(res.ok, true);
  }
  assert.equal(state.quests.unlocked.s_elite, false);

  // 5th merge: epic + epic -> vip (and unlocks s_elite)
  state.hand.push(
    { uid: "e1", defId: "m_fireball", tier: "epic", rechargeLeft: 0 },
    { uid: "e2", defId: "m_fireball", tier: "epic", rechargeLeft: 0 },
  );
  const m5 = dispatchAction(state, { type: "MERGE_CARDS", uidA: "e1", uidB: "e2" }, new SeededRng(1));
  assert.equal(m5.ok, true);
  assert.equal(state.hand.some((c) => c.tier === "vip"), true);
  assert.equal(state.quests.unlocked.s_elite, true);

  // 5th tier: VIP + VIP -> awakened, and awakened + awakened cannot merge further
  state.hand.push({ uid: "v2", defId: "m_fireball", tier: "vip", rechargeLeft: 0 });
  const vips = state.hand.filter((c) => c.tier === "vip");
  assert.equal(canMerge(vips[0], vips[1]), true);
  const m6 = dispatchAction(state, { type: "MERGE_CARDS", uidA: vips[0].uid, uidB: vips[1].uid }, new SeededRng(1));
  assert.equal(m6.ok, true);
  const awakenedCards = state.hand.filter((c) => c.tier === "awakened");
  assert.equal(awakenedCards.length, 1);

  state.hand.push({ uid: "aw2", defId: "m_fireball", tier: "awakened", rechargeLeft: 0 });
  const awakenedPair = state.hand.filter((c) => c.tier === "awakened");
  assert.equal(canMerge(awakenedPair[0], awakenedPair[1]), false);

  // Playing an Awakened card enforces recharge >= 3 turns
  state.phase = "wave";
  state.energy = 5;
  const awPlay = dispatchAction(state, { type: "PLAY_CARD", uid: awakenedPair[0].uid }, new SeededRng(1));
  assert.equal(awPlay.ok, true);
  const playedAw = state.discardPile.find((c) => c.uid === awakenedPair[0].uid);
  assert.ok(playedAw && playedAw.rechargeLeft >= 3);
});

test("5. Shop odds (~61/29/10/0% VIP), reroll xu escalation, 10-pack pity & 6-ally cap", () => {
  const rng = new SeededRng(42);
  const counts = { common: 0, rare: 0, epic: 0, vip: 0 };
  for (let i = 0; i < 10000; i++) {
    counts[rollTierFromOdds(rng, SHOP_ODDS)] += 1;
  }
  assert.equal(counts.vip, 0);
  assert.ok(counts.common > 5900 && counts.common < 6300);
  assert.ok(counts.rare > 2700 && counts.rare < 3100);
  assert.ok(counts.epic > 850 && counts.epic < 1150);

  const state = createMatch({ levelId: 2, domain: "weapon", seed: 5 });
  state.phase = "shop";
  state.xu = 200;
  rollShopOffers(state, rng);
  for (const offer of state.shopOffers) {
    assert.notEqual(offer.tier, "vip");
    assert.equal(getCardDef(offer.defId).domain, "weapon");
  }

  // Reroll costs: 0 -> 10 -> 20 xu
  const r0 = rerollShop(state, rng);
  assert.equal(r0.costXu, 0);
  assert.equal(state.xu, 200);
  const r1 = rerollShop(state, rng);
  assert.equal(r1.costXu, 10);
  assert.equal(state.xu, 190);
  const r2 = rerollShop(state, rng);
  assert.equal(r2.costXu, 20);
  assert.equal(state.xu, 170);

  // 10-pack pity guarantees an epic on the 10th pack
  state.xu = 1000;
  state.packsOpenedWithoutEpic = 9;
  const pack = openCardPack(state, rng);
  assert.equal(pack.ok, true);
  assert.equal(pack.cards?.some((c) => c.tier === "epic"), true);

  // 6-ally limit enforcement
  state.xu = 1000;
  for (let i = 0; i < MAX_ALLIES; i++) {
    assert.equal(hireAlly(state, "rifleman").ok, true);
  }
  assert.equal(state.allies.length, MAX_ALLIES);
  assert.equal(hireAlly(state, "rifleman").ok, false);
});

test("6. Combat mechanics: 4 enemy species, T-Rex 0.5s wind-up, flying Pterodactyl, Ankylosaurus 50% armor, 3-hit melee combo", () => {
  const state = createMatch({ levelId: 1, domain: "weapon", seed: 9 });
  state.pendingSpawns = [];
  state.enemies = [];
  state.activeCardDps = 0;
  state.wall.hp = 100;
  state.baseHp = 600;
  state.hero.x = 76;

  // T-Rex wind-up 0.5s before biting wall
  const trex = { id: 101, ...makeEnemyBlueprint("trex", 1, 1, false), x: WALL_X };
  state.enemies.push(trex);
  stepCombat(state, 0.4, { moveDir: 0, onPlatform: false, triggerMelee: false, triggerShoot: false });
  assert.equal(state.wall.hp, 100); // Still winding up (< 0.5s)
  assert.ok(trex.windupTimer > 0 && trex.windupTimer <= TREX_WINDUP_S);

  // Hero 3-hit melee combo: 12 -> 12 -> 24 dmg + stun cancels T-Rex wind-up + +1 energy
  const beforeMeleeHp = trex.hp;
  const startEnergy = state.energy;
  assert.equal(performHeroMelee(state), true); // Hit 1: 12 dmg
  state.hero.meleeCooldown = 0;
  assert.equal(performHeroMelee(state), true); // Hit 2: 12 dmg
  state.hero.meleeCooldown = 0;
  assert.equal(performHeroMelee(state), true); // Hit 3: 24 dmg + stun + +1 energy
  assert.ok(Math.abs((beforeMeleeHp - trex.hp) - 48) < 0.001);
  assert.equal(trex.windupTimer, 0);
  assert.ok(trex.stunTimer > 0);
  assert.ok(state.hero.hitStopTimer > 0);
  assert.equal(state.energy, Math.min(MAX_ENERGY, startEnergy + 1));

  // Consume hit-stop freeze before resuming movement/combat
  stepCombat(state, 0.1, { moveDir: 0, onPlatform: false, triggerMelee: false, triggerShoot: false });
  assert.equal(state.hero.hitStopTimer, 0);

  // 3 full combos trigger wide sweep (30 dmg + 20 px knockback)
  trex.hp = 150;
  state.hero.comboChainCount = 2;
  state.hero.comboStep = 2;
  state.hero.meleeCooldown = 0;
  const xBeforeSweep = trex.x;
  assert.equal(performHeroMelee(state), true);
  assert.ok(trex.x >= xBeforeSweep + 20);
  assert.equal(state.events.some((ev) => ev.type === "MELEE_SWEEP"), true);
  state.hero.hitStopTimer = 0;

  // Pterodactyl flies over wall (targets base directly at x <= 48)
  state.enemies = [{ id: 102, ...makeEnemyBlueprint("pterodactyl", 1, 1, false), x: 52 }];
  stepCombat(state, 0.5, { moveDir: 0, onPlatform: false, triggerMelee: false, triggerShoot: false });
  assert.equal(state.wall.hp, 100); // Wall untouched
  assert.ok(state.baseHp < 600);    // Base bitten by flying enemy

  // Ankylosaurus reduces non-piercing physical DPS by 50%, but takes full piercing damage
  const anky = { id: 103, ...makeEnemyBlueprint("ankylosaurus", 1, 1, false), x: 180 };
  state.enemies = [anky];
  state.activeCardDps = 20;
  state.activePierceRatio = 0; // pure normal physical
  stepCombat(state, 1.0, { moveDir: 0, onPlatform: false, triggerMelee: false, triggerShoot: false });
  // (20 + 1.5 hero baseline) * 0.5 armor = 10.75 dmg
  assert.ok(Math.abs((40 - anky.hp) - 10.75) < 0.05);
});

test("7. Campaign: all 20 levels valid, wave preview available, unlock quests trigger cleanly", () => {
  assert.equal(LEVELS.length, 20);
  for (let id = 1; id <= 20; id++) {
    const lvl = getLevel(id);
    assert.equal(lvl.id, id);
    assert.equal(lvl.waves.length, lvl.totalWaves);
  }
  const p20 = previewWave(20, 10);
  assert.ok(p20 && p20.hasBoss);
  assert.ok((p20.counts.trex + p20.counts.raptor + p20.counts.pterodactyl + p20.counts.ankylosaurus) > 0);

  // Level 10 win triggers m_dragon_fire quest unlock via stepMatch
  const m10 = createMatch({ levelId: 10, domain: "defense", seed: 11 });
  m10.wave = 10;
  m10.pendingSpawns = [];
  m10.enemies = [];
  const rng = new SeededRng(11);
  stepMatch(m10, 0.01, { moveDir: 0, onPlatform: false, triggerMelee: false, triggerShoot: false }, rng);
  assert.equal(m10.phase, "won");
  assert.equal(m10.quests.unlocked.m_dragon_fire, true);
});

test("8. Integration smoke: headless bot completes matches cleanly across all 4 chapters", () => {
  const configs: Array<{ levelId: number; domain: "weapon" | "defense" | "spell" | "soldier" }> = [
    { levelId: 1, domain: "weapon" },
    { levelId: 5, domain: "weapon" },
    { levelId: 10, domain: "defense" },
    { levelId: 15, domain: "spell" },
    { levelId: 20, domain: "soldier" },
  ];
  for (const cfg of configs) {
    const res = runHeadlessBotMatch({ levelId: cfg.levelId, domain: cfg.domain, seed: 42 });
    assert.ok(res.waveReached >= 1);
    assert.ok(Number.isFinite(res.elapsedTime) && res.elapsedTime > 0);
    assert.ok(Number.isFinite(res.baseHp) && res.baseHp >= 0);
  }
});

test("9. Locked #3 & #7: card-select bullet time (0.25x) and once-per-match emergency rescue (<30% HP)", () => {
  const slowState = createMatch({ levelId: 1, domain: "weapon", seed: 15 });
  slowState.pendingSpawns = [];
  slowState.enemies = [];
  slowState.activeCardDps = 0;
  stepCombat(slowState, 1.0, {
    moveDir: 0,
    onPlatform: false,
    triggerMelee: false,
    triggerShoot: false,
    selectingCard: true,
  });
  assert.ok(Math.abs(slowState.waveTime - CARD_SELECT_TIME_SCALE) < 0.001);

  const emState = createMatch({ levelId: 1, domain: "weapon", seed: 16 });
  emState.pendingSpawns = [];
  emState.wall.hp = 0;
  emState.allies = [];
  emState.activeCardDps = 0;
  emState.energy = 2;
  emState.baseHp = emState.maxBaseHp * EMERGENCY_HP_RATIO + 2; // 182 HP
  const raptor = { id: 201, ...makeEnemyBlueprint("raptor", 1, 1, false), x: 48, biteDamage: 10 };
  emState.enemies = [raptor];

  // Takes 10 dmg -> drops to 172 (< 180 = 30%), triggers emergency once
  stepCombat(emState, 1.0, { moveDir: 0, onPlatform: false, triggerMelee: false, triggerShoot: false });
  assert.equal(emState.emergencyUsed, true);
  assert.equal(emState.energy, 2 + EMERGENCY_ENERGY_BONUS);
  assert.ok(raptor.x > 48);
  assert.ok(raptor.stunTimer > 0);
  assert.equal(emState.events.filter((e) => e.type === "EMERGENCY_TRIGGERED").length, 1);

  // Move raptor back to base and take more damage -> emergency must NOT trigger a second time
  raptor.x = 48;
  raptor.stunTimer = 0;
  stepCombat(emState, 1.0, { moveDir: 0, onPlatform: false, triggerMelee: false, triggerShoot: false });
  assert.equal(emState.events.filter((e) => e.type === "EMERGENCY_TRIGGERED").length, 1);
});

test("10. Allies take frontline damage and die at 0 HP; buildPresetDeck valid across all 4 domains x 3 presets", () => {
  const state = createMatch({ levelId: 16, domain: "soldier", seed: 21 });
  state.pendingSpawns = [];
  state.wall.hp = 0;
  state.activeCardDps = 0;
  state.allies = [{ id: 301, kind: "shield", x: 84, hp: 10, maxHp: 150, dps: 0, attackCooldown: 0, turnsRemaining: null }];
  state.enemies = [{ id: 302, ...makeEnemyBlueprint("raptor", 1, 1, false), x: 84, biteDamage: 20 }];

  stepCombat(state, 1.0, { moveDir: 0, onPlatform: false, triggerMelee: false, triggerShoot: false });
  assert.equal(state.allies.length, 0);
  assert.equal(state.baseHp, 600);

  for (const domain of ["weapon", "spell", "soldier", "defense"] as const) {
    for (const preset of ["weak", "mid", "vip"] as const) {
      const deck = buildPresetDeck(domain, preset);
      const expectedLen = preset === "weak" ? 18 : preset === "vip" ? 14 : STARTER_DECK_SIZE;
      assert.equal(deck.length, expectedLen);
      assert.deepEqual(validateDeck(deck.map((c) => c.defId), domain), []);
    }
  }
});

test("11. Pre-match prep merge/buy and mid-wave shop buy (no mid-wave reroll)", () => {
  const prep = createMatch({ levelId: 1, domain: "weapon", seed: 77, startInPrep: true });
  assert.equal(prep.phase, "prep");
  assert.equal(prep.wave, 1);
  assert.equal(prep.hand.length, 5);
  assert.equal(prep.energy, 3);
  assert.equal(prep.shopOffers.length, 3);

  // Enemies must not advance or spawn while in prep
  stepMatch(prep, 1.0, { moveDir: 0, onPlatform: false, triggerMelee: false, triggerShoot: false }, new SeededRng(77));
  assert.equal(prep.enemies.length, 0);

  // Merging pairs in hand works before Wave 1 begins
  prep.hand.push(
    { uid: "pm1", defId: "w_rifle", tier: "common", rechargeLeft: 0 },
    { uid: "pm2", defId: "w_rifle", tier: "common", rechargeLeft: 0 },
  );
  const mergePrep = dispatchAction(prep, { type: "MERGE_CARDS", uidA: "pm1", uidB: "pm2" }, new SeededRng(77));
  assert.equal(mergePrep.ok, true);
  assert.equal(prep.hand.some((c) => c.tier === "rare"), true);

  // Start Wave 1 via NEXT_WAVE
  assert.equal(dispatchAction(prep, { type: "NEXT_WAVE" }, new SeededRng(77)).ok, true);
  assert.equal(prep.phase, "wave");

  // During combat wave: buying unsold shop offer succeeds when xu suffices, but REROLL_SHOP is rejected
  const unsoldIdx = prep.shopOffers.findIndex((o) => !o.sold);
  assert.ok(unsoldIdx >= 0);
  prep.xu = 200;
  const waveReroll = dispatchAction(prep, { type: "REROLL_SHOP" }, new SeededRng(77));
  assert.equal(waveReroll.ok, false);

  const deckBeforeBuy = prep.drawPile.length + prep.discardPile.length + prep.hand.length;
  const waveBuy = dispatchAction(prep, { type: "BUY_SHOP_CARD", offerIndex: unsoldIdx }, new SeededRng(77));
  assert.equal(waveBuy.ok, true);
  const deckAfterBuy = prep.drawPile.length + prep.discardPile.length + prep.hand.length;
  assert.equal(deckAfterBuy, deckBeforeBuy + 1);
});

test("12. Counterplay matrix (spitter evasion + pachy armor break), 4 Heroes (Lv.1..20), & active Hero Skill", () => {
  const s = createMatch({ levelId: 4, domain: "weapon", heroId: "brawler", heroLevel: 5, seed: 88 });
  assert.equal(s.hero.heroId, "brawler");
  assert.equal(s.hero.heroLevel, 5);
  assert.ok(s.maxBaseHp > 600);
  assert.ok(s.hero.meleeDmgMult > 1.8);

  s.pendingSpawns = [];
  const pachy = { id: 901, ...makeEnemyBlueprint("pachy", 4, 1, false), x: 120 };
  const spitter = { id: 902, ...makeEnemyBlueprint("spitter", 4, 1, false), x: 140 };
  s.enemies = [pachy, spitter];
  s.energy = 8;
  s.hand = [
    { uid: "mk1", defId: "w_marksman", tier: "common", rechargeLeft: 0 },
  ];

  // Precision shot deals bonus +45% vs agile spitter & emits COUNTER_HIT
  const beforeSpitterHp = spitter.hp;
  const pRes = dispatchAction(s, { type: "PLAY_CARD", uid: "mk1" }, new SeededRng(88));
  assert.equal(pRes.ok, true);
  assert.ok(spitter.hp < beforeSpitterHp - 20);
  assert.ok(s.events.some((ev) => ev.type === "COUNTER_HIT"));

  // Brawler Hero Skill breaks armor on pachy (armorBrokenTimer > 0) and grants +1 energy
  const energyBefore = s.energy;
  const skillRes = dispatchAction(s, { type: "USE_HERO_SKILL" }, new SeededRng(88));
  assert.equal(skillRes.ok, true);
  assert.ok(pachy.armorBrokenTimer > 0);
  assert.equal(s.energy, Math.min(MAX_ENERGY, energyBefore + 1));
  assert.ok(s.hero.skillCooldown > 0);
  assert.equal(dispatchAction(s, { type: "USE_HERO_SKILL" }, new SeededRng(88)).ok, false);
});
