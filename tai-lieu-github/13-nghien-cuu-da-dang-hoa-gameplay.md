# 13 — Nghiên Cứu Đa Dạng Hóa Sâu Gameplay: 36 Thẻ Bài (5 Bậc), 6 Khủng Long & Khắc Chế, 4 Nhân Vật Có Kỹ Năng & Sảnh Chiến Dịch

Tài liệu phân tích & đặc tả thiết kế hệ thống mở rộng `v3` (`v1 — đã kiểm định qua simulator & playtest`), tuân thủ nghiêm ngặt quy tắc `AGENTS.md`: **mỗi lá bài chỉ làm 1 việc**, **4 Deck chuyên tách biệt**, trong trận chỉ dùng **`xu`**, ngoài Sảnh dùng **`Vàng Chiến Dịch` / `Sao (⭐)`**, toàn bộ số liệu giữ nguyên `SeededRng` tái lập được.

---

## 1. Hệ thống Sảnh Chiến Dịch (Lobby) & Lộ Trình Mở Khóa 100% Cày Chay

### 1.1. Nguyên tắc tách 2 lớp tiến trình
| Lớp | Nơi lưu | Tiền tệ / Tài nguyên | Tác dụng |
|---|---|---|---|
| **Ngoài Sảnh (`Meta`)** | `localStorage` (`pixelfx_dino_card_save_v2`) | **Vàng Chiến Dịch** & **Sao (`1–3★`/màn)** | Mở khóa màn 1–20, chiêu mộ & nâng cấp Nhân vật (`Lv.1–20`), mở khóa vĩnh viễn thẻ bài vào Tủ bài |
| **Trong Trận (`Match`)** | Reset mỗi ván | **`xu`** & **`⚡ NL`** | Mua thẻ Shop giữa/trong đợt, **Gộp `2→1`** tới bậc 5, buff chỉ số tạm thời cho Tướng |

### 1.2. Bốn kênh mở khóa 36 Thẻ bài (`9` lá / hệ)
Không có paywall nạp tiền — người chơi cày thuần vẫn mở đủ `36/36` lá bao gồm **4 lá gốc `👑 VIP`** (mỗi hệ 1 lá):
1. **`Starter` (16 lá — 4 lá/hệ):** Mở sẵn ngay từ Màn 1.
2. **`Shop Unlock` (8 lá — 2 lá/hệ):** Mua mở khóa vĩnh viễn tại Tủ bài ở Sảnh bằng **Vàng Chiến Dịch** (`60–180` Vàng cày từ mọi trận thắng/thua đợt cao). Gồm các lá **khắc chế chủ lực** (`Tiểu liên ngắm chuẩn`, `Cầu lửa ma thuật`, `Lính bắn tỉa`, `Nỏ Tường Thép`...).
3. **`Stage Clear` (6 lá):** Mở chắc chắn khi thắng lần đầu các màn cột mốc (`L03`, `L05`, `L08`, `L10`, `L13`, `L17`).
4. **`Hero Level / Sao Chiến Dịch` (6 lá — gồm đủ 4 lá gốc `👑 VIP`):** Đạt cấp Tướng mốc (`Lv.4–8`) **HOẶC** gom đủ tổng **Sao (`⭐`)** ở Sảnh sẽ tự động nhận thưởng thẻ `👑 VIP` gốc miễn phí (`w_railgun`, `m_dragon_fire`, `s_mech_guard`, `d_tesla_tower`).

### 1.3. Gộp bài nâng cấp tối đa 5 bậc (`2→1`)
Nhờ người chơi cày mở được cả thẻ gốc `★★★ Sử thi` và `👑 VIP`, hệ gộp bài mở rộng lên **5 bậc**:
- `★ Thường (1.0×)` → `★★ Hiếm (1.6×)` → `★★★ Sử thi (2.5×)` → `👑 VIP (3.5×)` → **`💎 Thức Tỉnh (Awakened — 5.2×)`** (cộng dồn thẻ Tiêu hao lần lượt **`1× → 2.5× → 6× → 14× → 30×`**!).

---

## 2. Đa Dạng Hóa 6 Loài Khủng Long & Ma Trận Khắc Chế (`3-Second Readability`)

Ngoài 4 loài nền tảng (`Velociraptor`, `T-Rex`, `Pterodactyl`, `Ankylosaurus`), bổ sung **2 loài chiến thuật mới**:
- **`spitter` (Dilophosaurus — Phun Độc Tầm Xa):** Dừng ngoài tầm cận chiến (`x = 165`), né `20%` đạn thường và phun đạn độc vào tường/lính, buộc người chơi dùng **`🎯 Ngắm Chuẩn`** hoặc **`▲ Bệ Cao (W)`**.
- **`pachy` (Thiết Giáp Long — Giáp Dày Húc Nhanh):** Giảm tới **`62%`** sát thương vật lý thường (`armorPhysical = 0.38`) và lao với tốc độ cao (`speed = 35`), ép người chơi dùng **`🔩 Xuyên Phá Giáp`** làm **`Vỡ Giáp`**.

