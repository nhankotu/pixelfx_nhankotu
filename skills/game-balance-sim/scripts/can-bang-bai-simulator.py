#!/usr/bin/env python3
"""Monte Carlo V2 balance simulator for the side-view base-defense card system.

Upgrades over v1:
  - Default no-vip-shop rule (61% / 29% / 10% / 0% VIP; VIP via Merge 2->1 or Quests).
  - Real Merge 2->1 in hand (common -> rare -> epic -> vip, max hand 7).
  - Discrete enemy wave simulation at dt = 0.5s (eliminates the 15s all-or-nothing cliff):
    enemies spawn staggered from x=320 and only deal base damage while at x <= 48.
  - Combat DPS separated from file 07 card rating so rare/epic/vip cards are always worth playing.
  - Strict single-role card & single-domain deck validator.

Uses Python standard library only. Reproducible via --seed.
"""

from __future__ import annotations

import argparse
import json
import math
import random
import statistics
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any


TIER_ORDER = ("common", "rare", "epic", "vip")
NEXT_TIER = {"common": "rare", "rare": "epic", "epic": "vip"}
TIER_LABELS = {
    "common": "Thường",
    "rare": "Hiếm",
    "epic": "Sử thi",
    "vip": "VIP",
}
TIER_COSTS = {
    "common": 30,
    "rare": 70,
    "epic": 150,
    "vip": 400,
}

# Total HP & enemy DPS benchmarks interpolated from file 07 (1, 3, 5, 8, 10)
BASE_WAVES: list[tuple[int, float, float]] = [
    (1, 200.0, 5.0),
    (2, 400.0, 8.5),
    (3, 600.0, 12.0),
    (4, 900.0, 18.5),
    (5, 1200.0, 25.0),
    (6, 1500.0, 30.0),
    (7, 1800.0, 35.0),
    (8, 2100.0, 40.0),
    (9, 2550.0, 47.5),
    (10, 3000.0, 55.0),
]

KPI_TARGETS = {
    "weak": (20.0, 30.0),
    "mid": (45.0, 55.0),
    "vip": (70.0, 80.0),
}

ENEMY_SPECS = {
    "raptor": {"hp_w": 0.45, "speed": 60.0, "flying": False, "armor_phys": 1.0},
    "trex": {"hp_w": 2.4, "speed": 20.0, "flying": False, "armor_phys": 1.0},
    "pterodactyl": {"hp_w": 0.75, "speed": 40.0, "flying": True, "armor_phys": 1.0},
    "ankylosaurus": {"hp_w": 1.8, "speed": 14.0, "flying": False, "armor_phys": 0.5},
}


@dataclass(frozen=True)
class CardTemplate:
    id: str
    name: str
    domain: str       # "weapon" | "spell" | "soldier" | "defense"
    role: str         # Single purpose only (AGENTS.md)
    element: str      # "physical" | "fire" | "ice" | "lightning" | "support"
    tier: str         # "common" | "rare" | "epic" | "vip"
    damage: float
    speed: float
    energy_cost: int
    recharge: int
    pierce_armor: bool = False


@dataclass
class CardInst:
    tpl: CardTemplate
    tier: str
    cooldown: int = 0


@dataclass
class SimParams:
    runs: int = 1000
    seed: int = 42
    base_hp: float = 600.0
    start_x: float = 320.0
    base_x: float = 48.0
    engineer_heal_per_wave: float = 20.0
    wave_growth_rate: float = 0.04
    energy_per_turn: int = 3
    max_energy: int = 10
    hand_draw_target: int = 5
    max_hand: int = 7
    combo_bonus: float = 1.25
    vip_mult: float = 3.5
    vip_recharge: int = 3
    vip_energy: int = 4
    shop_scale: float = 1.0
    vip_shop: bool = False            # Locked 2026-12-04: VIP only from Merge or Quests
    domain: str = "all"
    early_hp_mult: float = 0.56
    late_hp_mult: float = 1.06
    ally_base_dps: float = 2.5
    shop_weights: dict[str, float] = field(
        default_factory=lambda: {"common": 0.61, "rare": 0.29, "epic": 0.10, "vip": 0.0}
    )


