import { MAX_ALLIES, MAX_ENERGY } from "./deck.ts";
import { applyDamageToEnemy, CANVAS_WIDTH } from "./combat.ts";
import type { Domain, HeroId, MatchState } from "./types.ts";

export interface HeroStatsSnapshot {
  readonly baseHpBonus: number;
  readonly wallBonus: number;
  readonly firepowerMult: number;
  readonly meleeDmgMult: number;
  readonly attackSpeedMult: number;
  readonly arcaneBonus: number;
  readonly commandBonus: number;
}

export interface HeroDef {
  readonly id: HeroId;
  readonly name: string;
  readonly title: string;
  readonly specialtyDomain: Domain;
  readonly spriteKey: string;
  readonly archetypeTag: string;
  readonly unlockType: "starter" | "stage_or_gold" | "stars_or_gold";
  readonly unlockStage?: number;
  readonly unlockStars?: number;
  readonly unlockCostGold: number;
  readonly base: HeroStatsSnapshot;
  readonly perLevel: HeroStatsSnapshot;
  readonly passiveName: string;
  readonly passiveDesc: string;
  readonly skillName: string;
  readonly skillDesc: string;
  readonly skillCooldown: number;
  readonly skins: readonly { id: string; name: string }[];
}

export const HERO_MAX_LEVEL = 20;