### Ma trận Khắc chế Chuẩn
| Nhãn khắc chế | Biểu tượng | Công thức trong `combat.ts` (`v1 — cần kiểm định KPI`) | Khắc chế loài nào? |
|---|---|---|---|
| **Ngắm Chuẩn (`precision`)** | `🎯` | Bỏ qua toàn bộ tỷ lệ né (`evasion`: Raptor `30%`, Spitter `20%`, Pterodactyl `20%`) + thưởng **`×1.45` ST** (`🎯 KHẮC CHẾ!`). Địch bị Chậm/Đóng băng/Choáng cũng mất né. | `Raptor`, `Spitter`, `Pterodactyl` |
| **Xuyên Phá Giáp (`armorBreak`)** | `🔩` | Xuyên `100%` giáp vật lý + thưởng **`×1.35` ST** lên mục tiêu có giáp + gắn trạng thái **`Vỡ Giáp 4.5s`** (`armorBrokenTimer = 4.5` -> mọi đạn thường & lính bắn xuyên suốt `4.5s`). | `Pachy`, `Ankylosaurus` |
| **Bệ Cao Chiến Thuật (`W`)** | `▲` | `+20%` tầm bắn và `+35%` ST vào quái bay. | `Pterodactyl` |
| **Chấn Động / Choáng / Băng** | `💥` | Ngắt ngay trạng thái gồng `0.5s SẮP CẮN!` của T-Rex. | `T-Rex`, `Pachy` |

---

## 3. Hệ Thống 4 Nhân Vật (Hero Classes), Lên Cấp & Kỹ Năng (`E`)

Mỗi nhân vật có **5 Chỉ số gốc** (`Thể lực HP`, `Cơ bắp Might`, `Xạ thuật Firepower`, `Ma lực Arcane`, `Chỉ huy Command`), lưu kèm trường **`skinId`** (mở rộng Skin sau này), **1 Nội tại (Passive)** và **1 Kỹ năng Chủ động (`Phím E`)** không tốn Năng lượng (hồi chiêu `14–16s`):

| Nhân vật | Mở khóa | Chỉ số tăng mạnh khi lên cấp (`+1 Lv`) | Nội tại (Passive) | Kỹ năng Chủ động (`E`) |
|---|---|---|---|---|
| **Kael — Xạ Thủ Viễn Chinh** (`ranger`) | Có sẵn (`Lv.1`) | **`+++ Xạ thuật`**, `++ Tốc bắn` | Bắn thường chuẩn xác hơn, thưởng Bệ cao | **Bão Đạn Ngắm Chuẩn:** Xả 5 phát xuyên phá giáp vào mục tiêu nguy hiểm + gây **Vỡ Giáp `4.5s`** |
| **Grom — Chiến Binh Cơ Bắp** (`brawler`) | Màn `L02` (hoặc chiêu mộ Sảnh) | **`+++ Cơ bắp`**, `+++ Máu Căn cứ` | Đòn cận chiến đánh lan rộng & hất văng xa hơn | **Chấn Địa Thiết Quyền:** Đập chấn động tiền tuyến, sát thương xuyên giáp theo *Cơ bắp*, **Choáng `1.4s`** + hồi **`+1 ⚡ NL`** |
| **Lyra — Pháp Sư Cổ Ngữ** (`mage`) | Màn `L04` (hoặc `8⭐`) | **`+++ Ma lực`**, `++ Tốc hồi chiêu` | Khuếch đại mọi sát thương Phép nguyên tố | **Bão Tố Nguyên Tố:** Đóng băng **`1.6s`** + thiêu đốt **`3s`** toàn bộ địch trong tầm |
| **Vance — Chỉ Huy Công Binh** (`commander`) | Màn `L05` (hoặc `12⭐`) | **`+++ Chỉ huy Lính`**, `+++ Tường & Bẫy` | Tăng máu & sát thương đồng minh triệu hồi | **Lệnh Tổng Động Viên:** Sửa **`+35` HP Tường**, gọi ngay **1 Lính Elite** + buff hỏa lực toàn đội trong `5s` |

### Vai trò chỉ số TẠM THỜI trong trận vs Cấp độ Gốc
- **Chỉ số Gốc (Sảnh):** Quyết định sức mạnh nền khi vừa bước vào Đợt 1.
- **Thẻ bài trong Trận:** Đánh thẻ chiến đấu truyền thêm **Hưng phấn Hỏa lực tạm thời (`+20%` trong `5s`)**, đánh thẻ Cường hóa Vĩnh viễn (`🔥`) cộng dồn **trong suốt trận đấu đó**, rồi **tất cả reset sạch** khi kết thúc ván!