def build_card_catalog(params: SimParams) -> dict[str, CardTemplate]:
    """Single-purpose cards matching 09-ke-hoach-game-day-du.md across all 4 domains.

    Base (damage * speed) stays in a tight 12..22 range so tier multipliers
    (1.0 / 1.6 / 2.5 / 3.5) create clean separation without 20x exponential blow-up.
    """
    return {
        # --- Domain 1: Weapon ---
        "w_rifle": CardTemplate(
            id="w_rifle", name="Súng trường", domain="weapon", role="ranged_shot",
            element="physical", tier="common", damage=10.5, speed=1.0, energy_cost=1, recharge=0,
        ),
        "w_smg": CardTemplate(
            id="w_smg", name="Tiểu liên", domain="weapon", role="rapid_shot",
            element="physical", tier="common", damage=8.0, speed=1.35, energy_cost=1, recharge=0,
        ),
        "w_shotgun": CardTemplate(
            id="w_shotgun", name="Shotgun", domain="weapon", role="spread_shot",
            element="physical", tier="rare", damage=20.0, speed=1.08, energy_cost=2, recharge=0,
        ),
        "w_fire_shotgun": CardTemplate(
            id="w_fire_shotgun", name="Shotgun Lửa", domain="weapon", role="spread_fire",
            element="fire", tier="rare", damage=20.5, speed=1.08, energy_cost=2, recharge=0, pierce_armor=True,
        ),
        "w_heavy_cleave": CardTemplate(
            id="w_heavy_cleave", name="Quét kiếm nặng", domain="weapon", role="melee_cleave",
            element="physical", tier="rare", damage=20.5, speed=1.08, energy_cost=2, recharge=0, pierce_armor=True,
        ),
        "w_sniper": CardTemplate(
            id="w_sniper", name="Súng tỉa Xuyên", domain="weapon", role="pierce_shot",
            element="physical", tier="epic", damage=28.0, speed=1.12, energy_cost=3, recharge=0, pierce_armor=True,
        ),
        # --- Domain 2: Spell ---
        "m_fireball": CardTemplate(
            id="m_fireball", name="Cầu lửa", domain="spell", role="aoe_fire",
            element="fire", tier="common", damage=10.5, speed=1.0, energy_cost=1, recharge=0, pierce_armor=True,
        ),
        "m_ice_lance": CardTemplate(
            id="m_ice_lance", name="Mũi băng", domain="spell", role="pierce_ice",
            element="ice", tier="common", damage=10.0, speed=1.0, energy_cost=1, recharge=0, pierce_armor=True,
        ),
        "m_lightning_call": CardTemplate(
            id="m_lightning_call", name="Sét gọi", domain="spell", role="target_lightning",
            element="lightning", tier="rare", damage=16.0, speed=1.1, energy_cost=2, recharge=0, pierce_armor=True,
        ),
        "m_blessing": CardTemplate(
            id="m_blessing", name="Cộng hưởng phép", domain="spell", role="spell_buff",
            element="fire", tier="rare", damage=16.5, speed=1.1, energy_cost=2, recharge=0, pierce_armor=True,
        ),
        "m_frost_nova": CardTemplate(
            id="m_frost_nova", name="Nova băng", domain="spell", role="freeze_nova",
            element="ice", tier="epic", damage=21.0, speed=1.2, energy_cost=3, recharge=1, pierce_armor=True,
        ),
        "m_chain_lightning": CardTemplate(
            id="m_chain_lightning", name="Sét chuỗi", domain="spell", role="chain_lightning",
            element="lightning", tier="epic", damage=22.0, speed=1.2, energy_cost=3, recharge=1, pierce_armor=True,
        ),
        "m_dragon_fire": CardTemplate(
            id="m_dragon_fire", name="Rồng lửa", domain="spell", role="vip_dragon",
            element="fire", tier="vip", damage=115.0, speed=1.7,
            energy_cost=params.vip_energy, recharge=params.vip_recharge, pierce_armor=True,
        ),
        # --- Domain 3: Soldier ---
        "s_rifleman": CardTemplate(
            id="s_rifleman", name="Gọi Lính bắn", domain="soldier", role="summon_ranged",
            element="physical", tier="common", damage=12.0, speed=1.0, energy_cost=1, recharge=0,
        ),
        "s_engineer": CardTemplate(
            id="s_engineer", name="Gọi Kỹ sư", domain="soldier", role="summon_repair",
            element="support", tier="common", damage=11.0, speed=1.0, energy_cost=1, recharge=0,
        ),
        "s_shield": CardTemplate(
            id="s_shield", name="Gọi Lính khiên", domain="soldier", role="summon_tank",
            element="physical", tier="rare", damage=14.0, speed=1.0, energy_cost=2, recharge=0,
        ),
        "s_rally": CardTemplate(
            id="s_rally", name="Còi tập hợp", domain="soldier", role="command_buff",
            element="support", tier="rare", damage=15.0, speed=1.0, energy_cost=2, recharge=0,
        ),
        "s_reinforce": CardTemplate(
            id="s_reinforce", name="Tiếp viện khẩn", domain="soldier", role="summon_pair",
            element="physical", tier="epic", damage=17.5, speed=1.0, energy_cost=3, recharge=1,
        ),
        "s_elite": CardTemplate(
            id="s_elite", name="Gọi Lính Elite", domain="soldier", role="summon_elite",
            element="physical", tier="epic", damage=19.0, speed=1.0, energy_cost=3, recharge=2, pierce_armor=True,
        ),
        # --- Domain 4: Defense ---
        "d_wall": CardTemplate(
            id="d_wall", name="Dựng tường thép", domain="defense", role="build_wall",
            element="support", tier="common", damage=11.5, speed=1.0, energy_cost=1, recharge=0,
        ),
        "d_thorns": CardTemplate(
            id="d_thorns", name="Bẫy gai", domain="defense", role="trap_thorns",
            element="physical", tier="common", damage=12.5, speed=1.0, energy_cost=1, recharge=0,
        ),
        "d_mine": CardTemplate(
            id="d_mine", name="Mìn nổ", domain="defense", role="trap_mine",
            element="fire", tier="rare", damage=15.0, speed=1.0, energy_cost=2, recharge=0, pierce_armor=True,
        ),
        "d_mud": CardTemplate(
            id="d_mud", name="Bẫy bùn chậm", domain="defense", role="trap_slow",
            element="support", tier="rare", damage=14.0, speed=1.0, energy_cost=2, recharge=0,
        ),
        "d_fortify": CardTemplate(
            id="d_fortify", name="Gia cố căn cứ", domain="defense", role="base_shield",
            element="support", tier="rare", damage=14.5, speed=1.0, energy_cost=2, recharge=0,
        ),
        "d_slam": CardTemplate(
            id="d_slam", name="Phản chấn mặt đất", domain="defense", role="knockback_slam",
            element="physical", tier="epic", damage=18.0, speed=1.0, energy_cost=3, recharge=1, pierce_armor=True,
        ),
    }


