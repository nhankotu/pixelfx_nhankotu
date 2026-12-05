import { CARD_CATALOG, STAT_COMPOUND_MULT, TIER_MULTIPLIER, cardCombatDps } from "../sim/cards.ts";
import type { CardDef, Domain, Element, EnemyKind, Rarity, UnlockQuestId } from "../sim/types.ts";

export const DOMAIN_LABELS: Readonly<Record<Domain, string>> = {
  weapon: "Vũ khí",
  spell: "Phép",
  soldier: "Quân lính",
  defense: "Phòng thủ",
};

export const DOMAIN_ICONS: Readonly<Record<Domain, string>> = {
  weapon: "🔫",
  spell: "🔥",
  soldier: "🛡️",
  defense: "🏰",
};

export const QUEST_UNLOCK_LABELS: Readonly<Record<UnlockQuestId, string>> = {
  w_fire_shotgun: "Qua Đợt 3 khi Căn cứ > 50% HP",
  w_sniper: "Hạ 100 địch bằng Deck Vũ khí",
  m_frost_nova: "Đóng băng 50 địch",
  m_dragon_fire: "Thắng màn có từ 10 đợt trở lên",
  s_elite: "Gộp bài 5 lần trong 1 trận",
  d_mine: "Xây/hồi 200 HP Tường trong 1 trận",
};

export const RARITY_LABELS: Readonly<Record<Rarity, string>> = {
  common: "Thường",
  rare: "Hiếm",
  epic: "Sử thi",
  vip: "VIP",
  awakened: "Thức Tỉnh",
};

export const TIER_STAR_LABELS: Readonly<Record<Rarity, string>> = {
  common: "★ Thường",
  rare: "★★ Hiếm",
  epic: "★★★ Sử thi",
  vip: "👑 VIP",
  awakened: "💎 Thức Tỉnh",
};

export const TIER_SHORT_BADGES: Readonly<Record<Rarity, string>> = {
  common: "★",
  rare: "★★",
  epic: "★★★",
  vip: "👑",
  awakened: "💎",
};

export const CARD_SHORT_NAMES: Readonly<Record<string, string>> = {
  w_rifle: "Súng trường",
  w_smg: "Tiểu liên",
  w_marksman: "Súng Kính",
  w_shotgun: "Shotgun",
  w_fire_shotgun: "Shotgun Lửa",
  w_heavy_cleave: "Kiếm nặng",
  w_sniper: "Súng tỉa",
  w_railgun: "Pháo Điện Từ",
  w_power_core: "Lõi Súng",
  m_fireball: "Cầu lửa",
  m_ice_lance: "Thương băng",
  m_arcane_bolt: "Tia Ma Thuật",
  m_lightning_call: "Gọi sét",
  m_blessing: "Phước lành",
  m_frost_nova: "Băng nổ",
  m_chain_lightning: "Sét chuỗi",
  m_dragon_fire: "Rồng lửa",
  m_mana_tome: "Sách Phép",
  s_rifleman: "Lính bắn",
  s_sniper_unit: "Lính Bắn Tỉa",
  s_engineer: "Kỹ sư",
  s_shield: "Lính khiên",
  s_rally: "Hiệu triệu",
  s_reinforce: "Tiếp viện",
  s_elite: "Lính Elite",
  s_mech_guard: "Robot Giáp",
  s_drill_manual: "Sổ Lính",
  d_wall: "Tường thép",
  d_thorns: "Bẫy gai",
  d_spike_ballista: "Nỏ Tường Thép",
  d_mine: "Mìn nổ",
  d_mud: "Bẫy bùn",
  d_fortify: "Gia cố nhà",
  d_slam: "Đập tường",
  d_tesla_tower: "Tháp Sét",
  d_titan_plating: "Giáp Titan",
};

export const ELEMENT_LABELS: Readonly<Record<Element, string>> = {
  physical: "Vật lý",
  fire: "Lửa",
  ice: "Băng",
  lightning: "Sét",
  support: "Hỗ trợ",
};

export const ENEMY_LABELS: Readonly<Record<EnemyKind, string>> = {
  raptor: "Raptor",
  trex: "T-Rex",
  pterodactyl: "Pterodactyl",
  ankylosaurus: "Ankylosaurus",
  spitter: "Dilopho (Phun)",
  pachy: "Pachy (Húc Giáp)",
};

