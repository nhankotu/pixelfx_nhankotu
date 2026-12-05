import { ENEMY_BASE_STATS } from "./combat.ts";
import type { Domain, EnemyKind, LevelDef, UnlockQuestId, WaveDef } from "./types.ts";

// Calibrated wave HP & DPS curves balancing fast Wave 1-2 kills + burst cards vs 4/4 KPIs on Lv5+
const BASE_WAVE_HP = [260, 620, 1140, 1860, 2740, 3820, 4980, 6200, 7550, 8950] as const;
const BASE_WAVE_DPS = [10, 22, 48, 94, 172, 290, 460, 690, 995, 1390] as const;

function buildWavesForLevel(
  totalWaves: number,
  speciesPool: readonly EnemyKind[],
  baseScale: number,
  bossKind?: EnemyKind,
): WaveDef[] {
  const waves: WaveDef[] = [];
  for (let w = 1; w <= totalWaves; w++) {
    const count = 4 + 2 * w;
    const counts: Record<EnemyKind, number> = {
      raptor: 0,
      spitter: 0,
      pachy: 0,
      trex: 0,
      pterodactyl: 0,
      ankylosaurus: 0,
    };
    const poolForWave = speciesPool.filter((sp, idx) => {
      if (sp === "raptor") return true;
      if (sp === "spitter") return w >= 2 || speciesPool.length === 2;
      if (sp === "pachy") return w >= 2;
      if (sp === "trex") return w >= 2 || speciesPool.length === 2 || idx === 0;
      if (sp === "pterodactyl") return w >= 2;
      if (sp === "ankylosaurus") return w >= 3 || speciesPool.includes("ankylosaurus");
      return true;
    });
    const activePool = poolForWave.length > 0 ? poolForWave : ["raptor" as EnemyKind];
    // Weighted swarm: Raptors are ~3x more frequent than heavy T-Rex/Ankylosaurus
    const weightedPool: EnemyKind[] = [];
    for (const sp of activePool) {
      const weight = sp === "raptor" ? 3 : sp === "pterodactyl" || sp === "spitter" ? 2 : 1;
      for (let k = 0; k < weight; k++) weightedPool.push(sp);
    }
    for (let i = 0; i < count; i++) {
      const kind = weightedPool[i % weightedPool.length];
      counts[kind] += 1;
    }
    const isLastBoss = Boolean(bossKind && w === totalWaves);

    let rawHp = 0;
    let rawDps = 0;
    for (const kind of ["raptor", "spitter", "pachy", "trex", "pterodactyl", "ankylosaurus"] as const) {
      const n = counts[kind];
      if (n > 0) {
        rawHp += n * ENEMY_BASE_STATS[kind].hp;
        rawDps += n * ENEMY_BASE_STATS[kind].biteDamage;
      }
    }
    if (isLastBoss && bossKind) {
      rawHp += ENEMY_BASE_STATS[bossKind].hp * 3.5;
      rawDps += ENEMY_BASE_STATS[bossKind].biteDamage * 1.8;
    }

    // Smooth v2 curve: brisk waves 1-4 for crisp VIP tempo, steeper late-wave armor/HP check (waves 6-10)
    const v2PhaseMult = w <= 5 ? 0.50 + 0.05 * (w - 1) : 0.90 + 0.08 * (w - 6);
    const targetHp = BASE_WAVE_HP[w - 1] * v2PhaseMult * baseScale;
    const targetDps = BASE_WAVE_DPS[w - 1] * baseScale;

    waves.push({
      wave: w,
      counts,
      hasBoss: isLastBoss,
      hpScale: Math.round((targetHp / Math.max(1, rawHp)) * 1000) / 1000,
      dpsScale: Math.round((targetDps / Math.max(1, rawDps)) * 1000) / 1000,
    });
  }
  return waves;
}

/**
 * First 20 campaign levels across 4 chapters (5 stages each),
 * following AGENTS.md domain focus and sawtooth difficulty curve.
 */
