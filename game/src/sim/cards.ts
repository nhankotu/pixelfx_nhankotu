import type { CardDef, CardInstance, DeckPreset, Domain, Rarity } from "./types.ts";

export const TIER_ORDER: readonly Rarity[] = ["common", "rare", "epic", "vip", "awakened"];

export const NEXT_TIER: Readonly<Partial<Record<Rarity, Rarity>>> = {
  common: "rare",
  rare: "epic",
  epic: "vip",
  vip: "awakened",
};

export const TIER_MULTIPLIER: Readonly<Record<Rarity, number>> = {
  common: 1.0,
  rare: 1.6,
  epic: 2.5,
  vip: 3.5,
  awakened: 5.2,
};

export const STARTER_DECK_SIZE = 12;
export const MIN_DECK_SIZE = 8;
export const MAX_DECK_SIZE = 25;

export const STAT_COMPOUND_MULT: Readonly<Record<Rarity, number>> = {
  common: 1.0,
  rare: 2.5,
  epic: 6.0,
  vip: 14.0,
  awakened: 30.0,
};

export const TIER_COSTS_XU: Readonly<Record<Rarity, number>> = {
  common: 30,
  rare: 70,
  epic: 150,
  vip: 400, // Never sold in shop; retained only as reference value
  awakened: 900,
};

export const TIER_SELL_REFUND_XU: Readonly<Record<Rarity, number>> = {
  common: 10,
  rare: 25,
  epic: 60,
  vip: 150,
  awakened: 320,
};

/**
 * Complete 36-card catalog (9 cards/domain x 4 isolated domains) aligned with
 * tai-lieu-github/13-nghien-cuu-da-dang-hoa-gameplay.md and AGENTS.md rule 3.
 */
