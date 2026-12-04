---
name: pixel-art-assets
description: >-
  Create and prepare pixel art characters, the four dinosaur archetypes,
  soldiers, base structures, 16x16 tilesets for a 320x180 side-view canvas,
  pixel card frames, and 2.5D isometric or sprite-stacking assets synchronized
  with pixelfx palettes and pivots. Use this skill when designing non-VFX game
  sprites, tilemaps, or card UI frames for the project.
---

# Pixel Art Assets (`pixel-art-assets`)

Tạo sprite nhân vật, quái, căn cứ, tileset và khung thẻ bài đọc được ngay trong **3 giây**, đồng bộ 100% với bảng màu và hệ `pixelfx`.

Tài liệu tham chiếu:
- Bảng màu `PAL` & quy chuẩn lưới/kích thước: [references/palettes-and-grid.md](./references/palettes-and-grid.md)
- Định hướng công cụ & repo tham khảo: [tai-lieu-github/04-pixel-2d-2-5d.md](../../tai-lieu-github/04-pixel-2d-2-5d.md)
- Quy chuẩn prototype màn hình ngang: [tai-lieu-github/05-dino-defence-ngang.md](../../tai-lieu-github/05-dino-defence-ngang.md)

## Quy tắc kiểm tra trước

1. **Không tự vẽ lại VFX đã có trong `pixelfx`:** Mọi hiệu ứng chém, nổ, đạn, lửa/băng/sét, nhặt xu, popup số sát thương đều dùng từ `skills/pixelfx`:
   ```bash
   node tools/list.mjs <từ-khóa>
   node tools/render.mjs <nhóm>/<tên> --sheet
   ```
2. **Rào chắn phạm vi prototype (`05-dino-defence-ngang.md`):**
   - Prototype đầu chỉ làm màn hình ngang **2D side-view** (`320×180`, tile `16×16`), **4 loài địch** (Raptor, T-Rex, Pterodactyl, Ankylosaurus).
   - **Chưa làm** 18 loài, **chưa làm** skin phụ, và **chưa chuyển** sang 2.5D isometric trước khi vòng lặp gameplay 2D được kiểm chứng.

## Quy trình 5 bước làm asset

### Bước 1: Chốt vai trò & silhouette đọc trong 3 giây
- Mọi sprite phải nhận ra ngay ở tỷ lệ **1x** bằng đường nét bên ngoài (silhouette), không phụ thuộc chi tiết nhỏ:
  - Phân biệt rõ bằng tỷ lệ & tư thế: Raptor (nhỏ, chúi đầu chạy nhanh), T-Rex (to gấp đôi, có pose wind-up `0.5s` ngả đầu trước khi cắn), Pterodactyl (sải cánh trên cao), Ankylosaurus (thấp, mai giáp dày).

### Bước 2: Chọn bảng màu đồng bộ `pixelfx`
- Lấy dải màu trực tiếp từ [references/palettes-and-grid.md](./references/palettes-and-grid.md) (khớp `PAL` trong `src/core/color.js`).
- Quy tắc ánh sáng thống nhất: nguồn sáng **trên-trái**, tối dần **dưới-phải**; dùng `4–6` màu/sprite, màu viền tối dùng `INK` (`#0b0a10`) hoặc bậc tối nhất của ramp; **cấm gradient mờ kiểu vector**.

### Bước 3: Tạo draft (Aseprite / Pixelorama hoặc code)
- Dùng đúng kích thước quy định trong [references/palettes-and-grid.md](./references/palettes-and-grid.md) (`16×16`, `24×16`, `32×32`, nhân vật `16×24` hoặc `24×38` nếu ghép trực tiếp với `act` của `pixelfx`).
- Nếu sinh asset hàng loạt cho prototype bằng code (Python/Node), luôn chạy kèm kiểm tra silhouette 1x và dùng seed cố định.

### Bước 4: Kiểm tra 1x & 4x trên nền thật kèm VFX
- Đặt sprite lên nền tối `PAL.night` / nền đất `PAL.earth` của màn `320×180`.
- Kiểm tra độ tách nền giữa nhân vật/địch với hiệu ứng `pixelfx` (`bullet-tracer`, `sword-slash`, `frost-nova`, `big-explosion`). Nếu sprite hòa màu vào VFX, hạ độ bão hòa nền hoặc đổi bậc ramp theo nguyên tắc: nền tối/lạnh, nhân vật vừa, VFX sáng nhất.

### Bước 5: Xuất sprite sheet & đồng bộ `meta.pixelfx`
- Xuất PNG + JSON kiểu Aseprite với **nearest-neighbor filtering**, **không nén lossy**.
- Đặt tâm (`pivot`) ở chân nhân vật / chân tường để khớp hoàn toàn với `meta.pixelfx.pivot`, và đọc `meta.pixelfx.act.hits` nếu cần đồng bộ hit-stop / rung màn hình khi chém hoặc nổ.
