export type Domain = "weapon" | "spell" | "soldier" | "defense";

export type Element = "physical" | "fire" | "ice" | "lightning" | "support";

export type Rarity = "common" | "rare" | "epic" | "vip";

/** Single purpose only per AGENTS.md rule 3. */
export type CardRole =
  | "ranged_shot"
  | "rapid_shot"
  | "spread_shot"
  | "spread_fire"
  | "melee_cleave"
  | "pierce_shot"
  | "aoe_fire"
  | "pierce_ice"
  | "freeze_nova"
  | "target_lightning"
  | "chain_lightning"
  | "spell_buff"
  | "vip_dragon"
  | "summon_ranged"
  | "summon_tank"
  | "summon_repair"
  | "command_buff"
  | "summon_pair"
  | "summon_elite"
  | "build_wall"
  | "trap_thorns"
  | "trap_mine"
  | "trap_slow"
  | "base_shield"
  | "knockback_slam";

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
  readonly summonCount?: number;
  readonly unlockQuest?: UnlockQuestId;
  readonly fxHint?: string;
}

export interface CardInstance {
  uid: string;
  defId: string;
  tier: Rarity;
  rechargeLeft: number;
}

export type EnemyKind = "raptor" | "trex" | "pterodactyl" | "ankylosaurus";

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
  windupTimer: number;   // > 0 while T-Rex prepares bite (0.5s)
  frozenTimer: number;
  slowedTimer: number;
  burnTimer: number;
  burnDps: number;
  stunTimer: number;
  coinDrop: number;
}

export interface HeroState {
  x: number;
  onPlatform: boolean;
  comboStep: 0 | 1 | 2;
  comboChainCount: number;
  meleeCooldown: number;
  shootCooldown: number;
  hitStopTimer: number;
  rangeBonus: number;
  weaponBuffTurns: number;
  spellBuffTurns: number;
  soldierBuffTurns: number;
}

export type AllyKind = "rifleman" | "engineer" | "shield" | "elite";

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

export type MatchPhase = "wave" | "shop" | "won" | "lost";

export interface GameEvent {
  type:
    | "WAVE_STARTED"
    | "CARD_PLAYED"
    | "COMBO_ELEMENT"
    | "CARD_MERGED"
    | "MELEE_HIT"
    | "MELEE_SWEEP"
    | "ENEMY_KILLED"
    | "BASE_DAMAGED"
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
}

export type PlayerAction =
  | { type: "PLAY_CARD"; uid: string }
  | { type: "MERGE_CARDS"; uidA: string; uidB: string }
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
  mergesThisTurn: number;
  nextEntityId: number;
  nextCardUid: number;
  quests: QuestTracker;
  events: GameEvent[];
}
