# 11 — Sổ Tay 29 Thẻ Bài, Quân Lính & 4 Loài Khủng Long

Tài liệu tra cứu nhanh toàn bộ chỉ số gốc (`v2`) trích xuất trực tiếp từ `game/src/sim/cards.ts`, `game/src/sim/combat.ts`, `game/src/sim/shop.ts` và `game/src/sim/levels.ts`.

---

## 1. Bốn Deck Chuyên Biệt — 29 Thẻ Bài (Mỗi lá 1 việc duy nhất)

### Deck 1: Vũ khí (`weapon`) — Súng, Chém & Lõi Hỏa Lực *(7 lá)*

| ID | Tên thẻ | Bậc gốc | NL | Nạp | Vai trò duy nhất | Hiệu ứng / Lưu ý |
|---|---|---|---:|---:|---|---|
| `w_rifle` | Súng trường | ★ Thường | 1 | 0 | `ranged_shot` | Nổ `22` (×hệ số bậc) + tăng DPS súng tầm xa |
| `w_smg` | Tiểu liên | ★ Thường | 1 | 0 | `rapid_shot` | Bắn `2×14` liên thanh lên 2 mục tiêu đầu |
| `w_power_core` | Lõi Hỏa Lực | ★ Thường | 1 | 0 | `perm_weapon_dmg` | **🔥 Tiêu hao:** Cộng vĩnh viễn `+12%` ST Vũ khí (×`1 / 2.5 / 6 / 14` theo bậc) |
| `w_shotgun` | Shotgun | ★★ Hiếm | 2 | 0 | `spread_shot` | Bắn tỏa 3 mục tiêu bộ + đẩy lùi `10 px` |
| `w_fire_shotgun` | Shotgun Lửa 🔒 | ★★ Hiếm | 2 | 0 | `spread_fire` | **Xuyên giáp + Gây cháy** `6 DPS` trong `2.5s` + đẩy lùi `8 px` *(Mở khóa: Qua Đợt 3 > 50% HP)* |
| `w_heavy_cleave` | Quét kiếm nặng | ★★ Hiếm | 2 | 0 | `melee_cleave` | **Xuyên giáp**, chém cự ly gần (`x <= 165`), đẩy lùi `18 px` |
| `w_sniper` | Súng tỉa Xuyên 🔒 | ★★★ Sử thi | 3 | 0 | `pierce_shot` | **Xuyên giáp**, ưu tiên hạ **quái bay** & quái máu cao *(Mở khóa: Hạ 100 địch bằng Deck Vũ khí)* |

### Deck 2: Phép (`spell`) — Lửa / Băng / Sét & Cổ Thư *(8 lá)*

| ID | Tên thẻ | Bậc gốc | NL | Nạp | Nguyên tố | Hiệu ứng / Lưu ý |
|---|---|---|---:|---:|---|---|---|
| `m_fireball` | Cầu lửa | ★ Thường | 1 | 0 | Lửa | Nổ diện nhỏ (`±48 px`), xuyên giáp + thiêu đốt `2.5s` |
| `m_ice_lance` | Mũi băng | ★ Thường | 1 | 0 | Băng | Phóng thương băng xuyên 3 mục tiêu, làm chậm `50%` trong `1.8s` |
| `m_mana_tome` | Cổ Thư Ma Lực | ★ Thường | 1 | 0 | Hỗ trợ | **🔥 Tiêu hao:** Cộng vĩnh viễn `+10%` ST Phép (×`1 / 2.5 / 6 / 14`) |
| `m_lightning_call` | Sét gọi | ★★ Hiếm | 2 | 0 | Sét | Đánh thẳng con nhiều máu nhất, xuyên giáp + **Choáng `0.4s`** |
| `m_blessing` | Cộng hưởng phép | ★★ Hiếm | 2 | 0 | Lửa | Tăng `+20% / +32% / +50% / +70%` ST phép trong `2` đợt |
| `m_frost_nova` | Nova băng 🔒 | ★★★ Sử thi | 3 | 1 | Băng | **Đóng băng toàn bộ địch** trong `x <= 250` trong `2.2s` *(Mở khóa: Đóng băng/làm chậm 50 địch)* |
| `m_chain_lightning` | Sét chuỗi | ★★★ Sử thi | 3 | 1 | Sét | Nhảy sét 3 mục tiêu + **Choáng `0.2s`**, xuyên giáp |
| `m_dragon_fire` | Rồng lửa 🔒 | 👑 VIP | 4 | 2 *(3 VIP)* | Lửa | Thiên thạch & cột lửa **toàn sân**, thiêu `18 DPS` *(Mở khóa: Thắng màn >= 10 đợt)* |

### Deck 3: Quân lính (`soldier`) — Triệu hồi, Chỉ huy & Huấn lệnh *(7 lá)*

*(Tối đa `6` đồng minh trên sân cùng lúc).*

