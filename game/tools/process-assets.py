#!/usr/bin/env python3
"""
Processes generated prehistoric 3/4 2.5D art assets into game-ready PNGs:
- game/assets/bg-prehistoric.png (1280x720)
- game/assets/sprites/*.png (19 transparent cut-out sprites with anti-halo rim cleanup)
- game/assets/cards/*.png (25 illustrated 280x175 card portraits)
- scratch/verify-sheet.png (composite QA proof sheet)
"""

from collections import deque
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[2]
RAW_DIR = Path(r"C:\Users\Admin\.gemini\antigravity\brain\b72dddcc-c386-4e7d-a8e2-56deaa1302ca")
OUT_ASSETS = ROOT / "game" / "assets"
OUT_SPRITES = OUT_ASSETS / "sprites"
OUT_CARDS = OUT_ASSETS / "cards"
VERIFY_PATH = RAW_DIR / "scratch" / "verify-sheet.png"


def is_bg_pixel(r: int, g: int, b: int) -> bool:
    if r >= 230 and g >= 230 and b >= 230:
        return True
    mn = min(r, g, b)
    mx = max(r, g, b)
    return mn >= 216 and (mx - mn) <= 18


def cutout_sprite(pil_img: Image.Image, max_dim: int) -> Image.Image:
    """Removes white JPEG backdrop via 8-connected border BFS + 2-pass anti-halo rim cleanup."""
    rgba = pil_img.convert("RGBA")
    arr = np.array(rgba, dtype=np.uint8)
    h, w, _ = arr.shape

    r = arr[:, :, 0].astype(np.int16)
    g = arr[:, :, 1].astype(np.int16)
    b = arr[:, :, 2].astype(np.int16)
    mn = np.minimum(np.minimum(r, g), b)
    mx = np.maximum(np.maximum(r, g), b)
    bg_candidate = ((r >= 230) & (g >= 230) & (b >= 230)) | ((mn >= 216) & ((mx - mn) <= 18))

    visited = np.zeros((h, w), dtype=bool)
    q = deque()

    for x in range(w):
        if bg_candidate[0, x] and not visited[0, x]:
            visited[0, x] = True
            q.append((0, x))
        if bg_candidate[h - 1, x] and not visited[h - 1, x]:
            visited[h - 1, x] = True
            q.append((h - 1, x))
    for y in range(h):
        if bg_candidate[y, 0] and not visited[y, 0]:
            visited[y, 0] = True
            q.append((y, 0))
        if bg_candidate[y, w - 1] and not visited[y, w - 1]:
            visited[y, w - 1] = True
            q.append((y, w - 1))

    while q:
        cy, cx = q.popleft()
        arr[cy, cx, 3] = 0
        y0 = max(0, cy - 1)
        y1 = min(h - 1, cy + 1)
        x0 = max(0, cx - 1)
        x1 = min(w - 1, cx + 1)
        for ny in range(y0, y1 + 1):
            for nx in range(x0, x1 + 1):
                if not visited[ny, nx] and bg_candidate[ny, nx]:
                    visited[ny, nx] = True
                    q.append((ny, nx))

    # Helper to find 4-connected neighbors of transparent pixels
    def rim_mask(alpha: np.ndarray) -> np.ndarray:
        trans = alpha == 0
        adj = np.zeros_like(trans)
        adj[1:, :] |= trans[:-1, :]
        adj[:-1, :] |= trans[1:, :]
        adj[:, 1:] |= trans[:, :-1]
        adj[:, :-1] |= trans[:, 1:]
        return (~trans) & adj

    # Pass 1: strip lingering near-white JPEG rim pixels touching transparency
    rim1 = rim_mask(arr[:, :, 3])
    strip = rim1 & (mn >= 205) & ((mx - mn) <= 24)
    arr[strip, 3] = 0

    # Pass 2: darken remaining light neutral anti-aliased edge pixels toward #151118
    rim2 = rim_mask(arr[:, :, 3])
    lum = (r * 299 + g * 587 + b * 114) // 1000
    darken = rim2 & (lum >= 150) & ((mx - mn) <= 28)
    if np.any(darken):
        arr[darken, 0] = np.clip((r[darken] * 42) // 100, 14, 255).astype(np.uint8)
        arr[darken, 1] = np.clip((g[darken] * 42) // 100, 11, 255).astype(np.uint8)
        arr[darken, 2] = np.clip((b[darken] * 42) // 100, 18, 255).astype(np.uint8)
        arr[darken, 3] = 215

    # Tight alpha bbox + 2px padding
    nz_y, nz_x = np.where(arr[:, :, 3] > 0)
    if len(nz_y) == 0 or len(nz_x) == 0:
        raise RuntimeError("cutout_sprite produced empty image")
    y0, y1 = int(nz_y.min()), int(nz_y.max()) + 1
    x0, x1 = int(nz_x.min()), int(nz_x.max()) + 1
    cropped = Image.fromarray(arr[y0:y1, x0:x1], mode="RGBA")
    padded = Image.new("RGBA", (cropped.width + 4, cropped.height + 4), (0, 0, 0, 0))
    padded.paste(cropped, (2, 2))

    # Downscale proportionally to max_dim
    cur_max = max(padded.width, padded.height)
    if cur_max > max_dim:
        scale = max_dim / cur_max
        new_w = max(1, round(padded.width * scale))
        new_h = max(1, round(padded.height * scale))
        padded = padded.resize((new_w, new_h), Image.Resampling.LANCZOS)
    return padded


def generate_trap_mud() -> Image.Image:
    """Generates a 150x80 illustrated prehistoric tar/swamp puddle sprite with ink outline and green bubbles."""
    w, h = 150, 80
    img = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)

    # Outer mud/earth rim
    draw.ellipse((4, 14, 146, 74), fill=(72, 52, 34, 255), outline=(18, 13, 18, 255), width=3)
    draw.ellipse((11, 18, 139, 68), fill=(104, 76, 48, 255), outline=(28, 20, 16, 255), width=2)
    # Dark glossy tar core
    draw.ellipse((18, 23, 132, 63), fill=(26, 22, 30, 255), outline=(12, 10, 16, 255), width=2)
    draw.ellipse((28, 27, 120, 56), fill=(40, 34, 46, 255))
    # Specular tar shine
    draw.arc((32, 28, 108, 49), start=195, end=330, fill=(130, 148, 152, 190), width=3)

    # Glowing toxic-green swamp bubbles
    bubbles = [
        (48, 42, 9, (92, 214, 78, 255), (195, 255, 142, 255)),
        (82, 38, 11, (82, 204, 72, 255), (205, 255, 150, 255)),
        (106, 46, 7, (96, 220, 82, 255), (205, 255, 150, 255)),
        (65, 50, 5, (112, 228, 86, 255), (220, 255, 175, 255)),
    ]
    for cx, cy, rad, fill_col, hi_col in bubbles:
        draw.ellipse((cx - rad - 1, cy - rad + 2, cx + rad + 1, cy + rad + 3), fill=(35, 92, 30, 140))
        draw.ellipse((cx - rad, cy - rad, cx + rad, cy + rad), fill=fill_col, outline=(18, 36, 16, 255), width=2)
        hi_r = max(2, rad // 3)
        draw.ellipse((cx - rad // 2, cy - rad // 2, cx - rad // 2 + hi_r, cy - rad // 2 + hi_r), fill=hi_col)

    return img


def center_crop_aspect(img: Image.Image, target_w: int, target_h: int) -> Image.Image:
    target_ratio = target_w / target_h
    cur_ratio = img.width / img.height
    if cur_ratio > target_ratio:
        new_w = round(img.height * target_ratio)
        left = (img.width - new_w) // 2
        box = (left, 0, left + new_w, img.height)
    else:
        new_h = round(img.width / target_ratio)
        top = (img.height - new_h) // 2
        box = (0, top, img.width, top + new_h)
    return img.crop(box).resize((target_w, target_h), Image.Resampling.LANCZOS)


def slice_card_grid(raw_path: Path, card_ids: list[str]) -> list[tuple[str, Image.Image]]:
    im = Image.open(raw_path).convert("RGB")
    arr = np.array(im)
    row_mean = arr.mean(axis=(1, 2))
    col_mean = arr.mean(axis=(0, 2))
    mid_y = int(np.argmin(row_mean[300:468]) + 300)
    c1 = int(np.argmin(col_mean[380:520]) + 380)
    c2 = int(np.argmin(col_mean[840:980]) + 840)

    x_bounds = [(8, c1 - 10), (c1 + 10, c2 - 10), (c2 + 10, im.width - 8)]
    y_bounds = [(8, mid_y - 10), (mid_y + 10, im.height - 8)]

    out = []
    idx = 0
    for y0, y1 in y_bounds:
        for x0, x1 in x_bounds:
            cid = card_ids[idx]
            idx += 1
            cell = im.crop((x0, y0, x1, y1))
            card_img = center_crop_aspect(cell, 280, 175).convert("RGBA")
            out_path = OUT_CARDS / f"{cid}.png"
            card_img.save(out_path, format="PNG")
            out.append((cid, card_img))
    return out


def build_verify_sheet(bg: Image.Image, sprites: dict[str, Image.Image], cards: list[tuple[str, Image.Image]]) -> None:
    VERIFY_PATH.parent.mkdir(parents=True, exist_ok=True)
    sheet_w = 1280
    card_rows_h = 460
    canvas = Image.new("RGBA", (sheet_w, 720 + card_rows_h), (18, 14, 24, 255))
    canvas.paste(bg.convert("RGBA"), (0, 0))

    # Composite sample battlefield sprites on top of prehistoric background
    placements = [
        ("hero", 136, 178, 128),
        ("barricade", 320, 415, 165),
        ("ally_shield", 250, 465, 115),
        ("ally_rifleman", 205, 520, 110),
        ("ally_engineer", 180, 425, 108),
        ("ally_elite", 290, 560, 120),
        ("trap_thorns", 435, 515, 76),
        ("trap_mine", 460, 595, 74),
        ("trap_mud", 420, 445, 95),
        ("raptor", 620, 470, 98),
        ("ptero", 760, 215, 120),
        ("anky", 815, 525, 125),
        ("trex", 955, 360, 215),
        ("raptor_atk", 525, 420, 108),
        ("ptero_atk", 640, 175, 124),
        ("anky_atk", 720, 440, 125),
        ("trex_atk", 885, 290, 215),
    ]
    for name, px, py, target_h in placements:
        sp = sprites[name]
        scale = target_h / sp.height
        nw = max(1, round(sp.width * scale))
        nh = max(1, round(sp.height * scale))
        resized = sp.resize((nw, nh), Image.Resampling.LANCZOS)
        canvas.alpha_composite(resized, (px, py))

    # Strip all 6 weapons across the top-right sky band to verify crispness
    wx = 640
    for wname in ["w_rifle", "w_smg", "w_shotgun", "w_fire_shotgun", "w_sniper", "w_heavy_cleave"]:
        sp = sprites[wname]
        scale = min(92 / sp.width, 48 / sp.height)
        nw = max(1, round(sp.width * scale))
        nh = max(1, round(sp.height * scale))
        resized = sp.resize((nw, nh), Image.Resampling.LANCZOS)
        canvas.alpha_composite(resized, (wx, 24))
        wx += 104

    # Paste all 25 cards in a neat grid below the 720p stage
    draw = ImageDraw.Draw(canvas)
    cols = 9
    thumb_w, thumb_h = 132, 82
    gap_x, gap_y = 8, 22
    start_x = (sheet_w - (cols * thumb_w + (cols - 1) * gap_x)) // 2
    start_y = 732
    for idx, (cid, cimg) in enumerate(cards):
        row = idx // cols
        col = idx % cols
        x = start_x + col * (thumb_w + gap_x)
        y = start_y + row * (thumb_h + gap_y)
        thumb = cimg.resize((thumb_w, thumb_h), Image.Resampling.LANCZOS)
        canvas.alpha_composite(thumb, (x, y))
        draw.text((x + 2, y + thumb_h + 2), cid, fill=(245, 226, 150, 255))

    canvas.save(VERIFY_PATH, format="PNG")


def main() -> None:
    OUT_SPRITES.mkdir(parents=True, exist_ok=True)
    OUT_CARDS.mkdir(parents=True, exist_ok=True)

    # 1. Prehistoric 1280x720 background
    bg_raw = Image.open(RAW_DIR / "bg_prehistoric_final_1796442524940.jpg").convert("RGB")
    bg = bg_raw.resize((1280, 720), Image.Resampling.LANCZOS)
    bg.save(OUT_ASSETS / "bg-prehistoric.png", format="PNG")

    sprites: dict[str, Image.Image] = {}

    # 2. Single hero + 4 dinosaur species
    single_units = [
        ("hero", "unit_hero_1796442483159.jpg", 240),
        ("raptor", "unit_raptor_1796442478744.jpg", 240),
        ("trex", "unit_trex_v2_1796442511603.jpg", 320),
        ("ptero", "unit_ptero_1796442479733.jpg", 240),
        ("anky", "unit_anky_1796442480791.jpg", 240),
    ]
    for name, fname, max_dim in single_units:
        sp = cutout_sprite(Image.open(RAW_DIR / fname), max_dim)
        sp.save(OUT_SPRITES / f"{name}.png", format="PNG")
        sprites[name] = sp

    # 2b. Dinosaur attack poses 2x2 sheet (exact measured gutters: x=519, y=507)
    dino_atk_raw = Image.open(RAW_DIR / "dino_attack_sprites_2x2_all_left_1796453851914.jpg")
    dino_atk_boxes = [
        ("raptor_atk", (0, 0, 519, 507), 250, True),
        ("trex_atk", (519, 0, 1024, 507), 330, False),
        ("ptero_atk", (0, 507, 519, 1024), 250, False),
        ("anky_atk", (519, 507, 1024, 1024), 250, False),
    ]
    for name, box, max_dim, flip_x in dino_atk_boxes:
        cell = dino_atk_raw.crop(box)
        if flip_x:
            cell = cell.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
        sp = cutout_sprite(cell, max_dim)
        sp.save(OUT_SPRITES / f"{name}.png", format="PNG")
        sprites[name] = sp

    # 3. Allies 2x2 sheet (exact measured gutters: x=548, y=516)
    allies_raw = Image.open(RAW_DIR / "allies_sheet_1796442507809.jpg")
    allies_boxes = [
        ("ally_rifleman", (0, 0, 548, 516), 240),
        ("ally_engineer", (548, 0, 1024, 516), 240),
        ("ally_shield", (0, 516, 548, 1024), 240),
        ("ally_elite", (548, 516, 1024, 1024), 240),
    ]
    for name, box, max_dim in allies_boxes:
        sp = cutout_sprite(allies_raw.crop(box), max_dim)
        sp.save(OUT_SPRITES / f"{name}.png", format="PNG")
        sprites[name] = sp

    # 4. Props & Weapons 3x3 sheet (exact measured gutters: x=[0, 343, 682, 1024], y=[0, 480, 773, 1024])
    props_raw = Image.open(RAW_DIR / "props_weapons_sheet_1796442503611.jpg")
    xs = [0, 343, 682, 1024]
    ys = [0, 480, 773, 1024]
    props_grid = [
        [("barricade", 320), ("trap_thorns", 180), ("trap_mine", 180)],
        [("w_rifle", 180), ("w_smg", 180), ("w_shotgun", 180)],
        [("w_fire_shotgun", 180), ("w_sniper", 180), ("w_heavy_cleave", 180)],
    ]
    for r_idx in range(3):
        for c_idx in range(3):
            name, max_dim = props_grid[r_idx][c_idx]
            box = (xs[c_idx], ys[r_idx], xs[c_idx + 1], ys[r_idx + 1])
            sp = cutout_sprite(props_raw.crop(box), max_dim)
            sp.save(OUT_SPRITES / f"{name}.png", format="PNG")
            sprites[name] = sp

    # 5. Generated tar puddle trap
    mud = generate_trap_mud()
    mud.save(OUT_SPRITES / "trap_mud.png", format="PNG")
    sprites["trap_mud"] = mud

    # 6. Slice all 25 card illustrations
    all_cards: list[tuple[str, Image.Image]] = []
    all_cards.extend(slice_card_grid(RAW_DIR / "card_art_weapon_1796442501006.jpg", [
        "w_rifle", "w_smg", "w_shotgun", "w_fire_shotgun", "w_sniper", "w_heavy_cleave",
    ]))
    all_cards.extend(slice_card_grid(RAW_DIR / "card_art_spell_1796442499765.jpg", [
        "m_fireball", "m_ice_lance", "m_lightning_call", "m_blessing", "m_frost_nova", "m_chain_lightning",
    ]))
    dragon_raw = Image.open(RAW_DIR / "card_m_dragon_fire_1796442508252.jpg").convert("RGB")
    dragon_card = center_crop_aspect(dragon_raw, 280, 175).convert("RGBA")
    dragon_card.save(OUT_CARDS / "m_dragon_fire.png", format="PNG")
    all_cards.append(("m_dragon_fire", dragon_card))
    all_cards.extend(slice_card_grid(RAW_DIR / "card_art_soldier_grid_1796442510176.jpg", [
        "s_rifleman", "s_engineer", "s_shield", "s_rally", "s_reinforce", "s_elite",
    ]))
    all_cards.extend(slice_card_grid(RAW_DIR / "card_art_defense_1796442507877.jpg", [
        "d_wall", "d_thorns", "d_mine", "d_mud", "d_fortify", "d_slam",
    ]))

    # 6b. Slice 4 permanent stat upgrade cards (2x2 clean grid)
    stat_raw = Image.open(RAW_DIR / "strategy_card_items_2x2_1796458981983.jpg").convert("RGB")
    stat_arr = np.asarray(stat_raw, dtype=np.float32).mean(axis=2)
    mid_y = int(np.argmin(stat_arr.mean(axis=1)[460:564]) + 460)
    mid_x = int(np.argmin(stat_arr.mean(axis=0)[460:564]) + 460)
    stat_quads = [
        ("w_power_core", (24, 24, mid_x - 16, mid_y - 16)),
        ("m_mana_tome", (mid_x + 16, 24, stat_raw.width - 24, mid_y - 16)),
        ("s_drill_manual", (24, mid_y + 16, mid_x - 16, stat_raw.height - 24)),
        ("d_titan_plating", (mid_x + 16, mid_y + 16, stat_raw.width - 24, stat_raw.height - 24)),
    ]
    for cid, box in stat_quads:
        cell = stat_raw.crop(box)
        card_img = center_crop_aspect(cell, 280, 175).convert("RGBA")
        card_img.save(OUT_CARDS / f"{cid}.png", format="PNG")
        all_cards.append((cid, card_img))

    build_verify_sheet(bg, sprites, all_cards)
    print(f"Processed 1 background, {len(sprites)} sprites, {len(all_cards)} cards -> {OUT_ASSETS}")
    print(f"Verify sheet written to {VERIFY_PATH}")


if __name__ == "__main__":
    main()
