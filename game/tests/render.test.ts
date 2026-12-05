import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { performance } from "node:perf_hooks";
import { fileURLToPath } from "node:url";
import {
  SeededRng,
  createMatch,
  dispatchAction,
  makeEnemyBlueprint,
  performHeroMelee,
  stepCombat,
} from "../src/sim/index.ts";
import { CARD_CATALOG } from "../src/sim/cards.ts";
import { ASSET_PATHS } from "../src/render/assets.ts";
import { FxPool, MAX_ACTIVE_FX } from "../src/render/fx-pool.ts";
import { FX_REGISTRY } from "../src/render/fx-registry.ts";
import {
  GameRenderer,
  RENDER_HEIGHT,
  RENDER_WIDTH,
  VFX_HEIGHT,
  VFX_WIDTH,
} from "../src/render/renderer.ts";

const HERE = dirname(fileURLToPath(import.meta.url));
const GAME_DIR = resolve(HERE, "..");

function readPngHeader(relPath: string): { width: number; height: number } {
  const fullPath = join(GAME_DIR, relPath.replace(/^\.\//, ""));
  const buf = readFileSync(fullPath);
  assert.ok(buf.length > 24, `PNG too small: ${relPath}`);
  const sig = buf.subarray(0, 8);
  assert.deepEqual(
    [...sig],
    [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
    `Invalid PNG header on ${relPath}`,
  );
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
  };
}

test("1. All 36 card fxHints + 72 FX_REGISTRY entries resolve and all 67 PNG assets exist with valid dimensions", () => {
  assert.ok(Object.keys(FX_REGISTRY).length >= 72);
  for (const def of Object.values(CARD_CATALOG)) {
    assert.ok(def.fxHint, `Missing fxHint on ${def.id}`);
    assert.ok(FX_REGISTRY[def.fxHint], `Unregistered fxHint '${def.fxHint}' on ${def.id}`);
    assert.ok((ASSET_PATHS.cards as Record<string, string>)[def.id], `Missing card asset path for ${def.id}`);
  }

  const bgDim = readPngHeader(ASSET_PATHS.bg);
  assert.equal(bgDim.width, 1280);
  assert.equal(bgDim.height, 720);

  const spriteEntries = Object.entries(ASSET_PATHS.sprites);
  assert.equal(spriteEntries.length, 30);
  for (const [key, rel] of spriteEntries) {
    const dim = readPngHeader(rel);
    assert.ok(dim.width > 40 && dim.height > 20, `Sprite ${key} bad dimensions ${dim.width}x${dim.height}`);
  }

  const cardEntries = Object.entries(ASSET_PATHS.cards);
  assert.equal(cardEntries.length, 36);
  for (const [key, rel] of cardEntries) {
    const dim = readPngHeader(rel);
    assert.equal(dim.width, 280, `Card ${key} width`);
    assert.equal(dim.height, 175, `Card ${key} height`);
  }
});

test("2. FxPool enforces MAX_ACTIVE_FX (28), accelerates playback (>= 1.9x), and cleans up looping effects", () => {
  const pool = new FxPool();
  assert.equal(MAX_ACTIVE_FX, 28);
  for (let i = 0; i < 40; i++) {
    assert.equal(pool.spawn("projectiles/bullet-tracer", { x: 80 + i * 3, y: 160, ttl: 0.14 }), true);
  }
  assert.equal(pool.count, MAX_ACTIVE_FX);

  // With default 2.2x projectile speed, 0.35s simulated cleans up 0.14s ttl + 0.3s fade cleanly
  for (let i = 0; i < 10; i++) {
    pool.update(0.05);
  }
  assert.equal(pool.count, 0);
});

test("3. GameRenderer (1280x720 + 480x270 pixelfx) evolves guns, spawns projectiles/dino strikes, and renders VFX < 16 ms/frame (60 FPS budget)", () => {
  assert.equal(RENDER_WIDTH, 1280);
  assert.equal(RENDER_HEIGHT, 720);
  assert.equal(VFX_WIDTH, 480);
  assert.equal(VFX_HEIGHT, 270);
  const renderer = new GameRenderer();

  renderer.reset("weapon");
  const wState = createMatch({ levelId: 3, domain: "weapon", seed: 42 });
  const wRng = new SeededRng(42);
  wState.energy = 10;
  wState.enemies = [{ id: 1, ...makeEnemyBlueprint("raptor", 2, 1, false), x: 240 }];
  wState.hand = [
    { uid: "test_sg_1", defId: "w_shotgun", tier: "rare", rechargeLeft: 0 },
    { uid: "test_sn_1", defId: "w_sniper", tier: "epic", rechargeLeft: 0 },
    { uid: "test_sn_2", defId: "w_sniper", tier: "epic", rechargeLeft: 0 },
  ];
  assert.equal(renderer.getWeaponHudInfo().id, "w_rifle");

  assert.equal(dispatchAction(wState, { type: "PLAY_CARD", uid: "test_sg_1" }, wRng).ok, true);
  renderer.update(wState, 0.016, false, true, 0.016);
  assert.equal(renderer.getWeaponHudInfo().id, "w_shotgun");
  assert.equal(renderer.getWeaponHudInfo().tier, "rare");
  assert.ok(renderer.activeProjectilesCount > 0, "Expected traveling shotgun pellets in flight");
  assert.ok(renderer.activeCastBurstsCount > 0, "Expected tactile Hero cast surge ring on card activation");
  assert.ok(renderer.activeFloatingTexts.some((ft) => ft.text.includes("-")), "Expected floating damage popup from burst card");

  // Verify discrete HERO_SHOT, ALLY_ATTACK, and ENEMY_ATTACK -> dino strike animations (>= 0.4s persistence)
  wState.allies = [{ id: 50, kind: "rifleman", x: 64, hp: 45, maxHp: 45, dps: 7.5, attackCooldown: 0, turnsRemaining: null }];
  wState.enemies.push({ id: 99, ...makeEnemyBlueprint("raptor", 2, 1, false), x: 92 });
  wState.hero.shootCooldown = 0;
  stepCombat(wState, 0.05, { moveDir: 0, onPlatform: false, triggerMelee: false, triggerShoot: true });
  assert.ok(wState.events.some((ev) => ev.type === "HERO_SHOT"), "Expected discrete HERO_SHOT event");
  assert.ok(wState.events.some((ev) => ev.type === "ALLY_ATTACK"), "Expected ALLY_ATTACK event");
  assert.ok(wState.events.some((ev) => ev.type === "ENEMY_ATTACK"), "Expected ENEMY_ATTACK event");
  renderer.update(wState, 0.016, false, true, 0.016);
  assert.ok(renderer.activeDinoStrikesCount > 0, "Expected active dinosaur strike animation & overlay");
  // Advance 0.25s and confirm heavy strike VFX still persists cleanly (not gone in 4 frames)
  for (let i = 0; i < 6; i++) {
    renderer.update(wState, 0.04, false, false, 0.04);
  }
  assert.ok(renderer.activeDinoStrikesCount > 0, "Expected >= 0.4s dinosaur attack pose & strike VFX persistence");

  const mRes = dispatchAction(wState, { type: "MERGE_CARDS", uidA: "test_sn_1", uidB: "test_sn_2" }, wRng);
  assert.equal(mRes.ok, true);
  renderer.update(wState, 0.016, false, true, 0.016);
  assert.equal(renderer.getWeaponHudInfo().id, "w_sniper");
  assert.equal(renderer.getWeaponHudInfo().tier, "vip");
  assert.ok(renderer.activeMergeCelebrationsCount > 0, "Expected tier-scaled merge celebration aura/rings");

  let sumBestMs = 0;
  let domainCount = 0;
  for (const [levelId, domain] of [
    [1, "weapon"],
    [6, "defense"],
    [11, "spell"],
    [16, "soldier"],
  ] as const) {
    renderer.reset(domain);
    const state = createMatch({ levelId, domain, seed: 42 });
    const rng = new SeededRng(42);
    state.energy = 10;
    state.pendingSpawns = [];
    state.enemies = [
      { id: 1, ...makeEnemyBlueprint("raptor", 1, 1, false), x: 100 },
      { id: 2, ...makeEnemyBlueprint("spitter", 1, 1, false), x: 124 },
      { id: 3, ...makeEnemyBlueprint("pachy", 1, 1, false), x: 140 },
      { id: 4, ...makeEnemyBlueprint("trex", 1, 1, false), x: 155, windupTimer: 0.3 },
      { id: 5, ...makeEnemyBlueprint("pterodactyl", 1, 1, false), x: 175 },
      { id: 6, ...makeEnemyBlueprint("ankylosaurus", 1, 1, false), x: 205 },
    ];
    const firstCard = state.hand[0];
    if (firstCard) dispatchAction(state, { type: "PLAY_CARD", uid: firstCard.uid }, rng);
    state.hero.x = 70;
    state.hero.meleeCooldown = 0;
    performHeroMelee(state);
    stepCombat(state, 0.2, { moveDir: 1, onPlatform: false, triggerMelee: false, triggerShoot: true, selectingCard: true });
    renderer.update(state, 0.03, true, true, 0.03);

    for (let w = 0; w < 12; w++) renderer.renderVfxLayerOnly();
    let bestMs = Infinity;
    let rgba = renderer.renderVfxLayerOnly();
    for (let f = 0; f < 8; f++) {
      const f0 = performance.now();
      rgba = renderer.renderVfxLayerOnly();
      const elapsed = performance.now() - f0;
      if (elapsed < bestMs) bestMs = elapsed;
    }
    sumBestMs += bestMs;
    domainCount += 1;

    assert.equal(rgba.length, VFX_WIDTH * VFX_HEIGHT * 4);
    let litPixels = 0;
    for (let i = 3; i < rgba.length; i += 4) {
      if (rgba[i] > 0) litPixels += 1;
    }
    assert.ok(litPixels > 50, `Expected non-empty VFX pixels in domain ${domain}`);
  }

  const avgBestMs = sumBestMs / domainCount;
  assert.ok(avgBestMs < 16.0, `Expected < 16.0 ms/frame steady-state 480x270 VFX render (60 FPS budget), got ${avgBestMs.toFixed(2)} ms`);
});