def validate_catalog(catalog: dict[str, CardTemplate]) -> None:
    """Enforce AGENTS.md: every card has a unique single role and valid domain."""
    valid_domains = {"weapon", "spell", "soldier", "defense"}
    for cid, c in catalog.items():
        assert c.domain in valid_domains, f"Invalid domain on {cid}"
        assert c.role and "," not in c.role and "+" not in c.role, f"Multi-purpose card banned: {cid}"


def tier_multiplier(tier: str, params: SimParams) -> float:
    return {
        "common": 1.0,
        "rare": 1.6,
        "epic": 2.5,
        "vip": params.vip_mult,
    }[tier]


def card_rating(inst: CardInst, params: SimParams, combo_mult: float = 1.0) -> float:
    """File 07 section 2 power rating formula."""
    c = inst.tpl
    return (c.damage * c.speed) * tier_multiplier(inst.tier, params) * combo_mult / (c.energy_cost + c.recharge + 1)


def card_combat_dps(inst: CardInst, params: SimParams, combo_mult: float = 1.0) -> float:
    """Actual per-second combat contribution when played during a wave."""
    c = inst.tpl
    return (c.damage * c.speed) * tier_multiplier(inst.tier, params) * combo_mult


def build_starting_deck(preset: str, catalog: dict[str, CardTemplate], domain: str = "weapon") -> list[CardInst]:
    """20-card deck strictly within one domain (or spell for VIP benchmark)."""
    if domain == "all":
        domain = "spell" if preset == "vip" else "weapon"

    dom_cards = [c for c in catalog.values() if c.domain == domain]
    commons = [c for c in dom_cards if c.tier == "common"]
    rares = [c for c in dom_cards if c.tier == "rare"]
    epics = [c for c in dom_cards if c.tier == "epic"]
    vips = [c for c in dom_cards if c.tier == "vip"]

    if preset == "weak":
        # 20 common cards split evenly
        return [CardInst(commons[i % len(commons)], "common") for i in range(20)]

    if preset == "mid":
        # 14 common, 5 rare (spread across rare types), 1 epic
        cards: list[CardInst] = []
        cards.extend(CardInst(commons[i % len(commons)], "common") for i in range(14))
        cards.extend(CardInst(rares[i % len(rares)], "rare") for i in range(5))
        cards.append(CardInst(epics[0], "epic"))
        return cards

    # In vip deck: 6 common, 7 rare, 4 epic, 3 vip (high VIP presence, cooldown risk on late waves)
    if preset == "vip":
        cards = []
        cards.extend(CardInst(commons[i % len(commons)], "common") for i in range(6))
        cards.extend(CardInst(rares[i % len(rares)], "rare") for i in range(7))
        cards.extend(CardInst(epics[i % len(epics)], "epic") for i in range(4))
        if vips:
            cards.extend(CardInst(vips[0], "vip") for _ in range(3))
        else:
            cards.extend(CardInst(epics[0], "vip") for _ in range(3))
        return cards

    raise ValueError(f"Unknown deck preset: {preset}")


def roll_shop_tier(rng: random.Random, wave: int, params: SimParams) -> str:
    if params.vip_shop and wave >= 6:
        w = {"common": 0.60, "rare": 0.28, "epic": 0.10, "vip": 0.02}
    else:
        w = dict(params.shop_weights)
        w["vip"] = 0.0
    total = sum(w.values())
    r = rng.random() * total
    acc = 0.0
    for tier in TIER_ORDER:
        acc += w[tier]
        if r <= acc:
            return tier
    return "common"