export const CARD_CATALOG: Readonly<Record<string, CardDef>> = {
  // --- Domain 1: Weapon (9 cards) ---
  w_rifle: {
    id: "w_rifle", name: "Súng trường", domain: "weapon", role: "ranged_shot",
    element: "physical", baseTier: "common", damage: 8.8, speed: 1.0,
    energyCost: 1, recharge: 0, pierceArmor: false,
    unlockSource: "starter", fxHint: "projectiles/bullet-tracer",
  },
  w_smg: {
    id: "w_smg", name: "Tiểu liên", domain: "weapon", role: "rapid_shot",
    element: "physical", baseTier: "common", damage: 7.2, speed: 1.3,
    energyCost: 1, recharge: 0, pierceArmor: false,
    unlockSource: "starter", fxHint: "projectiles/muzzle-smg",
  },
  w_marksman: {
    id: "w_marksman", name: "Súng ngắm chuẩn", domain: "weapon", role: "precision_shot",
    element: "physical", baseTier: "common", damage: 8.6, speed: 1.1,
    energyCost: 1, recharge: 0, pierceArmor: false, precision: true,
    unlockSource: "shop_unlock", unlockCostGold: 70, fxHint: "projectiles/bullet-tracer",
  },
  w_power_core: {
    id: "w_power_core", name: "Lõi Hỏa Lực", domain: "weapon", role: "perm_weapon_dmg",
    element: "physical", baseTier: "common", damage: 7.5, speed: 1.0,
    energyCost: 1, recharge: 0, pierceArmor: false, consumeOnPlay: true,
    unlockSource: "starter", fxHint: "ui/level-up",
  },
  w_shotgun: {
    id: "w_shotgun", name: "Shotgun", domain: "weapon", role: "spread_shot",
    element: "physical", baseTier: "rare", damage: 27.5, speed: 1.1,
    energyCost: 2, recharge: 0, pierceArmor: false,
    unlockSource: "starter", fxHint: "projectiles/muzzle-shotgun",
  },
  w_heavy_cleave: {
    id: "w_heavy_cleave", name: "Quét kiếm nặng", domain: "weapon", role: "melee_cleave",
    element: "physical", baseTier: "rare", damage: 28.0, speed: 1.1,
    energyCost: 2, recharge: 0, pierceArmor: true, armorBreak: true,
    unlockSource: "shop_unlock", unlockCostGold: 100, fxHint: "melee/heavy-cleave",
  },
  w_fire_shotgun: {
    id: "w_fire_shotgun", name: "Shotgun Lửa", domain: "weapon", role: "spread_fire",
    element: "fire", baseTier: "rare", damage: 28.0, speed: 1.1,
    energyCost: 2, recharge: 0, pierceArmor: true, armorBreak: true,
    unlockSource: "stage_clear", unlockStage: 3, unlockQuest: "w_fire_shotgun", fxHint: "status/burning",
  },
  w_sniper: {
    id: "w_sniper", name: "Súng tỉa Xuyên", domain: "weapon", role: "pierce_shot",
    element: "physical", baseTier: "epic", damage: 35.0, speed: 1.2,
    energyCost: 3, recharge: 0, pierceArmor: true, precision: true, armorBreak: true,
    unlockSource: "stage_clear", unlockStage: 5, unlockQuest: "w_sniper", fxHint: "projectiles/laser-bolt",
  },
  w_railgun: {
    id: "w_railgun", name: "Pháo Điện Từ", domain: "weapon", role: "railgun_beam",
    element: "physical", baseTier: "vip", damage: 92.0, speed: 1.4,
    energyCost: 3, recharge: 3, pierceArmor: true, precision: true, armorBreak: true,
    unlockSource: "hero_level", unlockHeroLevel: 5, unlockStars: 10, fxHint: "arcane/arcane-beam",
  },

  // --- Domain 2: Spell (9 cards) ---
  m_fireball: {
    id: "m_fireball", name: "Cầu lửa", domain: "spell", role: "aoe_fire",
    element: "fire", baseTier: "common", damage: 5.8, speed: 1.0,
    energyCost: 1, recharge: 0, pierceArmor: true,
    unlockSource: "starter", fxHint: "moves/fireball-throw",
  },
  m_ice_lance: {
    id: "m_ice_lance", name: "Mũi băng", domain: "spell", role: "pierce_ice",
    element: "ice", baseTier: "common", damage: 5.5, speed: 1.0,
    energyCost: 1, recharge: 0, pierceArmor: true, precision: true,
    unlockSource: "starter", fxHint: "ice/ice-lance",
  },
  m_arcane_bolt: {
    id: "m_arcane_bolt", name: "Tia Truy Kích", domain: "spell", role: "arcane_homing",
    element: "lightning", baseTier: "common", damage: 6.1, speed: 1.15,
    energyCost: 1, recharge: 0, pierceArmor: true, precision: true,
    unlockSource: "shop_unlock", unlockCostGold: 80, fxHint: "arcane/spell-charge",
  },
  m_mana_tome: {
    id: "m_mana_tome", name: "Cổ Thư Ma Lực", domain: "spell", role: "perm_spell_power",
    element: "support", baseTier: "common", damage: 6.0, speed: 1.0,
    energyCost: 1, recharge: 0, pierceArmor: false, consumeOnPlay: true,
    unlockSource: "starter", fxHint: "arcane/mana-burst",
  },
  m_lightning_call: {
    id: "m_lightning_call", name: "Sét gọi", domain: "spell", role: "target_lightning",
    element: "lightning", baseTier: "rare", damage: 15.5, speed: 1.1,
    energyCost: 2, recharge: 0, pierceArmor: true, armorBreak: true,
    unlockSource: "starter", fxHint: "moves/lightning-call",
  },
  m_blessing: {
    id: "m_blessing", name: "Cộng hưởng phép", domain: "spell", role: "spell_buff",
    element: "fire", baseTier: "rare", damage: 15.8, speed: 1.1,
    energyCost: 2, recharge: 0, pierceArmor: true,
    unlockSource: "shop_unlock", unlockCostGold: 110, fxHint: "holy/blessing",
  },
  m_frost_nova: {
    id: "m_frost_nova", name: "Nova băng", domain: "spell", role: "freeze_nova",
    element: "ice", baseTier: "epic", damage: 27.5, speed: 1.2,
    energyCost: 3, recharge: 1, pierceArmor: true, precision: true,
    unlockSource: "stage_clear", unlockStage: 13, unlockQuest: "m_frost_nova", fxHint: "ice/frost-nova",
  },
  m_chain_lightning: {
    id: "m_chain_lightning", name: "Sét chuỗi", domain: "spell", role: "chain_lightning",
    element: "lightning", baseTier: "epic", damage: 29.0, speed: 1.2,
    energyCost: 3, recharge: 1, pierceArmor: true, armorBreak: true,
    unlockSource: "hero_level", unlockHeroLevel: 3, unlockStars: 6, fxHint: "lightning/chain-lightning",
  },
  m_dragon_fire: {
    id: "m_dragon_fire", name: "Rồng lửa", domain: "spell", role: "vip_dragon",
    element: "fire", baseTier: "vip", damage: 96.0, speed: 1.5,
    energyCost: 3, recharge: 3, pierceArmor: true, armorBreak: true,
    unlockSource: "hero_level", unlockHeroLevel: 6, unlockStars: 12, unlockQuest: "m_dragon_fire", fxHint: "fire/flame-pillar",
  },

  // --- Domain 3: Soldier (9 cards) ---
  s_rifleman: {
    id: "s_rifleman", name: "Gọi Lính bắn", domain: "soldier", role: "summon_ranged",
    element: "physical", baseTier: "common", damage: 6.0, speed: 1.0,
    energyCost: 1, recharge: 0, pierceArmor: false, summonCount: 1,
    unlockSource: "starter", fxHint: "spawn/summon-rise",
  },
  s_engineer: {
    id: "s_engineer", name: "Gọi Kỹ sư", domain: "soldier", role: "summon_repair",
    element: "support", baseTier: "common", damage: 5.8, speed: 1.0,
    energyCost: 1, recharge: 0, pierceArmor: false, summonCount: 1,
    unlockSource: "starter", fxHint: "holy/heal",
  },
  s_drill_manual: {
    id: "s_drill_manual", name: "Huấn Lệnh Tinh Nhuệ", domain: "soldier", role: "perm_ally_boost",
    element: "support", baseTier: "common", damage: 6.2, speed: 1.0,
    energyCost: 1, recharge: 0, pierceArmor: false, consumeOnPlay: true,
    unlockSource: "starter", fxHint: "holy/holy-pillar",
  },
  s_shield: {
    id: "s_shield", name: "Gọi Lính khiên", domain: "soldier", role: "summon_tank",
    element: "physical", baseTier: "rare", damage: 15.8, speed: 1.05,
    energyCost: 2, recharge: 0, pierceArmor: false, summonCount: 1,
    unlockSource: "starter", fxHint: "impacts/shield-block",
  },
  s_sniper_unit: {
    id: "s_sniper_unit", name: "Lính Bắn Tỉa", domain: "soldier", role: "summon_sniper",
    element: "physical", baseTier: "rare", damage: 16.5, speed: 1.1,
    energyCost: 2, recharge: 0, pierceArmor: true, precision: true, summonCount: 1,
    unlockSource: "shop_unlock", unlockCostGold: 110, fxHint: "spawn/summon-rise",
  },
  s_rally: {
    id: "s_rally", name: "Còi tập hợp", domain: "soldier", role: "command_buff",
    element: "support", baseTier: "rare", damage: 16.2, speed: 1.05,
    energyCost: 2, recharge: 0, pierceArmor: false,
    unlockSource: "shop_unlock", unlockCostGold: 95, fxHint: "status/haste",
  },
  s_reinforce: {
    id: "s_reinforce", name: "Tiếp viện khẩn", domain: "soldier", role: "summon_pair",
    element: "physical", baseTier: "epic", damage: 26.5, speed: 1.2,
    energyCost: 3, recharge: 1, pierceArmor: false, summonCount: 2,
    unlockSource: "hero_level", unlockHeroLevel: 3, unlockStars: 8, fxHint: "spawn/poof",
  },
  s_elite: {
    id: "s_elite", name: "Gọi Lính Elite", domain: "soldier", role: "summon_elite",
    element: "physical", baseTier: "epic", damage: 30.5, speed: 1.2,
    energyCost: 3, recharge: 2, pierceArmor: true, armorBreak: true, summonCount: 1,
    unlockSource: "stage_clear", unlockStage: 17, unlockQuest: "s_elite", fxHint: "status/rage",
  },
  s_mech_guard: {
    id: "s_mech_guard", name: "Vệ Binh Cơ Giới", domain: "soldier", role: "summon_mech",
    element: "physical", baseTier: "vip", damage: 96.0, speed: 1.4,
    energyCost: 3, recharge: 3, pierceArmor: true, armorBreak: true, summonCount: 1,
    unlockSource: "hero_level", unlockHeroLevel: 7, unlockStars: 15, fxHint: "scifi/warp-in",
  },

  // --- Domain 4: Defense (9 cards) ---
  d_wall: {
    id: "d_wall", name: "Dựng tường thép", domain: "defense", role: "build_wall",
    element: "support", baseTier: "common", damage: 12.8, speed: 1.0,
    energyCost: 1, recharge: 0, pierceArmor: false,
    unlockSource: "starter", fxHint: "impacts/shield-block",
  },
  d_thorns: {
    id: "d_thorns", name: "Bẫy gai", domain: "defense", role: "trap_thorns",
    element: "physical", baseTier: "common", damage: 13.0, speed: 1.0,
    energyCost: 1, recharge: 0, pierceArmor: false,
    unlockSource: "starter", fxHint: "nature/thorns",
  },
  d_spike_ballista: {
    id: "d_spike_ballista", name: "Nỏ Tường Thép", domain: "defense", role: "wall_ballista",
    element: "physical", baseTier: "common", damage: 17.5, speed: 1.2,
    energyCost: 1, recharge: 0, pierceArmor: true, precision: true, armorBreak: true,
    unlockSource: "shop_unlock", unlockCostGold: 75, fxHint: "impacts/crit-hit",
  },
  d_titan_plating: {
    id: "d_titan_plating", name: "Giáp Cốt Thép", domain: "defense", role: "perm_defense_hp",
    element: "support", baseTier: "common", damage: 14.2, speed: 1.05,
    energyCost: 1, recharge: 0, pierceArmor: false, consumeOnPlay: true,
    unlockSource: "starter", fxHint: "scifi/force-field",
  },
  d_mud: {
    id: "d_mud", name: "Bẫy bùn chậm", domain: "defense", role: "trap_slow",
    element: "support", baseTier: "rare", damage: 32.0, speed: 1.1,
    energyCost: 2, recharge: 0, pierceArmor: false,
    unlockSource: "starter", fxHint: "nature/toxic-puddle",
  },
  d_fortify: {
    id: "d_fortify", name: "Gia cố căn cứ", domain: "defense", role: "base_shield",
    element: "support", baseTier: "rare", damage: 36.0, speed: 1.15,
    energyCost: 2, recharge: 0, pierceArmor: false,
    unlockSource: "shop_unlock", unlockCostGold: 105, fxHint: "holy/divine-shield",
  },
  d_mine: {
    id: "d_mine", name: "Mìn nổ", domain: "defense", role: "trap_mine",
    element: "fire", baseTier: "rare", damage: 38.0, speed: 1.15,
    energyCost: 2, recharge: 0, pierceArmor: true, armorBreak: true,
    unlockSource: "stage_clear", unlockStage: 8, unlockQuest: "d_mine", fxHint: "explosions/grenade",
  },
  d_slam: {
    id: "d_slam", name: "Phản chấn mặt đất", domain: "defense", role: "knockback_slam",
    element: "physical", baseTier: "epic", damage: 56.0, speed: 1.25,
    energyCost: 3, recharge: 1, pierceArmor: true, armorBreak: true,
    unlockSource: "stage_clear", unlockStage: 10, fxHint: "impacts/ground-slam",
  },
  d_tesla_tower: {
    id: "d_tesla_tower", name: "Tháp Sét Tối Thượng", domain: "defense", role: "tesla_overload",
    element: "lightning", baseTier: "vip", damage: 98.0, speed: 1.45,
    energyCost: 3, recharge: 3, pierceArmor: true, precision: true, armorBreak: true,
    unlockSource: "hero_level", unlockHeroLevel: 8, unlockStars: 18, fxHint: "lightning/chain-lightning",
  },
};

