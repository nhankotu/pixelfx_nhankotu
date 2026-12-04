# Bảng Màu `PAL` & Quy Chuẩn Lưới / Kích Thước

Tất cả mã hex dưới đây trích trực tiếp từ [src/core/color.js](../../../src/core/color.js) (xếp từ tối → sáng) để sprite và tile khớp màu hoàn toàn với 244 hiệu ứng `pixelfx`.

## 1. Bảng màu chuẩn (`src/core/color.js`)

Màu viền tối chuẩn: `INK = #0b0a10`.

### Nhóm môi trường & vật liệu (nền, căn cứ, quân lính, giáp)

| Tên ramp | Dải hex (tối → sáng) | Dùng cho |
|---|---|---|
| `earth` | `#140e0a`, `#2a1e14`, `#47321e`, `#69492a`, `#8e6638`, `#b88a52`, `#dcb47c` | Đất, mặt đường, hào, địa hình |
| `stone` | `#0e0e12`, `#1c1c24`, `#2c2c38`, `#42424f`, `#5c5c6b`, `#7d7d8c`, `#a4a4b2`, `#d0d0da` | Tường căn cứ, đá, bệ cao, giáp Ankylosaurus |
| `wood` | `#160c06`, `#2e1a0c`, `#4a2c14`, `#6a421e`, `#8e5c2c`, `#b47c40`, `#d8a464` | Chòi gỗ, bẫy gai, khung thẻ bài thường |
| `leaf` | `#0c1a0e`, `#163418`, `#225224`, `#357530`, `#4f9a3a`, `#7cc048`, `#b4e070`, `#e4ffb0` | Cây cỏ, da Raptor / khủng long |
| `dust` | `#1c1610`, `#33281c`, `#4f3f2c`, `#6e5a40`, `#927a58`, `#b89f78`, `#dcc8a2` | Cát, sương bụi, nền nhạt |
| `night` | `#07060d`, `#0c0a18`, `#131026`, `#1b1734`, `#241f44`, `#2f2956` | Bầu trời đêm, nền đọc VFX rõ nhất |
| `metal` | `#0c0e14`, `#1c2230`, `#2e3648`, `#4a5468`, `#6e7a90`, `#9aa6ba`, `#d0d8e6`, `#ffffff` | Vũ khí, súng, xe chỉ huy (Mobile Command Vehicle) |
| `bone` | `#1a1814`, `#3a352c`, `#5e5648`, `#8a806c`, `#b8ad96`, `#e4dcc8`, `#fffaf0` | Răng/sừng khủng long, khung UI sáng |

### Nhóm hệ nguyên tố & độ hiếm (thẻ bài, điểm nhấn, VFX)

| Tên ramp | Dải hex (tối → sáng) | Dùng cho |
|---|---|---|
| `fire` | `#1f0b10`, `#4a1118`, `#8c1d1c`, `#cc3a1a`, `#f2701f`, `#ffae35`, `#ffe27a`, `#fff8d6` | Hệ Lửa, cảnh báo nguy hiểm, T-Rex |
| `ice` | `#0c1430`, `#162c5c`, `#1f4f94`, `#2f7fcc`, `#58b4ec`, `#9bdcff`, `#d8f4ff`, `#ffffff` | Hệ Băng, khung thẻ Hiếm (`rare`) |
| `electric` | `#0a0f2e`, `#172a78`, `#2550d0`, `#3f8cff`, `#7cc8ff`, `#c8f0ff`, `#ffffff` | Hệ Sét (xanh điện) |
| `volt` | `#24160a`, `#5e3a0c`, `#a8680f`, `#e8a218`, `#ffd23c`, `#fff08a`, `#ffffff` | Hệ Sét (vàng), tia chớp |
| `poison` | `#0d1a0c`, `#173a14`, `#265e18`, `#3f8a1e`, `#6cb82a`, `#a8e04a`, `#e0ff8a` | Độc, hiệu ứng status |
| `arcane` | `#140a26`, `#2b1252`, `#481c88`, `#6b2cc0`, `#9a48ec`, `#c684ff`, `#ecc8ff`, `#ffffff` | Khung thẻ Sử thi (`epic`), phép bí thuật |
| `holy` | `#2a1c08`, `#5a3e10`, `#9a6c18`, `#d8a428`, `#ffd84a`, `#fff09a`, `#fffbe6`, `#ffffff` | Hồi máu, lá chắn |
| `gold` | `#1e1206`, `#4a2c08`, `#86520c`, `#c48412`, `#f0b424`, `#ffe066`, `#fff6c4`, `#ffffff` | Xu/lon tiền thưởng, khung thẻ `VIP` |
| `blood` | `#14040a`, `#3a0a14`, `#6a101c`, `#a01824`, `#d42a30`, `#ff5a50`, `#ff9a8a` | Thanh máu, đòn chí mạng |