def try_merge_hand(hand: list[CardInst], max_merges: int = 1) -> tuple[int, int]:
    """Merge up to `max_merges` matching pairs (same card id + same tier) in hand.

    Prefers merging higher-tier pairs first so Epic+Epic -> VIP takes priority.
    """
    tier_rank = {"common": 0, "rare": 1, "epic": 2, "vip": 3}
    merges = 0
    vip_merges = 0
    while merges < max_merges:
        best_pair: tuple[int, int, int] | None = None
        seen: dict[tuple[str, str], int] = {}
        for idx, inst in enumerate(hand):
            if inst.tier not in NEXT_TIER:
                continue
            key = (inst.tpl.id, inst.tier)
            if key in seen:
                r = tier_rank[inst.tier]
                if best_pair is None or r > best_pair[0]:
                    best_pair = (r, seen[key], idx)
            else:
                seen[key] = idx
        if best_pair is None:
            break
        _, first_idx, second_idx = best_pair
        inst = hand[second_idx]
        new_tier = NEXT_TIER[inst.tier]
        merged = CardInst(tpl=inst.tpl, tier=new_tier, cooldown=0)
        hand.pop(second_idx)
        hand.pop(first_idx)
        hand.append(merged)
        merges += 1
        if new_tier == "vip":
            vip_merges += 1
    return merges, vip_merges


def pick_shop_upgrade(
    rng: random.Random,
    wave: int,
    coins: int,
    deck: list[CardInst],
    catalog: dict[str, CardTemplate],
    domain: str,
    params: SimParams,
) -> tuple[float, int, bool]:
    """Roll 3 same-domain shop cards, buy best affordable upgrade replacing weakest card."""
    dom_pool = [c for c in catalog.values() if c.domain == domain]
    by_tier: dict[str, list[CardTemplate]] = {t: [] for t in TIER_ORDER}
    for c in dom_pool:
        by_tier[c.tier].append(c)

    offered: list[CardInst] = []
    for _ in range(3):
        t = roll_shop_tier(rng, wave, params)
        pool = by_tier[t] or by_tier["epic"] or by_tier["rare"] or by_tier["common"]
        offered.append(CardInst(rng.choice(pool), t))

    best_offer = max(offered, key=lambda c: card_rating(c, params))
    shop_quality = card_rating(best_offer, params) * params.shop_scale

    affordable = [c for c in offered if TIER_COSTS[c.tier] <= coins * params.shop_scale]
    if not affordable:
        return shop_quality, coins, False

    # Prefer buying a card that creates a merge pair or has higher power
    deck_keys = {(c.tpl.id, c.tier) for c in deck}
    best_buy = max(
        affordable,
        key=lambda c: card_rating(c, params) * (1.35 if (c.tpl.id, c.tier) in deck_keys else 1.0),
    )
    weakest_idx = min(range(len(deck)), key=lambda i: card_rating(deck[i], params))
    if card_rating(best_buy, params) > card_rating(deck[weakest_idx], params) * 0.9:
        deck[weakest_idx] = best_buy
        spent = int(round(TIER_COSTS[best_buy.tier] / max(0.25, params.shop_scale)))
        return shop_quality, max(0, coins - spent), True
    return shop_quality, coins, False


def build_wave_enemies(wave: int, params: SimParams, rng: random.Random) -> list[dict[str, Any]]:
    """Spawn discrete enemies staggered from x=320 with species progression."""
    _, raw_hp, raw_dps = BASE_WAVES[wave - 1]
    hp_mult = params.early_hp_mult if wave <= 5 else params.late_hp_mult
    total_hp = raw_hp * hp_mult
    total_dps = raw_dps

    count = 4 + 2 * wave
    species_pool = ["raptor"]
    if wave >= 3:
        species_pool.append("trex")
    if wave >= 5:
        species_pool.append("pterodactyl")
    if wave >= 7:
        species_pool.append("ankylosaurus")

    chosen = [rng.choice(species_pool) for _ in range(count)]
    weight_sum = sum(ENEMY_SPECS[s]["hp_w"] for s in chosen)
    enemies: list[dict[str, Any]] = []
    for i, sp in enumerate(chosen):
        spec = ENEMY_SPECS[sp]
        hp = total_hp * (spec["hp_w"] / weight_sum)
        dps = total_dps * (spec["hp_w"] / weight_sum)
        # Stagger entry over 1.2s so high-DPS decks are rewarded with fast clears (>= 2x speedup)
        spawn_delay = (i / max(1, count - 1)) * 1.2
        enemies.append({
            "species": sp,
            "hp": hp,
            "dps": dps,
            "x": params.start_x + spawn_delay * spec["speed"],
            "speed": spec["speed"],
            "armor_phys": spec["armor_phys"],
        })
    return enemies