export function getCardDef(defId: string): CardDef {
  const def = CARD_CATALOG[defId];
  if (!def) {
    throw new Error(`Unknown card definition: ${defId}`);
  }
  return def;
}

/** File 07 section 2 rating formula. */
export function cardRating(def: CardDef, tier: Rarity, comboMult = 1.0): number {
  return ((def.damage * def.speed) * TIER_MULTIPLIER[tier] * comboMult) / (def.energyCost + def.recharge + 1);
}

/** Per-second combat DPS contribution when played. */
export function cardCombatDps(def: CardDef, tier: Rarity, comboMult = 1.0): number {
  return (def.damage * def.speed) * TIER_MULTIPLIER[tier] * comboMult;
}

/** Enforces AGENTS.md rule 3: every card has 1 unique role and valid domain. */
export function validateCardCatalog(catalog: Readonly<Record<string, CardDef>> = CARD_CATALOG): string[] {
  const errors: string[] = [];
  const validDomains: ReadonlySet<string> = new Set(["weapon", "spell", "soldier", "defense"]);
  for (const [id, c] of Object.entries(catalog)) {
    if (c.id !== id) errors.push(`Mismatched id for ${id}`);
    if (!validDomains.has(c.domain)) errors.push(`Invalid domain on ${id}`);
    if (!c.role || /[+,&]/.test(c.role)) errors.push(`Multi-purpose role on ${id}`);
    if (c.energyCost < 1 || c.damage <= 0 || c.speed <= 0) errors.push(`Invalid numeric stats on ${id}`);
  }
  return errors;
}

