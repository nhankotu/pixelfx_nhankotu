export type Domain = "weapon" | "spell" | "soldier" | "defense";

export type Element = "physical" | "fire" | "ice" | "lightning" | "support";

export type Rarity = "common" | "rare" | "epic" | "vip" | "awakened";

export type HeroId = "ranger" | "brawler" | "mage" | "commander";

export type DeckPreset = "weak" | "mid" | "vip";

/** Single purpose only per AGENTS.md rule 3. */
export type CardRole =
  | "ranged_shot"
  | "rapid_shot"
  | "precision_shot"
  | "spread_shot"
  | "spread_fire"
  | "melee_cleave"
  | "pierce_shot"
  | "railgun_beam"
  | "aoe_fire"
  | "pierce_ice"
  | "arcane_homing"
  | "freeze_nova"
  | "target_lightning"
  | "chain_lightning"
  | "spell_buff"
  | "vip_dragon"
  | "summon_ranged"
  | "summon_sniper"
  | "summon_tank"
  | "summon_repair"
  | "command_buff"
  | "summon_pair"
  | "summon_elite"
  | "summon_mech"
  | "build_wall"
  | "wall_ballista"
  | "trap_thorns"
  | "trap_mine"
  | "trap_slow"
  | "base_shield"
  | "knockback_slam"
  | "tesla_overload"
  | "perm_weapon_dmg"
  | "perm_spell_power"
  | "perm_ally_boost"
  | "perm_defense_hp";

export type CardUnlockSource = "starter" | "shop_unlock" | "stage_clear" | "hero_level";

export interface CardDef {
  readonly id: string;
  readonly name: string;
  readonly domain: Domain;
  readonly role: CardRole;
  readonly element: Element;
  readonly baseTier: Rarity;
  readonly damage: number;
  readonly speed: number;
  readonly energyCost: number;
  readonly recharge: number;
  readonly pierceArmor: boolean;
  readonly precision?: boolean;
  readonly armorBreak?: boolean;
  readonly unlockSource: CardUnlockSource;
  readonly unlockCostGold?: number;
  readonly unlockStage?: number;
  readonly unlockHeroLevel?: number;
  readonly unlockStars?: number;
  readonly summonCount?: number;
  readonly consumeOnPlay?: boolean;
  readonly unlockQuest?: UnlockQuestId;
  readonly fxHint?: string;
}

export interface CardInstance {
  uid: string;
  defId: string;
  tier: Rarity;
  rechargeLeft: number;
}

export type EnemyKind = "raptor" | "spitter" | "pachy" | "trex" | "pterodactyl" | "ankylosaurus";

export interface EnemyEntity {
  id: number;
  kind: EnemyKind;
  isBoss: boolean;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  speed: number;
  biteDamage: number;
  flying: boolean;
  armorPhysical: number; // 0.5 means takes 50% normal physical damage
  evasion: number; // 0..0.35 dodge vs non-precision hits while agile
  rangedStopX: number; // 0 = melee walk to wall; >0 = stops & spits/fires at range
  armorBrokenTimer: number;
  windupTimer: number;   // > 0 while T-Rex prepares bite (0.5s)
  biteTimer: number;
  frozenTimer: number;
  slowedTimer: number;
  burnTimer: number;
  burnDps: number;
  stunTimer: number;
  coinDrop: number;
}

export interface HeroState {
  heroId: HeroId;
  heroLevel: number;
  skinId: string;
  x: number;
  onPlatform: boolean;
  comboStep: 0 | 1 | 2;
  comboChainCount: number;
  meleeCooldown: number;
  shootCooldown: number;
  hitStopTimer: number;
  skillCooldown: number;
  skillMaxCooldown: number;
  rangeBonus: number;
  firepowerMult: number;
  meleeDmgMult: number;
  attackSpeedMult: number;
  arcaneBonus: number;
  commandBonus: number;
  tempWaveFirepower: number;
  tempWaveTimer: number;
  weaponBuffTurns: number;
  spellBuffTurns: number;
  spellBuffBonus: number;
  soldierBuffTurns: number;
  soldierBuffBonus: number;
  permWeaponBonus: number;
  permSpellBonus: number;
  permAllyBonus: number;
  permDefenseHp: number;
}

export type AllyKind = "rifleman" | "sniper" | "engineer" | "shield" | "elite" | "mech";

export interface AllyUnit {
  id: number;
  kind: AllyKind;
  x: number;
  hp: number;
  maxHp: number;
  dps: number;
  attackCooldown: number;
  turnsRemaining: number | null; // null = stays until death; 3 for elite
}

export type TrapKind = "thorns" | "mine" | "mud";