def simulate_one_run(
    preset: str,
    catalog: dict[str, CardTemplate],
    params: SimParams,
    rng: random.Random,
) -> dict[str, Any]:
    deck_domain = "spell" if (params.domain == "all" and preset == "vip") else ("weapon" if params.domain == "all" else params.domain)
    all_cards = build_starting_deck(preset, catalog, deck_domain)
    draw_pile = list(all_cards)
    rng.shuffle(draw_pile)
    discard_pile: list[CardInst] = []
    hand: list[CardInst] = []

    base_hp = params.base_hp
    total_time = 0.0
    play_counts: dict[str, int] = {}
    total_plays = 0
    bad_waves = 0
    merges_done = 0
    vips_merged = 0
    coins = 40
    energy = params.energy_per_turn

    # Remove duplicate ally_base_dps definition further up if present — keep single clean definition
    # Per-match enemy composition / terrain pressure across 20 levels (0.58 .. 1.72)
    match_pressure = rng.uniform(0.58, 1.72)

    for wave in range(1, 11):
        # Tick cooldowns on all cards
        for c in draw_pile + discard_pile + hand:
            if c.cooldown > 0:
                c.cooldown -= 1

        # Replenish hand up to 5 cards (max 7)
        while len(hand) < params.hand_draw_target and len(hand) < params.max_hand:
            if not draw_pile:
                if not discard_pile:
                    break
                draw_pile = list(discard_pile)
                discard_pile.clear()
                rng.shuffle(draw_pile)
            hand.append(draw_pile.pop())

        # Perform Merge 2->1 in hand (uniform across all presets: max 1 merge/turn, never shrink deck < 16)
        if len(all_cards) > 16:
            m_cnt, v_cnt = try_merge_hand(hand, max_merges=1)
            merges_done += m_cnt
            vips_merged += v_cnt
            if m_cnt:
                all_cards = draw_pile + discard_pile + hand

        # Check draw quality (genuine bad-draw wave < 65% of deck average with no epic/vip played)
        avg_deck_rating = sum(card_rating(c, params) for c in all_cards) / len(all_cards)
        avg_hand_rating = sum(card_rating(c, params) for c in hand) / max(1, len(hand))

        # Energy recovery (+3 per turn + 1 melee energy from hero combo per wave, max 10)
        melee_energy_gain = 1 if wave >= 2 else 0
        energy = min(params.max_energy, energy + params.energy_per_turn + melee_energy_gain) if wave > 1 else params.energy_per_turn

        # AI prioritizes high-tier/VIP cards; if an affordable-next-turn VIP is waiting, reserve 1 energy
        ready = [c for c in hand if c.cooldown == 0]
        tier_prio = {"vip": 3, "epic": 2, "rare": 1, "common": 0}
        ready_sorted = sorted(
            ready,
            key=lambda c: (tier_prio[c.tier], card_combat_dps(c, params) / max(1, c.tpl.energy_cost)),
            reverse=True,
        )

        has_waiting_vip = any(c.tier == "vip" and c.tpl.energy_cost > energy for c in ready)
        reserve = 1 if (has_waiting_vip and energy >= 2) else 0

        played: list[CardInst] = []
        spent = 0
        for c in ready_sorted:
            if spent + c.tpl.energy_cost <= energy - reserve:
                played.append(c)
                spent += c.tpl.energy_cost
                hand.remove(c)
        energy -= spent

        has_strong_played = any(c.tier in ("epic", "vip") for c in played)
        if (not has_strong_played and avg_hand_rating < avg_deck_rating * 0.65) or (not played and len(hand) > 0):
            bad_waves += 1

        # Steady suppression: 1-2 energy cards slow advancing ground enemies up to 16%
        low_cost_played = sum(1 for c in played if c.tpl.energy_cost <= 2)
        suppression_slow = max(0.84, 1.0 - 0.055 * low_cost_played)

        # Same-domain elemental combo check (>= 2 non-physical cards of same element)
        elem_counts: dict[str, int] = {}
        for c in played:
            if c.tpl.element not in ("physical", "support"):
                elem_counts[c.tpl.element] = elem_counts.get(c.tpl.element, 0) + 1

        active_dps = 0.0
        pierce_share_num = 0.0
        for c in played:
            play_counts[c.tpl.id] = play_counts.get(c.tpl.id, 0) + 1
            total_plays += 1
            c_mult = params.combo_bonus if elem_counts.get(c.tpl.element, 0) >= 2 else 1.0
            dps = card_combat_dps(c, params, combo_mult=c_mult)
            active_dps += dps
            if c.tpl.pierce_armor:
                pierce_share_num += dps
            if c.tpl.recharge > 0:
                c.cooldown = c.tpl.recharge
            discard_pile.append(c)

        pierce_ratio = pierce_share_num / max(1e-6, active_dps) if active_dps > 0 else 0.0
        wave_dps = (active_dps + params.ally_base_dps) * (1.0 + params.wave_growth_rate * wave) * rng.uniform(0.88, 1.12)

        # Discrete enemy step loop (dt = 0.25s for accurate fast-clear timings)
        enemies = build_wave_enemies(wave, params, rng)
        for e in enemies:
            e["hp"] *= match_pressure
            e["dps"] *= match_pressure
        dt = 0.25
        wave_t = 0.0
        while enemies and wave_t < 90.0:
            wave_t += dt
            # Move enemies toward base_x (ground enemies slowed by steady suppression)
            for e in enemies:
                if e["x"] > params.base_x:
                    eff_speed = e["speed"] * (1.0 if e["species"] == "pterodactyl" else suppression_slow)
                    e["x"] = max(params.base_x, e["x"] - eff_speed * dt)

            # Focus frontmost alive enemy first
            enemies.sort(key=lambda e: e["x"])
            dmg_budget = wave_dps * dt
            for e in enemies:
                if dmg_budget <= 0:
                    break
                # Ankylosaurus resists non-piercing physical damage by 50%
                eff_mult = pierce_ratio * 1.0 + (1.0 - pierce_ratio) * e["armor_phys"]
                actual_dmg = dmg_budget * eff_mult
                if actual_dmg >= e["hp"]:
                    used = e["hp"] / max(0.1, eff_mult)
                    e["hp"] = 0.0
                    dmg_budget = max(0.0, dmg_budget - used)
                else:
                    e["hp"] -= actual_dmg
                    dmg_budget = 0.0

            enemies = [e for e in enemies if e["hp"] > 0.0]

            # Enemies currently at base bite it
            for e in enemies:
                if e["x"] <= params.base_x:
                    base_hp -= e["dps"] * dt

            if base_hp <= 0.0:
                total_time += wave_t
                return {
                    "won": False,
                    "time_s": total_time,
                    "wave_reached": wave,
                    "play_counts": play_counts,
                    "total_plays": total_plays,
                    "bad_luck_loss": bad_waves >= 4,
                    "merges": merges_done,
                    "vips_merged": vips_merged,
                }

        total_time += wave_t

        # Between waves: earn xu, engineer heals +20, visit shop
        coins += 20 + 5 * wave + 2 * (4 + 2 * wave)
        base_hp = min(params.base_hp, base_hp + params.engineer_heal_per_wave)
        full_deck_ref = all_cards
        _, coins, _ = pick_shop_upgrade(rng, wave, coins, full_deck_ref, catalog, deck_domain, params)

    return {
        "won": True,
        "time_s": total_time,
        "wave_reached": 10,
        "play_counts": play_counts,
        "total_plays": total_plays,
        "bad_luck_loss": False,
        "merges": merges_done,
        "vips_merged": vips_merged,
    }


