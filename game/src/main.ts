import { ASSET_PATHS, AssetBank } from "./render/assets.ts";
import { GameRenderer } from "./render/renderer.ts";
import type { PreviewCardInfo } from "./render/renderer.ts";
import {
  buildStarterDeck,
  CARD_CATALOG,
  computeHeroCombatProfile,
  getHeroExpToNext,
  getHeroUpgradeCostGold,
  getInitialUnlockedCardIds,
  HERO_CATALOG,
  HERO_MAX_LEVEL,
  MAX_DECK_SIZE,
  MAX_HAND_SIZE,
  MIN_DECK_SIZE,
  TIER_SELL_REFUND_XU,
  canMerge,
  canPlayCard,
  cardRating,
  createMatch,
  dispatchAction,
  findMergeablePairs,
  getCardDef,
  getLevel,
  getRerollCostXu,
  LEVELS,
  previewWave,
  SeededRng,
  stepMatch,
} from "./sim/index.ts";
import type { CardInstance, Domain, HeroId, HeroInput, MatchPhase, MatchState, Rarity, UnlockQuestId } from "./sim/index.ts";
import {
  CARD_DESCRIPTIONS,
  CARD_SHORT_NAMES,
  DOMAIN_ICONS,
  DOMAIN_LABELS,
  ENEMY_LABELS,
  formatCardCompactStat,
  formatCardLiveStats,
  formatCardUnlockRequirement,
  QUEST_UNLOCK_LABELS,
  RARITY_LABELS,
  TIER_SHORT_BADGES,
  TIER_STAR_LABELS,
} from "./ui/card-descriptions.ts";
import { renderGuideTabHtml } from "./ui/guide-content.ts";
import type { GuideTab } from "./ui/guide-content.ts";

const STORAGE_KEY_V1 = "pixelfx_dino_card_save_v1";
const STORAGE_KEY = "pixelfx_dino_card_save_v2";

interface SaveData {
  unlocked: Partial<Record<UnlockQuestId, boolean>>;
  highestLevel: number;
  campaignGold: number;
  levelStars: Record<number, number>;
  selectedHeroId: HeroId;
  heroLevels: Record<HeroId, number>;
  heroExp: Record<HeroId, number>;
  unlockedHeroes: Record<HeroId, boolean>;
  unlockedCardIds: string[];
  devUnlockAll: boolean;
}

const HERO_IDS: readonly HeroId[] = ["ranger", "brawler", "mage", "commander"];
const HERO_ICONS: Readonly<Record<HeroId, string>> = {
  ranger: "🏹",
  brawler: "💪",
  mage: "🔮",
  commander: "🛡️",
};

function totalStarsOf(s: SaveData): number {
  return Object.values(s.levelStars).reduce((sum, v) => sum + Math.max(0, Math.min(3, Number(v) || 0)), 0);
}

function syncMilestoneUnlocks(s: SaveData): string[] {
  const newlyUnlocked: string[] = [];
  const cardSet = new Set(s.unlockedCardIds);
  const stars = totalStarsOf(s);
  const maxHeroLv = Math.max(...HERO_IDS.map((h) => s.heroLevels[h] ?? 1));

  for (const h of HERO_IDS) {
    if (s.unlockedHeroes[h]) continue;
    const hdef = HERO_CATALOG[h];
    if (hdef.unlockType === "starter") s.unlockedHeroes[h] = true;
    else if (hdef.unlockType === "stage_or_gold" && hdef.unlockStage && s.highestLevel > hdef.unlockStage) {
      s.unlockedHeroes[h] = true;
    } else if (hdef.unlockType === "stars_or_gold" && hdef.unlockStars && stars >= hdef.unlockStars) {
      s.unlockedHeroes[h] = true;
    }
  }

  for (const def of Object.values(CARD_CATALOG)) {
    if (cardSet.has(def.id)) continue;
    const questHit = Boolean(def.unlockQuest && s.unlocked[def.unlockQuest]);
    const stageHit = def.unlockSource === "stage_clear" && Boolean(def.unlockStage && s.highestLevel > def.unlockStage);
    const heroHit = def.unlockSource === "hero_level" && (
      Boolean(def.unlockHeroLevel && maxHeroLv >= def.unlockHeroLevel) ||
      Boolean(def.unlockStars && stars >= def.unlockStars)
    );
    if (def.unlockSource === "starter" || questHit || stageHit || heroHit) {
      cardSet.add(def.id);
      newlyUnlocked.push(def.id);
    }
  }
  s.unlockedCardIds = [...cardSet];
  return newlyUnlocked;
}

function createDefaultSave(): SaveData {
  const base: SaveData = {
    unlocked: {},
    highestLevel: 1,
    campaignGold: 120,
    levelStars: {},
    selectedHeroId: "ranger",
    heroLevels: { ranger: 1, brawler: 1, mage: 1, commander: 1 },
    heroExp: { ranger: 0, brawler: 0, mage: 0, commander: 0 },
    unlockedHeroes: { ranger: true, brawler: false, mage: false, commander: false },
    unlockedCardIds: getInitialUnlockedCardIds(),
    devUnlockAll: false,
  };
  syncMilestoneUnlocks(base);
  return base;
}

function loadSave(): SaveData {
  const def = createDefaultSave();
  try {
    const rawV2 = localStorage.getItem(STORAGE_KEY);
    if (rawV2) {
      const p = JSON.parse(rawV2) as Partial<SaveData>;
      const merged: SaveData = {
        unlocked: p.unlocked ?? {},
        highestLevel: Math.max(1, Math.min(20, Number(p.highestLevel ?? 1))),
        campaignGold: Math.max(0, Math.floor(Number(p.campaignGold ?? 120))),
        levelStars: p.levelStars ?? {},
        selectedHeroId: p.selectedHeroId && HERO_CATALOG[p.selectedHeroId] ? p.selectedHeroId : "ranger",
        heroLevels: { ...def.heroLevels, ...(p.heroLevels ?? {}) },
        heroExp: { ...def.heroExp, ...(p.heroExp ?? {}) },
        unlockedHeroes: { ...def.unlockedHeroes, ...(p.unlockedHeroes ?? {}), ranger: true },
        unlockedCardIds: Array.from(new Set([...def.unlockedCardIds, ...(p.unlockedCardIds ?? [])])),
        devUnlockAll: Boolean(p.devUnlockAll),
      };
      syncMilestoneUnlocks(merged);
      return merged;
    }
    const rawV1 = localStorage.getItem(STORAGE_KEY_V1);
    if (rawV1) {
      const p1 = JSON.parse(rawV1) as { unlocked?: Partial<Record<UnlockQuestId, boolean>>; highestLevel?: number };
      def.unlocked = p1.unlocked ?? {};
      def.highestLevel = Math.max(1, Math.min(20, Number(p1.highestLevel ?? 1)));
      syncMilestoneUnlocks(def);
    }
  } catch {
    // Ignore storage failures
  }
  return def;
}

function persistSave(save: SaveData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
  } catch {
    // Ignore storage failures in private/restricted browsers
  }
}

const canvas = document.getElementById("game-canvas") as HTMLCanvasElement;
const ctx = canvas.getContext("2d")!;
const assets = new AssetBank();
assets.preloadAll();

const elBaseHpFill = document.getElementById("base-hp-fill") as HTMLDivElement;
const elBaseHpText = document.getElementById("base-hp-text") as HTMLSpanElement;
const elEmergencyBadge = document.getElementById("emergency-badge") as HTMLSpanElement;
const elWallHpFill = document.getElementById("wall-hp-fill") as HTMLDivElement;
const elWallHpText = document.getElementById("wall-hp-text") as HTMLSpanElement;
const elWaveText = document.getElementById("wave-text") as HTMLSpanElement;
const elXuText = document.getElementById("xu-text") as HTMLSpanElement;
const elEnergyText = document.getElementById("energy-text") as HTMLSpanElement;
const elPermStatPill = document.getElementById("perm-stat-pill") as HTMLDivElement;
const elPermStatText = document.getElementById("perm-stat-text") as HTMLSpanElement;
const elHeroHudText = document.getElementById("hero-hud-text") as HTMLSpanElement;
const elWeaponPill = document.getElementById("weapon-pill") as HTMLDivElement;
const elWeaponText = document.getElementById("weapon-text") as HTMLSpanElement;
const elWeaponChip = document.getElementById("weapon-chip") as HTMLSpanElement;
const elLevelSelect = document.getElementById("level-select") as HTMLSelectElement;
const elDeckSelect = document.getElementById("deck-select") as HTMLSelectElement;
const elBtnOpenLobby = document.getElementById("btn-open-lobby") as HTMLButtonElement;
const elBtnViewDeck = document.getElementById("btn-view-deck") as HTMLButtonElement;
const elBtnHudGuide = document.getElementById("btn-hud-guide") as HTMLButtonElement;
const elHudDeckCount = document.getElementById("hud-deck-count") as HTMLSpanElement;
const elBtnSpeed = document.getElementById("btn-speed") as HTMLButtonElement;
const elBtnPause = document.getElementById("btn-pause") as HTMLButtonElement;
const elBtnRestart = document.getElementById("btn-restart") as HTMLButtonElement;
const elWavePreview = document.getElementById("wave-preview-chip") as HTMLSpanElement;
const elBulletTime = document.getElementById("bullettime-chip") as HTMLSpanElement;
const elComboChip = document.getElementById("combo-chip") as HTMLSpanElement;
const elHandTray = document.getElementById("hand-tray") as HTMLDivElement;
const elFxCardLayer = document.getElementById("fx-card-layer") as HTMLDivElement;
const elBtnOpenDeckBar = document.getElementById("btn-open-deck-bar") as HTMLButtonElement;
const elAllyInfoText = document.getElementById("ally-info-text") as HTMLSpanElement;
const elBtnDrawPile = document.getElementById("btn-draw-pile") as HTMLButtonElement;
const elDrawPileIcon = document.getElementById("draw-pile-icon") as HTMLSpanElement;
const elDrawPileCount = document.getElementById("draw-pile-count") as HTMLSpanElement;
const elDrawPileSub = document.getElementById("draw-pile-sub") as HTMLSpanElement;
const elBtnDiscardPile = document.getElementById("btn-discard-pile") as HTMLButtonElement;
const elDiscardPilePreview = document.getElementById("discard-pile-preview") as HTMLDivElement;
const elDiscardPileCount = document.getElementById("discard-pile-count") as HTMLSpanElement;
const elMeleeStep = document.getElementById("melee-step-text") as HTMLSpanElement;

const elBtnLeft = document.getElementById("btn-left") as HTMLButtonElement;
const elBtnRight = document.getElementById("btn-right") as HTMLButtonElement;
const elBtnPlatform = document.getElementById("btn-platform") as HTMLButtonElement;
const elBtnMelee = document.getElementById("btn-melee") as HTMLButtonElement;
const elBtnHeroSkill = document.getElementById("btn-hero-skill") as HTMLButtonElement;
const elSkillCdText = document.getElementById("skill-cd-text") as HTMLSpanElement;
const elBtnSlowMo = document.getElementById("btn-slowmo") as HTMLButtonElement;
const elBtnOpenShop = document.getElementById("btn-open-shop") as HTMLButtonElement;
const elBtnOpenGuide = document.getElementById("btn-open-guide") as HTMLButtonElement;

const elPrepBanner = document.getElementById("prep-banner") as HTMLDivElement;
const elPrepBannerTitle = document.getElementById("prep-banner-title") as HTMLElement;
const elPrepBannerSub = document.getElementById("prep-banner-sub") as HTMLSpanElement;
const elBtnPrepGuide = document.getElementById("btn-prep-guide") as HTMLButtonElement;
const elBtnPrepShop = document.getElementById("btn-prep-shop") as HTMLButtonElement;
const elBtnStartBattle = document.getElementById("btn-start-battle") as HTMLButtonElement;

