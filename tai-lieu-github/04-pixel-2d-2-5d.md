# 04 — Đồ họa pixel 2D / 2.5D: công cụ, engine, hiệu ứng

Nguồn: `workspace/goals/thi-t-k-h-a-game/files/tham-khao/github-pixel-2d-2-5d-2026-12-03.md` (tìm bằng GitHub connector, sắp xếp theo sao, ngày 2026-12-03).
Trạng thái: đã nghiên cứu xong 12 repo + pixelfx. Chưa chốt: 2D top-down trước hay nhảy thẳng 2.5D isometric; prototype bằng Pyxel / Godot / Unity.

## 1. Công cụ vẽ pixel

| Công cụ | Repo | Sao | Dùng cho |
|---|---|---|---|
| Aseprite | `aseprite/aseprite` (C++) | ★41.320 | Vẽ sprite / tileset / animation — chuẩn nhất cho indie, học trước 1 công cụ này là đủ |
| Pixelorama | `Orama-Interactive/Pixelorama` (GDScript) | ★11.286 | Thay thế miễn phí cho Aseprite, làm bằng Godot |
| Piskel | `piskelapp/piskel` (TypeScript) | ★13.036 | Chạy trên web, thử nhanh sprite / animation, không cần cài |

## 2. Engine retro 2D — prototype nhanh, không cần đồ họa nặng

| Engine | Repo | Sao | Dùng cho |
|---|---|---|---|
| Pyxel | `kitao/pyxel` (Rust / Python) | ★18.698 | Retro engine Python, 16 màu, sprite 16x16, tilemap, chiptune — **nhanh nhất để test cơ chế puzzle / war theo lượt** |
| PixelVision8 | `PixelVision8/PixelVision8` (C#) | ★1.781 | Fantasy console 8-bit, giới hạn retro rõ ràng (độ phân giải, màu, sprite) |
| Unity2D-Components | `cmilr/Unity2D-Components` (C#, MIT) | ★823 | Bộ component Unity 2D: pixel art camera, save-load, collision, object pool |

## 3. Hiệu ứng pixel — kho chính: pixelfx

### patch-gg/pixelfx — ★10.859, fork 1.361, JavaScript, MIT (Copyright 2026 Patch + Hugo Duprez)

User gửi link ngày 2026-12-03, đã xem kỹ README + LICENSE.

- **244 hiệu ứng pixel**, mỗi hiệu ứng là 1 file code nhỏ `src/fx/<category>/<name>.js`, không dùng ảnh.
- **21 nhóm:** moves, fire, explosions, water, ice, lightning, sci-fi, melee, impacts, projectiles, spawn & death, arcane, holy, shadow, status, nature, weather, UI, pickups, transitions, critters.
- Điểm hay nhất là **"acting":** nhân vật có wind-up, freeze khi chạm mục tiêu, rồi recovery. 61 hiệu ứng có nhân vật, 12 move xâu chuỗi cả đòn đánh.
- Dùng trực tiếp cho game web (Canvas / Phaser / PixiJS / Kaplay / three.js) hoặc xuất sprite sheet PNG + JSON kiểu Aseprite bằng `node tools/render.mjs ice/frost-nova --sheet` để dùng cho Godot / Unity / GameMaker. Đổi palette là đổi màu lửa / phép mà không cần sửa code.
- Có skill cho Claude Code để tự làm hiệu ứng mới. Gallery: https://patch-gg.github.io/pixelfx/
- Bản port không chính thức: Godot `norvancc/pixelfx-godot` ★35, Unity `BaronCyrus/PixelEffects` ★7, bản tiếng Trung `bayshier/pixelfx-zh` ★148.
- Khác với `888wing/pixel-vfx-codex` (★25, 138 hiệu ứng): pixelfx là repo gốc, lớn hơn nhiều.

Repo của user: `nhankotu/pixelfx_nhankotu` (tự tạo 2026-12-03, public, trống, main) — đã chuẩn bị 311 file text (2,46 MB) từ patch-gg/pixelfx + file `PIXELFX_NHANKOTU.md`, loại 3 file nhị phân (2 GIF + 1 woff2). Push ngày 2026-12-04 lỗi 403 — GitHub App chưa được cấp quyền cho repo mới này, cần user chọn thêm repo trong GitHub App installation rồi mới push lại được. **Đừng tạo repo mới nữa.**

### Tài nguyên khác

| Repo | Sao | Dùng cho |
|---|---|---|
| `MozeeB/pixel-asset-gen` (Python) | ★10 | Sinh asset pixel bằng thuật toán: 136 sprite có animation, JSON metadata, texture atlas — đúng hướng thiên thuật toán |
| `888wing/pixel-vfx-codex` (JavaScript, MIT) | ★25 | 138 hiệu ứng VFX pixel, prompt cho Godot / Unity / Three.js / Canvas |

## 4. Game mẫu 2D / 2.5D isometric — học cách ráp

| Game mẫu | Repo | Dùng cho |
|---|---|---|
| IsoMAZEtric | `jlcarr/IsoMAZEtric` (GDScript) | Godot 2.5D isometric 1-bit pixel art, mê cung — gần ý tưởng mê cung xoay vòng |
| 2d-rpg | `towner-10/2d-rpg` (C#) | Top-down 2D RPG pixel Unity — học xếp map, di chuyển theo ô |
| razzmatazz-lite | `tacomaboy/razzmatazz-lite` (TypeScript) | 2.5D pixel, kỹ thuật sprite stacking (xếp nhiều lớp sprite 2D chồng lên nhau để giả 3D) |
| ChronoRiftGame | `xuanha-dev24/ChronoRiftGame` (GDScript) | 2.5D isometric + farming / xây dựng, Godot — học tile isometric, quản tài nguyên |

## 5. Gợi ý ráp nhanh

- **Vẽ:** bắt đầu với Aseprite hoặc Pixelorama, chỉ 1 công cụ.
- **Prototype cơ chế:** Pyxel (Python) là nhanh nhất.
- **Lên 2.5D:** học IsoMAZEtric + razzmatazz-lite (sprite stacking, isometric) trước khi làm map lớn.
- **Asset:** dùng pixel-asset-gen để sinh asset bằng thuật toán, đỡ vẽ tay lúc prototype.
- **Hiệu ứng:** lấy từ pixelfx, xuất sheet cho Godot / Unity, khỏi vẽ hiệu ứng tay.

Lưu ý về ảnh trong báo cáo gốc: ảnh Aseprite / Pixelorama / Piskel / Pyxel / PixelVision8 là ảnh thật của đúng công cụ; các ảnh còn lại là ảnh minh họa phong cách, không phải screenshot chính thức của repo đó.