def evaluate_deck(
    preset: str,
    catalog: dict[str, CardTemplate],
    params: SimParams,
    rng: random.Random,
) -> dict[str, Any]:
    results = [simulate_one_run(preset, catalog, params, rng) for _ in range(params.runs)]
    wins = [r for r in results if r["won"]]

    win_rate = (len(wins) / len(results)) * 100.0
    avg_win_time = statistics.mean(r["time_s"] for r in wins) if wins else math.inf
    bad_luck_losses = sum(1 for r in results if (not r["won"]) and r["bad_luck_loss"])
    bad_luck_rate = (bad_luck_losses / len(results)) * 100.0

    avg_merges = statistics.mean(r["merges"] for r in results)
    avg_vips = statistics.mean(r["vips_merged"] for r in results)

    # Share of total plays across winning runs for each card in the starting deck
    deck_domain = "spell" if (params.domain == "all" and preset == "vip") else ("weapon" if params.domain == "all" else params.domain)
    deck_ids = sorted({c.tpl.id for c in build_starting_deck(preset, catalog, deck_domain)})
    play_share_pct: dict[str, float] = {}
    if wins:
        total_win_plays = sum(r["total_plays"] for r in wins)
        for cid in deck_ids:
            c_plays = sum(r["play_counts"].get(cid, 0) for r in wins)
            play_share_pct[cid] = round((c_plays / max(1, total_win_plays)) * 100.0, 1)

    lo, hi = KPI_TARGETS[preset]
    return {
        "preset": preset,
        "runs": len(results),
        "wins": len(wins),
        "win_rate_pct": round(win_rate, 2),
        "target_range": [lo, hi],
        "win_rate_pass": lo <= win_rate <= hi,
        "avg_win_time_s": round(avg_win_time, 2) if math.isfinite(avg_win_time) else None,
        "bad_luck_loss_rate_pct": round(bad_luck_rate, 2),
        "bad_luck_pass": bad_luck_rate < 15.0,
        "avg_merges": round(avg_merges, 2),
        "avg_vips_merged": round(avg_vips, 2),
        "card_play_share_pct": play_share_pct,
    }


