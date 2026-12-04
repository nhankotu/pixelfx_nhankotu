import test from "node:test";
import assert from "node:assert/strict";
import {
  CARD_CATALOG,
  LEVELS,
  MAX_ALLIES,
  MAX_ENERGY,
  MAX_HAND_SIZE,
  SHOP_ODDS,
  SeededRng,
  TREX_WINDUP_S,
  WALL_X,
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

test("2. AGENTS.md discipline: 25 single-purpose cards, domain isolation, currency xu", () => {
  assert.equal(Object.keys(CARD_CATALOG).length, 25);
  assert.deepEqual(validateCardCatalog(), []);

  // Starter decks for all 4 domains pass strict validation
  for (const domain of ["weapon", "spell", "soldier", "defense"] as const) {
    const starter = buildStarterDeck(domain);
    assert.equal(starter.length, 20);
    assert.deepEqual(validateDeck(starter.map((c) => c.defId), domain), []);
  }

  // Mixing cross-domain cards must fail
  const mixed = buildStarterDeck("weapon").map((c) => c.defId);
  mixed[0] = "m_fireball";
  const errs = validateDeck(mixed, "weapon");
  assert.ok(errs.length > 0);
  assert.throws(() => createMatch({ levelId: 1, domain: "weapon", deckDefIds: mixed }));
});

test("3. Deck, Hand (5 drawn / 7 max), Energy (+3 cap 10), Recharge & Elemental Combo +25%", () => {
  const state = createMatch({ levelId: 11, domain: "spell", seed: 42 });
  assert.equal(state.hand.length, 5);
  assert.equal(state.energy, 3);

  // Fill hand up to 7 and verify NEXT_WAVE does not overdraw past MAX_HAND_SIZE (7)
  state.hand.push(
    { uid: "extra1", defId: "m_fireball", tier: "common", rechargeLeft: 0 },
    { uid: "extra2", defId: "m_ice_lance", tier: "common", rechargeLeft: 0 },
  );
  assert.equal(state.hand.length, MAX_HAND_SIZE);

  // Energy cap at 10
  state.energy = 9;
  state.phase = "shop";
  dispatchAction(state, { type: "NEXT_WAVE" }, new SeededRng(42));
  assert.equal(state.energy, MAX_ENERGY);
  assert.equal(state.hand.length, MAX_HAND_SIZE);

  // Elemental combo: playing 2 fire spells in same domain grants +25% on second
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

test("4. Merge 2->1 progression (common->rare->epic->vip) & s_elite 5-merge quest", () => {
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

  // VIP + VIP cannot merge further
  state.hand.push({ uid: "v2", defId: "m_fireball", tier: "vip", rechargeLeft: 0 });
  const vips = state.hand.filter((c) => c.tier === "vip");
  assert.equal(canMerge(vips[0], vips[1]), false);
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

  // Hero 3-hit melee combo: 6 -> 6 -> 12 dmg + stun cancels T-Rex wind-up + +1 energy
  const beforeMeleeHp = trex.hp;
  const startEnergy = state.energy;
  assert.equal(performHeroMelee(state), true); // Hit 1: 6 dmg
  state.hero.meleeCooldown = 0;
  assert.equal(performHeroMelee(state), true); // Hit 2: 6 dmg
  state.hero.meleeCooldown = 0;
  assert.equal(performHeroMelee(state), true); // Hit 3: 12 dmg + stun + +1 energy
  assert.ok(Math.abs((beforeMeleeHp - trex.hp) - 24) < 0.001);
  assert.equal(trex.windupTimer, 0);
  assert.ok(trex.stunTimer > 0);
  assert.ok(state.hero.hitStopTimer > 0);
  assert.equal(state.energy, Math.min(MAX_ENERGY, startEnergy + 1));

  // Consume hit-stop freeze before resuming movement/combat
  stepCombat(state, 0.1, { moveDir: 0, onPlatform: false, triggerMelee: false, triggerShoot: false });
  assert.equal(state.hero.hitStopTimer, 0);

  // 3 full combos trigger wide sweep (15 dmg + 16 px knockback)
  state.hero.comboChainCount = 2;
  state.hero.comboStep = 2;
  state.hero.meleeCooldown = 0;
  const xBeforeSweep = trex.x;
  assert.equal(performHeroMelee(state), true);
  assert.ok(trex.x >= xBeforeSweep + 16);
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