| ID | Tên thẻ | Bậc gốc | NL | Nạp | Chỉ số gốc / Hiệu ứng |
|---|---|---|---:|---:|---|
| `s_rifleman` | Gọi Lính bắn | ★ Thường | 1 | 0 | Gọi `1` Lính bắn (`45 HP`, `7.5 DPS`, tồn tại `2` đợt) |
| `s_engineer` | Gọi Kỹ sư | ★ Thường | 1 | 0 | Gọi `1` Kỹ sư (`65 HP`, sửa **`+10 HP` Tường/đợt**, `3` đợt) |
| `s_drill_manual` | Huấn Lệnh Tinh Nhuệ | ★ Thường | 1 | 0 | **🔥 Tiêu hao:** Cộng vĩnh viễn `+8%` Máu & ST toàn bộ Lính (×`1 / 2.5 / 6 / 14`) |
| `s_shield` | Gọi Lính khiên | ★★ Hiếm | 2 | 0 | Gọi `1` Lính khiên (`115 HP`, `4 DPS`, đứng chắn tiền tuyến `x = 84`, `3` đợt) |
| `s_rally` | Còi tập hợp | ★★ Hiếm | 2 | 0 | Tăng **`+25% / +40% / +62% / +90%`** DPS toàn bộ lính trong `1` đợt |
| `s_reinforce` | Tiếp viện khẩn | ★★★ Sử thi | 3 | 1 | Gọi ngay **`2` Lính bắn** |
| `s_elite` | Gọi Lính Elite 🔒 | ★★★ Sử thi | 3 | 2 | Gọi `1` Lính Elite **xuyên giáp** (`165 HP`, `18 DPS`, `3` đợt) *(Mở khóa: Gộp bài 5 lần trong 1 trận)* |

### Deck 4: Phòng thủ (`defense`) — Tường, Bẫy & Gia cố *(7 lá)*

| ID | Tên thẻ | Bậc gốc | NL | Nạp | Hiệu ứng / Lưu ý |
|---|---|---|---:|---:|---|
| `d_wall` | Dựng tường thép | ★ Thường | 1 | 0 | Hồi/gia cố `+25 HP` Tường (`×1.6 / ×2.5 / ×3.5` theo bậc) |
| `d_thorns` | Bẫy gai | ★ Thường | 1 | 0 | Đặt bẫy `3` lần kích hoạt (`8 ST` gốc mỗi lần quái bộ giẫm qua) |
| `d_titan_plating` | Giáp Cốt Thép | ★ Thường | 1 | 0 | **🔥 Tiêu hao:** Tăng vĩnh viễn **Max HP Tường (`+25×`) & Căn cứ (`+20×`)** |
| `d_mud` | Bẫy bùn chậm | ★★ Hiếm | 2 | 0 | Đặt bẫy `6` lần kích hoạt, làm chậm quái bộ **`50%` trong `2.0s`** |
| `d_fortify` | Gia cố căn cứ | ★★ Hiếm | 2 | 0 | Hồi trực tiếp **`+40` HP** cho Căn cứ |
| `d_mine` | Mìn nổ 🔒 | ★★ Hiếm | 2 | 0 | Đặt mìn nổ **xuyên giáp `32 ST`** *(Mở khóa: Xây/hồi 200 HP Tường trong 1 trận)* |
| `d_slam` | Phản chấn mặt đất | ★★★ Sử thi | 3 | 1 | Đập đẩy lùi quái gần tường `30 px` + **Choáng `0.4s`**, xuyên giáp |

---

## 2. Kinh tế Cửa hàng & Thuê nhanh (`shop.ts`)

- **Tỷ lệ 3 thẻ chào bán mỗi Shop:** `61%` Thường (`30 xu`) · `29%` Hiếm (`70 xu`) · `10%` Sử thi (`150 xu`) · **`0%` VIP**.
- **Phí Đổi mới Shop:** Lần 1 **`0 xu`**, lần 2 **`10 xu`**, lần 3 **`20 xu`** (`+10 xu` mỗi lần trong cùng phiên Shop). **Khóa Đổi mới khi đang trong trận (`wave`).**
- **Dịch vụ nhanh ở Shop:**
  - Sửa Tường `+25 HP`: **`15 xu`**
  - Thuê vĩnh viễn (không hết hạn theo lượt như thẻ triệu hồi): Lính bắn **`40 xu`** (`60 HP`, `12 DPS`) · Kỹ sư **`40 xu`** (`80 HP`) · Lính khiên **`60 xu`** (`150 HP`, `6 DPS`).

---

## 3. 4 Loài Khủng Long & Cách Khắc Chế

| Loài | Máu gốc | Tốc độ | Cắn gốc | Xu rớt | Đặc tính & Cách khắc chế |
|---|---:|---:|---:|---:|---|
| **Velociraptor** | `10` | `48` | `5` | `+2 xu` | Bầy đông, lao nhanh tới tường `x = 92`. Khắc chế: Tiểu liên, Shotgun, Bẫy gai/bùn, Chém cận chiến. |
| **T-Rex** | `60` | `17` | `16` | `+10 xu` | Đứng tại tường **gồng `0.5s` (`SẮP CẮN!`)** trước mỗi cú cắn nặng. Khắc chế: Đòn chém thứ 3 (`Space`), Sét hoặc Đóng băng để **ngắt gồng**. |
| **Pterodactyl** | `15` | `32` | `8` | `+2 xu` | **Bay cao vượt tường & lính bộ**, bắn độc thẳng vào Căn cứ (`x = 48`). Khắc chế: Nhảy **`▲ Bệ cao (W)`** (`+20%` tầm, `+35%` ST bay), Súng tỉa, Sét. |
| **Ankylosaurus** | `40` | `10` | `12` | `+10 xu` | **Giáp cứng giảm `50%` ST vật lý thường**. Khắc chế: Đòn **Xuyên giáp** (Súng tỉa, Shotgun Lửa, Mìn, Chém đòn 3) hoặc sát thương **Phép**. |
| **Boss (Đợt cuối)** | `×3.5` | `×0.85` | `×1.8` | `+50 xu` | Xuất hiện ở đợt cuối `L05`, `L10`, `L15`, `L20` với tỷ lệ máu và sát thương tăng mạnh. |