const elShopModal = document.getElementById("shop-modal") as HTMLElement;
const elShopTitle = document.getElementById("shop-title") as HTMLHeadingElement;
const elShopSubtitle = document.getElementById("shop-subtitle") as HTMLParagraphElement;
const elShopXuVal = document.getElementById("shop-xu-val") as HTMLElement;
const elShopOffers = document.getElementById("shop-offers") as HTMLDivElement;
const elBtnMinimizeShop = document.getElementById("btn-minimize-shop") as HTMLButtonElement;
const elBtnShopViewDeck = document.getElementById("btn-shop-view-deck") as HTMLButtonElement;
const elBtnReroll = document.getElementById("btn-reroll") as HTMLButtonElement;
const elBtnRepairWall = document.getElementById("btn-repair-wall") as HTMLButtonElement;
const elBtnHireRifleman = document.getElementById("btn-hire-rifleman") as HTMLButtonElement;
const elBtnHireEngineer = document.getElementById("btn-hire-engineer") as HTMLButtonElement;
const elBtnHireShield = document.getElementById("btn-hire-shield") as HTMLButtonElement;
const elDeckCountText = document.getElementById("deck-count-text") as HTMLSpanElement;
const elSellDrawer = document.getElementById("sell-drawer") as HTMLDetailsElement;
const elSellList = document.getElementById("sell-list") as HTMLDivElement;
const elShopStatusMsg = document.getElementById("shop-status-msg") as HTMLDivElement;
const elBtnNextWave = document.getElementById("btn-next-wave") as HTMLButtonElement;

const elResultModal = document.getElementById("result-modal") as HTMLElement;
const elResultTitle = document.getElementById("result-title") as HTMLHeadingElement;
const elResultSummary = document.getElementById("result-summary") as HTMLParagraphElement;
const elResultUnlocks = document.getElementById("result-unlocks") as HTMLDivElement;
const elBtnResultLobby = document.getElementById("btn-result-lobby") as HTMLButtonElement;
const elBtnRetryLevel = document.getElementById("btn-retry-level") as HTMLButtonElement;
const elBtnNextLevel = document.getElementById("btn-next-level") as HTMLButtonElement;

const elLobbyScreen = document.getElementById("lobby-screen") as HTMLElement;
const elLobbyGoldPill = document.getElementById("lobby-gold-pill") as HTMLSpanElement;
const elLobbyStarsPill = document.getElementById("lobby-stars-pill") as HTMLSpanElement;
const elLobbyHeroPill = document.getElementById("lobby-hero-pill") as HTMLSpanElement;
const elBtnDevUnlock = document.getElementById("btn-dev-unlock") as HTMLButtonElement;
const elBtnLobbyClose = document.getElementById("btn-lobby-close") as HTMLButtonElement;
const elLobbyTabs = document.getElementById("lobby-tabs") as HTMLDivElement;
const elLobbyBody = document.getElementById("lobby-body") as HTMLDivElement;

const elDeckModal = document.getElementById("deck-modal") as HTMLElement;
const elDeckModalTitle = document.getElementById("deck-modal-title") as HTMLHeadingElement;
const elDeckModalSubtitle = document.getElementById("deck-modal-subtitle") as HTMLParagraphElement;
const elBtnCloseDeck = document.getElementById("btn-close-deck") as HTMLButtonElement;
const elDeckTabs = document.getElementById("deck-tabs") as HTMLDivElement;
const elTabCountAll = document.getElementById("tab-count-all") as HTMLSpanElement;
const elTabCountDraw = document.getElementById("tab-count-draw") as HTMLSpanElement;
const elTabCountHand = document.getElementById("tab-count-hand") as HTMLSpanElement;
const elTabCountDiscard = document.getElementById("tab-count-discard") as HTMLSpanElement;
const elCatalogSubbar = document.getElementById("catalog-subbar") as HTMLDivElement;
const elCatalogDomainTabs = document.getElementById("catalog-domain-tabs") as HTMLDivElement;
const elBtnUseCatalogDomain = document.getElementById("btn-use-catalog-domain") as HTMLButtonElement;
const elDeckModalGrid = document.getElementById("deck-modal-grid") as HTMLDivElement;

const elGuideModal = document.getElementById("guide-modal") as HTMLElement;
const elBtnCloseGuide = document.getElementById("btn-close-guide") as HTMLButtonElement;
const elGuideTabs = document.getElementById("guide-tabs") as HTMLDivElement;
const elGuideBody = document.getElementById("guide-body") as HTMLDivElement;
const elBtnGuideGotIt = document.getElementById("btn-guide-got-it") as HTMLButtonElement;

for (const lvl of LEVELS) {
  const opt = document.createElement("option");
  opt.value = String(lvl.id);
  opt.textContent = `Màn ${lvl.id} · ${lvl.name}`;
  elLevelSelect.appendChild(opt);
}

const COMBAT_PACE_SCALE = 0.72;
const SPEED_OPTIONS = [0.75, 1, 1.5, 2] as const;

let saveData = loadSave();
let currentLevelId = 1;
let currentDomain: Domain = "weapon";
let lobbyOpen = true;
type LobbyTab = "campaign" | "heroes" | "collection";
let lobbyTab: LobbyTab = "campaign";
let lobbyCollectionFilter: Domain | "all" = "all";
let lobbySelectedCampaignDomain: Domain = "weapon";
let matchSeed = 20261204;
let actionRng = new SeededRng(matchSeed + 77);

function activeUnlockedCardIds(): readonly string[] {
  return saveData.devUnlockAll ? Object.keys(CARD_CATALOG) : saveData.unlockedCardIds;
}

function isHeroAccessible(h: HeroId): boolean {
  return saveData.devUnlockAll || Boolean(saveData.unlockedHeroes[h]);
}

let state: MatchState = createMatch({
  levelId: currentLevelId,
  domain: currentDomain,
  seed: matchSeed,
  heroId: isHeroAccessible(saveData.selectedHeroId) ? saveData.selectedHeroId : "ranger",
  heroLevel: saveData.heroLevels[saveData.selectedHeroId] ?? 1,
  unlockedCardIds: activeUnlockedCardIds(),
  unlockedQuests: saveData.unlocked,
  startInPrep: true,
});

type DeckModalTab = "all" | "draw" | "hand" | "discard" | "catalog";

const renderer = new GameRenderer();
let speedMult: number = 1;
let paused = false;
let slowMoToggle = false;
let rightMouseSlow = false;
let hoveredCardUid: string | null = null;
let shopNotice = "";
let lastUiSignature = "";
let lastShopSignature = "";
let resultShown = false;
const knownHandUids = new Set<string>();
let justMergedUid: string | null = null;
let lastHandWave = 0;
let deckModalOpen = false;
let deckModalTab: DeckModalTab = "all";
let guideModalOpen = false;
let guideModalTab: GuideTab = "loop";
let catalogDomain: Domain = currentDomain;
let selectedReplaceUid: string | null = null;
let lastDiscardTopUid = "";
let shopOpenFromBattle = false;
let shopMinimized = false;
let waveClearBreather = 0;
let lastObservedPhase: MatchPhase = state.phase;

const keys = {
  left: false,
  right: false,
  meleeQueued: false,
};
let onPlatform = false;

function isSlowMoActive(): boolean {
  return state.phase === "wave" && (slowMoToggle || rightMouseSlow);
}

function startNewMatch(levelId: number, domain: Domain, seedOffset = 0): void {
  currentLevelId = levelId;
  currentDomain = domain;
  const heroId: HeroId = isHeroAccessible(saveData.selectedHeroId) ? saveData.selectedHeroId : "ranger";
  const heroLevel = saveData.heroLevels[heroId] ?? 1;
  matchSeed = (20261204 + levelId * 131 + seedOffset) >>> 0;
  actionRng = new SeededRng(matchSeed + 77);
  state = createMatch({
    levelId,
    domain,
    seed: matchSeed,
    heroId,
    heroLevel,
    unlockedCardIds: activeUnlockedCardIds(),
    unlockedQuests: saveData.unlocked,
    startInPrep: true,
  });
  renderer.reset(domain);
  hoveredCardUid = null;
  slowMoToggle = false;
  rightMouseSlow = false;
  shopNotice = "";
  paused = false;
  onPlatform = false;
  resultShown = false;
  lastUiSignature = "";
  lastShopSignature = "";
  knownHandUids.clear();
  justMergedUid = null;
  lastHandWave = 0;
  deckModalOpen = false;
  guideModalOpen = false;
  lobbyOpen = false;
  catalogDomain = domain;
  selectedReplaceUid = null;
  lastDiscardTopUid = "";
  shopOpenFromBattle = false;
  shopMinimized = false;
  waveClearBreather = 0;
  lastObservedPhase = state.phase;
  elHandTray.innerHTML = "";
  elFxCardLayer.innerHTML = "";
  elDiscardPilePreview.innerHTML = "";
  elLevelSelect.value = String(levelId);
  elDeckSelect.value = domain;
  elResultModal.classList.add("hidden");
  elShopModal.classList.add("hidden");
  elPrepBanner.classList.add("hidden");
  elDeckModal.classList.add("hidden");
  elGuideModal.classList.add("hidden");
  elLobbyScreen.classList.add("hidden");
  syncUi();
}

function getWeakestCardUid(s: MatchState): string | undefined {
  const all = [...s.drawPile, ...s.discardPile, ...s.hand];
  if (all.length === 0) return undefined;
  let weakest = all[0];
  let bestScore = cardRating(getCardDef(weakest.defId), weakest.tier);
  for (const c of all) {
    const r = cardRating(getCardDef(c.defId), c.tier);
    if (r < bestScore) {
      bestScore = r;
      weakest = c;
    }
  }
  return weakest.uid;
}

function castGlowColorForCard(defId: string): string {
  const def = getCardDef(defId);
  if (def.element === "fire") return "#ff7b29";
  if (def.element === "ice") return "#5ce1ff";
  if (def.element === "lightning") return "#df8eff";
  if (def.domain === "weapon") return "#ffa238";
  if (def.domain === "spell") return "#c87eff";
  if (def.domain === "soldier") return "#58e884";
  return "#ffe066";
}

function spawnCardCastFx(card: CardInstance, sourceEl: HTMLElement | null): void {
  if (!sourceEl) return;
  const rect = sourceEl.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return;

  const glowCol = castGlowColorForCard(card.defId);
  const canvasRect = canvas.getBoundingClientRect();
  const targetX = canvasRect.left + canvasRect.width * 0.24;
  const castDx = Math.max(-220, Math.min(220, Math.round(targetX - (rect.left + rect.width * 0.5))));

  const ring = document.createElement("div");
  ring.className = "card-cast-ring";
  ring.style.left = `${rect.left}px`;
  ring.style.top = `${rect.top}px`;
  ring.style.width = `${rect.width}px`;
  ring.style.height = `${rect.height}px`;
  ring.style.setProperty("--cast-glow", glowCol);

  const ghost = sourceEl.cloneNode(true) as HTMLElement;
  ghost.className = `card-tile ${card.tier} card-cast-ghost`;
  ghost.querySelector(".btn-merge")?.remove();
  ghost.style.left = `${rect.left}px`;
  ghost.style.top = `${rect.top}px`;
  ghost.style.width = `${rect.width}px`;
  ghost.style.height = `${rect.height}px`;
  ghost.style.setProperty("--cast-glow", glowCol);
  ghost.style.setProperty("--cast-dx", `${castDx}px`);

  elFxCardLayer.append(ring, ghost);
  window.setTimeout(() => {
    ring.remove();
    ghost.remove();
  }, 420);
}

function playCardDirect(uid: string): void {
  if (state.phase !== "wave") return;
  const cardBefore = state.hand.find((c) => c.uid === uid);
  const sourceEl = elHandTray.querySelector<HTMLElement>(`[data-uid="${uid}"]`);
  const res = dispatchAction(state, { type: "PLAY_CARD", uid }, actionRng);
  if (res.ok) {
    if (cardBefore) spawnCardCastFx(cardBefore, sourceEl);
    if (hoveredCardUid === uid) hoveredCardUid = null;
  }
  lastUiSignature = "";
  syncUi();
}

