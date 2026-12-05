#!/usr/bin/env python3
"""
Processes generated expansion sprites & cards into game/assets/:
- Sprites (3/4 2.5D comic-arcade, transparent cutout + anti-halo rim cleanup):
  hero_brawler, hero_mage, hero_commander (facing RIGHT)
  spitter, spitter_atk, pachy, pachy_atk (facing LEFT)
- Cards (280x175):
  w_marksman, w_railgun, m_arcane_bolt, s_sniper_unit,
  s_mech_guard, d_spike_ballista, d_tesla_tower
- QA composite: <artifacts>/scratch/verify-expansion-sheet.png
"""

from collections import deque
import importlib.util
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw

HERE = Path(__file__).resolve().parent
_spec = importlib.util.spec_from_file_location("process_assets", HERE / "process-assets.py")
_mod = importlib.util.module_from_spec(_spec)
assert _spec and _spec.loader
_spec.loader.exec_module(_mod)
cutout_sprite = _mod.cutout_sprite
center_crop_aspect = _mod.center_crop_aspect


ROOT = Path(__file__).resolve().parents[2]
BRAIN_DIR = Path(r"C:\Users\Admin\.gemini\antigravity\brain\b72dddcc-c386-4e7d-a8e2-56deaa1302ca")
OUT_SPRITES = ROOT / "game" / "assets" / "sprites"
OUT_CARDS = ROOT / "game" / "assets" / "cards"
VERIFY_PATH = BRAIN_DIR / "scratch" / "verify-expansion-sheet.png"

HERO_SHEET = BRAIN_DIR / "heroes_sprite_sheet_1796485276090.jpg"
DINO_SHEET = BRAIN_DIR / "dino_spitter_pachy_sheet_1796485297469.jpg"
CARDS_A_SHEET = BRAIN_DIR / "cards_batch_2x2_grid_v3_1796485339822.jpg"
CARDS_B_SHEET = BRAIN_DIR / "cards_grid_2x2_batch_1796485289242.jpg"


def split_3_cols_white(im: Image.Image) -> list[Image.Image]:
    arr = np.array(im.convert("RGB"))
    w = im.width
    # Count non-white foreground pixels per column so thin JPEG noise never hides a split valley
    col_ink = (arr.min(axis=2) < 232).sum(axis=0)
    c1_lo, c1_hi = int(w * 0.28), int(w * 0.44)
    c2_lo, c2_hi = int(w * 0.58), int(w * 0.72)
    c1 = int(np.argmin(col_ink[c1_lo:c1_hi]) + c1_lo)
    c2 = int(np.argmin(col_ink[c2_lo:c2_hi]) + c2_lo)
    return [
        im.crop((0, 0, c1, im.height)),
        im.crop((c1, 0, c2, im.height)),
        im.crop((c2, 0, w, im.height)),
    ]


def strip_enclosed_white_holes(pil_img: Image.Image, min_area: int = 80) -> Image.Image:
    """Removes large enclosed pure-white background gaps (e.g. between arm and staff) while preserving small white highlights/eyes."""
    arr = np.array(pil_img.convert("RGBA"), dtype=np.uint8)
    h, w, _ = arr.shape
    r, g, b, a = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2], arr[:, :, 3]
    mn = np.minimum(np.minimum(r, g), b)
    mx = np.maximum(np.maximum(r, g), b)
    cand = (a > 0) & (mn >= 226) & ((mx - mn) <= 18)
    visited = np.zeros((h, w), dtype=bool)
    for y in range(h):
        for x in range(w):
            if not cand[y, x] or visited[y, x]:
                continue
            q = deque([(y, x)])
            visited[y, x] = True
            comp = []
            while q:
                cy, cx = q.popleft()
                comp.append((cy, cx))
                for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                    ny, nx = cy + dy, cx + dx
                    if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx] and cand[ny, nx]:
                        visited[ny, nx] = True
                        q.append((ny, nx))
            if len(comp) >= min_area:
                for cy, cx in comp:
                    arr[cy, cx, 3] = 0
    return Image.fromarray(arr, mode="RGBA")


def split_2x2_white(im: Image.Image) -> list[Image.Image]:
    arr = np.array(im.convert("RGB"))
    h, w, _ = arr.shape
    row_mean = arr.mean(axis=(1, 2))
    col_mean = arr.mean(axis=(0, 2))
    mid_y = int(np.argmax(row_mean[int(h * 0.35) : int(h * 0.65)]) + int(h * 0.35))
    mid_x = int(np.argmax(col_mean[int(w * 0.35) : int(w * 0.65)]) + int(w * 0.35))
    return [
        im.crop((0, 0, mid_x, mid_y)),
        im.crop((mid_x, 0, w, mid_y)),
        im.crop((0, mid_y, mid_x, h)),
        im.crop((mid_x, mid_y, w, h)),
    ]


