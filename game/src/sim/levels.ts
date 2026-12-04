import type { Domain, EnemyKind, LevelDef, UnlockQuestId, WaveDef } from "./types.ts";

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
      trex: 0,
      pterodactyl: 0,
      ankylosaurus: 0,
    };
    const poolForWave = speciesPool.filter((sp, idx) => {
      if (sp === "raptor") return true;
      if (sp === "trex") return w >= 2 || speciesPool.length === 2 || idx === 0;
      if (sp === "pterodactyl") return w >= 2;
      if (sp === "ankylosaurus") return w >= 3 || speciesPool.includes("ankylosaurus");
      return true;
    });
    const activePool = poolForWave.length > 0 ? poolForWave : ["raptor" as EnemyKind];
    for (let i = 0; i < count; i++) {
      const kind = activePool[i % activePool.length];
      counts[kind] += 1;
    }
    const isLastBoss = Boolean(bossKind && w === totalWaves);
    // V2 wave curve calibrated to 07-thuat-toan-can-bang.md (0.56 early .. 1.06 late)
    const waveProgression = w <= 5 ? 0.56 + 0.06 * (w - 1) : 0.90 + 0.05 * (w - 6);
    waves.push({
      wave: w,
      counts,
      hasBoss: isLastBoss,
      hpScale: Math.round(baseScale * waveProgression * 100) / 100,
      dpsScale: Math.round((0.8 + 0.06 * w) * 100) / 100,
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
    waves: buildWavesForLevel(5, ["raptor"], 0.85), previewEnabled: false,
  },
  {
    id: 2, chapter: 1, name: "Bệ cao chiến thuật",
    primaryDomain: "weapon", secondaryDomain: null, totalWaves: 6,
    waves: buildWavesForLevel(6, ["raptor"], 0.92), previewEnabled: false,
  },
  {
    id: 3, chapter: 1, name: "Bóng lớn từ rừng",
    primaryDomain: "weapon", secondaryDomain: null, totalWaves: 7,
    waves: buildWavesForLevel(7, ["raptor", "trex"], 0.98),
    questHint: "w_fire_shotgun", previewEnabled: false,
  },
  {
    id: 4, chapter: 1, name: "Đợt cắn xé",
    primaryDomain: "weapon", secondaryDomain: null, totalWaves: 8,
    waves: buildWavesForLevel(8, ["raptor", "trex"], 1.06), previewEnabled: false,
  },
  {
    id: 5, chapter: 1, name: "Alpha T-Rex",
    primaryDomain: "weapon", secondaryDomain: null, totalWaves: 10,
    waves: buildWavesForLevel(10, ["raptor", "trex"], 1.0, "trex"),
    bossKind: "trex", unlocksDeck: "defense", previewEnabled: false,
  },

  // Chapter 2: Defense & Aerial Counter
  {
    id: 6, chapter: 2, name: "Bầu trời rợp cánh",
    primaryDomain: "defense", secondaryDomain: "weapon", totalWaves: 6,
    waves: buildWavesForLevel(6, ["raptor", "pterodactyl"], 0.92), previewEnabled: false,
  },
  {
    id: 7, chapter: 2, name: "Tuyến gai thép",
    primaryDomain: "defense", secondaryDomain: null, totalWaves: 7,
    waves: buildWavesForLevel(7, ["raptor", "pterodactyl"], 0.98), previewEnabled: false,
  },
  {
    id: 8, chapter: 2, name: "Đêm sương mù",
    primaryDomain: "defense", secondaryDomain: null, totalWaves: 8,
    waves: buildWavesForLevel(8, ["raptor", "trex", "pterodactyl"], 1.04),
    questHint: "d_mine", previewEnabled: false,
  },
  {
    id: 9, chapter: 2, name: "Vây hãm 2 tầng",
    primaryDomain: "defense", secondaryDomain: "weapon", totalWaves: 9,
    waves: buildWavesForLevel(9, ["raptor", "trex", "pterodactyl"], 1.12), previewEnabled: false,
  },
  {
    id: 10, chapter: 2, name: "Bão cánh sắt",
    primaryDomain: "defense", secondaryDomain: "weapon", totalWaves: 10,
    waves: buildWavesForLevel(10, ["raptor", "trex", "pterodactyl"], 1.04, "pterodactyl"),
    bossKind: "pterodactyl", unlocksDeck: "spell", questHint: "m_dragon_fire", previewEnabled: false,
  },

  // Chapter 3: Elemental Spells & Armor Break
  {
    id: 11, chapter: 3, name: "Mai đá",
    primaryDomain: "spell", secondaryDomain: null, totalWaves: 6,
    waves: buildWavesForLevel(6, ["raptor", "ankylosaurus"], 0.95), previewEnabled: false,
  },
  {
    id: 12, chapter: 3, name: "Mạch nguyên tố",
    primaryDomain: "spell", secondaryDomain: null, totalWaves: 7,
    waves: buildWavesForLevel(7, ["raptor", "ankylosaurus", "pterodactyl"], 1.02), previewEnabled: false,
  },
  {
    id: 13, chapter: 3, name: "Nhịp chờ nạp",
    primaryDomain: "spell", secondaryDomain: null, totalWaves: 8,
    waves: buildWavesForLevel(8, ["trex", "ankylosaurus"], 1.08),
    questHint: "m_frost_nova", previewEnabled: false,
  },
  {
    id: 14, chapter: 3, name: "Sét trên cao nguyên",
    primaryDomain: "spell", secondaryDomain: null, totalWaves: 9,
    waves: buildWavesForLevel(9, ["raptor", "trex", "pterodactyl", "ankylosaurus"], 1.15), previewEnabled: false,
  },
  {
    id: 15, chapter: 3, name: "Armored Rex",
    primaryDomain: "spell", secondaryDomain: null, totalWaves: 10,
    waves: buildWavesForLevel(10, ["raptor", "trex", "pterodactyl", "ankylosaurus"], 1.08, "ankylosaurus"),
    bossKind: "ankylosaurus", unlocksDeck: "soldier", previewEnabled: false,
  },

  // Chapter 4: Soldiers & Synthesis
  {
    id: 16, chapter: 4, name: "Doanh trại tiền tuyến",
    primaryDomain: "soldier", secondaryDomain: null, totalWaves: 7,
    waves: buildWavesForLevel(7, ["raptor", "trex"], 1.0), previewEnabled: false,
  },
  {
    id: 17, chapter: 4, name: "Đội kỹ sư",
    primaryDomain: "soldier", secondaryDomain: null, totalWaves: 8,
    waves: buildWavesForLevel(8, ["raptor", "trex", "pterodactyl"], 1.06),
    questHint: "w_sniper", previewEnabled: false,
  },
  {
    id: 18, chapter: 4, name: "Hợp lực cấp cao",
    primaryDomain: "soldier", secondaryDomain: null, totalWaves: 9,
    waves: buildWavesForLevel(9, ["raptor", "trex", "pterodactyl", "ankylosaurus"], 1.14),
    questHint: "s_elite", previewEnabled: false,
  },
  {
    id: 19, chapter: 4, name: "Trước cơn đại hồng thủy",
    primaryDomain: "weapon", secondaryDomain: null, totalWaves: 10,
    waves: buildWavesForLevel(10, ["raptor", "trex", "pterodactyl", "ankylosaurus"], 1.16),
    previewEnabled: true,
  },
  {
    id: 20, chapter: 4, name: "Vua Kỷ Phấn Trắng",
    primaryDomain: "weapon", secondaryDomain: null, totalWaves: 10,
    waves: buildWavesForLevel(10, ["raptor", "trex", "pterodactyl", "ankylosaurus"], 1.18, "trex"),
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