function spawnCardMergeDomFx(
  defId: string,
  newTier: Rarity,
  rectA: DOMRect | null,
  rectB: DOMRect | null,
  tileA: HTMLElement | null,
  tileB: HTMLElement | null,
): void {
  const glow = newTier === "awakened" ? "#5ef2ff" : newTier === "vip" ? "#ffe066" : newTier === "epic" ? "#c87eff" : "#4bb8f5";
  const trayRect = elHandTray.getBoundingClientRect();
  const cx = rectA && rectB
    ? (rectA.left + rectA.width * 0.5 + rectB.left + rectB.width * 0.5) * 0.5
    : trayRect.left + trayRect.width * 0.5;
  const cy = rectA
    ? rectA.top + rectA.height * 0.45
    : trayRect.top + trayRect.height * 0.5;

  const cleanup: HTMLElement[] = [];

  if (newTier === "epic" || newTier === "vip" || newTier === "awakened") {
    const flash = document.createElement("div");
    flash.className = "merge-screen-flash";
    flash.style.setProperty("--merge-glow", glow);
    elFxCardLayer.appendChild(flash);
    cleanup.push(flash);
  }

  for (const [srcRect, srcTile, rot] of [
    [rectA, tileA, "-7deg"],
    [rectB, tileB, "7deg"],
  ] as const) {
    if (!srcRect || !srcTile || srcRect.width <= 0) continue;
    const ghost = srcTile.cloneNode(true) as HTMLElement;
    ghost.className = `card-tile ${newTier} merge-fly-card`;
    ghost.querySelector(".btn-merge")?.remove();
    const dx = Math.round(cx - (srcRect.left + srcRect.width * 0.5));
    ghost.style.left = `${srcRect.left}px`;
    ghost.style.top = `${srcRect.top}px`;
    ghost.style.width = `${srcRect.width}px`;
    ghost.style.height = `${srcRect.height}px`;
    ghost.style.setProperty("--merge-dx", `${dx}px`);
    ghost.style.setProperty("--merge-rot", rot);
    ghost.style.setProperty("--merge-glow", glow);
    elFxCardLayer.appendChild(ghost);
    cleanup.push(ghost);
  }

  const isHighTier = newTier === "vip" || newTier === "awakened";
  const ringCount = newTier === "awakened" ? 4 : newTier === "vip" ? 3 : newTier === "epic" ? 2 : 1;
  for (let i = 0; i < ringCount; i++) {
    const ring = document.createElement("div");
    ring.className = `merge-burst-ring ${newTier}`;
    ring.style.left = `${cx}px`;
    ring.style.top = `${cy}px`;
    ring.style.setProperty("--merge-glow", i === 0 ? "#ffffff" : glow);
    ring.style.setProperty("--ring-scale", String((isHighTier ? 3.2 : newTier === "epic" ? 2.4 : 1.75) + i * 0.55));
    ring.style.setProperty("--ring-delay", `${150 + i * 95}ms`);
    ring.style.setProperty("--ring-dur", `${isHighTier ? 0.85 : 0.62}s`);
    elFxCardLayer.appendChild(ring);
    cleanup.push(ring);
  }

  const sparkCount = newTier === "awakened" ? 26 : newTier === "vip" ? 20 : newTier === "epic" ? 14 : 8;
  for (let s = 0; s < sparkCount; s++) {
    const sp = document.createElement("div");
    sp.className = "merge-spark";
    sp.style.left = `${cx}px`;
    sp.style.top = `${cy}px`;
    sp.style.setProperty("--merge-glow", s % 3 === 0 ? "#ffffff" : glow);
    sp.style.setProperty("--spark-ang", `${Math.round((s / sparkCount) * 360)}deg`);
    sp.style.setProperty("--spark-dist", `${(isHighTier ? 135 : newTier === "epic" ? 102 : 76) + (s % 3) * 18}px`);
    sp.style.setProperty("--spark-delay", `${140 + (s % 4) * 35}ms`);
    sp.style.setProperty("--spark-dur", `${isHighTier ? 0.72 : 0.54}s`);
    elFxCardLayer.appendChild(sp);
    cleanup.push(sp);
  }

  const def = getCardDef(defId);
  const banner = document.createElement("div");
  banner.className = `merge-banner ${newTier}`;
  banner.style.left = `${Math.max(150, Math.min(window.innerWidth - 150, cx))}px`;
  banner.style.top = `${Math.max(60, cy - 42)}px`;
  banner.style.setProperty("--merge-glow", glow);
  banner.style.setProperty("--banner-dur", newTier === "awakened" ? "1.65s" : newTier === "vip" ? "1.35s" : "1.0s");
  banner.textContent = newTier === "awakened"
    ? `💎 THỨC TỈNH CẤP 5: ${CARD_SHORT_NAMES[def.id] ?? def.name}!`
    : newTier === "vip"
      ? `👑 ĐỘT PHÁ VIP: ${CARD_SHORT_NAMES[def.id] ?? def.name}!`
      : newTier === "epic"
        ? `⚡ HỢP NHẤT ★★★ SỬ THI: ${CARD_SHORT_NAMES[def.id] ?? def.name}`
        : `✦ GỘP ★★ HIẾM: ${CARD_SHORT_NAMES[def.id] ?? def.name}`;
  elFxCardLayer.appendChild(banner);
  cleanup.push(banner);

  window.setTimeout(() => {
    for (const node of cleanup) node.remove();
  }, isHighTier ? 1650 : 1200);
}

function mergePairForCard(card: CardInstance): void {
  if (state.phase !== "prep" && state.phase !== "wave" && state.phase !== "shop") return;
  const partner = state.hand.find((c) => c.uid !== card.uid && canMerge(card, c));
  if (!partner) return;
  const tileA = elHandTray.querySelector<HTMLElement>(`[data-uid="${card.uid}"]`);
  const tileB = elHandTray.querySelector<HTMLElement>(`[data-uid="${partner.uid}"]`);
  const rectA = tileA?.getBoundingClientRect() ?? null;
  const rectB = tileB?.getBoundingClientRect() ?? null;
  const prevUids = new Set(state.hand.map((c) => c.uid));
  const res = dispatchAction(state, { type: "MERGE_CARDS", uidA: card.uid, uidB: partner.uid }, actionRng);
  if (res.ok) {
    const mergedCard = state.hand.find((c) => !prevUids.has(c.uid));
    justMergedUid = mergedCard?.uid ?? null;
    if (mergedCard) {
      spawnCardMergeDomFx(mergedCard.defId, mergedCard.tier, rectA, rectB, tileA, tileB);
    }
    lastShopSignature = "";
  }
  lastUiSignature = "";
  syncUi();
}

function triggerExtraDraw(): void {
  if (state.phase !== "wave") return;
  const res = dispatchAction(state, { type: "DRAW_CARD" }, actionRng);
  if (res.ok) {
    lastUiSignature = "";
    syncUi();
  } else {
    openDeckModal("draw");
  }
}

function cardArtUrl(defId: string): string {
  return (ASSET_PATHS.cards as Record<string, string>)[defId] ?? `./assets/cards/${defId}.png`;
}

const TIER_SORT_RANK: Readonly<Record<Rarity, number>> = {
  awakened: 4,
  vip: 3,
  epic: 2,
  rare: 1,
  common: 0,
};

interface VisualCardOptions {
  titleText?: string;
  zoneLabel?: string;
  zoneClass?: string;
  extraClass?: string;
  rechargeLeft?: number;
}

function buildStaticVisualCard(defId: string, tier: Rarity, opts: VisualCardOptions = {}): HTMLDivElement {
  const def = getCardDef(defId);
  const el = document.createElement("div");
  el.className = `card-tile ${tier}${def.consumeOnPlay ? " consume-card" : ""}${opts.extraClass ? ` ${opts.extraClass}` : ""}`;
  const statText = opts.rechargeLeft && opts.rechargeLeft > 0
    ? `Nạp lại: ${opts.rechargeLeft} đợt`
    : formatCardLiveStats(def.id, tier);
  const zoneHtml = opts.zoneLabel
    ? `<span class="card-zone-pill${opts.zoneClass ? ` ${opts.zoneClass}` : ""}">${opts.zoneLabel}</span>`
    : def.consumeOnPlay
      ? `<span class="card-consume-pill">🔥 Vĩnh viễn</span>`
      : "";

  el.innerHTML = `
    <div class="card-art-wrap">
      <img class="card-art" src="${cardArtUrl(def.id)}" alt="${def.name}" loading="eager" />
      <span class="card-cost-pill">⚡${def.energyCost}${def.recharge > 0 ? ` · ⏳${def.recharge}` : ""}</span>
      <span class="card-tier-pill">${TIER_STAR_LABELS[tier]}</span>
      ${zoneHtml}
    </div>
    <div class="card-body">
      <div class="card-name">${opts.titleText ?? def.name}</div>
      <div class="card-stat">${statText}</div>
      <div class="card-desc">${CARD_DESCRIPTIONS[def.id] ?? def.role}</div>
    </div>
  `;
  return el;
}

function createCardTileElement(card: CardInstance): HTMLDivElement {
  const def = getCardDef(card.defId);
  const tile = document.createElement("div");
  tile.dataset.uid = card.uid;
  tile.addEventListener("mouseenter", () => { hoveredCardUid = card.uid; });
  tile.addEventListener("mouseleave", () => { if (hoveredCardUid === card.uid) hoveredCardUid = null; });
  tile.addEventListener("click", () => playCardDirect(card.uid));
  tile.addEventListener("animationend", (ev) => {
    if (ev.animationName === "cardDealIn") tile.classList.remove("card-entering");
    if (ev.animationName === "cardMergeAscend") tile.classList.remove("card-merged-pop");
  });

  const artWrap = document.createElement("div");
  artWrap.className = "card-art-wrap";
  artWrap.innerHTML = `
    <img class="card-art" src="${cardArtUrl(def.id)}" alt="${def.name}" loading="eager" />
    <span class="card-cost-pill">⚡${def.energyCost}</span>
    <span class="card-tier-pill">${TIER_STAR_LABELS[card.tier]}</span>
    ${def.consumeOnPlay ? `<span class="card-consume-pill">🔥 Vĩnh viễn</span>` : ""}
  `;

  const body = document.createElement("div");
  body.className = "card-body";
  const name = document.createElement("div");
  name.className = "card-name";
  const stat = document.createElement("div");
  stat.className = "card-stat";
  const desc = document.createElement("div");
  desc.className = "card-desc";
  desc.textContent = CARD_DESCRIPTIONS[def.id] ?? def.role;
  body.append(name, stat, desc);

  tile.append(artWrap, body);
  return tile;
}

function renderHandTray(): void {
  if (lastHandWave !== state.wave) {
    knownHandUids.clear();
    lastHandWave = state.wave;
  }

  elHandTray.style.setProperty("--hand-cols", String(Math.max(5, state.hand.length)));
  elHandTray.classList.toggle("compact", state.hand.length >= 8);

  const mergePairs = findMergeablePairs(state.hand);
  const mergeIds = new Set<string>();
  for (const [a, b] of mergePairs) {
    mergeIds.add(a.uid);
    mergeIds.add(b.uid);
  }

  const existingTiles = new Map<string, HTMLDivElement>();
  for (const child of Array.from(elHandTray.children)) {
    const el = child as HTMLDivElement;
    if (el.dataset.uid) existingTiles.set(el.dataset.uid, el);
  }
  const activeUids = new Set(state.hand.map((c) => c.uid));
  for (const [uid, el] of existingTiles.entries()) {
    if (!activeUids.has(uid)) {
      el.remove();
      knownHandUids.delete(uid);
      existingTiles.delete(uid);
    }
  }

  let staggerCount = 0;
  const canMergePhase = state.phase === "prep" || state.phase === "wave" || state.phase === "shop";
  state.hand.forEach((card, index) => {
    const def = getCardDef(card.defId);
    const playable = canPlayCard(state, card.uid);
    const partner = state.hand.find((c) => c.uid !== card.uid && canMerge(card, c));

    let tile = existingTiles.get(card.uid);
    if (!tile) {
      tile = createCardTileElement(card);
    }

    const keepEntering = tile.classList.contains("card-entering");
    const keepMerged = tile.classList.contains("card-merged-pop");
    tile.className = `card-tile ${card.tier}${def.consumeOnPlay ? " consume-card" : ""}${mergeIds.has(card.uid) ? " merge-candidate" : ""}${card.rechargeLeft > 0 ? " recharging" : ""}${!playable.ok ? " unaffordable" : ""}`;
    if (keepEntering) tile.classList.add("card-entering");
    if (keepMerged) tile.classList.add("card-merged-pop");

    const keyLabel = index === 9 ? "0" : String(index + 1);
    const shortName = CARD_SHORT_NAMES[def.id] ?? def.name;
    const compactStat = card.rechargeLeft > 0
      ? `Nạp ${card.rechargeLeft}đ`
      : formatCardCompactStat(def.id, card.tier);
    tile.title = `${def.name} (${TIER_STAR_LABELS[card.tier]}) · ⚡${def.energyCost} — ${formatCardLiveStats(def.id, card.tier)} (${CARD_DESCRIPTIONS[def.id] ?? def.role}). Phím [${keyLabel}]`;

    const tierEl = tile.querySelector(".card-tier-pill") as HTMLSpanElement;
    if (tierEl) tierEl.textContent = TIER_SHORT_BADGES[card.tier];
    const nameEl = tile.querySelector(".card-name") as HTMLDivElement;
    nameEl.textContent = `${keyLabel}. ${shortName}`;
    const statEl = tile.querySelector(".card-stat") as HTMLDivElement;
    statEl.textContent = compactStat;

    const existingMergeBtn = tile.querySelector(".btn-merge");
    if (partner) {
      if (!existingMergeBtn) {
        const btnMerge = document.createElement("button");
        btnMerge.type = "button";
        btnMerge.className = "btn-merge";
        btnMerge.textContent = "⚡ Gộp";
        btnMerge.title = "Gộp 2 lá giống nhau thành cấp cao hơn (2→1)";
        btnMerge.disabled = !canMergePhase;
        btnMerge.addEventListener("click", (e) => {
          e.stopPropagation();
          mergePairForCard(card);
        });
        tile.appendChild(btnMerge);
      } else {
        (existingMergeBtn as HTMLButtonElement).disabled = !canMergePhase;
      }
    } else if (existingMergeBtn) {
      existingMergeBtn.remove();
    }

    if (!knownHandUids.has(card.uid)) {
      knownHandUids.add(card.uid);
      if (card.uid === justMergedUid) {
        justMergedUid = null;
        tile.classList.add("card-merged-pop");
      } else {
        tile.style.setProperty("--stagger-ms", `${staggerCount * 65}ms`);
        tile.classList.add("card-entering");
        staggerCount += 1;
      }
    }

    elHandTray.appendChild(tile);
  });
}

