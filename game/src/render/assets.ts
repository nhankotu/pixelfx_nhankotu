export type WeaponVisualId =
  | "w_rifle"
  | "w_smg"
  | "w_shotgun"
  | "w_fire_shotgun"
  | "w_sniper"
  | "w_heavy_cleave";

export const ASSET_PATHS = {
  bg: "./assets/bg-prehistoric.png",
  sprites: {
    hero: "./assets/sprites/hero.png",
    hero_brawler: "./assets/sprites/hero_brawler.png",
    hero_mage: "./assets/sprites/hero_mage.png",
    hero_commander: "./assets/sprites/hero_commander.png",
    raptor: "./assets/sprites/raptor.png",
    raptor_atk: "./assets/sprites/raptor_atk.png",
    spitter: "./assets/sprites/spitter.png",
    spitter_atk: "./assets/sprites/spitter_atk.png",
    pachy: "./assets/sprites/pachy.png",
    pachy_atk: "./assets/sprites/pachy_atk.png",
    trex: "./assets/sprites/trex.png",
    trex_atk: "./assets/sprites/trex_atk.png",
    ptero: "./assets/sprites/ptero.png",
    ptero_atk: "./assets/sprites/ptero_atk.png",
    anky: "./assets/sprites/anky.png",
    anky_atk: "./assets/sprites/anky_atk.png",
    ally_rifleman: "./assets/sprites/ally_rifleman.png",
    ally_engineer: "./assets/sprites/ally_engineer.png",
    ally_shield: "./assets/sprites/ally_shield.png",
    ally_elite: "./assets/sprites/ally_elite.png",
    barricade: "./assets/sprites/barricade.png",
    trap_thorns: "./assets/sprites/trap_thorns.png",
    trap_mine: "./assets/sprites/trap_mine.png",
    trap_mud: "./assets/sprites/trap_mud.png",
    w_rifle: "./assets/sprites/w_rifle.png",
    w_smg: "./assets/sprites/w_smg.png",
    w_shotgun: "./assets/sprites/w_shotgun.png",
    w_fire_shotgun: "./assets/sprites/w_fire_shotgun.png",
    w_sniper: "./assets/sprites/w_sniper.png",
    w_heavy_cleave: "./assets/sprites/w_heavy_cleave.png",
  },
  cards: {
    w_rifle: "./assets/cards/w_rifle.png",
    w_smg: "./assets/cards/w_smg.png",
    w_shotgun: "./assets/cards/w_shotgun.png",
    w_fire_shotgun: "./assets/cards/w_fire_shotgun.png",
    w_heavy_cleave: "./assets/cards/w_heavy_cleave.png",
    w_sniper: "./assets/cards/w_sniper.png",
    w_marksman: "./assets/cards/w_marksman.png",
    w_railgun: "./assets/cards/w_railgun.png",
    w_power_core: "./assets/cards/w_power_core.png",
    m_fireball: "./assets/cards/m_fireball.png",
    m_ice_lance: "./assets/cards/m_ice_lance.png",
    m_arcane_bolt: "./assets/cards/m_arcane_bolt.png",
    m_lightning_call: "./assets/cards/m_lightning_call.png",
    m_blessing: "./assets/cards/m_blessing.png",
    m_frost_nova: "./assets/cards/m_frost_nova.png",
    m_chain_lightning: "./assets/cards/m_chain_lightning.png",
    m_dragon_fire: "./assets/cards/m_dragon_fire.png",
    m_mana_tome: "./assets/cards/m_mana_tome.png",
    s_rifleman: "./assets/cards/s_rifleman.png",
    s_engineer: "./assets/cards/s_engineer.png",
    s_shield: "./assets/cards/s_shield.png",
    s_sniper_unit: "./assets/cards/s_sniper_unit.png",
    s_rally: "./assets/cards/s_rally.png",
    s_reinforce: "./assets/cards/s_reinforce.png",
    s_elite: "./assets/cards/s_elite.png",
    s_mech_guard: "./assets/cards/s_mech_guard.png",
    s_drill_manual: "./assets/cards/s_drill_manual.png",
    d_wall: "./assets/cards/d_wall.png",
    d_thorns: "./assets/cards/d_thorns.png",
    d_spike_ballista: "./assets/cards/d_spike_ballista.png",
    d_mine: "./assets/cards/d_mine.png",
    d_mud: "./assets/cards/d_mud.png",
    d_fortify: "./assets/cards/d_fortify.png",
    d_slam: "./assets/cards/d_slam.png",
    d_tesla_tower: "./assets/cards/d_tesla_tower.png",
    d_titan_plating: "./assets/cards/d_titan_plating.png",
  },
} as const;

export type SpriteAssetKey = keyof typeof ASSET_PATHS.sprites;

export class AssetBank {
  readonly images = new Map<string, HTMLImageElement>();
  private totalCount = 0;
  private loadedCount = 0;

  get ready(): boolean {
    return this.totalCount > 0 && this.loadedCount >= this.totalCount;
  }

  get progress(): number {
    return this.totalCount > 0 ? this.loadedCount / this.totalCount : 1;
  }

  preloadAll(): void {
    if (typeof Image === "undefined") return;
    const urls = [
      ASSET_PATHS.bg,
      ...Object.values(ASSET_PATHS.sprites),
      ...Object.values(ASSET_PATHS.cards),
    ];
    this.totalCount = urls.length;
    this.loadedCount = 0;
    for (const url of urls) {
      if (this.images.has(url)) continue;
      const img = new Image();
      img.onload = () => {
        this.loadedCount += 1;
      };
      img.onerror = () => {
        this.loadedCount += 1;
      };
      img.src = url;
      this.images.set(url, img);
    }
  }

  getBg(): HTMLImageElement | null {
    const img = this.images.get(ASSET_PATHS.bg);
    return img && img.complete && img.naturalWidth > 0 ? img : null;
  }

  getSprite(key: SpriteAssetKey): HTMLImageElement | null {
    const url = ASSET_PATHS.sprites[key];
    const img = this.images.get(url);
    return img && img.complete && img.naturalWidth > 0 ? img : null;
  }
}