/** Enforces AGENTS.md rule 3: 8..25-card deck, strictly within 1 primary domain. */
export function validateDeck(defIds: readonly string[], primaryDomain: Domain): string[] {
  const errors: string[] = [];
  if (defIds.length < MIN_DECK_SIZE || defIds.length > MAX_DECK_SIZE) {
    errors.push(`Deck must contain ${MIN_DECK_SIZE}..${MAX_DECK_SIZE} cards, got ${defIds.length}`);
  }
  for (const id of defIds) {
    const def = CARD_CATALOG[id];
    if (!def) {
      errors.push(`Unknown card ${id}`);
      continue;
    }
    if (def.domain !== primaryDomain) {
      errors.push(`Cross-domain card '${id}' (${def.domain}) forbidden in '${primaryDomain}' deck`);
    }
  }
  return errors;
}

export function getInitialUnlockedCardIds(): string[] {
  return Object.values(CARD_CATALOG)
    .filter((c) => c.unlockSource === "starter")
    .map((c) => c.id);
}

/** Builds a valid 12-card starter deck strictly belonging to one domain. */
export function buildStarterDeck(
  domain: Domain,
  startUid = 1,
  unlockedCardIds?: readonly string[],
): CardInstance[] {
  const unlockedSet = unlockedCardIds ? new Set(unlockedCardIds) : null;
  let pool = Object.values(CARD_CATALOG).filter(
    (c) => c.domain === domain && c.baseTier !== "vip" && (!unlockedSet || unlockedSet.has(c.id)),
  );
  if (pool.length === 0) {
    pool = Object.values(CARD_CATALOG).filter((c) => c.domain === domain && c.unlockSource === "starter");
  }
  const commons = pool
    .filter((c) => c.baseTier === "common")
    .sort((a, b) => Number(Boolean(b.consumeOnPlay)) - Number(Boolean(a.consumeOnPlay)));
  const rares = pool.filter((c) => c.baseTier === "rare");
  const epics = pool.filter((c) => c.baseTier === "epic");
  const vips = unlockedSet
    ? Object.values(CARD_CATALOG).filter((c) => c.domain === domain && c.baseTier === "vip" && unlockedSet.has(c.id))
    : [];

  const picked: CardDef[] = [];
  if (epics.length >= 2) {
    for (let i = 0; i < 6; i++) picked.push(commons[i % commons.length]);
    for (let i = 0; i < 4; i++) picked.push(rares[i % rares.length]);
    picked.push(epics[0], epics[1]);
  } else if (rares.length > 0) {
    for (let i = 0; i < 7; i++) picked.push(commons[i % commons.length]);
    for (let i = 0; i < 4; i++) picked.push(rares[i % rares.length]);
    if (vips.length > 0) picked.push(vips[0]);
    else if (epics.length > 0) picked.push(epics[0]);
    else picked.push(rares[0]);
  } else {
    for (let i = 0; i < STARTER_DECK_SIZE; i++) picked.push(commons[i % commons.length]);
  }

  return picked.map((def, idx) => ({
    uid: `c_${startUid + idx}`,
    defId: def.id,
    tier: def.baseTier,
    rechargeLeft: 0,
  }));
}