def split_2x2_cards(im: Image.Image) -> list[Image.Image]:
    arr = np.array(im.convert("RGB"))
    h, w, _ = arr.shape
    row_mean = arr.mean(axis=(1, 2))
    col_mean = arr.mean(axis=(0, 2))
    mid_y = int(np.argmin(row_mean[int(h * 0.42) : int(h * 0.58)]) + int(h * 0.42))
    mid_x = int(np.argmin(col_mean[int(w * 0.42) : int(w * 0.58)]) + int(w * 0.42))
    pad = 12
    return [
        im.crop((pad, pad, mid_x - pad, mid_y - pad)),
        im.crop((mid_x + pad, pad, w - pad, mid_y - pad)),
        im.crop((pad, mid_y + pad, mid_x - pad, h - pad)),
        im.crop((mid_x + pad, mid_y + pad, w - pad, h - pad)),
    ]


def main() -> None:
    OUT_SPRITES.mkdir(parents=True, exist_ok=True)
    OUT_CARDS.mkdir(parents=True, exist_ok=True)
    VERIFY_PATH.parent.mkdir(parents=True, exist_ok=True)

    saved_sprites: list[tuple[str, Image.Image]] = []
    saved_cards: list[tuple[str, Image.Image]] = []

    hero_im = Image.open(HERO_SHEET).convert("RGB")
    for name, cell in zip(["hero_brawler", "hero_mage", "hero_commander"], split_3_cols_white(hero_im)):
        sp = cutout_sprite(strip_enclosed_white_holes(cell), max_dim=188)
        sp.save(OUT_SPRITES / f"{name}.png", format="PNG")
        saved_sprites.append((name, sp))

    dino_im = Image.open(DINO_SHEET).convert("RGB")
    dino_specs = [
        ("spitter", 160, True),
        ("spitter_atk", 172, False),  # already facing left!
        ("pachy", 172, True),
        ("pachy_atk", 180, True),
    ]
    for (name, max_dim, flip_left), cell in zip(dino_specs, split_2x2_white(dino_im)):
        sp = cutout_sprite(cell, max_dim=max_dim)
        if flip_left:
            sp = sp.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
        sp.save(OUT_SPRITES / f"{name}.png", format="PNG")
        saved_sprites.append((name, sp))

    cards_a_im = Image.open(CARDS_A_SHEET).convert("RGB")
    for cid, cell in zip(["w_marksman", "w_railgun", "m_arcane_bolt", "s_sniper_unit"], split_2x2_cards(cards_a_im)):
        cimg = center_crop_aspect(cell, 280, 175).convert("RGBA")
        cimg.save(OUT_CARDS / f"{cid}.png", format="PNG")
        saved_cards.append((cid, cimg))

    cards_b_im = Image.open(CARDS_B_SHEET).convert("RGB")
    cells_b = split_2x2_cards(cards_b_im)
    for cid, cell in zip(["s_mech_guard", "d_spike_ballista", "d_tesla_tower"], cells_b[:3]):
        cimg = center_crop_aspect(cell, 280, 175).convert("RGBA")
        cimg.save(OUT_CARDS / f"{cid}.png", format="PNG")
        saved_cards.append((cid, cimg))

    # Build verification proof sheet
    sheet = Image.new("RGBA", (1120, 480), (22, 18, 30, 255))
    draw = ImageDraw.Draw(sheet)
    x = 16
    for name, sp in saved_sprites:
        scale = min(140 / sp.width, 160 / sp.height)
        rz = sp.resize((max(1, round(sp.width * scale)), max(1, round(sp.height * scale))), Image.Resampling.LANCZOS)
        sheet.alpha_composite(rz, (x, 24))
        draw.text((x, 196), name, fill=(255, 224, 102, 255))
        x += 156

    cx = 16
    for cid, cimg in saved_cards:
        rz = cimg.resize((146, 91), Image.Resampling.LANCZOS)
        sheet.alpha_composite(rz, (cx, 250))
        draw.text((cx, 350), cid, fill=(126, 232, 255, 255))
        cx += 156

    sheet.save(VERIFY_PATH, format="PNG")
    print(f"Processed {len(saved_sprites)} sprites and {len(saved_cards)} cards -> QA at {VERIFY_PATH}")


if __name__ == "__main__":
    main()