/** Strictly 1-role short Vietnamese description for each of the 36 cards. */
export const CARD_DESCRIPTIONS: Readonly<Record<string, string>> = {
  w_rifle: "Bắn đạn đơn tầm xa",
  w_smg: "Bắn nhanh nhiều viên",
  w_marksman: "Bắn chuẩn 🎯 hạ quái nhanh/bay",
  w_shotgun: "Bắn tỏa 3 viên tầm gần",
  w_fire_shotgun: "Bắn tỏa đạn lửa vỡ giáp 🔩",
  w_heavy_cleave: "Quét kiếm nặng đẩy lùi",
  w_sniper: "Bắn chuẩn 🎯 xuyên & vỡ giáp 🔩",
  w_railgun: "Pháo điện từ xuyên vỡ giáp 🔩 hàng loạt",
  w_power_core: "Cộng vĩnh viễn ST Vũ khí (Tiêu hao)",
  m_fireball: "Ném cầu lửa gây cháy",
  m_ice_lance: "Phóng thương băng xuyên giáp",
  m_arcane_bolt: "Bắn 3 tia phép ngắm chuẩn 🎯",
  m_lightning_call: "Gọi sét đánh mục tiêu",
  m_blessing: "Tăng % sát thương phép 2 đợt",
  m_frost_nova: "Đóng băng toàn bộ địch 2.2s",
  m_chain_lightning: "Sét chuỗi nhảy nhiều địch",
  m_dragon_fire: "Rồng lửa thiêu đốt toàn sân",
  m_mana_tome: "Cộng vĩnh viễn ST Phép (Tiêu hao)",
  s_rifleman: "Triệu hồi 1 Lính bắn",
  s_sniper_unit: "Gọi Lính Tỉa ngắm chuẩn 🎯 từ xa",
  s_engineer: "Triệu hồi 1 Kỹ sư sửa tường",
  s_shield: "Triệu hồi 1 Lính khiên chắn",
  s_rally: "Tăng % tốc bắn lính 1 đợt",
  s_reinforce: "Gọi ngay 2 Lính bắn",
  s_elite: "Triệu hồi Lính Elite 3 đợt",
  s_mech_guard: "Triệu hồi Robot Giáp phá giáp 🔩",
  s_drill_manual: "Cộng vĩnh viễn Máu/ST Lính (Tiêu hao)",
  d_wall: "Dựng hoặc gia cố tường thép",
  d_thorns: "Đặt bẫy gai trước tường",
  d_spike_ballista: "Nỏ tường bắn chuẩn 🎯 & phá giáp 🔩",
  d_mine: "Đặt mìn nổ phá giáp 🔩",
  d_mud: "Đặt bẫy bùn chậm 50%",
  d_fortify: "Hồi máu căn cứ trực tiếp",
  d_slam: "Đẩy lùi & phá giáp 🔩 sát tường",
  d_tesla_tower: "Tháp sét giật 5 địch 🎯🔩",
  d_titan_plating: "Tăng vĩnh viễn Max HP Tường & Nhà (Tiêu hao)",
};