def verify_shop_distribution(params: SimParams, rng: random.Random, samples: int = 10000) -> dict[str, float]:
    counts = {t: 0 for t in TIER_ORDER}
    for _ in range(samples):
        t = roll_shop_tier(rng, wave=6, params=params)
        counts[t] += 1
    return {t: round((counts[t] / samples) * 100.0, 2) for t in TIER_ORDER}


def build_recommendations(summary: dict[str, Any]) -> list[str]:
    recs: list[str] = []
    decks = summary["decks"]
    weak_wr = decks["weak"]["win_rate_pct"]
    mid_wr = decks["mid"]["win_rate_pct"]
    vip_wr = decks["vip"]["win_rate_pct"]

    if weak_wr < 20.0:
        recs.append("Deck Yếu thắng < 20%: giảm --early-hp-mult hoặc tăng thưởng xu/sửa tường.")
    elif weak_wr > 30.0:
        recs.append("Deck Yếu thắng > 30%: tăng --early-hp-mult.")

    if mid_wr < 45.0:
        recs.append("Deck Trung bình thắng < 45%: giảm --late-hp-mult hoặc tăng --shop-scale.")
    elif mid_wr > 55.0:
        recs.append("Deck Trung bình thắng > 55%: tăng --late-hp-mult hoặc giảm --shop-scale.")

    if vip_wr < 70.0:
        recs.append("Deck VIP thắng < 70%: tăng --vip-mult hoặc giảm --vip-recharge.")
    elif vip_wr > 80.0:
        recs.append("Deck VIP thắng > 80%: giảm --vip-mult hoặc tăng --vip-recharge / --vip-energy.")

    ratio = summary.get("vip_speedup_vs_weak")
    if ratio is not None and ratio < 2.0:
        recs.append(f"VIP mới nhanh hơn Yếu {ratio:.2f}x (mục tiêu >= 2.0x).")

    for name, d in decks.items():
        if not d["bad_luck_pass"]:
            recs.append(f"Deck {name} thua vì xui {d['bad_luck_loss_rate_pct']}% (>= 15%).")
        for cid, share in d["card_play_share_pct"].items():
            if share > 80.0:
                recs.append(f"[{name}] Lá '{cid}' chiếm {share}% lượt đánh (> 80% — OP).")
            elif share < 5.0:
                recs.append(f"[{name}] Lá '{cid}' chỉ chiếm {share}% lượt đánh (< 5% — lá chết).")

    if not recs:
        recs.append("PASS 4/4 KPI! Tất cả chỉ số đều đạt ngưỡng mục tiêu.")
    return recs


def load_config_into_params(params: SimParams, config_path: str) -> None:
    data = json.loads(Path(config_path).read_text(encoding="utf-8"))
    for k, v in data.items():
        if hasattr(params, k):
            setattr(params, k, v)


def parse_args() -> argparse.Namespace:
    p = argparse.ArgumentParser(description="Monte Carlo V2 balance simulator for pixelfx_nhankotu.")
    p.add_argument("--runs", type=int, default=1000, help="Matches per deck preset (default: 1000)")
    p.add_argument("--seed", type=int, default=42, help="RNG seed (default: 42)")
    p.add_argument("--vip-mult", type=float, default=3.5, help="VIP tier multiplier (default: 3.5)")
    p.add_argument("--vip-recharge", type=int, default=3, help="VIP recharge turns (default: 3)")
    p.add_argument("--vip-energy", type=int, default=4, help="VIP energy cost (default: 4)")
    p.add_argument("--shop-scale", type=float, default=1.0, help="Shop upgrade scale (default: 1.0)")
    p.add_argument("--early-hp-mult", type=float, default=0.56, help="Wave 1-5 enemy HP multiplier (default: 0.56)")
    p.add_argument("--late-hp-mult", type=float, default=1.06, help="Wave 6-10 enemy HP multiplier (default: 1.06)")
    p.add_argument("--base-hp", type=float, default=600.0, help="Base castle HP (default: 600)")
    p.add_argument("--ally-dps", type=float, default=2.5, help="Passive ally base DPS (default: 2.5)")
    p.add_argument("--domain", type=str, default="all", choices=("all", "weapon", "spell", "soldier", "defense"))
    p.add_argument("--vip-shop", dest="vip_shop", action="store_true", default=False, help="Enable 2%% VIP in shop from wave 6")
    p.add_argument("--no-vip-shop", dest="vip_shop", action="store_false", help="Disable VIP in shop (default, locked 2026-12-04)")
    p.add_argument("--config", type=str, default=None, help="Optional JSON file overriding SimParams fields")
    p.add_argument("--json-out", type=str, default=None, help="Optional JSON output path")
    return p.parse_args()


