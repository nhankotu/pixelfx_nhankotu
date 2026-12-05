# 10 — Cơ Chế Gameplay & Hướng Dẫn Chơi (`Thủ Căn Cứ Khủng Long + Hệ Bài`)

Tài liệu này mô tả chi tiết cơ chế đang chạy thực tế trong prototype (`game/src/sim/*`), dành cho cả **người chơi mới làm quen** lẫn **người thiết kế / kiểm thử** muốn nắm rõ từng luật và công thức. Mọi thông số đều đối chiếu trực tiếp từ mã nguồn `v2` (`npm run sim:engine` đạt `4/4 KPI`).

---

## 1. Mục tiêu & Điều kiện Thắng / Thua

- **Màn hình 16:9 (`1280×720`):** Căn cứ chính nằm bên **trái** (`600 HP`), trước căn cứ là **Tường thép phòng thủ** (`40/120 HP`), bên **phải** là làn tiến công của **4 loài Khủng long**.
- **Điều kiện Thắng:** Đẩy lùi toàn bộ số đợt của màn (`5`–`10` đợt tùy màn; tiêu diệt cả **Boss** ở đợt cuối nếu có).
- **Điều kiện Thua:** Máu Căn cứ tụt về `0 HP` (hoặc toàn bộ tường/lính sụp đổ khiến khủng long phá hủy căn cứ).

---

## 2. Nhịp trận đấu 4 giai đoạn (Core Loop)

```mermaid
flowchart LR
    P["1. Chuẩn bị trước trận (Prep)"] --> W["2. Trong đợt quái (Wave)"]
    W -->|"Mở Cửa hàng (M)"| MW["Shop Trong Trận (Mua bài, khóa Đổi mới)"]
    MW --> W
    W -->|"Hạ hết quái · Nghỉ 1.35s"| S["3. Cửa Hàng Giữa Đợt (Shop)"]
    S -->|"Vào đợt tiếp (Enter)"| W
    W -->|"Đủ số đợt"| WIN["Chiến Thắng + Mở khóa bài nhiệm vụ"]
```

1. **Giai đoạn Chuẩn bị (`prep` — trước Đợt 1):**
   - Quái **chưa xuất phát**. Người chơi được xem trước thành phần quái góc trên phải, tự do bấm **`⚡ Gộp`** các cặp bài trên tay (xem trọn hiệu ứng gộp trên nhân vật), hoặc bấm **`🛒 Cửa hàng (M)`** tiêu `40 xu` khởi đầu trước khi nhấn **`⚔ VÀO TRẬN ĐỢT 1 (Enter)`**.
2. **Trong đợt quái (`wave`):**
   - Đầu mỗi đợt hồi **`+3 ⚡ Năng lượng`** (trần **`10 ⚡`**) và tự động rút thêm **`+5 lá`** (tối đa **`10 lá`** trên tay).
   - Quái xuất phát theo tốp giãn nhịp; Tướng tự động hỗ trợ bắn súng và tự tiến lên chém cận chiến khi quái bộ áp sát tường (`x <= 112` khi ở mặt đất).
   - Người chơi click/nhấn `1–9, 0` để tung thẻ bài, bấm **`Chồng rút (R)`** (tốn `⚡1`) rút thêm bài ngay trong trận, hoặc giữ **`Chuột phải` / bấm `Q`** kích hoạt **Ngắm chậm `25%`** (`0.25x`) để suy nghĩ bình tĩnh.
3. **Mua bài trong trận (`M`):**
   - Hạ khủng long nhặt `xu` (`+2 xu` Raptor/Pterodactyl, `+10 xu` T-Rex/Ankylosaurus, `+50 xu` Boss).
   - Nếu vòng trước chưa đủ tiền mua hết 3 thẻ chào bán, có thể mở **`🛒 Cửa hàng (M)`** ngay giữa trận (trận đấu tự tạm dừng) để mua nốt thẻ còn lại. **Lưu ý:** Trong trận nút **Đổi mới bài bị khóa** (`🔒 Không đổi bài trong trận`).
4. **Qua đợt & Cửa hàng giữa đợt (`shop`):**
   - Sau khi quái cuối cùng gục xuống, game dành **`1.35s`** khoảng nghỉ để nhìn rõ hiệu ứng nổ/rớt xu trước khi mở Shop.
   - Phần thưởng qua đợt: **`+20 + 5 × số_đợt` xu**, kỹ sư tự hồi **`+20 HP` căn cứ**, và khi tổng Deck `< 14` lá được tặng miễn phí `1` lá (`70%` Thường / `25%` Hiếm / `5%` Sử thi).

---

## 3. Hệ Thẻ Bài, Năng Lượng & Gộp `2→1`

### 3.1. Bộ bài khởi đầu & Giới hạn Deck
- **Deck chuyên biệt:** Mỗi trận chọn **1 trong 4 hệ** (`Vũ khí`, `Phép`, `Quân lính`, `Phòng thủ`), tuyệt đối không trộn chéo hệ và **mỗi lá chỉ làm 1 việc duy nhất** (`AGENTS.md`).
- **Kích thước Deck:** Khởi đầu **`12` lá**, giới hạn giữ bài hợp lệ từ **`8` đến `25` lá**. Khi chạm trần `25/25`, mua thẻ mới cần chọn 1 lá cũ để thay thế (hoặc bán bớt lá yếu hoàn lại `10 / 25 / 60 / 150 xu`).