**Quy tắc ánh sáng & độ nét:**
- Ánh sáng thống nhất từ **trên-trái** (`+1` đến `+2` bậc ramp); bóng đổ về **dưới-phải** (`-1` bậc ramp).
- Mỗi sprite thường dùng tối đa **4–6 màu**; không blur, không anti-aliasing mờ giữa sprite và nền trong suốt.

## 2. Quy chuẩn lưới & kích thước màn hình ngang (`320×180`)

Theo `tai-lieu-github/05-dino-defence-ngang.md`:
- **Canvas logic:** `320 × 180` px (tỷ lệ 16:9, phóng nguyên lần lên `640×360`, `1280×720`, `1920×1080` bằng `nearest-neighbor`).
- **Tile chuẩn:** `16 × 16` px → lưới `20 × 11` ô (`320 × 176`, chừa `4` px viền trên/dưới hoặc thanh HUD).
- **Vùng căn cứ:** `3` cột trái (`x = 0..48`), mặt đất ở hàng cuối, `1` bệ cao giữa căn cứ cho Lính đứng bắn.

| Đối tượng | Kích thước (px) | Pivot gợi ý | Ghi chú hành động / đọc 3 giây |
|---|---|---|---|
| Nhân vật chính | `16 × 24` (hoặc `24 × 38` nếu dùng actor chuẩn `pixelfx`) | Chân giữa `(w/2, h)` | Đứng trên/dưới bệ, cầm vũ khí rõ hướng phải |
| Lính / Kỹ sư | `16 × 20` | Chân giữa `(8, 20)` | Khác màu mũ/áo với nhân vật chính (`metal` vs `gold`) |
| Raptor | `16 × 16` | Chân giữa `(8, 16)` | Dáng thấp, chúi về trước, chạy bầy |
| Pterodactyl (bay) | `24 × 16` | Tâm thân `(12, 8)` | Bay cao phía trên tường, sải cánh rõ |
| Ankylosaurus (giáp) | `24 × 16` | Chân giữa `(12, 16)` | Mai gai xám `stone`, dáng bè chậm |
| T-Rex (to) | `32 × 32` | Chân giữa `(16, 32)` | Cao gấp đôi Raptor; bắt buộc có frame wind-up `0.5s` trước khi cắn |
| Tường phòng thủ | `16 × 32` | Chân giữa `(8, 32)` | Có 3 trạng thái nứt (100% / 50% / sắp vỡ) |
| Bẫy gai / Mìn | `16 × 8` | Chân giữa `(8, 8)` | Nằm sát mặt đất, phân biệt rõ với nền đất |
| Khung thẻ bài (UI) | `40 × 56` hoặc `48 × 64` | Tâm hoặc góc trên-trái | Viền màu theo cấp (`stone` / `ice` / `arcane` / `gold`), icon 1 việc duy nhất |

## 3. Hợp đồng tích hợp `pixelfx` & nâng cấp 2.5D sau này

- **Đọc metadata khi export sheet (`node tools/render.mjs <id> --sheet`):**
  - `meta.pixelfx.fps`: tốc độ phát frame hiệu ứng.
  - `meta.pixelfx.pivot`: điểm neo đặt trùng với `pivot` chân/tâm của sprite hoặc nòng súng.
  - `meta.pixelfx.act.hits`: danh sách `{ t, stop, shake, amp, push }` để kích hoạt **hit-stop** (đóng băng cả nhân vật và địch trong `stop` giây) và rung camera.
- **Lộ trình 2.5D (chỉ làm sau khi prototype 2D đạt KPI):**
  - Isometric 2:1 chuẩn `32 × 16` px cho mỗi ô nền (học theo `IsoMAZEtric` / `ChronoRiftGame`), hoặc **sprite stacking** (học theo `razzmatazz-lite`: mỗi đối tượng gồm `8–16` lát cắt 2D xếp lệch `1` px theo trục Y).