export function formatCardLiveStats(defId: string, tier: Rarity): string {
  const def = CARD_CATALOG[defId];
  if (!def) return "";
  const tierMult = TIER_MULTIPLIER[tier];
  const tierScale = tierMult / TIER_MULTIPLIER[def.baseTier];
  const tierBurstMult =
    tier === "awakened" ? 5.6 : tier === "vip" ? 3.8 : tier === "epic" ? 1.55 : tier === "rare" ? 1.32 : 1.0;
  const dps = Math.round(cardCombatDps(def, tier) * (def.domain === "weapon" ? 0.66 : def.domain === "spell" ? 0.56 : 0.72));

  switch (def.role) {
    case "ranged_shot":
      return `Nổ ${Math.round(22 * tierMult * tierBurstMult)} · +${dps} DPS`;
    case "rapid_shot":
      return `2×${Math.round(14 * tierMult * tierBurstMult)} · +${dps} DPS`;
    case "precision_shot":
      return `2×${Math.round(20 * tierMult * tierBurstMult)} · 🎯 Chuẩn`;
    case "railgun_beam":
      return `Tia ${Math.round(120 * tierScale * tierBurstMult)} · 🎯🔩 Xuyên 4`;
    case "spread_shot":
      return `3×${Math.round(26 * tierMult * 0.625 * tierBurstMult)} · Đẩy lùi`;
    case "spread_fire":
      return `Nổ ${Math.round(27 * tierMult * 0.625 * tierBurstMult)} · 🔩 Vỡ Giáp`;
    case "melee_cleave":
      return `Quét ${Math.round(36 * tierMult * 0.625 * tierBurstMult)} · 🔩 Vỡ Giáp`;
    case "pierce_shot":
      return `Tỉa ${Math.round(54 * (tierMult / 2.5) * tierBurstMult)} · 🎯🔩`;
    case "arcane_homing":
      return `3×${Math.round(19 * tierMult * tierBurstMult)} · 🎯 Truy kích`;
    case "aoe_fire":
      return `Nổ ${Math.round(22 * tierMult * tierBurstMult)} · Cháy`;
    case "pierce_ice":
      return `3×${Math.round(20 * tierMult * tierBurstMult)} · 🎯 Chậm`;
    case "target_lightning":
      return `Sét ${Math.round(52 * (tierMult / 1.6) * tierBurstMult)} · 🔩 Vỡ Giáp`;
    case "chain_lightning":
      return `3×${Math.round(38 * (tierMult / 2.5) * tierBurstMult)} · 🔩 Tê`;
    case "spell_buff": {
      const pct = tier === "awakened" ? 95 : tier === "vip" ? 70 : tier === "epic" ? 50 : tier === "rare" ? 32 : 20;
      return `+${pct}% ST phép (2 đợt)`;
    }
    case "freeze_nova":
      return `Đóng băng 2.2s · 🎯 ${Math.round(36 * (tierMult / 2.5) * tierBurstMult)}`;
    case "vip_dragon":
      return `Toàn sân ${Math.round(145 * tierBurstMult)} · 🔩 Thiêu`;
    case "summon_ranged":
      return `1 Lính (${Math.round(45 * tierScale)} HP)`;
    case "summon_sniper":
      return `Tỉa (${Math.round(45 * tierScale)} HP) · 🎯`;
    case "summon_pair":
      return `2 Lính (${Math.round(45 * tierScale)} HP)`;
    case "summon_repair":
      return "Kỹ sư (+10 tường/đợt)";
    case "summon_tank":
      return `Khiên (${Math.round(115 * tierScale)} HP)`;
    case "summon_elite":
      return `Elite (${Math.round(165 * tierScale)} HP) · 🔩`;
    case "summon_mech":
      return `Robot (${Math.round(260 * tierScale)} HP) · 🔩`;
    case "command_buff": {
      const pct = tier === "awakened" ? 120 : tier === "vip" ? 90 : tier === "epic" ? 62 : tier === "rare" ? 40 : 25;
      return `+${pct}% Tốc bắn lính`;
    }
    case "build_wall":
      return `+${Math.round(25 * tierMult)} HP Tường`;
    case "wall_ballista":
      return `Nỏ ${Math.round(34 * tierMult * tierBurstMult)} · 🎯🔩`;
    case "tesla_overload":
      return `5×${Math.round(88 * tierScale * tierBurstMult)} · 🎯🔩 Choáng`;
    case "base_shield":
      return `+${Math.round(40 * tierScale)} HP Căn cứ`;
    case "trap_thorns":
      return `${Math.round(8 * tierScale)} ST × 3 lần`;
    case "trap_mine":
      return `Mìn ${Math.round(32 * tierScale)} · 🔩 Vỡ Giáp`;
    case "trap_slow":
      return "Bùn chậm 50%";
    case "knockback_slam":
      return `Đẩy lùi · ${Math.round(34 * tierScale * tierBurstMult)} · 🔩`;
    case "perm_weapon_dmg":
      return `+${Math.round(12 * STAT_COMPOUND_MULT[tier])}% ST Súng (Vĩnh viễn)`;
    case "perm_spell_power":
      return `+${Math.round(10 * STAT_COMPOUND_MULT[tier])}% ST Phép (Vĩnh viễn)`;
    case "perm_ally_boost":
      return `+${Math.round(8 * STAT_COMPOUND_MULT[tier])}% Lính (Vĩnh viễn)`;
    case "perm_defense_hp": {
      const mult = STAT_COMPOUND_MULT[tier];
      return `+${Math.round(25 * mult)} Tường / +${Math.round(20 * mult)} Nhà`;
    }
    default:
      return CARD_DESCRIPTIONS[def.id] ?? "";
  }
}