/**
 * Builds a benchmark/preset deck strictly within one domain:
 * - weak: 18 common cards
 * - mid: 12-card balanced starter deck
 * - vip: 14 cards including Epic & VIP
 */
export function buildPresetDeck(domain: Domain, preset: DeckPreset, startUid = 1): CardInstance[] {
  if (preset === "mid") {
    return buildStarterDeck(domain, startUid);
  }

  const pool = Object.values(CARD_CATALOG).filter((c) => c.domain === domain);
  const commons = pool
    .filter((c) => c.baseTier === "common")
    .sort((a, b) => Number(Boolean(b.consumeOnPlay)) - Number(Boolean(a.consumeOnPlay)));
  const rares = pool.filter((c) => c.baseTier === "rare");
  const epics = pool.filter((c) => c.baseTier === "epic");
  const vips = pool.filter((c) => c.baseTier === "vip");

  const entries: Array<{ def: CardDef; tier: Rarity }> = [];
  if (preset === "weak") {
    for (let i = 0; i < 18; i++) {
      entries.push({ def: commons[i % commons.length], tier: "common" });
    }
  } else {
    for (let i = 0; i < 4; i++) entries.push({ def: commons[i % commons.length], tier: "common" });
    for (let i = 0; i < 5; i++) entries.push({ def: rares[i % rares.length], tier: "rare" });
    for (let i = 0; i < 4; i++) entries.push({ def: epics[i % epics.length], tier: "epic" });
    const vipPool = vips.length > 0 ? [...vips, ...epics] : epics;
    entries.push({ def: vipPool[0], tier: "vip" });
  }

  return entries.map((entry, idx) => ({
    uid: `c_${startUid + idx}`,
    defId: entry.def.id,
    tier: entry.tier,
    rechargeLeft: 0,
  }));
}