export const HERO_CATALOG: Readonly<Record<HeroId, HeroDef>> = {
  ranger: {
    id: "ranger",
    name: "Kael",
    title: "Xạ Thủ Viễn Chinh",
    specialtyDomain: "weapon",
    spriteKey: "hero",
    archetypeTag: "🎯 Bắn tỉa · Bệ cao",
    unlockType: "starter",
    unlockCostGold: 0,
    base: {
      baseHpBonus: 0,
      wallBonus: 0,
      firepowerMult: 1.0,
      meleeDmgMult: 1.0,
      attackSpeedMult: 1.0,
      arcaneBonus: 0,
      commandBonus: 0,
    },
    perLevel: {
      baseHpBonus: 12,
      wallBonus: 3,
      firepowerMult: 0.08,
      meleeDmgMult: 0.04,
      attackSpeedMult: 0.04,
      arcaneBonus: 0.02,
      commandBonus: 0.02,
    },
    passiveName: "Mắt Diều Hâu",
    passiveDesc: "Tăng mạnh Xạ thuật & Tốc bắn theo cấp; tối ưu đứng Bệ cao bắn quái bay & quái nhanh.",
    skillName: "Bão Đạn Ngắm Chuẩn",
    skillDesc: "Xả 5 phát đạn 🎯 Ngắm Chuẩn + 🔩 Vỡ Giáp (4.5s) lên các mục tiêu nguy hiểm nhất.",
    skillCooldown: 14,
    skins: [{ id: "default", name: "Trinh sát Hẻm núi (Mặc định)" }],
  },
  brawler: {
    id: "brawler",
    name: "Grom",
    title: "Chiến Binh Cơ Bắp",
    specialtyDomain: "weapon",
    spriteKey: "hero_brawler",
    archetypeTag: "💪 Cận chiến · Máu trâu",
    unlockType: "stage_or_gold",
    unlockStage: 2,
    unlockCostGold: 120,
    base: {
      baseHpBonus: 80,
      wallBonus: 20,
      firepowerMult: 0.9,
      meleeDmgMult: 1.45,
      attackSpeedMult: 0.95,
      arcaneBonus: 0,
      commandBonus: 0.05,
    },
    perLevel: {
      baseHpBonus: 28,
      wallBonus: 8,
      firepowerMult: 0.04,
      meleeDmgMult: 0.14,
      attackSpeedMult: 0.02,
      arcaneBonus: 0.01,
      commandBonus: 0.03,
    },
    passiveName: "Thể Chất Khổng Lồ",
    passiveDesc: "Lên cấp tăng vọt Cơ bắp & Thể lực Căn cứ; đòn chém sát thương cực nặng.",
    skillName: "Chấn Địa Thiết Quyền",
    skillDesc: "Đập nát tiền tuyến (x <= 190): sát thương xuyên giáp theo Cơ bắp, Choáng 1.4s & hồi +1 ⚡ NL.",
    skillCooldown: 14,
    skins: [{ id: "default", name: "Dũng sĩ Xương Ma Mút (Mặc định)" }],
  },
  mage: {
    id: "mage",
    name: "Lyra",
    title: "Pháp Sư Cổ Ngữ",
    specialtyDomain: "spell",
    spriteKey: "hero_mage",
    archetypeTag: "🔮 Phép thuật · Khống chế",
    unlockType: "stars_or_gold",
    unlockStage: 4,
    unlockStars: 8,
    unlockCostGold: 180,
    base: {
      baseHpBonus: 20,
      wallBonus: 10,
      firepowerMult: 0.92,
      meleeDmgMult: 0.9,
      attackSpeedMult: 1.05,
      arcaneBonus: 0.25,
      commandBonus: 0.04,
    },
    perLevel: {
      baseHpBonus: 14,
      wallBonus: 4,
      firepowerMult: 0.05,
      meleeDmgMult: 0.03,
      attackSpeedMult: 0.04,
      arcaneBonus: 0.10,
      commandBonus: 0.03,
    },
    passiveName: "Mạch Nguyên Tố",
    passiveDesc: "Lên cấp tăng mạnh Ma lực & Tốc đánh; khuếch đại toàn bộ thẻ Phép Lửa / Băng / Sét.",
    skillName: "Bão Tố Nguyên Tố",
    skillDesc: "Giáng bão Băng & Lửa toàn tầm (x <= 265), Đóng băng 1.6s + Thiêu đốt 3s & hồi +1 ⚡ NL.",
    skillCooldown: 16,
    skins: [{ id: "default", name: "Tế sư Lông Vũ Tím (Mặc định)" }],
  },
  commander: {
    id: "commander",
    name: "Vance",
    title: "Chỉ Huy Công Binh",
    specialtyDomain: "soldier",
    spriteKey: "hero_commander",
    archetypeTag: "🛡️ Chỉ huy · Pháo đài",
    unlockType: "stars_or_gold",
    unlockStage: 5,
    unlockStars: 12,
    unlockCostGold: 220,
    base: {
      baseHpBonus: 60,
      wallBonus: 35,
      firepowerMult: 0.96,
      meleeDmgMult: 1.05,
      attackSpeedMult: 1.0,
      arcaneBonus: 0.05,
      commandBonus: 0.25,
    },
    perLevel: {
      baseHpBonus: 22,
      wallBonus: 12,
      firepowerMult: 0.05,
      meleeDmgMult: 0.05,
      attackSpeedMult: 0.02,
      arcaneBonus: 0.02,
      commandBonus: 0.10,
    },
    passiveName: "Kỷ Luật Thép",
    passiveDesc: "Lên cấp tăng mạnh Máu/ST Lính & Độ bền Tường; khởi đầu tường dày sẵn sàng phòng tuyến.",
    skillName: "Lệnh Tổng Động Viên",
    skillDesc: "Sửa +35 HP Tường, gọi ngay 1 Lính Elite (nếu < 6) và buff +45% Hỏa lực trong 5s.",
    skillCooldown: 16,
    skins: [{ id: "default", name: "Đô đốc Tiền Tuyến (Mặc định)" }],
  },
};

export function computeHeroCombatProfile(heroId: HeroId, level: number): HeroStatsSnapshot {
  const def = HERO_CATALOG[heroId] ?? HERO_CATALOG.ranger;
  const lvOffset = Math.max(0, Math.min(HERO_MAX_LEVEL - 1, Math.floor(level) - 1));
  return {
    baseHpBonus: Math.round(def.base.baseHpBonus + def.perLevel.baseHpBonus * lvOffset),
    wallBonus: Math.round(def.base.wallBonus + def.perLevel.wallBonus * lvOffset),
    firepowerMult: Math.round((def.base.firepowerMult + def.perLevel.firepowerMult * lvOffset) * 100) / 100,
    meleeDmgMult: Math.round((def.base.meleeDmgMult + def.perLevel.meleeDmgMult * lvOffset) * 100) / 100,
    attackSpeedMult: Math.round((def.base.attackSpeedMult + def.perLevel.attackSpeedMult * lvOffset) * 100) / 100,
    arcaneBonus: Math.round((def.base.arcaneBonus + def.perLevel.arcaneBonus * lvOffset) * 100) / 100,
    commandBonus: Math.round((def.base.commandBonus + def.perLevel.commandBonus * lvOffset) * 100) / 100,
  };
}