function renderShopModal(): void {
  const allCards = [...state.hand, ...state.discardPile, ...state.drawPile];
  if (!selectedReplaceUid || !allCards.some((c) => c.uid === selectedReplaceUid)) {
    selectedReplaceUid = getWeakestCardUid(state) ?? null;
  }

  const sig = `${state.phase}|${state.wave}|${state.xu}|${state.wall.hp}|${state.allies.length}|${state.rerollsThisShop}|${state.shopOffers.map((o) => `${o.defId}:${o.tier}:${o.sold}`).join(",")}|${allCards.map((c) => `${c.uid}:${c.tier}`).join(",")}|${selectedReplaceUid ?? ""}|${shopNotice}`;
  if (sig === lastShopSignature) return;
  lastShopSignature = sig;

  const totalDeck = allCards.length;
  const inBattleWave = state.phase === "wave";
  const inPrep = state.phase === "prep";
  if (inBattleWave) {
    elShopTitle.textContent = `🛒 Cửa Hàng Trong Trận — Đợt ${state.wave}/${state.totalWaves} (Tạm dừng)`;
    elShopSubtitle.textContent = "Dùng xu vừa nhặt được trong trận để mua nốt thẻ từ phiên trước. Trong trận không thể Đổi mới bài.";
  } else if (inPrep) {
    elShopTitle.textContent = `🛒 Cửa Hàng Chuẩn Bị Trước Trận — Đợt 1/${state.totalWaves}`;
    elShopSubtitle.textContent = "Có thể mua bài bằng 40 xu khởi đầu, đổi mới, thuê lính hoặc bấm 'Xem Sân & Ghép' để ghép 2→1 trước khi vào trận.";
  } else {
    elShopTitle.textContent = `Qua Đợt ${state.wave}/${state.totalWaves} — Cửa Hàng Xu`;
    elShopSubtitle.textContent = "Kỹ sư vừa sửa +20 HP căn cứ. Đợt tiếp theo có thể mua bài, sửa tường hoặc thuê lính.";
  }

  elShopXuVal.textContent = String(state.xu);
  elDeckCountText.textContent = String(totalDeck);
  elShopStatusMsg.textContent = shopNotice;

  elBtnMinimizeShop.classList.toggle("hidden", inBattleWave);
  const rerollCost = getRerollCostXu(state.rerollsThisShop);
  if (inBattleWave) {
    elBtnReroll.textContent = "🔒 Không đổi bài trong trận";
    elBtnReroll.disabled = true;
  } else {
    elBtnReroll.textContent = `Đổi mới (${rerollCost} xu)`;
    elBtnReroll.disabled = state.xu < rerollCost;
  }
  elBtnNextWave.textContent = inBattleWave
    ? "↩ QUAY LẠI TRẬN ĐẤU (Esc / M)"
    : inPrep
      ? "⚔ VÀO TRẬN ĐỢT 1 (Enter)"
      : "VÀO ĐỢT TIẾP THEO (Enter)";
  elBtnRepairWall.disabled = state.xu < 15 || state.wall.hp >= state.wall.maxHp;
  elBtnHireRifleman.disabled = state.xu < 40 || state.allies.length >= 6;
  elBtnHireEngineer.disabled = state.xu < 40 || state.allies.length >= 6;
  elBtnHireShield.disabled = state.xu < 60 || state.allies.length >= 6;

  elShopOffers.innerHTML = "";
  const atDeckCap = totalDeck >= MAX_DECK_SIZE;
  if (atDeckCap) elSellDrawer.open = true;
  state.shopOffers.forEach((offer, idx) => {
    const def = getCardDef(offer.defId);
    const card = document.createElement("div");
    card.className = `shop-offer-card ${offer.tier}${def.consumeOnPlay ? " consume-card" : ""}${offer.sold ? " sold" : ""}`;
    card.innerHTML = `
      <div class="card-art-wrap">
        <img class="card-art" src="${cardArtUrl(def.id)}" alt="${def.name}" loading="eager" />
        <span class="card-cost-pill">⚡${def.energyCost}${def.recharge > 0 ? ` · ⏳${def.recharge}` : ""}</span>
        <span class="card-tier-pill">${TIER_STAR_LABELS[offer.tier]}</span>
        ${def.consumeOnPlay ? `<span class="card-consume-pill">🔥 Vĩnh viễn</span>` : ""}
      </div>
      <div class="card-body">
        <div class="card-name">${def.name}</div>
        <div class="card-stat">${formatCardLiveStats(def.id, offer.tier)}</div>
        <div class="card-desc">${CARD_DESCRIPTIONS[def.id] ?? def.role}</div>
      </div>
    `;
    const buyBtn = document.createElement("button");
    buyBtn.type = "button";
    buyBtn.className = atDeckCap ? "btn-action" : "btn-primary";
    buyBtn.textContent = offer.sold
      ? "Đã mua"
      : atDeckCap
        ? `Mua & thay lá đã chọn (${offer.costXu} xu)`
        : `Mua vào Tay (${offer.costXu} xu)`;
    buyBtn.disabled = offer.sold || state.xu < offer.costXu;
    buyBtn.addEventListener("click", () => {
      const replaceUid = atDeckCap ? (selectedReplaceUid ?? getWeakestCardUid(state)) : undefined;
      const res = dispatchAction(state, { type: "BUY_SHOP_CARD", offerIndex: idx, replaceUid }, actionRng);
      shopNotice = res.ok
        ? `Đã mua ${def.name} (${TIER_STAR_LABELS[offer.tier]}) vào tay/đỉnh cọc.`
        : (res.error ?? "Không thể mua");
      syncUi();
    });
    card.appendChild(buyBtn);
    elShopOffers.appendChild(card);
  });

  elSellList.innerHTML = "";
  const sortedDeck = [...allCards].sort((a, b) => {
    const tDiff = TIER_SORT_RANK[a.tier] - TIER_SORT_RANK[b.tier];
    if (tDiff !== 0) return tDiff;
    const da = getCardDef(a.defId);
    const db = getCardDef(b.defId);
    return cardRating(da, a.tier) - cardRating(db, b.tier);
  });
  for (const c of sortedDeck) {
    const def = getCardDef(c.defId);
    const refund = TIER_SELL_REFUND_XU[c.tier];
    const isReplaceTarget = atDeckCap && c.uid === selectedReplaceUid;
    const cardEl = buildStaticVisualCard(c.defId, c.tier, {
      extraClass: `shop-deck-card${isReplaceTarget ? " replace-target" : ""}`,
      zoneLabel: isReplaceTarget ? "Sẽ thay khi mua" : undefined,
      zoneClass: isReplaceTarget ? "zone-replace" : undefined,
      rechargeLeft: c.rechargeLeft,
    });
    cardEl.title = atDeckCap
      ? "Click vào thẻ này để chọn làm lá bị thay khi mua bài mới"
      : `${def.name} (${TIER_STAR_LABELS[c.tier]})`;
    cardEl.addEventListener("click", () => {
      selectedReplaceUid = c.uid;
      lastShopSignature = "";
      renderShopModal();
    });

    const sellBtn = document.createElement("button");
    sellBtn.type = "button";
    sellBtn.className = "btn-sell-card";
    sellBtn.textContent = `Bán (+${refund} xu)`;
    sellBtn.disabled = allCards.length <= MIN_DECK_SIZE;
    sellBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      const res = dispatchAction(state, { type: "SELL_CARD", uid: c.uid }, actionRng);
      shopNotice = res.ok ? `Đã bán ${def.name} (+${res.refundXu} xu).` : (res.error ?? "");
      syncUi();
    });
    cardEl.appendChild(sellBtn);
    elSellList.appendChild(cardEl);
  }
}

function renderResultModal(): void {
  if (resultShown) return;
  resultShown = true;
  elResultModal.classList.remove("hidden");

  for (const [k, v] of Object.entries(state.quests.unlocked)) {
    if (v) saveData.unlocked[k as UnlockQuestId] = true;
  }

  let starsEarned = 0;
  let goldEarned = 0;
  let expEarned = 0;
  const heroId = state.hero.heroId;
  let levelUps = 0;

  if (state.phase === "won") {
    const hpRatio = state.baseHp / Math.max(1, state.maxBaseHp);
    starsEarned = hpRatio >= 0.8 ? 3 : hpRatio >= 0.45 ? 2 : 1;
    saveData.levelStars[currentLevelId] = Math.max(saveData.levelStars[currentLevelId] ?? 0, starsEarned);
    if (currentLevelId >= saveData.highestLevel) {
      saveData.highestLevel = Math.min(20, currentLevelId + 1);
    }
    goldEarned = 25 + currentLevelId * 8 + starsEarned * 10;
    expEarned = 45 + currentLevelId * 10 + starsEarned * 10;
  } else {
    goldEarned = Math.max(8, state.wave * 2);
    expEarned = 15 + state.wave * 3;
  }

  saveData.campaignGold += goldEarned;
  saveData.heroExp[heroId] = (saveData.heroExp[heroId] ?? 0) + expEarned;
  while ((saveData.heroLevels[heroId] ?? 1) < HERO_MAX_LEVEL) {
    const curLv = saveData.heroLevels[heroId] ?? 1;
    const needed = getHeroExpToNext(curLv);
    if (saveData.heroExp[heroId] >= needed) {
      saveData.heroExp[heroId] -= needed;
      saveData.heroLevels[heroId] = curLv + 1;
      levelUps += 1;
    } else {
      break;
    }
  }

  const newlyUnlockedCards = syncMilestoneUnlocks(saveData);
  persistSave(saveData);

  const lvl = getLevel(currentLevelId);
  const heroDef = HERO_CATALOG[heroId];
  if (state.phase === "won") {
    elResultTitle.textContent = `Chiến Thắng Màn ${lvl.id}: ${lvl.name}! (${"⭐".repeat(starsEarned)})`;
    elResultSummary.textContent =
      `Qua ${state.totalWaves} đợt (${state.elapsedTime.toFixed(1)}s) · Thưởng +${goldEarned} Vàng, +${expEarned} EXP cho ${heroDef.name}${levelUps > 0 ? ` (⬆ LÊN LV.${saveData.heroLevels[heroId]}!)` : ""}.`;
    elBtnNextLevel.disabled = currentLevelId >= 20;
  } else {
    elResultTitle.textContent = `Thất Bại ở Đợt ${state.wave}/${state.totalWaves}`;
    elResultSummary.textContent =
      `Căn cứ bị phá hủy sau ${state.elapsedTime.toFixed(1)}s · An ủi +${goldEarned} Vàng, +${expEarned} EXP cho ${heroDef.name}${levelUps > 0 ? ` (⬆ LV.${saveData.heroLevels[heroId]})` : ""}.`;
    elBtnNextLevel.disabled = true;
  }

  elResultUnlocks.innerHTML = "";
  const cardsToShow = newlyUnlockedCards.length > 0
    ? newlyUnlockedCards
    : Object.entries(state.quests.unlocked).filter(([, ok]) => ok).map(([id]) => id);
  if (cardsToShow.length > 0) {
    const label = document.createElement("div");
    label.className = "muted";
    label.textContent = newlyUnlockedCards.length > 0
      ? "🎉 Vừa mở khóa thẻ bài mới (Miễn phí qua mốc):"
      : "Đã mở khóa thẻ bài nhiệm vụ:";
    const row = document.createElement("div");
    row.className = "unlock-cards-row";
    for (const defId of cardsToShow.slice(0, 4)) {
      const def = CARD_CATALOG[defId];
      if (!def) continue;
      row.appendChild(
        buildStaticVisualCard(def.id, def.baseTier, {
          zoneLabel: newlyUnlockedCards.length > 0 ? "Mới mở!" : "Đã mở",
          zoneClass: "zone-unlocked",
        }),
      );
    }
    elResultUnlocks.append(label, row);
  } else {
    elResultUnlocks.textContent = `Tổng sao: ${totalStarsOf(saveData)}/60 ⭐ · Về Sảnh để nâng cấp Tướng hoặc mở khóa thêm trong Kho 36 lá.`;
  }
}