### 3.2. Gộp bài `2→1` (Merge)
Khi trên tay có **2 lá giống hệt tên và cùng cấp bậc** (`< VIP`), viền thẻ tự phát sáng vàng cùng nút **`⚡ Gộp`**:

| Bậc thẻ | Ký hiệu | Hệ số sát thương cơ bản | Bội số Thẻ Cường hóa Vĩnh viễn | Nguồn nhận |
|---|---|---:|---:|---|
| **Thường (`common`)** | `★` | `1.0×` | `1.0×` | Khởi đầu / Shop `61%` |
| **Hiếm (`rare`)** | `★★` | `1.6×` | `2.5×` | Gộp 2 Thường / Shop `29%` |
| **Sử thi (`epic`)** | `★★★` | `2.5×` | `6.0×` | Gộp 2 Hiếm / Shop `10%` / Pack lần 10 |
| **VIP (`vip`)** | `👑` | `3.5×` *(kèm Surge bùng nổ)* | `14.0×` | **Chỉ từ Gộp 2 Sử thi** *(hoặc bài nhiệm vụ Rồng lửa)* |

- **Hồi nạp thẻ mạnh (`recharge`):** Một số thẻ Sử thi (`Nova băng`, `Sét chuỗi`, `Tiếp viện khẩn`, `Phản chấn mặt đất`) cần chờ `1` đợt; `Gọi Lính Elite` cần `2` đợt; riêng **mọi thẻ `👑 VIP`** sau khi đánh đều cần nạp lại tối thiểu **`3` đợt** (`2` đợt với `Rồng lửa` gốc nếu chưa tính quy tắc VIP >= 3 ở `playCard`: thực tế `Math.max(def.recharge, 3)` cho bậc VIP).

### 3.3. Thẻ Cường hóa Vĩnh viễn (`🔥 Tiêu hao`) & Combo Hệ (`+25%`)
- **Cường hóa Vĩnh viễn (`consumeOnPlay`):** Gồm 4 lá (`w_power_core`, `m_mana_tome`, `s_drill_manual`, `d_titan_plating`). Khi đánh ra, chúng **cộng vĩnh viễn chỉ số cho nhân vật/căn cứ suốt cả trận** rồi biến mất khỏi Deck (giúp lọc mỏng Deck tự nhiên). Để dành ghép lên `★★ / ★★★ / 👑` trước khi kích hoạt sẽ nhân bội số tới **`14×`**!
- **Combo Nguyên Tố (`+25%`):** Khi đánh **từ 2 thẻ trở lên cùng nguyên tố phi vật lý/phi hỗ trợ** (`fire`, `ice`, `lightning`) trong cùng 1 đợt và cùng hệ Deck, các thẻ sau được **`+25%` sát thương** (kích hoạt banner `COMBO HỆ +25%`).

---

## 4. Điều khiển Tướng, Bệ Cao & Cứu Nguy

- **Di chuyển (`A / D`) & Tự giữ tường:** Khi đứng dưới mặt đất (`!onPlatform`) và không bấm `A/D`, Tướng tự động tiến lên chốt `x = 72` khi có khủng long bộ áp sát tường (`x <= 112`) để chém yểm trợ, và tự lùi về chốt thủ `x = 46` khi tiền tuyến thoáng.
- **Chém cận chiến 3 đòn (`Space / J`):**
  - Đòn 1 & 2: `12 ST` (lan tới 2 quái bộ).
  - **Đòn 3:** **`24 ST` xuyên giáp**, làm **choáng `0.2s`** (ngắt chiêu gồng `SẮP CẮN!` của T-Rex), kích hoạt **hit-stop**, và hồi **`+1 ⚡ NL`**.
  - Đủ 3 chuỗi combo (9 nhát): tung **Quét Rộng** (`30 ST` xuyên giáp + đẩy lùi `20 px`).
- **Bệ Cao Chiến Thuật (`W / ↑`):** Nhảy lên chòi canh giúp **`+20%` tầm bắn** và **`+35%` sát thương lên quái bay (`Pterodactyl`)**. (Khi đứng trên bệ cao, Tướng sẽ không lao xuống chém bộ).
- **Cứu nguy khẩn cấp (`1 lần/trận`):** Khi máu Căn cứ lần đầu tụt dưới **`30%` (`< 180/600 HP`)**, tự động đẩy lùi toàn bộ quái sát tường `40 px`, làm choáng `0.4s` và thưởng ngay **`+2 ⚡ NL`**.

---

## 5. Đường cong Độ khó Màn đầu vs Chiến dịch 20 màn (`v1 — đã kiểm định simulator`)

Để người chơi mới dễ nắm bắt nhịp độ trước khi đối mặt Boss chương:
- **Màn `L01–L04` (Làm quen & Mở rộng kỹ năng):** Sử dụng hệ số áp lực nhẹ hơn (`0.38`–`0.72` cùng dải `pressure` `0.46`–`1.08`) giúp làm quen kéo/bấm bài, nhảy Bệ cao và ngắt gồng T-Rex mà không bị áp lực "chơi toàn thua".
- **Màn `L05` (`Alpha T-Rex`):** Giữ nguyên dải benchmark chuẩn `4/4 KPI` (`Yếu 28.1%`, `Trung bình 45.1%`, `VIP 75.6%`, `VIP/Yếu = 2.03x`).
- **Chương `2–4` (`L06–L20`):** Tăng dần theo hình răng cưa giữa màn đầu chương (làm quen cơ chế mới: quái bay, giáp cứng, đội hình lính) và màn Boss cuối chương (`L10`, `L15`, `L20`).
