#!/usr/bin/env python3
"""Monte Carlo balance simulator for the side-view base-defense card system.

Implements the v1 formulas and wave model documented in:
  - tai-lieu-github/06-he-bai.md
  - tai-lieu-github/07-thuat-toan-can-bang.md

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
TIER_LABELS = {
    "common": "Thường",
    "rare": "Hiếm",
    "epic": "Sử thi",
    "vip": "VIP",
}

# (hp, dps) interpolated from waves 1, 3, 5, 8, 10 in file 07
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


@dataclass(frozen=True)
class CardTemplate:
    id: str
    name: str
    domain: str       # Single domain per card (e.g. "weapon", "spell")
    element: str      # "physical", "fire", "ice", "lightning"
    tier: str         # "common", "rare", "epic", "vip"
    damage: float
    speed: float
    energy_cost: int
    recharge: int     # turns before reuse


@dataclass
class SimParams:
    runs: int = 1000
    seed: int = 42
    base_hp: float = 600.0
    travel_time_s: float = 15.0
    engineer_heal_per_wave: float = 20.0
    ally_base_dps: float = 12.0
    wave_growth_rate: float = 0.05
    energy_per_turn: int = 3
    max_energy: int = 10
    hand_draw_target: int = 5
    max_hand: int = 7
    combo_bonus: float = 1.25
    vip_mult: float = 3.5
    vip_recharge: int = 2
    vip_energy: int = 4
    shop_scale: float = 1.0
    early_hp_mult: float = 1.0   # waves 1-5
    late_hp_mult: float = 1.0    # waves 6-10
    vip_shop: bool = True
    shop_weights: dict[str, float] = field(
        default_factory=lambda: {"common": 0.60, "rare": 0.28, "epic": 0.10, "vip": 0.02}
    )


def build_card_catalog(params: SimParams) -> dict[str, CardTemplate]:
    """Single-purpose cards respecting domain focus (weapon or spell)."""
    return {
        "rifle_common": CardTemplate(
            id="rifle_common",
            name="Súng trường (Thường)",
            domain="weapon",
            element="physical",
            tier="common",
            damage=10.0,
            speed=1.0,
            energy_cost=1,
            recharge=0,
        ),
        "smg_common": CardTemplate(
            id="smg_common",
            name="Tiểu liên (Thường)",
            domain="weapon",
            element="physical",
            tier="common",
            damage=7.0,
            speed=1.4,
            energy_cost=1,
            recharge=0,
        ),
        "spark_common": CardTemplate(
            id="spark_common",
            name="Tia lửa (Thường)",
            domain="spell",
            element="fire",
            tier="common",
            damage=11.0,
            speed=1.0,
            energy_cost=1,
            recharge=0,
        ),
        "shotgun_rare": CardTemplate(
            id="shotgun_rare",
            name="Shotgun (Hiếm)",
            domain="weapon",
            element="physical",
            tier="rare",
            damage=18.0,
            speed=0.8,
            energy_cost=2,
            recharge=0,
        ),
        "fire_shotgun_rare": CardTemplate(
            id="fire_shotgun_rare",
            name="Shotgun Lửa (Hiếm)",
            domain="weapon",
            element="fire",
            tier="rare",
            damage=16.0,
            speed=0.9,
            energy_cost=2,
            recharge=0,
        ),
        "frost_bolt_rare": CardTemplate(
            id="frost_bolt_rare",
            name="Mũi băng (Hiếm)",
            domain="spell",
            element="ice",
            tier="rare",
            damage=17.0,
            speed=0.9,
            energy_cost=2,
            recharge=0,
        ),
        "sniper_epic": CardTemplate(
            id="sniper_epic",
            name="Súng tỉa Xuyên (Sử thi)",
            domain="weapon",
            element="physical",
            tier="epic",
            damage=32.0,
            speed=0.8,
            energy_cost=3,
            recharge=0,
        ),
        "frost_nova_epic": CardTemplate(
            id="frost_nova_epic",
            name="Nova băng (Sử thi)",
            domain="spell",
            element="ice",
            tier="epic",
            damage=34.0,
            speed=0.85,
            energy_cost=3,
            recharge=1,
        ),
        "dragon_fire_vip": CardTemplate(
            id="dragon_fire_vip",
            name="Rồng lửa (VIP)",
            domain="spell",
            element="fire",
            tier="vip",
            damage=60.0,
            speed=1.0,
            energy_cost=params.vip_energy,
            recharge=params.vip_recharge,
        ),
    }


def tier_multiplier(tier: str, params: SimParams) -> float:
    mults = {
        "common": 1.0,
        "rare": 1.6,
        "epic": 2.5,
        "vip": params.vip_mult,
    }
    return mults[tier]


def card_power(card: CardTemplate, params: SimParams, combo_mult: float = 1.0) -> float:
    """Exact card power formula from file 07 section 2."""
    t_mult = tier_multiplier(card.tier, params)
    return (card.damage * card.speed) * t_mult * combo_mult / (card.energy_cost + card.recharge + 1)


def build_starting_deck(preset: str, catalog: dict[str, CardTemplate]) -> list[CardTemplate]:
    """20-card starting deck respecting single primary + at most 1 secondary domain."""
    if preset == "weak":
        # 20 common cards (weapon primary)
        return [catalog["rifle_common"]] * 12 + [catalog["smg_common"]] * 8
    if preset == "mid":
        # Balanced mid-tier deck: 14 common, 5 rare, 1 epic
        return (
            [catalog["rifle_common"]] * 8
            + [catalog["smg_common"]] * 6
            + [catalog["shotgun_rare"]] * 3
            + [catalog["fire_shotgun_rare"]] * 2
            + [catalog["sniper_epic"]] * 1
        )
    if preset == "vip":
        # High-tier deck: 10 common, 5 rare, 3 epic, 2 vip (spell/fire focus)
        return (
            [catalog["spark_common"]] * 10
            + [catalog["fire_shotgun_rare"]] * 3
            + [catalog["frost_bolt_rare"]] * 2
            + [catalog["frost_nova_epic"]] * 3
            + [catalog["dragon_fire_vip"]] * 2
        )
    raise ValueError(f"Unknown deck preset: {preset}")


def roll_shop_tier(rng: random.Random, wave: int, params: SimParams) -> str:
    w = dict(params.shop_weights)
    if (not params.vip_shop) or wave < 6:
        w["vip"] = 0.0
    total = sum(w.values())
    r = rng.random() * total
    acc = 0.0
    for tier in TIER_ORDER:
        acc += w[tier]
        if r <= acc:
            return tier
    return "common"


TIER_COSTS = {
    "common": 30,
    "rare": 70,
    "epic": 150,
    "vip": 400,
}


def pick_shop_upgrade(
    rng: random.Random,
    wave: int,
    coins: int,
    deck: list[CardTemplate],
    catalog: dict[str, CardTemplate],
    params: SimParams,
) -> tuple[float, int, CardTemplate | None]:
    """Roll 3 shop cards, buy best affordable upgrade over weakest card in deck.

    Returns (shop_quality_score, remaining_coins, chosen_card_or_None).
    """
    pool_by_tier: dict[str, list[CardTemplate]] = {t: [] for t in TIER_ORDER}
    for c in catalog.values():
        pool_by_tier[c.tier].append(c)

    offered: list[CardTemplate] = []
    for _ in range(3):
        t = roll_shop_tier(rng, wave, params)
        offered.append(rng.choice(pool_by_tier[t]))

    best_offer = max(offered, key=lambda c: card_power(c, params))
    shop_quality = card_power(best_offer, params) * params.shop_scale

    affordable = [c for c in offered if TIER_COSTS[c.tier] <= coins * params.shop_scale]
    if not affordable:
        return shop_quality, coins, None

    best_affordable = max(affordable, key=lambda c: card_power(c, params))
    weakest_idx = min(range(len(deck)), key=lambda i: card_power(deck[i], params))
    if card_power(best_affordable, params) > card_power(deck[weakest_idx], params):
        deck[weakest_idx] = best_affordable
        coins -= int(round(TIER_COSTS[best_affordable.tier] / max(0.25, params.shop_scale)))
        return shop_quality, max(0, coins), best_affordable
    return shop_quality, coins, None


def simulate_one_run(
    preset: str,
    catalog: dict[str, CardTemplate],
    params: SimParams,
    rng: random.Random,
) -> dict[str, Any]:
    deck = build_starting_deck(preset, catalog)
    base_hp = params.base_hp
    total_win_time = 0.0
    card_play_counts: dict[str, int] = {}
    total_plays = 0
    luck_samples: list[float] = []
    coins = 40  # Starting pocket coins

    # Cooldown tracker per card index in deck
    cooldowns = [0] * len(deck)
    energy = params.energy_per_turn

    for wave, raw_hp, raw_dps in BASE_WAVES:
        hp_mult = params.early_hp_mult if wave <= 5 else params.late_hp_mult
        wave_hp = raw_hp * hp_mult
        wave_dps = raw_dps

        # Draw 5 cards without replacement (reshuffle indices if needed)
        available_indices = [i for i in range(len(deck)) if cooldowns[i] == 0]
        if not available_indices:
            available_indices = list(range(len(deck)))

        draw_n = min(params.hand_draw_target, len(available_indices))
        hand_indices = rng.sample(available_indices, draw_n)

        # Measure draw quality relative to average deck power
        avg_deck_power = sum(card_power(c, params) for c in deck) / len(deck)
        avg_hand_power = sum(card_power(deck[i], params) for i in hand_indices) / max(1, len(hand_indices))
        luck_samples.append(avg_hand_power / max(1e-6, avg_deck_power))

        # Energy budget: 3 energy/turn + carry-over up to max 10 (file 06 section 3)
        energy = min(params.max_energy, energy + params.energy_per_turn) if wave > 1 else min(params.max_energy, params.energy_per_turn + 1)
        hand_sorted = sorted(
            hand_indices,
            key=lambda idx: card_power(deck[idx], params) / max(1, deck[idx].energy_cost),
            reverse=True,
        )

        played: list[int] = []
        spent = 0
        for idx in hand_sorted:
            c = deck[idx]
            if spent + c.energy_cost <= energy:
                played.append(idx)
                spent += c.energy_cost
        energy -= spent

        # Tick existing cooldowns and apply new cooldowns for played cards
        for i in range(len(cooldowns)):
            if cooldowns[i] > 0:
                cooldowns[i] -= 1
        for idx in played:
            cid = deck[idx].id
            card_play_counts[cid] = card_play_counts.get(cid, 0) + 1
            total_plays += 1
            if deck[idx].recharge > 0:
                cooldowns[idx] = deck[idx].recharge

        # Count elemental occurrences in played hand (same-domain combo check)
        elem_counts: dict[tuple[str, str], int] = {}
        for idx in played:
            c = deck[idx]
            if c.element != "physical":
                key = (c.domain, c.element)
                elem_counts[key] = elem_counts.get(key, 0) + 1

        played_power = 0.0
        for idx in played:
            c = deck[idx]
            key = (c.domain, c.element)
            c_mult = params.combo_bonus if elem_counts.get(key, 0) >= 2 else 1.0
            played_power += card_power(c, params, combo_mult=c_mult)

        hand_total_power = sum(card_power(deck[idx], params) for idx in hand_indices)
        # Wave DPS calibrated to file 07 (~107-143s total clear time across 10 waves)
        # Includes natural per-wave combat variance (±10%) for realistic win-rate spread.
        combat_variance = rng.uniform(0.90, 1.10)
        effective_power = (
            1.92 * played_power
            + 1.18 * hand_total_power
            + params.ally_base_dps * (1.0 + 0.12 * wave)
        ) * combat_variance
        deck_dps = effective_power * (1.0 + params.wave_growth_rate * wave)
        wave_time = wave_hp / max(1.0, deck_dps)
        total_win_time += wave_time

        if wave_time > params.travel_time_s:
            overtime = wave_time - params.travel_time_s
            damage_taken = overtime * wave_dps
            base_hp -= damage_taken

        if base_hp <= 0.0:
            return {
                "won": False,
                "time_s": total_win_time,
                "wave_reached": wave,
                "used_cards": {k for k, v in card_play_counts.items() if v >= 2},
                "luck_score": statistics.mean(luck_samples),
            }

        # Between waves: earn wave coins (+20 + 5*wave + kill drops ~2*wave), engineer heals +20, visit shop
        coins += 20 + 5 * wave + 2 * (4 + 2 * wave)
        base_hp = min(params.base_hp, base_hp + params.engineer_heal_per_wave)
        shop_q, coins, _ = pick_shop_upgrade(rng, wave, coins, deck, catalog, params)
        luck_samples.append(min(1.5, shop_q / 10.0))

    return {
        "won": True,
        "time_s": total_win_time,
        "wave_reached": 10,
        "used_cards": {k for k, v in card_play_counts.items() if v >= 2},
        "luck_score": statistics.mean(luck_samples),
    }


def evaluate_deck(
    preset: str,
    catalog: dict[str, CardTemplate],
    params: SimParams,
    rng: random.Random,
) -> dict[str, Any]:
    results = [simulate_one_run(preset, catalog, params, rng) for _ in range(params.runs)]
    wins = [r for r in results if r["won"]]
    losses = [r for r in results if not r["won"]]

    win_rate = (len(wins) / len(results)) * 100.0
    avg_win_time = statistics.mean(r["time_s"] for r in wins) if wins else math.inf

    # Bad-luck loss rate: share of ALL runs that lost while experiencing bottom-quartile draw/shop luck
    all_luck = sorted(r["luck_score"] for r in results)
    q25_idx = max(0, int(len(all_luck) * 0.25) - 1)
    q25_threshold = all_luck[q25_idx] if all_luck else 0.0
    bad_luck_losses = [r for r in losses if r["luck_score"] <= q25_threshold]
    bad_luck_loss_rate = (len(bad_luck_losses) / len(results)) * 100.0

    # Card usage rate across winning runs (to detect OP >80% or dead <5%)
    usage_pct: dict[str, float] = {}
    if wins:
        deck_card_ids = {c.id for c in build_starting_deck(preset, catalog)}
        for cid in sorted(deck_card_ids):
            cnt = sum(1 for r in wins if cid in r["used_cards"])
            usage_pct[cid] = (cnt / len(wins)) * 100.0

    target_lo, target_hi = KPI_TARGETS[preset]
    win_pass = target_lo <= win_rate <= target_hi

    return {
        "preset": preset,
        "runs": len(results),
        "wins": len(wins),
        "win_rate_pct": round(win_rate, 2),
        "target_range": [target_lo, target_hi],
        "win_rate_pass": win_pass,
        "avg_win_time_s": round(avg_win_time, 2) if math.isfinite(avg_win_time) else None,
        "bad_luck_loss_rate_pct": round(bad_luck_loss_rate, 2),
        "bad_luck_pass": bad_luck_loss_rate < 15.0,
        "card_usage_in_wins_pct": {k: round(v, 1) for k, v in usage_pct.items()},
    }


def verify_shop_distribution(params: SimParams, rng: random.Random, samples: int = 10000) -> dict[str, float]:
    counts = {t: 0 for t in TIER_ORDER}
    for _ in range(samples):
        # Roll at wave >= 6 so VIP 2% is active when vip_shop=True
        t = roll_shop_tier(rng, wave=6, params=params)
        counts[t] += 1
    return {t: round((counts[t] / samples) * 100.0, 2) for t in TIER_ORDER}


def build_recommendations(summary: dict[str, Any], params: SimParams) -> list[str]:
    recs: list[str] = []
    decks = summary["decks"]
    weak_wr = decks["weak"]["win_rate_pct"]
    mid_wr = decks["mid"]["win_rate_pct"]
    vip_wr = decks["vip"]["win_rate_pct"]

    if weak_wr < 20.0:
        recs.append("Deck Yếu thắng < 20%: thử giảm --early-hp-mult (vd 0.85) hoặc tăng thưởng xu/sửa tường đầu trận.")
    elif weak_wr > 30.0:
        recs.append("Deck Yếu thắng > 30%: thử tăng --early-hp-mult (vd 1.15).")

    if mid_wr > 55.0:
        recs.append("Deck Trung bình thắng > 55%: thử tăng --late-hp-mult (vd 1.25–1.4) hoặc giảm --shop-scale (vd 0.85).")
    elif mid_wr < 45.0:
        recs.append("Deck Trung bình thắng < 45%: thử giảm --late-hp-mult hoặc tăng --shop-scale.")

    if vip_wr > 80.0:
        recs.append("Deck VIP thắng > 80%: thử giảm --vip-mult (3.5 -> 3.0), tăng --vip-recharge (2 -> 3) hoặc --vip-energy (4 -> 5).")
    elif vip_wr < 70.0:
        recs.append("Deck VIP thắng < 70%: thử tăng --vip-mult hoặc giảm --vip-recharge.")

    speed_ratio = summary.get("vip_speedup_vs_weak")
    if speed_ratio is not None and speed_ratio < 2.0:
        recs.append(
            f"VIP mới nhanh hơn Yếu {speed_ratio:.2f}x (mục tiêu >= 2.0x): cần phân tách mạnh hơn giữa DPS bài VIP và bài Thường."
        )

    for name, d in decks.items():
        if not d["bad_luck_pass"]:
            recs.append(f"Deck {name} có tỷ lệ thua do xui {d['bad_luck_loss_rate_pct']}% (>= 15%): cần tăng pity hoặc cơ chế đổi bài.")
        for cid, pct in d["card_usage_in_wins_pct"].items():
            if pct > 80.0 and name != "weak":
                recs.append(f"[{name}] Lá '{cid}' xuất hiện trong {pct}% trận thắng (> 80% — có dấu hiệu OP).")
            elif pct < 5.0:
                recs.append(f"[{name}] Lá '{cid}' chỉ dùng {pct}% trận thắng (< 5% — lá chết).")

    if not recs:
        recs.append("Tất cả KPI đều đạt ngưỡng mục tiêu!")
    return recs


def load_config_into_params(params: SimParams, config_path: str) -> None:
    data = json.loads(Path(config_path).read_text(encoding="utf-8"))
    for k, v in data.items():
        if hasattr(params, k):
            setattr(params, k, v)


def parse_args() -> argparse.Namespace:
    p = argparse.ArgumentParser(description="Monte Carlo balance simulator for pixelfx_nhankotu card system.")
    p.add_argument("--runs", type=int, default=1000, help="Matches per deck preset (default: 1000)")
    p.add_argument("--seed", type=int, default=42, help="RNG seed for reproducibility (default: 42)")
    p.add_argument("--vip-mult", type=float, default=3.5, help="VIP tier multiplier (default: 3.5)")
    p.add_argument("--vip-recharge", type=int, default=2, help="VIP recharge turns (default: 2)")
    p.add_argument("--vip-energy", type=int, default=4, help="VIP energy cost (default: 4)")
    p.add_argument("--shop-scale", type=float, default=1.0, help="Shop upgrade probability/strength scale (default: 1.0)")
    p.add_argument("--early-hp-mult", type=float, default=1.0, help="Wave 1-5 enemy HP multiplier (default: 1.0)")
    p.add_argument("--late-hp-mult", type=float, default=1.0, help="Wave 6-10 enemy HP multiplier (default: 1.0)")
    p.add_argument("--base-hp", type=float, default=600.0, help="Base castle HP (default: 600)")
    p.add_argument("--vip-shop", dest="vip_shop", action="store_true", default=True, help="Allow VIP in shop from wave 6 (default)")
    p.add_argument("--no-vip-shop", dest="vip_shop", action="store_false", help="Disable VIP in shop (merge-only A/B test)")
    p.add_argument("--config", type=str, default=None, help="Optional JSON file overriding SimParams fields")
    p.add_argument("--json-out", type=str, default=None, help="Optional path to save structured JSON report")
    return p.parse_args()


def main() -> None:
    args = parse_args()
    params = SimParams(
        runs=args.runs,
        seed=args.seed,
        base_hp=args.base_hp,
        vip_mult=args.vip_mult,
        vip_recharge=args.vip_recharge,
        vip_energy=args.vip_energy,
        shop_scale=args.shop_scale,
        early_hp_mult=args.early_hp_mult,
        late_hp_mult=args.late_hp_mult,
        vip_shop=args.vip_shop,
    )
    if args.config:
        load_config_into_params(params, args.config)

    rng = random.Random(params.seed)
    catalog = build_card_catalog(params)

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
            "vip_mult": params.vip_mult,
            "vip_recharge": params.vip_recharge,
            "vip_energy": params.vip_energy,
            "shop_scale": params.shop_scale,
            "early_hp_mult": params.early_hp_mult,
            "late_hp_mult": params.late_hp_mult,
            "vip_shop": params.vip_shop,
        },
        "decks": decks_out,
        "vip_speedup_vs_weak": speedup,
        "speedup_pass": speedup_pass,
        "shop_check_10k_pct": shop_check,
    }
    summary["recommendations"] = build_recommendations(summary, params)

    print(f"=== MO PHONG CAN BANG HE BAI (runs={params.runs}/deck, seed={params.seed}, vip_shop={params.vip_shop}) ===")
    print(f"Tham so: vip_mult={params.vip_mult}, vip_recharge={params.vip_recharge}, vip_energy={params.vip_energy}, "
          f"shop_scale={params.shop_scale}, early_hp={params.early_hp_mult}, late_hp={params.late_hp_mult}")
    print()
    print("| Deck | Win Rate | Muc tieu | KQ Win | TG thang TB | Thua do xui | KQ Xui |")
    print("|---|---:|---:|:---:|---:|---:|:---:|")
    label_map = {"weak": "Yếu (Thường)", "mid": "Trung bình", "vip": "VIP"}
    for preset in ("weak", "mid", "vip"):
        d = decks_out[preset]
        lo, hi = d["target_range"]
        kq_win = "PASS" if d["win_rate_pass"] else "FAIL"
        kq_xui = "PASS" if d["bad_luck_pass"] else "FAIL"
        t_str = f"{d['avg_win_time_s']:.1f}s" if d["avg_win_time_s"] is not None else "N/A"
        print(f"| {label_map[preset]} | {d['win_rate_pct']:.1f}% | {lo:.0f}-{hi:.0f}% | {kq_win} | {t_str} | {d['bad_luck_loss_rate_pct']:.1f}% | {kq_xui} |")

    print()
    speed_status = "PASS" if speedup_pass else "FAIL"
    speed_str = f"{speedup:.2f}x" if speedup is not None else "N/A"
    print(f"- Toc do thang VIP vs Yeu: {speed_str} (muc tieu >= 2.0x) -> [{speed_status}]")
    print(f"- Kiem tra 10.000 lan rut shop (dot 6+): " + ", ".join(f"{TIER_LABELS[k]}={v}%" for k, v in shop_check.items()))
    print("- Goi y dieu chinh:")
    for r in summary["recommendations"]:
        print(f"  * {r}")

    if args.json_out:
        out_path = Path(args.json_out)
        out_path.parent.mkdir(parents=True, exist_ok=True)
        out_path.write_text(json.dumps(summary, ensure_ascii=False, indent=2), encoding="utf-8")
        print(f"\nDa ghi JSON report: {out_path}")


if __name__ == "__main__":
    main()