function renderGuideModal(): void {
  if (!guideModalOpen) return;
  for (const btn of Array.from(elGuideTabs.querySelectorAll<HTMLButtonElement>(".guide-tab"))) {
    btn.classList.toggle("active", btn.dataset.gtab === guideModalTab);
  }
  elGuideBody.innerHTML = renderGuideTabHtml(guideModalTab);
}

function openGuideModal(tab: GuideTab = guideModalTab): void {
  if (deckModalOpen) closeDeckModal();
  guideModalTab = tab;
  guideModalOpen = true;
  elGuideModal.classList.remove("hidden");
  renderGuideModal();
  syncUi();
}

function closeGuideModal(): void {
  if (!guideModalOpen) return;
  guideModalOpen = false;
  elGuideModal.classList.add("hidden");
  syncUi();
}

function openDeckModal(tab: DeckModalTab = "all"): void {
  if (guideModalOpen) {
    guideModalOpen = false;
    elGuideModal.classList.add("hidden");
  }
  deckModalTab = tab;
  if (tab !== "catalog") {
    catalogDomain = state.domain;
  }
  deckModalOpen = true;
  elDeckModal.classList.remove("hidden");
  renderDeckModal();
}

function closeDeckModal(): void {
  if (!deckModalOpen) return;
  deckModalOpen = false;
  elDeckModal.classList.add("hidden");
}

function renderDeckModal(): void {
  if (!deckModalOpen) return;
  const allEntries: Array<{ card: CardInstance; zone: "hand" | "draw" | "discard"; zoneLabel: string; zoneClass: string }> = [
    ...state.hand.map((card) => ({ card, zone: "hand" as const, zoneLabel: "🖐 Trên tay", zoneClass: "zone-hand" })),
    ...state.drawPile.map((card) => ({ card, zone: "draw" as const, zoneLabel: "🎴 Chồng rút", zoneClass: "zone-draw" })),
    ...state.discardPile.map((card) => ({ card, zone: "discard" as const, zoneLabel: "♻ Chồng bỏ", zoneClass: "zone-discard" })),
  ];

  elTabCountAll.textContent = String(allEntries.length);
  elTabCountDraw.textContent = String(state.drawPile.length);
  elTabCountHand.textContent = String(state.hand.length);
  elTabCountDiscard.textContent = String(state.discardPile.length);

  for (const btn of Array.from(elDeckTabs.querySelectorAll<HTMLButtonElement>(".deck-tab"))) {
    btn.classList.toggle("active", btn.dataset.tab === deckModalTab);
  }

  const tierCounts: Record<Rarity, number> = { common: 0, rare: 0, epic: 0, vip: 0, awakened: 0 };
  for (const entry of allEntries) tierCounts[entry.card.tier] += 1;

  if (deckModalTab === "catalog") {
    elDeckModalTitle.textContent = `📚 Thư Viện 36 Thẻ Bài — Hệ ${DOMAIN_LABELS[catalogDomain]}`;
    elDeckModalSubtitle.textContent = "Mỗi trận chỉ dùng 1 Deck chuyên biệt cùng hệ (không trộn chéo giữa 4 hệ).";
    elCatalogSubbar.classList.remove("hidden");
  } else {
    elDeckModalTitle.textContent = `${DOMAIN_ICONS[state.domain]} Bộ Bài Chuyên: ${DOMAIN_LABELS[state.domain]} (${allEntries.length} lá)`;
    elDeckModalSubtitle.textContent = `Phân bổ: ${tierCounts.common} Thường · ${tierCounts.rare} Hiếm · ${tierCounts.epic} Sử thi · ${tierCounts.vip} VIP · ${tierCounts.awakened} Thức Tỉnh`;
    elCatalogSubbar.classList.add("hidden");
  }

  for (const pill of Array.from(elCatalogDomainTabs.querySelectorAll<HTMLButtonElement>(".domain-pill"))) {
    pill.classList.toggle("active", pill.dataset.domain === catalogDomain);
  }
  const sameDomain = catalogDomain === state.domain;
  elBtnUseCatalogDomain.disabled = sameDomain;
  elBtnUseCatalogDomain.textContent = sameDomain
    ? "Đang sử dụng Deck này"
    : `Chuyển sang Deck ${DOMAIN_LABELS[catalogDomain]}`;

  elDeckModalGrid.innerHTML = "";

  if (deckModalTab === "catalog") {
    const starter = buildStarterDeck(catalogDomain, 1, activeUnlockedCardIds());
    const starterCount = new Map<string, number>();
    for (const c of starter) {
      starterCount.set(c.defId, (starterCount.get(c.defId) ?? 0) + 1);
    }
    const unlockedSet = new Set(activeUnlockedCardIds());
    const domainDefs = Object.values(CARD_CATALOG)
      .filter((d) => d.domain === catalogDomain)
      .sort((a, b) => TIER_SORT_RANK[a.baseTier] - TIER_SORT_RANK[b.baseTier] || a.energyCost - b.energyCost);

    for (const def of domainDefs) {
      const isUnlocked = unlockedSet.has(def.id);
      const countInStarter = starterCount.get(def.id) ?? 0;
      let zoneLabel = formatCardUnlockRequirement(def);
      let zoneClass = isUnlocked ? "zone-unlocked" : "zone-locked";
      if (isUnlocked && countInStarter > 0) {
        zoneLabel = `Khởi đầu ×${countInStarter}`;
        zoneClass = "zone-hand";
      } else if (isUnlocked) {
        zoneLabel = def.baseTier === "vip" ? "✅ Đã mở (VIP)" : "✅ Đã mở";
      } else {
        zoneLabel = `🔒 ${zoneLabel}`;
      }

      const cardEl = buildStaticVisualCard(def.id, def.baseTier, {
        extraClass: `deck-view-card${!isUnlocked ? " locked-quest" : ""}`,
        zoneLabel,
        zoneClass,
      });
      if (!isUnlocked && def.unlockQuest && QUEST_UNLOCK_LABELS[def.unlockQuest]) {
        cardEl.title = `Mở khóa: ${formatCardUnlockRequirement(def)} (${QUEST_UNLOCK_LABELS[def.unlockQuest]})`;
      }
      elDeckModalGrid.appendChild(cardEl);
    }
    return;
  }

  let list: Array<{ card: CardInstance; zoneLabel: string; zoneClass: string; handSlot?: number }> = [];
  if (deckModalTab === "all") {
    list = [...allEntries].sort((a, b) => {
      const tDiff = TIER_SORT_RANK[b.card.tier] - TIER_SORT_RANK[a.card.tier];
      if (tDiff !== 0) return tDiff;
      const da = getCardDef(a.card.defId);
      const db = getCardDef(b.card.defId);
      return da.energyCost - db.energyCost || da.id.localeCompare(db.id);
    });
  } else if (deckModalTab === "draw") {
    list = [...state.drawPile]
      .sort((a, b) => {
        const tDiff = TIER_SORT_RANK[b.tier] - TIER_SORT_RANK[a.tier];
        if (tDiff !== 0) return tDiff;
        return a.defId.localeCompare(b.defId);
      })
      .map((card) => ({ card, zoneLabel: "🎴 Chồng rút", zoneClass: "zone-draw" }));
  } else if (deckModalTab === "hand") {
    list = state.hand.map((card, idx) => ({
      card,
      zoneLabel: `🖐 Ô #${idx + 1}`,
      zoneClass: "zone-hand",
      handSlot: idx + 1,
    }));
  } else {
    list = [...state.discardPile]
      .reverse()
      .map((card) => ({ card, zoneLabel: "♻ Chồng bỏ", zoneClass: "zone-discard" }));
  }

  if (list.length === 0) {
    const empty = document.createElement("div");
    empty.className = "deck-empty-state";
    empty.textContent = deckModalTab === "discard"
      ? "Chồng bỏ đang trống (các lá bài đã đánh trong lượt sẽ nằm ở đây trước khi xào lại)."
      : "Không có thẻ bài nào trong mục này.";
    elDeckModalGrid.appendChild(empty);
    return;
  }

  for (const item of list) {
    const def = getCardDef(item.card.defId);
    const titleText = item.handSlot ? `${item.handSlot}. ${def.name}` : def.name;
    const playableNow = item.handSlot !== undefined && state.phase === "wave" && canPlayCard(state, item.card.uid).ok;
    const cardEl = buildStaticVisualCard(item.card.defId, item.card.tier, {
      titleText,
      extraClass: `deck-view-card${item.card.rechargeLeft > 0 ? " recharging" : ""}`,
      zoneLabel: item.zoneLabel,
      zoneClass: item.zoneClass,
      rechargeLeft: item.card.rechargeLeft,
    });
    if (playableNow) {
      cardEl.title = `Click để đánh ngay ${def.name} (⚡${def.energyCost})`;
      cardEl.addEventListener("click", () => {
        closeDeckModal();
        playCardDirect(item.card.uid);
      });
    }
    elDeckModalGrid.appendChild(cardEl);
  }
}

function formatWavePreview(s: MatchState): string {
  const nextWaveNum = s.phase === "shop" ? Math.min(s.totalWaves, s.wave + 1) : s.wave;
  const w = previewWave(s.levelId, nextWaveNum);
  if (!w) return `Đợt ${s.wave}/${s.totalWaves}`;
  const parts: string[] = [];
  for (const k of ["raptor", "spitter", "pachy", "trex", "pterodactyl", "ankylosaurus"] as const) {
    if ((w.counts[k] ?? 0) > 0) parts.push(`${w.counts[k]} ${ENEMY_LABELS[k]}`);
  }
  if (w.hasBoss) parts.push("BOSS");
  return `Đợt ${nextWaveNum}: ${parts.join(", ")}`;
}

function triggerHeroSkill(): void {
  if (lobbyOpen || guideModalOpen || deckModalOpen || shopOpenFromBattle) return;
  const res = dispatchAction(state, { type: "USE_HERO_SKILL" }, actionRng);
  if (res.ok) {
    lastUiSignature = "";
    syncUi();
  }
}

function openLobby(tab: LobbyTab = lobbyTab): void {
  if (deckModalOpen) closeDeckModal();
  if (guideModalOpen) closeGuideModal();
  shopOpenFromBattle = false;
  lobbyTab = tab;
  lobbyOpen = true;
  elLobbyScreen.classList.remove("hidden");
  renderLobby();
  syncUi();
}

function closeLobby(): void {
  if (!lobbyOpen) return;
  lobbyOpen = false;
  elLobbyScreen.classList.add("hidden");
  syncUi();
}