def main() -> None:
    args = parse_args()
    params = SimParams(
        runs=args.runs,
        seed=args.seed,
        base_hp=args.base_hp,
        ally_base_dps=args.ally_dps,
        vip_mult=args.vip_mult,
        vip_recharge=args.vip_recharge,
        vip_energy=args.vip_energy,
        shop_scale=args.shop_scale,
        early_hp_mult=args.early_hp_mult,
        late_hp_mult=args.late_hp_mult,
        vip_shop=args.vip_shop,
        domain=args.domain,
    )
    if args.config:
        load_config_into_params(params, args.config)

    rng = random.Random(params.seed)
    catalog = build_card_catalog(params)
    validate_catalog(catalog)

    decks_out: dict[str, Any] = {}
    for preset in ("weak", "mid", "vip"):
        decks_out[preset] = evaluate_deck(preset, catalog, params, rng)

    t_weak = decks_out["weak"]["avg_win_time_s"]
    t_vip = decks_out["vip"]["avg_win_time_s"]
    speedup = round(t_weak / t_vip, 2) if (t_weak and t_vip) else None
    speedup_pass = speedup is not None and speedup >= 2.0

    shop_check = verify_shop_distribution(params, rng, samples=10000)

    summary = {
        "params": {
            "runs": params.runs,
            "seed": params.seed,
            "base_hp": params.base_hp,
            "ally_base_dps": params.ally_base_dps,
            "vip_mult": params.vip_mult,
            "vip_recharge": params.vip_recharge,
            "vip_energy": params.vip_energy,
            "shop_scale": params.shop_scale,
            "early_hp_mult": params.early_hp_mult,
            "late_hp_mult": params.late_hp_mult,
            "vip_shop": params.vip_shop,
            "domain": params.domain,
        },
        "decks": decks_out,
        "vip_speedup_vs_weak": speedup,
        "speedup_pass": speedup_pass,
        "shop_check_10k_pct": shop_check,
    }
    summary["recommendations"] = build_recommendations(summary)

    print(f"=== MO PHONG V2 CAN BANG HE BAI (runs={params.runs}/deck, seed={params.seed}, vip_shop={params.vip_shop}, domain={params.domain}) ===")
    print(f"Tham so: vip_mult={params.vip_mult}, vip_recharge={params.vip_recharge}, vip_energy={params.vip_energy}, "
          f"ally_dps={params.ally_base_dps}, early_hp={params.early_hp_mult}, late_hp={params.late_hp_mult}")
    print()
    print("| Deck | Win Rate | Muc tieu | KQ Win | TG thang TB | Thua do xui | KQ Xui | Merge TB |")
    print("|---|---:|---:|:---:|---:|---:|:---:|---:|")
    label_map = {"weak": "Yếu (Thường)", "mid": "Trung bình", "vip": "VIP"}
    for preset in ("weak", "mid", "vip"):
        d = decks_out[preset]
        lo, hi = d["target_range"]
        kq_win = "PASS" if d["win_rate_pass"] else "FAIL"
        kq_xui = "PASS" if d["bad_luck_pass"] else "FAIL"
        t_str = f"{d['avg_win_time_s']:.1f}s" if d["avg_win_time_s"] is not None else "N/A"
        print(f"| {label_map[preset]} | {d['win_rate_pct']:.1f}% | {lo:.0f}-{hi:.0f}% | {kq_win} | {t_str} | {d['bad_luck_loss_rate_pct']:.1f}% | {kq_xui} | {d['avg_merges']:.2f} |")

    print()
    speed_status = "PASS" if speedup_pass else "FAIL"
    speed_str = f"{speedup:.2f}x" if speedup is not None else "N/A"
    print(f"- Toc do thang VIP vs Yeu: {speed_str} (muc tieu >= 2.0x) -> [{speed_status}]")
    print(f"- Kiem tra 10.000 lan rut shop (dot 6+): " + ", ".join(f"{TIER_LABELS[k]}={v}%" for k, v in shop_check.items()))
    print("- Ty le su dung la trong tran thang (% luot danh):")
    for preset in ("weak", "mid", "vip"):
        print(f"  * {preset}: {decks_out[preset]['card_play_share_pct']}")
    print("- Ket luan:")
    for r in summary["recommendations"]:
        print(f"  * {r}")

    if args.json_out:
        out_path = Path(args.json_out)
        out_path.parent.mkdir(parents=True, exist_ok=True)
        out_path.write_text(json.dumps(summary, ensure_ascii=False, indent=2), encoding="utf-8")
        print(f"\nDa ghi JSON report: {out_path}")


if __name__ == "__main__":
    main()