export function getHeroUpgradeCostGold(currentLevel: number): number {
  return 40 + currentLevel * 25;
}

export function getHeroExpToNext(currentLevel: number): number {
  return 60 + currentLevel * 40;
}

export function activateHeroSkill(state: MatchState): { ok: boolean; error?: string } {
  if (state.phase !== "wave") {
    return { ok: false, error: "Chỉ dùng kỹ năng Tướng trong đợt quái" };
  }
  if (state.hero.skillCooldown > 0) {
    return { ok: false, error: `Kỹ năng đang hồi (${state.hero.skillCooldown.toFixed(1)}s)` };
  }

  const def = HERO_CATALOG[state.hero.heroId] ?? HERO_CATALOG.ranger;
  state.hero.skillCooldown = def.skillCooldown;
  state.hero.skillMaxCooldown = def.skillCooldown;

  const sorted = [...state.enemies].filter((e) => e.hp > 0).sort((a, b) => a.x - b.x);
  if (state.hero.heroId === "ranger") {
    const targets = sorted.slice(0, 5);
    const dmg = Math.round(28 * state.hero.firepowerMult * (1 + state.hero.permWeaponBonus));
    for (const e of targets) {
      applyDamageToEnemy(state, e, dmg, true, true, true, { precision: true, armorBreak: true, isCardOrHeroShot: true });
    }
    state.hero.tempWaveFirepower = Math.max(state.hero.tempWaveFirepower, 0.3);
    state.hero.tempWaveTimer = Math.max(state.hero.tempWaveTimer, 4.0);
  } else if (state.hero.heroId === "brawler") {
    const closeGround = sorted.filter((e) => !e.flying && e.x <= 190);
    const dmg = Math.round(48 * state.hero.meleeDmgMult * (1 + state.hero.permWeaponBonus));
    for (const e of closeGround) {
      applyDamageToEnemy(state, e, dmg, true, true, true, { armorBreak: true });
      if (e.hp > 0) {
        e.stunTimer = Math.max(e.stunTimer, 1.4);
        e.windupTimer = 0;
        e.x = Math.min(CANVAS_WIDTH - 8, e.x + 36);
      }
    }
    state.energy = Math.min(MAX_ENERGY, state.energy + 1);
  } else if (state.hero.heroId === "mage") {
    const targets = sorted.filter((e) => e.x <= 265);
    const dmg = Math.round(38 * (1 + state.hero.arcaneBonus + state.hero.permSpellBonus));
    for (const e of targets) {
      applyDamageToEnemy(state, e, dmg, true, true, true, { precision: true, isCardOrHeroShot: true });
      if (e.hp > 0) {
        e.frozenTimer = Math.max(e.frozenTimer, 1.6);
        e.burnTimer = Math.max(e.burnTimer, 3.0);
        e.burnDps = Math.max(e.burnDps, 12);
        e.windupTimer = 0;
      }
    }
    state.energy = Math.min(MAX_ENERGY, state.energy + 1);
  } else {
    state.wall.hp = Math.min(state.wall.maxHp, state.wall.hp + 35);
    state.hero.tempWaveFirepower = Math.max(state.hero.tempWaveFirepower, 0.45);
    state.hero.tempWaveTimer = Math.max(state.hero.tempWaveTimer, 5.0);
    if (state.allies.length < MAX_ALLIES) {
      const allyMult = 1 + state.hero.commandBonus + state.hero.permAllyBonus;
      const hp = Math.round(165 * allyMult);
      const dps = Math.round(18 * allyMult * 10) / 10;
      state.allies.push({
        id: state.nextEntityId++,
        kind: "elite",
        x: 74,
        hp,
        maxHp: hp,
        dps,
        attackCooldown: 0,
        turnsRemaining: 3,
      });
    }
  }

  state.events.push({
    type: "HERO_SKILL_CAST",
    detail: { heroId: state.hero.heroId, skillName: def.skillName },
  });
  return { ok: true };
}