function renderLobby(): void {
  if (!lobbyOpen) return;
  const stars = totalStarsOf(saveData);
  const selHeroId: HeroId = isHeroAccessible(saveData.selectedHeroId) ? saveData.selectedHeroId : "ranger";
  const selHero = HERO_CATALOG[selHeroId];
  const selLv = saveData.heroLevels[selHeroId] ?? 1;

  elLobbyGoldPill.textContent = `🪙 ${saveData.campaignGold} Vàng`;
  elLobbyStarsPill.textContent = `⭐ ${stars}/60`;
  elLobbyHeroPill.textContent = `${HERO_ICONS[selHeroId]} ${selHero.name} Lv.${selLv}`;
  elBtnDevUnlock.textContent = saveData.devUnlockAll ? "🔓 Đang Bật Full 36 Lá" : "🔓 Mở Thử Full 36 Lá & 4 Tướng";

  for (const btn of Array.from(elLobbyTabs.querySelectorAll<HTMLButtonElement>(".lobby-tab"))) {
    btn.classList.toggle("active", btn.dataset.ltab === lobbyTab);
  }

  elLobbyBody.innerHTML = "";

  if (lobbyTab === "campaign") {
    const toolbar = document.createElement("div");
    toolbar.className = "lobby-toolbar";
    const leftInfo = document.createElement("div");
    leftInfo.innerHTML = `<strong>Bộ bài ra trận:</strong> Chọn 1 hệ chuyên biệt hoặc bấm thẳng Vào Màn theo hệ khuyến nghị.`;
    const domRow = document.createElement("div");
    domRow.className = "catalog-domain-tabs";
    for (const dom of ["weapon", "defense", "spell", "soldier"] as const) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `domain-pill${lobbySelectedCampaignDomain === dom ? " active" : ""}`;
      btn.textContent = `${DOMAIN_ICONS[dom]} ${DOMAIN_LABELS[dom]}`;
      btn.addEventListener("click", () => {
        lobbySelectedCampaignDomain = dom;
        renderLobby();
      });
      domRow.appendChild(btn);
    }
    toolbar.append(leftInfo, domRow);
    elLobbyBody.appendChild(toolbar);

    const grid = document.createElement("div");
    grid.className = "lobby-stage-grid";
    for (const lvl of LEVELS) {
      const unlocked = saveData.devUnlockAll || lvl.id <= saveData.highestLevel;
      const lvlStars = saveData.levelStars[lvl.id] ?? 0;
      const card = document.createElement("article");
      card.className = `stage-card${lvlStars > 0 ? " cleared" : unlocked ? " unlocked" : " locked"}`;

      const starStr = `${"⭐".repeat(lvlStars)}${"☆".repeat(Math.max(0, 3 - lvlStars))}`;
      const bossText = lvl.bossKind ? ` · BOSS ${ENEMY_LABELS[lvl.bossKind]}` : "";
      const unlockCard = Object.values(CARD_CATALOG).find((c) => c.unlockStage === lvl.id);
      const rewardHint = unlockCard ? `Mở: ${CARD_SHORT_NAMES[unlockCard.id] ?? unlockCard.name}` : `Thưởng +${25 + lvl.id * 8} Vàng`;

      card.innerHTML = `
        <div class="stage-top">
          <span>Chương ${lvl.chapter} · Màn ${lvl.id}</span>
          <span>${starStr}</span>
        </div>
        <div class="stage-name">${lvl.name}</div>
        <div class="stage-meta">
          ${DOMAIN_ICONS[lvl.primaryDomain]} Hệ chuẩn: <strong>${DOMAIN_LABELS[lvl.primaryDomain]}</strong><br/>
          ${lvl.totalWaves} đợt${bossText} · ${rewardHint}
        </div>
      `;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = unlocked ? "btn-primary btn-sm" : "btn-sm";
      btn.disabled = !unlocked;
      btn.textContent = unlocked
        ? `⚔ VÀO MÀN (${DOMAIN_LABELS[lobbySelectedCampaignDomain]})`
        : `🔒 Qua Màn ${lvl.id - 1}`;
      btn.addEventListener("click", () => {
        startNewMatch(lvl.id, lobbySelectedCampaignDomain || lvl.primaryDomain);
      });
      card.appendChild(btn);
      grid.appendChild(card);
    }
    elLobbyBody.appendChild(grid);
    return;
  }

  if (lobbyTab === "heroes") {
    const grid = document.createElement("div");
    grid.className = "lobby-hero-grid";
    for (const hid of HERO_IDS) {
      const hdef = HERO_CATALOG[hid];
      const lv = saveData.heroLevels[hid] ?? 1;
      const exp = saveData.heroExp[hid] ?? 0;
      const needExp = getHeroExpToNext(lv);
      const stats = computeHeroCombatProfile(hid, lv);
      const unlocked = isHeroAccessible(hid);
      const isSelected = selHeroId === hid;
      const upCost = getHeroUpgradeCostGold(lv);

      const card = document.createElement("article");
      card.className = `hero-card${isSelected ? " selected" : ""}`;
      const condText = hdef.unlockType === "starter"
        ? "Mặc định"
        : hdef.unlockType === "stage_or_gold"
          ? `Qua Màn ${hdef.unlockStage} hoặc ${hdef.unlockCostGold} Vàng`
          : `Đạt ${hdef.unlockStars}⭐ hoặc ${hdef.unlockCostGold} Vàng`;

      card.innerHTML = `
        <div class="hero-card-top">
          <img class="hero-portrait" src="./assets/sprites/${hdef.spriteKey}.png" alt="${hdef.name}" />
          <div>
            <div style="font-weight:800;font-size:15px;">${HERO_ICONS[hid]} ${hdef.name} — ${hdef.title}</div>
            <div class="muted" style="font-size:11.5px;">${hdef.archetypeTag} · Sở trường ${DOMAIN_LABELS[hdef.specialtyDomain]}</div>
            <div style="font-size:12px;margin-top:3px;color:var(--gold);font-weight:700;">
              Cấp ${lv}/${HERO_MAX_LEVEL} · EXP ${exp}/${needExp}
            </div>
          </div>
        </div>
        <div class="hero-stats-mini">
          <span>❤️ Căn cứ: +${stats.baseHpBonus} HP</span>
          <span>🧱 Tường: +${stats.wallBonus} HP</span>
          <span>🔫 Xạ thuật: ×${stats.firepowerMult.toFixed(2)}</span>
          <span>⚔️ Cận chiến: ×${stats.meleeDmgMult.toFixed(2)}</span>
          <span>⚡ Tốc bắn: ×${stats.attackSpeedMult.toFixed(2)}</span>
          <span>🔥/🛡️ Phép +${Math.round(stats.arcaneBonus * 100)}% · Lính +${Math.round(stats.commandBonus * 100)}%</span>
        </div>
        <div class="hero-skill-box">
          <strong>Nội tại — ${hdef.passiveName}:</strong> ${hdef.passiveDesc}<br/>
          <strong>Kỹ năng <kbd>E</kbd> — ${hdef.skillName} (${hdef.skillCooldown}s):</strong> ${hdef.skillDesc}<br/>
          <span class="muted">Trang phục: ${hdef.skins[0].name} (Sắp mở khóa thêm Skin)</span>
        </div>
      `;

      const actions = document.createElement("div");
      actions.className = "hero-actions";

      if (unlocked) {
        const pickBtn = document.createElement("button");
        pickBtn.type = "button";
        pickBtn.className = isSelected ? "btn-primary btn-sm" : "btn-action btn-sm";
        pickBtn.disabled = isSelected;
        pickBtn.textContent = isSelected ? "✅ Đang Ra Trận" : "Chọn Tướng Này";
        pickBtn.addEventListener("click", () => {
          saveData.selectedHeroId = hid;
          persistSave(saveData);
          startNewMatch(currentLevelId, currentDomain);
        });

        const upBtn = document.createElement("button");
        upBtn.type = "button";
        upBtn.className = "btn-action btn-sm";
        upBtn.disabled = lv >= HERO_MAX_LEVEL || saveData.campaignGold < upCost;
        upBtn.textContent = lv >= HERO_MAX_LEVEL ? "Đạt Cấp Tối Đa" : `⬆ Lên Cấp (${upCost} Vàng)`;
        upBtn.addEventListener("click", () => {
          if (lv >= HERO_MAX_LEVEL || saveData.campaignGold < upCost) return;
          saveData.campaignGold -= upCost;
          saveData.heroLevels[hid] = lv + 1;
          syncMilestoneUnlocks(saveData);
          persistSave(saveData);
          if (state.hero.heroId === hid) {
            startNewMatch(currentLevelId, currentDomain);
            openLobby("heroes");
          } else {
            renderLobby();
          }
        });
        actions.append(pickBtn, upBtn);
      } else {
        const buyBtn = document.createElement("button");
        buyBtn.type = "button";
        buyBtn.className = "btn-primary btn-sm";
        buyBtn.disabled = saveData.campaignGold < hdef.unlockCostGold;
        buyBtn.textContent = `🔓 Mở Khóa (${hdef.unlockCostGold} Vàng) · Miễn phí: ${condText}`;
        buyBtn.addEventListener("click", () => {
          if (saveData.campaignGold < hdef.unlockCostGold) return;
          saveData.campaignGold -= hdef.unlockCostGold;
          saveData.unlockedHeroes[hid] = true;
          saveData.selectedHeroId = hid;
          persistSave(saveData);
          renderLobby();
        });
        actions.appendChild(buyBtn);
      }

      card.appendChild(actions);
      grid.appendChild(card);
    }
    elLobbyBody.appendChild(grid);
    return;
  }

  // Tab 3: Collection (36 cards + 5-tier progression info + F2P unlock buttons)
  const colToolbar = document.createElement("div");
  colToolbar.className = "lobby-toolbar";
  const filterRow = document.createElement("div");
  filterRow.className = "catalog-domain-tabs";
  for (const key of ["all", "weapon", "defense", "spell", "soldier"] as const) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `domain-pill${lobbyCollectionFilter === key ? " active" : ""}`;
    btn.textContent = key === "all" ? "🌟 Tất cả (36 lá)" : `${DOMAIN_ICONS[key]} ${DOMAIN_LABELS[key]} (9)`;
    btn.addEventListener("click", () => {
      lobbyCollectionFilter = key;
      renderLobby();
    });
    filterRow.appendChild(btn);
  }
  const mergeHint = document.createElement("div");
  mergeHint.className = "muted";
  mergeHint.style.fontSize = "12px";
  mergeHint.textContent = "Nâng cấp tối đa 5 bậc: ★ Thường → ★★ Hiếm → ★★★ Sử thi → 👑 VIP → 💎 Thức Tỉnh (4 VIP gốc đều mở miễn phí qua Mốc!)";
  colToolbar.append(filterRow, mergeHint);
  elLobbyBody.appendChild(colToolbar);

  const unlockedSet = new Set(activeUnlockedCardIds());
  const cards = Object.values(CARD_CATALOG)
    .filter((c) => lobbyCollectionFilter === "all" || c.domain === lobbyCollectionFilter)
    .sort((a, b) => a.domain.localeCompare(b.domain) || TIER_SORT_RANK[a.baseTier] - TIER_SORT_RANK[b.baseTier] || a.energyCost - b.energyCost);

  const cGrid = document.createElement("div");
  cGrid.className = "lobby-collection-grid";
  for (const def of cards) {
    const unlocked = unlockedSet.has(def.id);
    const wrap = document.createElement("div");
    wrap.className = `collection-card-wrap${unlocked ? "" : " locked"}`;

    const cardEl = buildStaticVisualCard(def.id, def.baseTier, {
      extraClass: `deck-view-card${unlocked ? "" : " locked-quest"}`,
      zoneLabel: unlocked ? "✅ Đã mở" : `🔒 ${formatCardUnlockRequirement(def)}`,
      zoneClass: unlocked ? "zone-unlocked" : "zone-locked",
    });

    const tags = document.createElement("div");
    tags.className = "counter-tags-row";
    if (def.precision) {
      tags.innerHTML += `<span class="counter-pill">🎯 Ngắm Chuẩn +45%</span>`;
    }
    if (def.armorBreak) {
      tags.innerHTML += `<span class="counter-pill">🔩 Phá Giáp 4.5s</span>`;
    }
    if (def.baseTier === "vip") {
      tags.innerHTML += `<span class="counter-pill">👑 VIP F2P</span>`;
    }

    const meta = document.createElement("div");
    meta.className = "collection-meta";
    meta.textContent = `Hệ: ${DOMAIN_LABELS[def.domain]} · Mở khóa: ${formatCardUnlockRequirement(def)}`;

    wrap.append(cardEl, tags, meta);

    if (!unlocked && def.unlockSource === "shop_unlock") {
      const cost = def.unlockCostGold ?? 80;
      const buyBtn = document.createElement("button");
      buyBtn.type = "button";
      buyBtn.className = "btn-primary btn-sm";
      buyBtn.disabled = saveData.campaignGold < cost;
      buyBtn.textContent = `🪙 Mở Ngay (${cost} Vàng)`;
      buyBtn.addEventListener("click", () => {
        if (saveData.campaignGold < cost) return;
        saveData.campaignGold -= cost;
        if (!saveData.unlockedCardIds.includes(def.id)) {
          saveData.unlockedCardIds.push(def.id);
        }
        persistSave(saveData);
        renderLobby();
      });
      wrap.appendChild(buyBtn);
    }
    cGrid.appendChild(wrap);
  }
  elLobbyBody.appendChild(cGrid);
}

