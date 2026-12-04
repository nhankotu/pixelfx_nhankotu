import type { CardDef, CardInstance, Domain, Rarity } from "./types.ts";

export const TIER_ORDER: readonly Rarity[] = ["common", "rare", "epic", "vip"];

export const NEXT_TIER: Readonly<Partial<Record<Rarity, Rarity>>> = {
  common: "rare",
  rare: "epic",
  epic: "vip",
};

export const TIER_MULTIPLIER: Readonly<Record<Rarity, number>> = {
  common: 1.0,
  rare: 1.6,
  epic: 2.5,
  vip: 3.5,
};

export const TIER_COSTS_XU: Readonly<Record<Rarity, number>> = {
  common: 30,
  rare: 70,
  epic: 150,
  vip: 400, // Never sold in shop; retained only as reference value
};

export const TIER_SELL_REFUND_XU: Readonly<Record<Rarity, number>> = {
  common: 10,
  rare: 25,
  epic: 60,
  vip: 150,
};

/**
 * Complete 25-card catalog aligned with tai-lieu-github/09-ke-hoach-game-day-du.md
 * and V2 simulator balance (passed 4/4 KPI on seed 42 & seed 99).
 * Every card strictly performs ONE role within ONE domain (AGENTS.md).
 */
export const CARD_CATALOG: Readonly<Record<string, CardDef>> = {
  // --- Domain 1: Weapon ---
  w_rifle: {
    id: "w_rifle", name: "Súng trường", domain: "weapon", role: "ranged_shot",
    element: "physical", baseTier: "common", damage: 10.5, speed: 1.0,
    energyCost: 1, recharge: 0, pierceArmor: false, fxHint: "projectiles/bullet-tracer",
  },
  w_smg: {
    id: "w_smg", name: "Tiểu liên", domain: "weapon", role: "rapid_shot",
    element: "physical", baseTier: "common", damage: 8.0, speed: 1.35,
    energyCost: 1, recharge: 0, pierceArmor: false, fxHint: "projectiles/muzzle-smg",
  },
  w_shotgun: {
    id: "w_shotgun", name: "Shotgun", domain: "weapon", role: "spread_shot",
    element: "physical", baseTier: "rare", damage: 20.0, speed: 1.08,
    energyCost: 2, recharge: 0, pierceArmor: false, fxHint: "projectiles/muzzle-shotgun",
  },
  w_fire_shotgun: {
    id: "w_fire_shotgun", name: "Shotgun Lửa", domain: "weapon", role: "spread_fire",
    element: "fire", baseTier: "rare", damage: 20.5, speed: 1.08,
    energyCost: 2, recharge: 0, pierceArmor: true, unlockQuest: "w_fire_shotgun", fxHint: "status/burning",
  },
  w_heavy_cleave: {
    id: "w_heavy_cleave", name: "Quét kiếm nặng", domain: "weapon", role: "melee_cleave",
    element: "physical", baseTier: "rare", damage: 20.5, speed: 1.08,
    energyCost: 2, recharge: 0, pierceArmor: true, fxHint: "melee/heavy-cleave",
  },
  w_sniper: {
    id: "w_sniper", name: "Súng tỉa Xuyên", domain: "weapon", role: "pierce_shot",
    element: "physical", baseTier: "epic", damage: 28.0, speed: 1.12,
    energyCost: 3, recharge: 0, pierceArmor: true, unlockQuest: "w_sniper", fxHint: "projectiles/laser-bolt",
  },

  // --- Domain 2: Spell ---
  m_fireball: {
    id: "m_fireball", name: "Cầu lửa", domain: "spell", role: "aoe_fire",
    element: "fire", baseTier: "common", damage: 10.5, speed: 1.0,
    energyCost: 1, recharge: 0, pierceArmor: true, fxHint: "moves/fireball-throw",
  },
  m_ice_lance: {
    id: "m_ice_lance", name: "Mũi băng", domain: "spell", role: "pierce_ice",
    element: "ice", baseTier: "common", damage: 10.0, speed: 1.0,
    energyCost: 1, recharge: 0, pierceArmor: true, fxHint: "ice/ice-lance",
  },
  m_lightning_call: {
    id: "m_lightning_call", name: "Sét gọi", domain: "spell", role: "target_lightning",
    element: "lightning", baseTier: "rare", damage: 16.0, speed: 1.1,
    energyCost: 2, recharge: 0, pierceArmor: true, fxHint: "moves/lightning-call",
  },
  m_blessing: {
    id: "m_blessing", name: "Cộng hưởng phép", domain: "spell", role: "spell_buff",
    element: "fire", baseTier: "rare", damage: 16.5, speed: 1.1,
    energyCost: 2, recharge: 0, pierceArmor: true, fxHint: "holy/blessing",
  },
  m_frost_nova: {
    id: "m_frost_nova", name: "Nova băng", domain: "spell", role: "freeze_nova",
    element: "ice", baseTier: "epic", damage: 21.0, speed: 1.2,
    energyCost: 3, recharge: 1, pierceArmor: true, unlockQuest: "m_frost_nova", fxHint: "ice/frost-nova",
  },
  m_chain_lightning: {
    id: "m_chain_lightning", name: "Sét chuỗi", domain: "spell", role: "chain_lightning",
    element: "lightning", baseTier: "epic", damage: 22.0, speed: 1.2,
    energyCost: 3, recharge: 1, pierceArmor: true, fxHint: "lightning/chain-lightning",
  },
  m_dragon_fire: {
    id: "m_dragon_fire", name: "Rồng lửa", domain: "spell", role: "vip_dragon",
    element: "fire", baseTier: "vip", damage: 115.0, speed: 1.7,
    energyCost: 4, recharge: 3, pierceArmor: true, unlockQuest: "m_dragon_fire", fxHint: "fire/flame-pillar",
  },

  // --- Domain 3: Soldier ---
  s_rifleman: {
    id: "s_rifleman", name: "Gọi Lính bắn", domain: "soldier", role: "summon_ranged",
    element: "physical", baseTier: "common", damage: 12.0, speed: 1.0,
    energyCost: 1, recharge: 0, pierceArmor: false, summonCount: 1, fxHint: "spawn/summon-rise",
  },
  s_engineer: {
    id: "s_engineer", name: "Gọi Kỹ sư", domain: "soldier", role: "summon_repair",
    element: "support", baseTier: "common", damage: 10.5, speed: 1.0,
    energyCost: 1, recharge: 0, pierceArmor: false, summonCount: 1, fxHint: "holy/heal",
  },
  s_shield: {
    id: "s_shield", name: "Gọi Lính khiên", domain: "soldier", role: "summon_tank",
    element: "physical", baseTier: "rare", damage: 18.0, speed: 1.0,
    energyCost: 2, recharge: 0, pierceArmor: false, summonCount: 1, fxHint: "impacts/shield-block",
  },
  s_rally: {
    id: "s_rally", name: "Còi tập hợp", domain: "soldier", role: "command_buff",
    element: "support", baseTier: "rare", damage: 18.5, speed: 1.05,
    energyCost: 2, recharge: 0, pierceArmor: false, fxHint: "status/haste",
  },
  s_reinforce: {
    id: "s_reinforce", name: "Tiếp viện khẩn", domain: "soldier", role: "summon_pair",
    element: "physical", baseTier: "epic", damage: 24.0, speed: 1.1,
    energyCost: 3, recharge: 1, pierceArmor: false, summonCount: 2, fxHint: "spawn/poof",
  },
  s_elite: {
    id: "s_elite", name: "Gọi Lính Elite", domain: "soldier", role: "summon_elite",
    element: "physical", baseTier: "epic", damage: 27.0, speed: 1.15,
    energyCost: 3, recharge: 2, pierceArmor: true, summonCount: 1, unlockQuest: "s_elite", fxHint: "status/rage",
  },

  // --- Domain 4: Defense ---
  d_wall: {
    id: "d_wall", name: "Dựng tường thép", domain: "defense", role: "build_wall",
    element: "support", baseTier: "common", damage: 11.0, speed: 1.0,
    energyCost: 1, recharge: 0, pierceArmor: false, fxHint: "impacts/shield-block",
  },
  d_thorns: {
    id: "d_thorns", name: "Bẫy gai", domain: "defense", role: "trap_thorns",
    element: "physical", baseTier: "common", damage: 11.5, speed: 1.0,
    energyCost: 1, recharge: 0, pierceArmor: false, fxHint: "nature/thorns",
  },
  d_mine: {
    id: "d_mine", name: "Mìn nổ", domain: "defense", role: "trap_mine",
    element: "fire", baseTier: "rare", damage: 19.5, speed: 1.05,
    energyCost: 2, recharge: 0, pierceArmor: true, unlockQuest: "d_mine", fxHint: "explosions/grenade",
  },
  d_mud: {
    id: "d_mud", name: "Bẫy bùn chậm", domain: "defense", role: "trap_slow",
    element: "support", baseTier: "rare", damage: 17.5, speed: 1.05,
    energyCost: 2, recharge: 0, pierceArmor: false, fxHint: "nature/toxic-puddle",
  },
  d_fortify: {
    id: "d_fortify", name: "Gia cố căn cứ", domain: "defense", role: "base_shield",
    element: "support", baseTier: "rare", damage: 18.0, speed: 1.05,
    energyCost: 2, recharge: 0, pierceArmor: false, fxHint: "holy/divine-shield",
  },
  d_slam: {
    id: "d_slam", name: "Phản chấn mặt đất", domain: "defense", role: "knockback_slam",
    element: "physical", baseTier: "epic", damage: 25.0, speed: 1.15,
    energyCost: 3, recharge: 1, pierceArmor: true, fxHint: "impacts/ground-slam",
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

/** Enforces AGENTS.md rule 3: 20-card deck, strictly within 1 primary domain (+ optional secondary non-cross-forbidden). */
export function validateDeck(defIds: readonly string[], primaryDomain: Domain): string[] {
  const errors: string[] = [];
  if (defIds.length !== 20) {
    errors.push(`Deck must contain exactly 20 cards, got ${defIds.length}`);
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

/** Builds a valid 20-card starter deck strictly belonging to one domain. */
export function buildStarterDeck(domain: Domain, startUid = 1): CardInstance[] {
  const pool = Object.values(CARD_CATALOG).filter((c) => c.domain === domain && c.baseTier !== "vip");
  const commons = pool.filter((c) => c.baseTier === "common");
  const rares = pool.filter((c) => c.baseTier === "rare");
  const epics = pool.filter((c) => c.baseTier === "epic");

  const picked: CardDef[] = [];
  for (let i = 0; i < 14; i++) picked.push(commons[i % commons.length]);
  for (let i = 0; i < 5; i++) picked.push(rares[i % rares.length]);
  if (epics.length > 0) {
    picked.push(epics[0]);
  } else {
    picked.push(rares[0]);
  }

  return picked.map((def, idx) => ({
    uid: `c_${startUid + idx}`,
    defId: def.id,
    tier: def.baseTier,
    rechargeLeft: 0,
  }));
}