export interface TrapEntity {
  id: number;
  kind: TrapKind;
  x: number;
  damage: number;
  charges: number;
  slowDuration: number;
}

export interface WallState {
  hp: number;
  maxHp: number;
  x: number;
}

export interface ShopOffer {
  defId: string;
  tier: Rarity;
  costXu: number;
  sold: boolean;
}

export type UnlockQuestId =
  | "w_fire_shotgun"
  | "m_frost_nova"
  | "s_elite"
  | "w_sniper"
  | "m_dragon_fire"
  | "d_mine";

export interface QuestTracker {
  unlocked: Record<UnlockQuestId, boolean>;
  frozenOrSlowedTotal: number;
  weaponKillsTotal: number;
  mergesInMatch: number;
  wallHealBuiltInMatch: number;
  wonTenWaveMatch: boolean;
}

export interface WaveDef {
  wave: number;
  counts: Record<EnemyKind, number>;
  hasBoss: boolean;
  hpScale: number;
  dpsScale: number;
}

export interface LevelDef {
  id: number;
  chapter: 1 | 2 | 3 | 4;
  name: string;
  primaryDomain: Domain;
  secondaryDomain: Domain | null;
  totalWaves: number;
  waves: WaveDef[];
  bossKind?: EnemyKind;
  unlocksDeck?: Domain;
  questHint?: UnlockQuestId;
  previewEnabled: boolean;
}

export type MatchPhase = "prep" | "wave" | "shop" | "won" | "lost";

export interface GameEvent {
  type:
    | "WAVE_STARTED"
    | "CARD_PLAYED"
    | "CARD_DRAWN"
    | "STAT_UPGRADED"
    | "COMBO_ELEMENT"
    | "CARD_MERGED"
    | "HERO_SHOT"
    | "HERO_SKILL_CAST"
    | "ALLY_ATTACK"
    | "MELEE_HIT"
    | "MELEE_SWEEP"
    | "ENEMY_HIT"
    | "COUNTER_HIT"
    | "ARMOR_BROKEN"
    | "ENEMY_ATTACK"
    | "ENEMY_KILLED"
    | "BASE_DAMAGED"
    | "EMERGENCY_TRIGGERED"
    | "QUEST_UNLOCKED"
    | "SHOP_REROLLED"
    | "CARD_BOUGHT"
    | "WAVE_CLEARED"
    | "MATCH_WON"
    | "MATCH_LOST";
  detail?: Record<string, string | number | boolean>;
}

export interface HeroInput {
  moveDir: -1 | 0 | 1;
  onPlatform: boolean;
  triggerMelee: boolean;
  triggerShoot: boolean;
  selectingCard?: boolean;
}

export type PlayerAction =
  | { type: "PLAY_CARD"; uid: string }
  | { type: "DRAW_CARD" }
  | { type: "MERGE_CARDS"; uidA: string; uidB: string }
  | { type: "USE_HERO_SKILL" }
  | { type: "BUY_SHOP_CARD"; offerIndex: number; replaceUid?: string }
  | { type: "SELL_CARD"; uid: string }
  | { type: "REROLL_SHOP" }
  | { type: "HIRE_ALLY"; kind: "rifleman" | "engineer" | "shield" }
  | { type: "REPAIR_WALL" }
  | { type: "NEXT_WAVE" };

export interface MatchState {
  seed: number;
  levelId: number;
  domain: Domain;
  phase: MatchPhase;
  wave: number;
  totalWaves: number;
  elapsedTime: number;
  waveTime: number;
  baseHp: number;
  maxBaseHp: number;
  xu: number;
  energy: number;
  maxEnergy: number;
  drawPile: CardInstance[];
  hand: CardInstance[];
  discardPile: CardInstance[];
  playedElementsThisTurn: Element[];
  activeCardDps: number;
  activePierceRatio: number;
  pendingBurstDamage: number;
  suppressionSlow: number;
  hero: HeroState;
  wall: WallState;
  allies: AllyUnit[];
  traps: TrapEntity[];
  enemies: EnemyEntity[];
  pendingSpawns: Array<{ delay: number; enemy: Omit<EnemyEntity, "id"> }>;
  shopOffers: ShopOffer[];
  rerollsThisShop: number;
  packsOpenedWithoutEpic: number;
  consumedCardsCount: number;
  mergesThisTurn: number;
  emergencyUsed: boolean;
  matchPressure: number;
  badDrawWaves: number;
  nextEntityId: number;
  nextCardUid: number;
  unlockedCardIds?: readonly string[];
  quests: QuestTracker;
  events: GameEvent[];
}