export const LEVELS: readonly LevelDef[] = [
  // Chapter 1: Weapon & Melee
  {
    id: 1, chapter: 1, name: "Hẻm núi đầu tiên",
    primaryDomain: "weapon", secondaryDomain: null, totalWaves: 5,
    waves: buildWavesForLevel(5, ["raptor"], 0.38), previewEnabled: false,
  },
  {
    id: 2, chapter: 1, name: "Bệ cao chiến thuật",
    primaryDomain: "weapon", secondaryDomain: null, totalWaves: 6,
    waves: buildWavesForLevel(6, ["raptor"], 0.46), previewEnabled: false,
  },
  {
    id: 3, chapter: 1, name: "Bóng lớn từ rừng",
    primaryDomain: "weapon", secondaryDomain: null, totalWaves: 7,
    waves: buildWavesForLevel(7, ["raptor", "trex"], 0.56),
    questHint: "w_fire_shotgun", previewEnabled: false,
  },
  {
    id: 4, chapter: 1, name: "Đợt cắn xé & Phun độc",
    primaryDomain: "weapon", secondaryDomain: null, totalWaves: 8,
    waves: buildWavesForLevel(8, ["raptor", "spitter", "trex"], 0.72), previewEnabled: false,
  },
  {
    id: 5, chapter: 1, name: "Alpha T-Rex",
    primaryDomain: "weapon", secondaryDomain: null, totalWaves: 10,
    waves: buildWavesForLevel(10, ["raptor", "trex"], 1.00, "trex"),
    bossKind: "trex", unlocksDeck: "defense", previewEnabled: false,
  },

  // Chapter 2: Defense & Aerial/Armored Counter
  {
    id: 6, chapter: 2, name: "Bầu trời rợp cánh",
    primaryDomain: "defense", secondaryDomain: "weapon", totalWaves: 6,
    waves: buildWavesForLevel(6, ["raptor", "pterodactyl"], 0.68), previewEnabled: false,
  },
  {
    id: 7, chapter: 2, name: "Tuyến gai thép & Phun độc",
    primaryDomain: "defense", secondaryDomain: null, totalWaves: 7,
    waves: buildWavesForLevel(7, ["raptor", "spitter", "pterodactyl"], 0.62), previewEnabled: false,
  },
  {
    id: 8, chapter: 2, name: "Đêm thiết giáp",
    primaryDomain: "defense", secondaryDomain: null, totalWaves: 8,
    waves: buildWavesForLevel(8, ["raptor", "pachy", "trex", "pterodactyl"], 0.74),
    questHint: "d_mine", previewEnabled: false,
  },
  {
    id: 9, chapter: 2, name: "Vây hãm 2 tầng",
    primaryDomain: "defense", secondaryDomain: "weapon", totalWaves: 9,
    waves: buildWavesForLevel(9, ["raptor", "spitter", "pachy", "trex", "pterodactyl"], 0.74), previewEnabled: false,
  },
  {
    id: 10, chapter: 2, name: "Bão cánh sắt",
    primaryDomain: "defense", secondaryDomain: "weapon", totalWaves: 10,
    waves: buildWavesForLevel(10, ["raptor", "pachy", "trex", "pterodactyl"], 0.68, "pterodactyl"),
    bossKind: "pterodactyl", unlocksDeck: "spell", questHint: "m_dragon_fire", previewEnabled: false,
  },

  // Chapter 3: Elemental Spells & Armor Break
  {
    id: 11, chapter: 3, name: "Mai đá & Thiết giáp",
    primaryDomain: "spell", secondaryDomain: null, totalWaves: 6,
    waves: buildWavesForLevel(6, ["raptor", "pachy", "ankylosaurus"], 0.84), previewEnabled: false,
  },
  {
    id: 12, chapter: 3, name: "Mạch nguyên tố",
    primaryDomain: "spell", secondaryDomain: null, totalWaves: 7,
    waves: buildWavesForLevel(7, ["raptor", "spitter", "ankylosaurus", "pterodactyl"], 0.84), previewEnabled: false,
  },
  {
    id: 13, chapter: 3, name: "Nhịp chờ nạp",
    primaryDomain: "spell", secondaryDomain: null, totalWaves: 8,
    waves: buildWavesForLevel(8, ["trex", "pachy", "ankylosaurus"], 0.90),
    questHint: "m_frost_nova", previewEnabled: false,
  },
  {
    id: 14, chapter: 3, name: "Sét trên cao nguyên",
    primaryDomain: "spell", secondaryDomain: null, totalWaves: 9,
    waves: buildWavesForLevel(9, ["raptor", "spitter", "trex", "pterodactyl", "ankylosaurus"], 0.80), previewEnabled: false,
  },
  {
    id: 15, chapter: 3, name: "Armored Rex",
    primaryDomain: "spell", secondaryDomain: null, totalWaves: 10,
    waves: buildWavesForLevel(10, ["raptor", "pachy", "trex", "pterodactyl", "ankylosaurus"], 0.78, "ankylosaurus"),
    bossKind: "ankylosaurus", unlocksDeck: "soldier", previewEnabled: false,
  },

  // Chapter 4: Soldiers & Synthesis
  {
    id: 16, chapter: 4, name: "Doanh trại tiền tuyến",
    primaryDomain: "soldier", secondaryDomain: null, totalWaves: 7,
    waves: buildWavesForLevel(7, ["raptor", "pachy", "trex"], 0.84), previewEnabled: false,
  },
  {
    id: 17, chapter: 4, name: "Đội kỹ sư",
    primaryDomain: "soldier", secondaryDomain: null, totalWaves: 8,
    waves: buildWavesForLevel(8, ["raptor", "spitter", "trex", "pterodactyl"], 0.78),
    questHint: "w_sniper", previewEnabled: false,
  },
  {
    id: 18, chapter: 4, name: "Hợp lực cấp cao",
    primaryDomain: "soldier", secondaryDomain: null, totalWaves: 9,
    waves: buildWavesForLevel(9, ["raptor", "spitter", "pachy", "trex", "pterodactyl", "ankylosaurus"], 0.78),
    questHint: "s_elite", previewEnabled: false,
  },
  {
    id: 19, chapter: 4, name: "Trước cơn đại hồng thủy",
    primaryDomain: "weapon", secondaryDomain: null, totalWaves: 10,
    waves: buildWavesForLevel(10, ["raptor", "spitter", "pachy", "trex", "pterodactyl", "ankylosaurus"], 0.82),
    previewEnabled: true,
  },
  {
    id: 20, chapter: 4, name: "Vua Kỷ Phấn Trắng",
    primaryDomain: "weapon", secondaryDomain: null, totalWaves: 10,
    waves: buildWavesForLevel(10, ["raptor", "spitter", "pachy", "trex", "pterodactyl", "ankylosaurus"], 0.78, "trex"),
    bossKind: "trex", previewEnabled: true,
  },
];