function syncUi(): void {
  const basePct = Math.max(0, Math.min(100, (state.baseHp / Math.max(1, state.maxBaseHp)) * 100));
  elBaseHpFill.style.width = `${basePct.toFixed(1)}%`;
  elBaseHpFill.classList.toggle("low", state.baseHp < state.maxBaseHp * 0.3);
  elBaseHpText.textContent = `${Math.ceil(state.baseHp)}/${state.maxBaseHp}`;

  elEmergencyBadge.textContent = state.emergencyUsed ? "Đã cứu" : "Cứu nguy";
  elEmergencyBadge.className = `badge ${state.emergencyUsed ? "used" : "ready"}`;

  const wallPct = Math.max(0, Math.min(100, (state.wall.hp / Math.max(1, state.wall.maxHp)) * 100));
  elWallHpFill.style.width = `${wallPct.toFixed(1)}%`;
  elWallHpText.textContent = `${Math.ceil(state.wall.hp)}/${state.wall.maxHp}`;

  elWaveText.textContent = `${state.wave}/${state.totalWaves}`;
  elXuText.textContent = String(state.xu);
  elEnergyText.textContent = `${state.energy}/${state.maxEnergy}`;

  let permLabel = "+0%";
  let permActive = false;
  if (state.domain === "weapon") {
    const pct = Math.round(state.hero.permWeaponBonus * 100);
    permLabel = pct > 0 ? `+${pct}% ST` : "+0% ST";
    permActive = pct > 0;
  } else if (state.domain === "spell") {
    const pct = Math.round(state.hero.permSpellBonus * 100);
    permLabel = pct > 0 ? `+${pct}% Phép` : "+0% Phép";
    permActive = pct > 0;
  } else if (state.domain === "soldier") {
    const pct = Math.round(state.hero.permAllyBonus * 100);
    permLabel = pct > 0 ? `+${pct}% Lính` : "+0% Lính";
    permActive = pct > 0;
  } else {
    const hp = state.hero.permDefenseHp;
    permLabel = hp > 0 ? `+${hp} HP` : "+0 HP";
    permActive = hp > 0;
  }
  elPermStatText.textContent = permLabel;
  elPermStatPill.classList.toggle("boosted", permActive);
  elPermStatPill.classList.toggle("hidden", !permActive);

  const heroDef = HERO_CATALOG[state.hero.heroId] ?? HERO_CATALOG.ranger;
  elHeroHudText.textContent = `${HERO_ICONS[state.hero.heroId]} ${heroDef.name} Lv.${state.hero.heroLevel}`;

  const cdLeft = state.hero.skillCooldown;
  const skillReady = state.phase === "wave" && cdLeft <= 0;
  elBtnHeroSkill.disabled = !skillReady;
  elBtnHeroSkill.classList.toggle("cooldown", state.phase === "wave" && cdLeft > 0);
  elSkillCdText.textContent = cdLeft > 0 ? `${cdLeft.toFixed(1)}s` : "Sẵn sàng";

  const wInfo = renderer.getWeaponHudInfo();
  const wLabel = `${wInfo.name} · ${RARITY_LABELS[wInfo.tier]}`;
  elWeaponPill.className = `stat-pill weapon-pill ${wInfo.tier}`;
  elWeaponText.textContent = wLabel;
  elWeaponChip.className = `chip weapon-chip ${wInfo.tier}`;
  elWeaponChip.textContent = wInfo.upgrades > 0 ? `🔫 ${wLabel} (Cấp +${wInfo.upgrades})` : `🔫 ${wLabel}`;
  elMeleeStep.textContent = `${state.hero.comboStep + 1}/3`;
  elBtnPlatform.classList.toggle("active", onPlatform);
  elBtnSlowMo.classList.toggle("active", slowMoToggle);
  elBtnSpeed.textContent = `${speedMult}x`;
  elBtnSpeed.classList.toggle("active", speedMult !== 1);
  elBtnPause.textContent = paused ? "Tiếp tục" : "Tạm dừng";
  elBtnPause.classList.toggle("active", paused);

  const slowActive = isSlowMoActive();
  elBulletTime.classList.toggle("hidden", !slowActive);
  elComboChip.classList.toggle("hidden", state.playedElementsThisTurn.length < 2);
  elWavePreview.textContent = formatWavePreview(state);

  const totalDeck = state.drawPile.length + state.discardPile.length + state.hand.length;
  elHudDeckCount.textContent = String(totalDeck);
  elBtnOpenDeckBar.innerHTML = `🃏 ${DOMAIN_LABELS[state.domain]} (${totalDeck}) · ${state.hand.length}/${MAX_HAND_SIZE} <kbd>B</kbd>`;
  elAllyInfoText.textContent = `🛡️ Lính ${state.allies.length}/6`;

  const affordableOffers = state.shopOffers.filter((o) => !o.sold && state.xu >= o.costXu).length;
  const canUseShop = state.phase === "prep" || state.phase === "wave" || state.phase === "shop";
  elBtnOpenShop.disabled = !canUseShop;
  elBtnOpenShop.innerHTML = affordableOffers > 0
    ? `🛒 Cửa hàng (+${affordableOffers}) <kbd>M</kbd>`
    : `🛒 Cửa hàng <kbd>M</kbd>`;
  elBtnOpenShop.classList.toggle("has-deal", affordableOffers > 0 && canUseShop);

  const canDrawActive = state.phase === "wave" && state.energy >= 1 && state.hand.length < MAX_HAND_SIZE && (state.drawPile.length + state.discardPile.length > 0);
  elBtnDrawPile.className = `pile-stack draw-pile domain-${state.domain}${state.drawPile.length === 0 ? " empty" : ""}`;
  elDrawPileIcon.textContent = DOMAIN_ICONS[state.domain];
  elDrawPileCount.textContent = String(state.drawPile.length);
  elDrawPileSub.textContent = canDrawActive ? "⚡1 Rút +1" : "Xem bài";

  elBtnDiscardPile.className = `pile-stack discard-pile${state.discardPile.length === 0 ? " empty" : ""}`;
  elDiscardPileCount.textContent = String(state.discardPile.length);
  const topDiscard = state.discardPile.length > 0 ? state.discardPile[state.discardPile.length - 1] : null;
  const topDiscardKey = topDiscard ? `${topDiscard.uid}:${topDiscard.defId}` : "";
  if (topDiscardKey !== lastDiscardTopUid) {
    lastDiscardTopUid = topDiscardKey;
    elDiscardPilePreview.innerHTML = topDiscard
      ? `<img src="${cardArtUrl(topDiscard.defId)}" alt="${getCardDef(topDiscard.defId).name}" />`
      : "";
  }

  const showShopModal =
    !lobbyOpen &&
    !deckModalOpen &&
    !guideModalOpen &&
    ((state.phase === "shop" && !shopMinimized && waveClearBreather <= 0) ||
      ((state.phase === "prep" || state.phase === "wave") && shopOpenFromBattle));
  const showPrepBanner =
    !lobbyOpen &&
    !deckModalOpen &&
    !guideModalOpen &&
    !showShopModal &&
    (state.phase === "prep" || (state.phase === "shop" && shopMinimized && waveClearBreather <= 0));

  elBtnOpenShop.classList.toggle("active", showShopModal);
  elBtnOpenGuide.classList.toggle("active", guideModalOpen);
  elBtnHudGuide.classList.toggle("active", guideModalOpen);

  const uiSig = `${state.phase}|${state.wave}|${state.energy}|${showShopModal}|${state.hand.map((c) => `${c.uid}:${c.tier}:${c.rechargeLeft}`).join(",")}`;
  if (uiSig !== lastUiSignature) {
    lastUiSignature = uiSig;
    renderHandTray();
  }

  if (showShopModal) {
    elShopModal.classList.remove("hidden");
    renderShopModal();
  } else {
    elShopModal.classList.add("hidden");
  }

  if (showPrepBanner) {
    elPrepBanner.classList.remove("hidden");
    const targetWave = state.phase === "prep" ? state.wave : Math.min(state.totalWaves, state.wave + 1);
    elPrepBannerTitle.textContent = state.phase === "prep"
      ? `Chuẩn Bị Trước Trận — Đợt ${targetWave}/${state.totalWaves}`
      : `Chuẩn Bị Đợt ${targetWave}/${state.totalWaves}`;
    const mergeCount = findMergeablePairs(state.hand).length;
    elPrepBannerSub.textContent = mergeCount > 0
      ? `Có ${mergeCount} cặp bài ghép 2→1 ngay trên tay! Bạn cũng có thể mở Cửa hàng trước khi xuất kích.`
      : `Kiểm tra bài trên tay, ghép 2→1 hoặc mở Cửa hàng (${state.xu} xu) trước khi bấm Vào trận.`;
    elBtnStartBattle.innerHTML = state.phase === "prep"
      ? `⚔ VÀO TRẬN ĐỢT 1 <kbd>Enter</kbd>`
      : `⚔ VÀO ĐỢT ${targetWave} <kbd>Enter</kbd>`;
  } else {
    elPrepBanner.classList.add("hidden");
  }

  if (state.phase === "won" || state.phase === "lost") {
    renderResultModal();
  } else {
    elResultModal.classList.add("hidden");
  }
}

function startOrAdvanceBattle(): void {
  if (state.phase !== "prep" && state.phase !== "shop") return;
  shopNotice = "";
  shopOpenFromBattle = false;
  shopMinimized = false;
  dispatchAction(state, { type: "NEXT_WAVE" }, actionRng);
  syncUi();
}

function toggleShopOverlay(): void {
  if (deckModalOpen) closeDeckModal();
  if (state.phase === "wave" || state.phase === "prep") {
    shopOpenFromBattle = !shopOpenFromBattle;
    shopNotice = "";
  } else if (state.phase === "shop") {
    shopMinimized = !shopMinimized;
  }
  lastShopSignature = "";
  syncUi();
}

// --- Event Listeners ---
elHandTray.addEventListener("mouseleave", () => { hoveredCardUid = null; });

for (const el of [canvas, elHandTray] as const) {
  el.addEventListener("contextmenu", (e) => e.preventDefault());
  el.addEventListener("mousedown", (e) => {
    if (e.button === 2) rightMouseSlow = true;
  });
}
window.addEventListener("mouseup", (e) => {
  if (e.button === 2) rightMouseSlow = false;
});
window.addEventListener("blur", () => {
  rightMouseSlow = false;
  keys.left = false;
  keys.right = false;
});

elLevelSelect.addEventListener("change", () => {
  const id = Number(elLevelSelect.value);
  const lvl = getLevel(id);
  startNewMatch(id, lvl.primaryDomain);
});

elDeckSelect.addEventListener("change", () => {
  startNewMatch(currentLevelId, elDeckSelect.value as Domain);
});

elBtnSpeed.addEventListener("click", () => {
  const idx = SPEED_OPTIONS.indexOf(speedMult as (typeof SPEED_OPTIONS)[number]);
  speedMult = SPEED_OPTIONS[(idx + 1) % SPEED_OPTIONS.length];
  syncUi();
});

elBtnPause.addEventListener("click", () => {
  paused = !paused;
  syncUi();
});

elBtnSlowMo.addEventListener("click", () => {
  slowMoToggle = !slowMoToggle;
  syncUi();
});

elBtnRestart.addEventListener("click", () => startNewMatch(currentLevelId, currentDomain, 1));
elBtnResultLobby.addEventListener("click", () => openLobby("campaign"));
elBtnRetryLevel.addEventListener("click", () => startNewMatch(currentLevelId, currentDomain, 2));
elBtnNextLevel.addEventListener("click", () => {
  const nextId = Math.min(20, currentLevelId + 1);
  startNewMatch(nextId, getLevel(nextId).primaryDomain);
});

