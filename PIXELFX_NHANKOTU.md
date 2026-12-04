# pixelfx_nhankotu

Repo game pixel 2D / 2.5D của nhankotu, dựa trên `patch-gg/pixelfx` (MIT, Copyright 2026 Patch + Hugo Duprez).

## Có gì trong repo này

- `AGENTS.md` — quy tắc cứng của dự án (tách 3 project, nguyên tắc tập trung lĩnh vực, kỷ luật số liệu & mô phỏng).
- `.agents/skills.json` — cấu hình để Antigravity tự nạp toàn bộ skill trong `skills/`.
- `skills/pixelfx/SKILL.md` — skill làm hiệu ứng pixel: tìm hiệu ứng có sẵn, đổi palette, xuất sprite sheet, làm hiệu ứng mới theo vòng draft → render → xem → sửa.
- `skills/game-balance-sim/` — skill + script mô phỏng Monte Carlo (`can-bang-bai-simulator.py`) kiểm chứng cân bằng hệ bài / đợt địch.
- `skills/pixel-art-assets/` — skill + bảng màu/lưới (`palettes-and-grid.md`) để vẽ/sinh sprite, tile 16×16 và khung thẻ bài đồng bộ với `pixelfx`.
- `tai-lieu-github/` — bộ tài liệu nghiên cứu thuật toán, thiết kế hệ bài, puzzle, war và phiếu ráp (`01`–`08`).
- `gallery/` — trang web xem thử 244 hiệu ứng đang chạy live: `gallery/index.html`, `gallery/app.js`, `gallery/style.css`.
- `src/` — toàn bộ 244 hiệu ứng bằng code (`src/fx/<nhóm>/<tên>.js`) + lõi `src/core/`. Không dùng ảnh, hiệu ứng chạy live, đổi màu, mirror, đổi seed được.
- `tools/` — công cụ render / xuất sheet / kiểm tra: `node tools/render.mjs ice/frost-nova --sheet`, `node tools/serve.mjs` để chạy gallery local.
- `docs/CATALOG.md` — danh mục đầy đủ 244 hiệu ứng theo 21 nhóm.
- `README.md`, `LICENSE`, `NOTICE.md` — giữ nguyên từ repo gốc.

## Chạy gallery local

```bash
node tools/serve.mjs
```

Mở link local mà tool in ra, bấm vào 1 hiệu ứng để xem, đổi palette, xuất sprite sheet.

## Dùng 1 hiệu ứng trong game

- Game web (Canvas / Phaser / PixiJS): dùng code trực tiếp, xem `skills/pixelfx/SKILL.md` mục 2.
- Godot / Unity / GameMaker: xuất sprite sheet PNG + JSON kiểu Aseprite:
  ```bash
  node tools/render.mjs ice/frost-nova --sheet
  ```

## Ghi chú

- Đã đồng bộ đầy đủ 313/313 file từ `patch-gg/pixelfx` (bao gồm toàn bộ `tools/`, 244 hiệu ứng trong `src/fx/` và 3 file nhị phân `docs/readme/acts.gif`, `docs/readme/montage.gif`, `gallery/fonts/PatchPixel-Regular.woff2`).
- Nguồn gốc: https://github.com/patch-gg/pixelfx
- Gallery online gốc: https://patch-gg.github.io/pixelfx/