export function getLevel(levelId: number): LevelDef {
  const lvl = LEVELS.find((l) => l.id === levelId);
  if (!lvl) {
    throw new Error(`Level ${levelId} does not exist (valid: 1..20)`);
  }
  return lvl;
}

export function previewWave(levelId: number, waveNumber: number): WaveDef | null {
  const lvl = getLevel(levelId);
  return lvl.waves.find((w) => w.wave === waveNumber) ?? null;
}

export function createInitialQuests(unlocked?: Partial<Record<UnlockQuestId, boolean>>): Record<UnlockQuestId, boolean> {
  return {
    w_fire_shotgun: Boolean(unlocked?.w_fire_shotgun),
    m_frost_nova: Boolean(unlocked?.m_frost_nova),
    s_elite: Boolean(unlocked?.s_elite),
    w_sniper: Boolean(unlocked?.w_sniper),
    m_dragon_fire: Boolean(unlocked?.m_dragon_fire),
    d_mine: Boolean(unlocked?.d_mine),
  };
}

export function getUnlockedDomainsForLevel(levelId: number): Domain[] {
  const out: Domain[] = ["weapon"];
  if (levelId >= 6) out.push("defense");
  if (levelId >= 11) out.push("spell");
  if (levelId >= 16) out.push("soldier");
  return out;
}