elBtnHeroSkill.addEventListener("click", triggerHeroSkill);
elBtnOpenLobby.addEventListener("click", () => openLobby("campaign"));
elBtnLobbyClose.addEventListener("click", closeLobby);
elBtnDevUnlock.addEventListener("click", () => {
  saveData.devUnlockAll = !saveData.devUnlockAll;
  persistSave(saveData);
  state.unlockedCardIds = [...activeUnlockedCardIds()];
  renderLobby();
});
elLobbyTabs.addEventListener("click", (e) => {
  const btn = (e.target as HTMLElement).closest<HTMLButtonElement>(".lobby-tab");
  if (!btn?.dataset.ltab) return;
  lobbyTab = btn.dataset.ltab as LobbyTab;
  renderLobby();
});

elBtnPlatform.addEventListener("click", () => {
  onPlatform = !onPlatform;
  syncUi();
});

elBtnMelee.addEventListener("click", () => {
  keys.meleeQueued = true;
});

function bindHoldButton(btn: HTMLButtonElement, onHold: (held: boolean) => void): void {
  btn.addEventListener("pointerdown", () => onHold(true));
  btn.addEventListener("pointerup", () => onHold(false));
  btn.addEventListener("pointerleave", () => onHold(false));
  btn.addEventListener("pointercancel", () => onHold(false));
}
bindHoldButton(elBtnLeft, (v) => { keys.left = v; });
bindHoldButton(elBtnRight, (v) => { keys.right = v; });

elBtnReroll.addEventListener("click", () => {
  const res = dispatchAction(state, { type: "REROLL_SHOP" }, actionRng);
  shopNotice = res.ok ? `Đã đổi mới shop (-${res.costXu} xu).` : (res.error ?? "");
  syncUi();
});
elBtnRepairWall.addEventListener("click", () => {
  const res = dispatchAction(state, { type: "REPAIR_WALL" }, actionRng);
  shopNotice = res.ok ? "Đã sửa tường +25 HP." : (res.error ?? "");
  syncUi();
});
elBtnHireRifleman.addEventListener("click", () => {
  const res = dispatchAction(state, { type: "HIRE_ALLY", kind: "rifleman" }, actionRng);
  shopNotice = res.ok ? "Đã thuê 1 Lính bắn." : (res.error ?? "");
  syncUi();
});
elBtnHireEngineer.addEventListener("click", () => {
  const res = dispatchAction(state, { type: "HIRE_ALLY", kind: "engineer" }, actionRng);
  shopNotice = res.ok ? "Đã thuê 1 Kỹ sư." : (res.error ?? "");
  syncUi();
});
elBtnHireShield.addEventListener("click", () => {
  const res = dispatchAction(state, { type: "HIRE_ALLY", kind: "shield" }, actionRng);
  shopNotice = res.ok ? "Đã thuê 1 Lính khiên." : (res.error ?? "");
  syncUi();
});
elBtnNextWave.addEventListener("click", () => {
  if (state.phase === "wave") {
    shopOpenFromBattle = false;
    shopNotice = "";
    syncUi();
    return;
  }
  startOrAdvanceBattle();
});
elBtnOpenShop.addEventListener("click", toggleShopOverlay);
elBtnHudGuide.addEventListener("click", () => (guideModalOpen ? closeGuideModal() : openGuideModal()));
elBtnPrepGuide.addEventListener("click", () => openGuideModal("loop"));
elBtnOpenGuide.addEventListener("click", () => (guideModalOpen ? closeGuideModal() : openGuideModal()));
elBtnCloseGuide.addEventListener("click", closeGuideModal);
elBtnGuideGotIt.addEventListener("click", closeGuideModal);
elGuideModal.addEventListener("click", (e) => {
  if (e.target === elGuideModal) closeGuideModal();
});
elGuideTabs.addEventListener("click", (e) => {
  const btn = (e.target as HTMLElement).closest<HTMLButtonElement>(".guide-tab");
  if (!btn?.dataset.gtab) return;
  openGuideModal(btn.dataset.gtab as GuideTab);
});
elBtnPrepShop.addEventListener("click", () => {
  if (state.phase === "prep") shopOpenFromBattle = true;
  else if (state.phase === "shop") shopMinimized = false;
  lastShopSignature = "";
  syncUi();
});
elBtnMinimizeShop.addEventListener("click", () => {
  if (state.phase === "prep") shopOpenFromBattle = false;
  else if (state.phase === "shop") shopMinimized = true;
  syncUi();
});
elBtnStartBattle.addEventListener("click", startOrAdvanceBattle);

elBtnViewDeck.addEventListener("click", () => openDeckModal("all"));
elBtnOpenDeckBar.addEventListener("click", () => openDeckModal("all"));
elBtnShopViewDeck.addEventListener("click", () => openDeckModal("all"));
elBtnDrawPile.addEventListener("click", () => {
  if (state.phase === "wave") {
    triggerExtraDraw();
  } else {
    openDeckModal(state.drawPile.length > 0 ? "draw" : "all");
  }
});
elBtnDiscardPile.addEventListener("click", () => openDeckModal(state.discardPile.length > 0 ? "discard" : "all"));
elBtnCloseDeck.addEventListener("click", closeDeckModal);
elDeckModal.addEventListener("click", (e) => {
  if (e.target === elDeckModal) closeDeckModal();
});
elDeckTabs.addEventListener("click", (e) => {
  const btn = (e.target as HTMLElement).closest<HTMLButtonElement>(".deck-tab");
  if (!btn?.dataset.tab) return;
  openDeckModal(btn.dataset.tab as DeckModalTab);
});
elCatalogDomainTabs.addEventListener("click", (e) => {
  const pill = (e.target as HTMLElement).closest<HTMLButtonElement>(".domain-pill");
  if (!pill?.dataset.domain) return;
  catalogDomain = pill.dataset.domain as Domain;
  renderDeckModal();
});
elBtnUseCatalogDomain.addEventListener("click", () => {
  closeDeckModal();
  if (catalogDomain !== state.domain) {
    startNewMatch(currentLevelId, catalogDomain);
  }
});

window.addEventListener("keydown", (e) => {
  if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") keys.left = true;
  if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") keys.right = true;
  if (e.key === "ArrowUp" || e.key === "w" || e.key === "W") {
    if (!e.repeat) onPlatform = !onPlatform;
  }
  if (e.key === "q" || e.key === "Q") {
    if (!e.repeat) {
      slowMoToggle = !slowMoToggle;
      syncUi();
    }
  }
  if ((e.key === "e" || e.key === "E") && !e.repeat) {
    triggerHeroSkill();
  }
  if (e.key === " " || e.key === "j" || e.key === "J") {
    e.preventDefault();
    keys.meleeQueued = true;
  }
  if (e.key === "Enter" && !lobbyOpen && !shopOpenFromBattle && (state.phase === "shop" || state.phase === "prep")) {
    startOrAdvanceBattle();
  }
  if ((e.key === "m" || e.key === "M") && !lobbyOpen && !e.repeat) {
    toggleShopOverlay();
  }
  if (((e.key >= "1" && e.key <= "9") || e.key === "0") && !lobbyOpen && state.phase === "wave" && !shopOpenFromBattle) {
    const idx = e.key === "0" ? 9 : Number(e.key) - 1;
    const card = state.hand[idx];
    if (card) playCardDirect(card.uid);
  }
  if ((e.key === "r" || e.key === "R") && !lobbyOpen && !e.repeat && state.phase === "wave" && !shopOpenFromBattle) {
    triggerExtraDraw();
  }
  if (e.key === "b" || e.key === "B") {
    if (!e.repeat && !lobbyOpen) {
      if (deckModalOpen) closeDeckModal();
      else openDeckModal("all");
    }
  }
  if ((e.key === "h" || e.key === "H" || e.key === "?" || e.key === "F1") && !e.repeat) {
    if (e.key === "F1") e.preventDefault();
    if (guideModalOpen) closeGuideModal();
    else openGuideModal();
  }
  if (e.key === "Escape") {
    if (guideModalOpen) closeGuideModal();
    else if (deckModalOpen) closeDeckModal();
    else if (lobbyOpen) closeLobby();
    else if (shopOpenFromBattle) shopOpenFromBattle = false;
    slowMoToggle = false;
    rightMouseSlow = false;
    syncUi();
  }
});

window.addEventListener("keyup", (e) => {
  if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") keys.left = false;
  if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") keys.right = false;
});

(window as unknown as { __GAME_DEBUG__: () => unknown }).__GAME_DEBUG__ = () => ({
  phase: state.phase,
  wave: state.wave,
  levelId: state.levelId,
  domain: state.domain,
  baseHp: state.baseHp,
  xu: state.xu,
  energy: state.energy,
  handCount: state.hand.length,
  drawPileCount: state.drawPile.length,
  discardPileCount: state.discardPile.length,
  consumedCardsCount: state.consumedCardsCount,
  permStats: {
    weaponPct: Math.round(state.hero.permWeaponBonus * 100),
    spellPct: Math.round(state.hero.permSpellBonus * 100),
    allyPct: Math.round(state.hero.permAllyBonus * 100),
    defenseHp: state.hero.permDefenseHp,
  },
  heroId: state.hero.heroId,
  heroLevel: state.hero.heroLevel,
  skillCooldown: Math.round(state.hero.skillCooldown * 10) / 10,
  lobbyOpen,
  campaignGold: saveData.campaignGold,
  totalStars: totalStarsOf(saveData),
  deckModalOpen,
  guideModalOpen,
  shopOpenFromBattle,
  shopMinimized,
  waveClearBreather,
  enemyCount: state.enemies.length,
  fxCount: renderer.fxPool.count,
  projectileCount: renderer.activeProjectilesCount,
  dinoStrikeCount: renderer.activeDinoStrikesCount,
  castBurstCount: renderer.activeCastBurstsCount,
  mergeCelebrationCount: renderer.activeMergeCelebrationsCount,
  canvasW: canvas.width,
  canvasH: canvas.height,
  assetsLoaded: assets.ready,
  slowMo: isSlowMoActive(),
  weapon: renderer.getWeaponHudInfo(),
});

// --- Main 60 FPS Loop ---
let lastTime = performance.now();
function getPreviewCard(): PreviewCardInfo | null {
  if (state.phase !== "wave" || !hoveredCardUid) return null;
  const card = state.hand.find((c) => c.uid === hoveredCardUid);
  return card ? { defId: card.defId, tier: card.tier } : null;
}

function tick(now: number): void {
  const rawDt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
  lastTime = now;
  const slowActive = isSlowMoActive();

  if (waveClearBreather > 0) {
    waveClearBreather = Math.max(0, waveClearBreather - rawDt);
  }

  if (!paused && !lobbyOpen && !deckModalOpen && !guideModalOpen && !shopOpenFromBattle && state.phase === "wave") {
    const simDt = rawDt * COMBAT_PACE_SCALE * speedMult;
    const manualDir: -1 | 0 | 1 = keys.left && !keys.right ? -1 : keys.right && !keys.left ? 1 : 0;
    let effectiveDir: -1 | 0 | 1 = manualDir;
    let autoMelee = false;
    if (!onPlatform) {
      const breachingGround = state.enemies.some((e) => e.hp > 0 && !e.flying && e.x <= 112);
      if (manualDir === 0) {
        if (breachingGround && state.hero.x < 72) {
          effectiveDir = 1;
        } else if (!breachingGround && state.hero.x > 46) {
          effectiveDir = -1;
        }
      }
      autoMelee = state.enemies.some((e) => e.hp > 0 && !e.flying && Math.abs(e.x - state.hero.x) <= 58);
    }
    const input: HeroInput = {
      moveDir: effectiveDir,
      onPlatform,
      triggerMelee: keys.meleeQueued || autoMelee,
      triggerShoot: true,
      selectingCard: slowActive,
    };
    keys.meleeQueued = false;
    stepMatch(state, simDt, input, actionRng);
    renderer.update(state, simDt, slowActive, true, simDt);
  } else if (!paused && !lobbyOpen && !deckModalOpen && !guideModalOpen) {
    // Keep Merge VFX, explosions, and victory celebrations smoothly animated in Prep / Breather / Minimized Shop
    renderer.update(state, 0, false, false, rawDt * 0.85);
  }

  if (lastObservedPhase === "wave" && state.phase === "shop") {
    waveClearBreather = 1.35;
    shopOpenFromBattle = false;
    shopMinimized = false;
  }
  lastObservedPhase = state.phase;

  renderer.renderToCanvas(ctx, assets, state, slowActive, getPreviewCard());
  syncUi();

  requestAnimationFrame(tick);
}

renderLobby();
syncUi();
requestAnimationFrame(tick);