export function formatCardCompactStat(defId: string, tier: Rarity): string {
  const def = CARD_CATALOG[defId];
  if (!def) return "";
  const tierMult = TIER_MULTIPLIER[tier];
  const tierScale = tierMult / TIER_MULTIPLIER[def.baseTier];
  const tierBurstMult =
    tier === "awakened" ? 5.6 : tier === "vip" ? 3.8 : tier === "epic" ? 1.55 : tier === "rare" ? 1.32 : 1.0;

  switch (def.role) {
    case "ranged_shot":
      return `Nổ ${Math.round(22 * tierMult * tierBurstMult)}`;
    case "rapid_shot":
      return `2×${Math.round(14 * tierMult * tierBurstMult)}`;
    case "precision_shot":
      return `🎯 ${Math.round(20 * tierMult * tierBurstMult)}`;
    case "railgun_beam":
      return `⚡ ${Math.round(120 * tierScale * tierBurstMult)} 🎯🔩`;
    case "spread_shot":
      return `3×${Math.round(26 * tierMult * 0.625 * tierBurstMult)}`;
    case "spread_fire":
      return `Lửa ${Math.round(27 * tierMult * 0.625 * tierBurstMult)} 🔩`;
    case "melee_cleave":
      return `Quét ${Math.round(36 * tierMult * 0.625 * tierBurstMult)} 🔩`;
    case "pierce_shot":
      return `Tỉa ${Math.round(54 * (tierMult / 2.5) * tierBurstMult)} 🎯🔩`;
    case "arcane_homing":
      return `3×${Math.round(19 * tierMult * tierBurstMult)} 🎯`;
    case "aoe_fire":
      return `Nổ ${Math.round(22 * tierMult * tierBurstMult)}`;
    case "pierce_ice":
      return `3×${Math.round(20 * tierMult * tierBurstMult)} 🎯`;
    case "target_lightning":
      return `Sét ${Math.round(52 * (tierMult / 1.6) * tierBurstMult)} 🔩`;
    case "chain_lightning":
      return `3×${Math.round(38 * (tierMult / 2.5) * tierBurstMult)} 🔩`;
    case "spell_buff": {
      const pct = tier === "awakened" ? 95 : tier === "vip" ? 70 : tier === "epic" ? 50 : tier === "rare" ? 32 : 20;
      return `+${pct}% Phép`;
    }
    case "freeze_nova":
      return "Băng 2.2s 🎯";
    case "vip_dragon":
      return `Sân ${Math.round(145 * tierBurstMult)} 🔩`;
    case "summon_ranged":
      return "1 Lính";
    case "summon_sniper":
      return "Tỉa 🎯";
    case "summon_pair":
      return "2 Lính";
    case "summon_repair":
      return "+10 Tường";
    case "summon_tank":
      return `Khiên ${Math.round(115 * tierScale)}`;
    case "summon_elite":
      return `Elite ${Math.round(165 * tierScale)} 🔩`;
    case "summon_mech":
      return `Robot ${Math.round(260 * tierScale)} 🔩`;
    case "command_buff": {
      const pct = tier === "awakened" ? 120 : tier === "vip" ? 90 : tier === "epic" ? 62 : tier === "rare" ? 40 : 25;
      return `+${pct}% Lính`;
    }
    case "build_wall":
      return `+${Math.round(25 * tierMult)} Tường`;
    case "wall_ballista":
      return `Nỏ ${Math.round(34 * tierMult * tierBurstMult)} 🎯🔩`;
    case "tesla_overload":
      return `5×${Math.round(88 * tierScale * tierBurstMult)} 🎯🔩`;
    case "base_shield":
      return `+${Math.round(40 * tierScale)} Nhà`;
    case "trap_thorns":
      return `${Math.round(8 * tierScale)}×3 Gai`;
    case "trap_mine":
      return `Mìn ${Math.round(32 * tierScale)} 🔩`;
    case "trap_slow":
      return "Chậm 50%";
    case "knockback_slam":
      return `Đẩy ${Math.round(34 * tierScale * tierBurstMult)} 🔩`;
    case "perm_weapon_dmg":
      return `🔥+${Math.round(12 * STAT_COMPOUND_MULT[tier])}% Súng`;
    case "perm_spell_power":
      return `🔥+${Math.round(10 * STAT_COMPOUND_MULT[tier])}% Phép`;
    case "perm_ally_boost":
      return `🔥+${Math.round(8 * STAT_COMPOUND_MULT[tier])}% Lính`;
    case "perm_defense_hp": {
      const mult = STAT_COMPOUND_MULT[tier];
      return `🔥+${Math.round(25 * mult)}/+${Math.round(20 * mult)}`;
    }
    default:
      return formatCardLiveStats(defId, tier);
  }
}

export function formatCardUnlockRequirement(def: CardDef): string {
  switch (def.unlockSource) {
    case "starter":
      return "Mặc định";
    case "shop_unlock":
      return `Mua ${def.unlockCostGold ?? 80} Vàng`;
    case "stage_clear":
      return `Qua Màn ${def.unlockStage ?? 3}`;
    case "hero_level": {
      const parts: string[] = [];
      if (def.unlockHeroLevel) parts.push(`Tướng Lv.${def.unlockHeroLevel}`);
      if (def.unlockStars) parts.push(`${def.unlockStars}⭐`);
      return parts.length > 0 ? parts.join(" hoặc ") : "Miễn phí qua Mốc";
    }
    default:
      return "Mặc định";
  }
}
