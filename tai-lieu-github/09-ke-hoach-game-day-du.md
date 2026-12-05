# 09 — Kế hoạch Game đầy đủ: Thủ Căn Cứ Khủng Long + Hệ Bài (`v1`)

Ngày lập: `2026-12-04`. Trạng thái: **Bản kế hoạch tổng thể (chờ user duyệt trước khi code Milestone 1)**.
Thuộc project: **Thiết kế đồ họa game (`goal_44e54aba8933`)** — tách rạch ròi với Game War (`02`) và Video vườn kiến.

> **Lưu ý kỷ luật số liệu (`AGENTS.md`):** Mọi chỉ số lá bài mới, đường cong HP/DPS của 20 màn đầu và tham số vòng 2 trong tài liệu này đều là **`v1 — cần test tiếp`** qua mô phỏng (`>= 1.000` trận) và playtest thật.

---

## 1. Tổng quan sản phẩm & Các quyết định đã chốt (`2026-12-04`)

| Trụ cột | Quyết định đã chốt (`08-phieu-rap.md`) | Lý do chọn |
|---|---|---|
| **Game làm trước (`#1`)** | Thủ căn cứ màn hình ngang 16:9 + Hệ bài | Đã có luật `06`, simulator `07` và kho VFX `pixelfx` khớp trực tiếp |
| **Nền tảng & Engine (`#4`, `#8`, `#27`)** | Web HTML5 / TypeScript + Canvas (`esbuild`) | Dùng thẳng mã nguồn `pixelfx` trong repo, chơi thử ngay trên PC & mobile không cần cài |
| **Góc nhìn & Chủ đề (`#10`, `#26`)** | Góc nhìn 3/4 2.5D HD (`1280×720`, 16:9) Bối cảnh Tiền sử + 4 loài Khủng long | Sân đất đỏ tiền sử & rừng dương xỉ 3/4, nhân vật/khủng long/25 thẻ bài vẽ minh họa sắc nét + VFX bắn/phép `pixelfx` tốc độ cao + burst impact mạnh (`v1 — cần test tiếp`, cập nhật 2026-12-05) |
| **Phạm vi MVP (`#9`)** | Gộp thống nhất: Hệ bài (4 deck chuyên, **1 loại tiền: `xu`**) + Cận chiến/Súng + 4 loài địch + 20 màn đầu | Loại bỏ hoàn toàn đơn vị `lon` của bản nháp `05` để tránh lệch kinh tế |
| **Luật lõi Hệ bài (`#11`, `#12`, `#13`)** | Deck `20` lá, tay tối đa `7` lá (rút tới `5` lá đầu turn); **VIP chỉ từ Merge 2 lá Sử thi hoặc Nhiệm vụ** | Không bán VIP ở shop; A/B simulator 1.000 trận cho thấy win rate 1 trận tương đương (`27,0%` vs `27,6%`), ưu tiên chiều sâu merge |
| **Nhịp trận & Thời lượng (`#2`, `#3`)** | `2–4` phút/màn (`~15–20s`/đợt); real-time trong đợt + làm chậm `~25%` khi giữ/chọn bài hoặc Merge, nghỉ ở Shop | Giữ kịch tính hành động trên PC/Mobile nhưng đủ thời gian đọc và gộp bài không mỏi |
| **Đường sống khi yếu (`#7`)** | Cứu nguy `1 lần/trận`: căn cứ dưới `30%` HP (`< 180 HP`) hồi ngay `+2` Năng lượng & đẩy lùi + choáng địch sát tường | Hạn chế thua oan do chuỗi bài xấu mà không phá trần cân bằng |

### Trả lời 3 câu kiểm tra bản ráp (`08-phieu-rap.md` mục 6)
- **(a) Nếu bỏ hết phần bắn súng đơn thuần, game còn gì để chơi?** Còn bài toán chiến thuật thực sự: chọn 1/4 deck chuyên, quản lý năng lượng (`3`/turn, tối đa `10`), giữ bài trên tay `7` lá để **Merge 2→1** tạo bài Sử thi/VIP, canh hồi nạp `recharge`, và phối hợp combo cùng hệ `+25%`.
- **(b) Người chơi mới hiểu luật trong bao lâu, người chơi cũ học gì sau 100 ván?** Người mới hiểu vòng lặp trong **30 giây** (kéo/bấm đánh lá + bắn/chém giữ căn cứ). Người chơi cũ đào sâu tối ưu deck `20` lá, cân bằng chi phí đổi bài (`0/10/20... xu`), chọn đúng thời điểm Merge thay vì đánh sớm, và khắc chế 4 loài địch ở màn khó.
- **(c) Vì sao chơi bản này thay vì *Army Defence Dino Shoot* hay game thủ thành thông thường?** Bản gốc 3D low-poly chỉ nâng cấp 3 trục tuyến tính theo tiền nhặt được. Bản này bổ sung **hệ deck chuyên + Merge + cận chiến 3 nhát có hit-stop + 4 loài địch khắc chế nhau** trên đồ họa pixel 12-fps đọc rõ trong 3 giây.

---

## 2. Vòng lặp Gameplay (Core Loop & Meta Loop)

```mermaid
flowchart LR
    P["Chuan bi: Chon 1 trong 4 Deck chuyen (20 la)"] --> W["Dau dot: Hoi +3 nang luong (max 10), rut du 5 la (tay max 7)"]
    W --> A["Hanh dong: Di chuyen x 16..80, nhay be, chem 3 nhat + danh bai + Merge 2->1"]
    A --> B{"Qua dot?"}
    B -- "Can cu = 0 HP" --> L["Thua man: Thu lai hoac doi deck"]
    B -- "Con song" --> S["Giua dot: Nhan xu + Ky su sua +20 HP + Shop 3 la (61/29/10/0%)"]
    S --> C{"Het 10 dot?"}
    C -- "Chua" --> W
    C -- "Du 10 dot" --> M["Thang man: Mo khoa nhiem vu bai + tien sang man tiep (20 man)"]
```

- **Quy tắc trong đợt:** Đầu mỗi đợt hồi `3` năng lượng (tối đa `10`) và rút thêm cho đủ `5` lá trên tay (giới hạn tay `7` lá; nếu tay đã có `>= 5` lá nhờ giữ bài chờ Merge thì không rút thêm). Trong lúc giữ/chọn bài hoặc Merge, tốc độ trận làm chậm còn `25%` (`0.25x`).
- **Cứu nguy 1 lần/trận:** Lần đầu tiên căn cứ tụt dưới `30%` HP (`< 180 HP`), kích hoạt hồi ngay `+2` Năng lượng và đẩy lùi + làm choáng ngắn địch áp sát tường/căn cứ.
- **Merge trực tiếp trên tay:** `2` lá **giống tên + cùng cấp** (`Thường + Thường -> Hiếm`, `Hiếm + Hiếm -> Sử thi`, `Sử thi + Sử thi -> VIP`) gộp thành `1` lá cấp cao hơn, tăng sức mạnh theo hệ số `1,0 -> 1,6 -> 2,5 -> 3,5` (`v1`).
- **Thưởng qua đợt:** Nhận `20 + 5 × số_đợt` `xu` + `xu` hạ địch (`+2` thường / `+10` to / `+50` boss), rút `1` lá thưởng miễn phí (`70%` Thường / `25%` Hiếm / `5%` Sử thi / `0%` VIP), kỹ sư sửa `+20` máu căn cứ (không vượt mức tối đa `600`).
- **Shop giữa đợt:** Hiển thị `3` lá (`61%` Thường `30 xu` / `29%` Hiếm `70 xu` / `10%` Sử thi `150 xu` / `0%` VIP). Đổi mới shop: lần 1 miễn phí, lần 2 tốn `10 xu`, lần 3 tốn `20 xu` (`+10 xu` mỗi lần).

---

## 3. Danh mục 24 lá bài chuẩn cho 4 Deck chuyên (`v1 — cần test tiếp`)

Tuân thủ **100% quy tắc cứng (`AGENTS.md` mục 3)**:
1. Mỗi lá chỉ làm **1 việc duy nhất** (không gộp bắn + phép + gọi lính + buff trong cùng 1 lá).
2. Mỗi deck chỉ có **1 lĩnh vực chính + tối đa 1 lĩnh vực phụ** (chọn 1 deck trước khi vào trận, không trộn chéo).
3. Combo hệ (`+25%` sát thương khi đánh `>= 2` lá cùng hệ trong 1 turn) chỉ kích hoạt **trong cùng 1 lĩnh vực**.

### Deck 1 — Vũ khí (Chính: Súng & Chém | Phụ: Chỉ số vũ khí | Cấm: Phép, Gọi lính)

| ID lá (`v1`) | Tên lá | Việc duy nhất | Hệ | Cấp gốc | NL | Nạp | Hiệu ứng `pixelfx` đã xác minh |
|---|---|---|---|---|---:|---:|---|
| `w_rifle` | Súng trường | Bắn đạn đơn tầm xa | Vật lý | Thường | 1 | 0 | `projectiles/bullet-tracer`, `projectiles/muzzle-pistol` |
| `w_smg` | Tiểu liên | Bắn nhanh nhiều viên | Vật lý | Thường | 1 | 0 | `projectiles/muzzle-smg`, `impacts/bullet-impact` |
| `w_shotgun` | Shotgun | Bắn tỏa 3 viên tầm gần | Vật lý | Hiếm | 2 | 0 | `projectiles/muzzle-shotgun` |
| `w_fire_shotgun` | Shotgun Lửa *(Mở khóa)* | Bắn tỏa 3 viên mang sát thương Lửa | Lửa (Vũ khí) | Hiếm | 2 | 0 | `projectiles/muzzle-shotgun`, `status/burning` |
| `w_sniper` | Súng tỉa Xuyên *(Mở khóa)* | Bắn xuyên 2 địch, đánh hạ địch bay | Vật lý | Sử thi | 3 | 0 | `projectiles/laser-bolt`, `impacts/crit-hit` |
| `w_heavy_cleave` | Quét kiếm nặng | Chém cận chiến 1 nhát rộng đẩy lùi `16 px` | Vật lý | Hiếm | 2 | 0 | `melee/heavy-cleave`, `melee/sword-slash` |

*(Ghi chú: Đòn chém combo 3 nhát cơ bản `moves/sword-combo` là kỹ năng nền của nhân vật chính, không chiếm slot lá bài; `w_heavy_cleave` là lá nâng lực chém cận chiến chuyên biệt).*

### Deck 2 — Phép (Chính: Phép nguyên tố Lửa/Băng/Sét | Phụ: Buff phép | Cấm: Vũ khí, Gọi lính)

| ID lá (`v1`) | Tên lá | Việc duy nhất | Hệ | Cấp gốc | NL | Nạp | Hiệu ứng `pixelfx` đã xác minh |
|---|---|---|---|---|---:|---:|---|
| `m_fireball` | Cầu lửa | Ném cầu lửa nổ diện nhỏ | Lửa | Thường | 1 | 0 | `moves/fireball-throw`, `fire/fireball` |
| `m_ice_lance` | Mũi băng | Phóng thương băng xuyên 1 hàng | Băng | Thường | 1 | 0 | `ice/ice-lance`, `ice/ice-shatter` |
| `m_frost_nova` | Nova băng *(Mở khóa)* | Đóng băng địch trong `48 px` | Băng | Sử thi | 3 | 1 | `ice/frost-nova`, `status/frozen` |
| `m_lightning_call` | Sét gọi | Đánh sét vào con nhiều máu nhất | Sét | Hiếm | 2 | 0 | `moves/lightning-call`, `lightning/lightning-strike` |
| `m_chain_lightning` | Sét chuỗi | Nhảy tia sét qua tối đa 3 địch | Sét | Sử thi | 3 | 1 | `lightning/chain-lightning` |
| `m_blessing` | Cộng hưởng phép | Tăng sát thương phép cùng hệ trong 2 turn | Phép (Buff) | Hiếm | 2 | 0 | `holy/blessing` |

- **Lá VIP đặc biệt (Mở khóa qua nhiệm vụ thắng 1 màn hoặc Merge 2 lá Sử thi Lửa):** `m_dragon_fire` (**Rồng lửa** — Lửa, `NL = 4`, `Nạp = 2`, `fire/flame-pillar` + `fire/meteor`).

### Deck 3 — Quân lính (Chính: Triệu hồi & Chỉ huy | Phụ: Kỹ sư sửa tường | Cấm: Phép tấn công)

| ID lá (`v1`) | Tên lá | Việc duy nhất | Hệ | Cấp gốc | NL | Nạp | Hiệu ứng `pixelfx` đã xác minh |
|---|---|---|---|---|---:|---:|---|
| `s_rifleman` | Gọi Lính bắn | Triệu hồi 1 lính bắn (`60 HP`, `12 DPS`) | Quân lính | Thường | 1 | 0 | `spawn/summon-rise`, `projectiles/muzzle-smg` |
| `s_shield` | Gọi Lính khiên | Triệu hồi 1 lính chặn tuyến đầu (`150 HP`) | Quân lính | Hiếm | 2 | 0 | `spawn/summon-rise`, `impacts/shield-block` |
| `s_engineer` | Gọi Kỹ sư | Triệu hồi 1 kỹ sư sửa tường `+10 HP/turn` | Sửa tường | Thường | 1 | 0 | `spawn/summon-rise`, `holy/heal` |
| `s_rally` | Còi tập hợp | Tăng tốc bắn cho toàn bộ lính hiện có 1 turn | Chỉ huy | Hiếm | 2 | 0 | `status/haste` |
| `s_reinforce` | Tiếp viện khẩn | Triệu hồi ngay 2 lính bắn nếu sân còn chỗ | Quân lính | Sử thi | 3 | 1 | `spawn/poof` |
| `s_elite` | Gọi Lính Elite *(Mở khóa)* | Triệu hồi lính mạnh (`200 HP`, `25 DPS`, ở 3 turn) | Quân lính | Sử thi | 3 | 2 | `spawn/summon-rise`, `status/rage` |

*(Giới hạn trên sân theo `06-he-bai.md`: tối đa `6` lính cùng lúc).*

### Deck 4 — Phòng thủ / Bẫy (Chính: Tường & Bẫy | Phụ: Cộng máu căn cứ | Cấm: Vũ khí, Phép tấn công)

| ID lá (`v1`) | Tên lá | Việc duy nhất | Hệ | Cấp gốc | NL | Nạp | Hiệu ứng `pixelfx` đã xác minh |
|---|---|---|---|---|---:|---:|---|
| `d_wall` | Dựng tường thép | Dựng hoặc tăng máu tường chắn phía trước | Phòng thủ | Thường | 1 | 0 | `impacts/shield-block` |
| `d_thorns` | Bẫy gai | Đặt bẫy gai gây sát thương khi địch giẫm | Bẫy | Thường | 1 | 0 | `nature/thorns` |
| `d_mine` | Mìn nổ *(Mở khóa)* | Đặt mìn phát nổ khi địch chạm tới | Bẫy | Hiếm | 2 | 0 | `explosions/grenade`, `explosions/small-explosion` |
| `d_mud` | Bẫy bùn chậm | Làm chậm `50%` tốc độ địch mặt đất | Bẫy | Hiếm | 2 | 0 | `nature/toxic-puddle`, `status/slowed` |
| `d_fortify` | Gia cố căn cứ | Cộng thêm máu cho căn cứ (`+40 HP`) | Căn cứ | Hiếm | 2 | 0 | `holy/divine-shield` |
| `d_slam` | Phản chấn mặt đất | Đẩy lùi toàn bộ địch sát tường về phía phải | Phòng thủ | Sử thi | 3 | 1 | `impacts/ground-slam` |

---

## 4. Hệ thống Kẻ địch (4 loài), Cận chiến, Địa hình & Tiền tệ `xu`

### 4 loài Khủng long (theo `05-dino-defence-ngang.md`)

| Loài | Kích thước | Máu gốc (`v1`) | Tốc độ | Vai trò chiến thuật | Hiệu ứng `pixelfx` |
|---|---|---:|---:|---|---|
| **Raptor** | `16×16` | `10` | Nhanh (`60 px/s`) | Lao bầy mặt đất; ép tốc độ bắn / shotgun / bẫy gai | `melee/claw-swipe`, `spawn/poof` |
| **T-Rex** | `32×32` | `60` | Chậm (`20 px/s`) | Có **wind-up `0,5s`** trước khi cắn tường/căn cứ để kịp né hoặc làm choáng | `explosions/big-explosion` |
| **Pterodactyl** | `24×16` | `15` | Vừa (`40 px/s`) | **Bay trên cao, vượt qua tường**; buộc ngắm lên hoặc dùng súng tỉa/sét | `spawn/shatter-death` |
| **Ankylosaurus** | `24×16` | `40` | Rất chậm (`12 px/s`) | **Giáp giảm 50% đạn thường**; cần nổ, phép, đạn xuyên hoặc nhát combo thứ 3 để phá giáp | `impacts/shield-block`, `status/stunned` |

### Nhân vật chính & Địa hình (3/4 2.5D HD `1280×720` Tiền sử, chiếu từ không gian logic `0..320`)
- **Không gian căn cứ:** Lõi mô phỏng giữ nguyên tọa độ logic `0..320` (`BASE_X = 48`, `WALL_X = 92`) để bảo toàn KPI Monte Carlo, còn lớp hiển thị dựng trên sân **nền đất tiền sử 3/4 `1280×720`** (đường mòn đất đỏ, vách đá dương xỉ, tiền đồn gỗ/đá & chòi gác cao bên trái, rào gỗ vót nhọn 3/4 và Y-sorting chiều sâu) kết hợp sprite vẽ minh họa và lớp `pixelfx` (`480×270` tốc độ cao) cho hiệu ứng bắn, chém, phép thuật.
- **Tiến hóa vũ khí trực quan:** 6 mẫu súng/vũ khí góc 3/4 (`Súng trường`, `Tiểu liên`, `Shotgun`, `Shotgun Lửa`, `Súng tỉa Xuyên`, `Quét kiếm nặng`) biến hình rõ rệt theo 4 cấp độ hiếm (`Thường → Hiếm → Sử thi → VIP`) trên tay nhân vật kèm vỏ đạn bật trên nền 2.5D và tia đạn/laser/phụt lửa theo góc làn.
- **Cận chiến nền:** Combo `3` nhát (`6 -> 6 -> 12` sát thương, nhát 3 khựng địch `0,14s` bằng `moves/sword-combo`, hồi `+1` năng lượng; đủ 3 combo mở 1 đòn quét rộng `15` sát thương + đẩy lùi `16 px`).
- **Thống nhất tiền tệ:** Chỉ dùng **`xu`** trong toàn bộ game (`06-he-bai.md`). Các bảng giá `lon` trong `05-dino-defence-ngang.md` được loại bỏ hoàn toàn khi gộp MVP.

---

## 5. Thiết kế 20 Màn Đầu (4 Chương × 5 Màn — Đường cong Răng cưa Sawtooth)

Mỗi chương tập trung vào **1 lĩnh vực chính + tối đa 1 lĩnh vực phụ** (`AGENTS.md`), dạy luật bằng tình huống thật (không tutorial chữ dài), theo nhịp **3 màn tăng áp → 1 đỉnh khó → 1 boss/xả áp**:

| Màn | Tên màn | Lĩnh vực chính (+ phụ) | Địch xuất hiện | Số đợt | Cơ chế dạy bằng gameplay | Mở khóa / Nhiệm vụ |
|---:|---|---|---|---:|---|---|
| **1** | Hẻm núi đầu tiên | Vũ khí | Raptor | 5 | Di chuyển `x: 16..80`, bắn Súng trường + chém 3 nhát khi Raptor áp sát | Mở sẵn Deck Vũ khí |
| **2** | Bệ cao chiến thuật | Vũ khí | Raptor | 6 | Nhảy lên bệ cao lấy `+20%` tầm bắn; dùng `xu` mua bài ở shop giữa đợt | Dạy shop `61/29/10%` |
| **3** | Bóng lớn từ rừng | Vũ khí (+ Cận chiến) | Raptor, T-Rex | 7 | Gặp T-Rex có **wind-up `0,5s`**: né đòn cắn + chém nhát 3 khựng `0,14s` | NV: `Shotgun Lửa` (qua đợt 3 còn `> 50%` HP) |
| **4** | Đợt cắn xé | Vũ khí | Raptor, T-Rex | 8 | Quản lý năng lượng `3`/turn + giữ bài giống nhau để **Merge 2→1** | Đỉnh áp lực Chương 1 |
| **5** | Alpha T-Rex *(Boss 1)* | Vũ khí | Raptor, T-Rex Alpha | 10 | Boss T-Rex máu lớn; kiểm tra nâng cấp deck qua shop + đổi bài | Thắng Màn 5: mở **Deck Phòng thủ/Bẫy** |
| **6** | Bầu trời rợp cánh | Phòng thủ (+ Vũ khí) | Raptor, Pterodactyl | 6 | Pterodactyl bay qua tường: không thể chỉ xây tường, phải ngắm lên | Dạy khắc chế tường |
| **7** | Tuyến gai thép | Phòng thủ / Bẫy | Raptor, Pterodactyl | 7 | Đặt `Bẫy gai` + `Bẫy bùn chậm` phía trước tường; sửa tường giữa đợt | Tập dùng Bẫy tiết kiệm `xu` |
| **8** | Đêm sương mù | Phòng thủ / Bẫy | Raptor, T-Rex, Pterodactyl | 8 | Phối hợp tường chắn mặt đất + phản chấn `d_slam` đẩy lùi | NV: `Mìn nổ` (xây/sửa tổng `200 HP` tường) |
| **9** | Vây hãm 2 tầng | Phòng thủ (+ Vũ khí) | Raptor, T-Rex, Pterodactyl | 9 | Địch mặt đất & trên không tràn cùng lúc — ép ưu tiên mục tiêu gần nhất | Đỉnh áp lực Chương 2 |
| **10** | Bão cánh sắt *(Boss 2)* | Phòng thủ / Vũ khí | Cả 3 loài + Boss bay | 10 | Boss Pterodactyl vượt tường + bầy Raptor công tường | Thắng Màn 10: mở **VIP `Rồng lửa`** + **Deck Phép** |
| **11** | Mai đá | Phép | Raptor, Ankylosaurus | 6 | Gặp `Ankylosaurus` (giảm `50%` đạn thường) → dùng Phép lửa/băng phá giáp | Dạy khắc chế giáp |
| **12** | Mạch nguyên tố | Phép | Raptor, Ankylosaurus, Pterodactyl | 7 | Đánh `2` lá cùng hệ (Lửa/Băng/Sét) trong 1 turn để lấy **Combo `+25%`** | Dạy combo cùng lĩnh vực |
| **13** | Nhịp chờ nạp | Phép | T-Rex, Ankylosaurus | 8 | Quản lý bài có **nạp `recharge`** (`Nova băng` nạp 1, `Rồng lửa` nạp 2) | NV: `Nova băng` (đóng băng/chậm `50` địch) |
| **14** | Sét trên cao nguyên | Phép | Cả 4 loài | 9 | Sét gọi đánh con trâu nhất (`T-Rex`/`Ankylosaurus`), sét chuỗi dọn `Raptor` | Đỉnh áp lực Chương 3 |
| **15** | Armored Rex *(Boss 3)* | Phép | Cả 4 loài + Boss giáp | 10 | Boss T-Rex mang giáp đá — ép kết hợp `Cộng hưởng` + Combo nguyên tố | Thắng Màn 15: mở **Deck Quân lính** |
| **16** | Doanh trại tiền tuyến | Quân lính (+ Sửa tường) | Raptor, T-Rex | 7 | Gọi `Lính bắn` đứng bệ cao + `Lính khiên` chặn đầu; giới hạn `6` lính | Dạy quản lý slot lính |
| **17** | Đội kỹ sư | Quân lính (+ Sửa tường) | Raptor, T-Rex, Pterodactyl | 8 | Gọi `Kỹ sư` sửa tường tự động + giữ lính sống sót qua nhiều đợt | NV: `Súng tỉa Xuyên` (`100` kill bằng Vũ khí) |
| **18** | Hợp lực cấp cao | Quân lính | Cả 4 loài | 9 | Giữ tay `7` lá để **Merge đủ 5 lần** trong trận và gọi `Lính Elite` | NV: `Lính Elite` (Merge 5 lần/trận) |
| **19** | Trước cơn đại hồng thủy | Tự chọn 1/4 Deck | Cả 4 loài | 10 | Hiện trước thành phần đợt kế tiếp (kiểu *Into the Breach*) để chọn bài chuẩn | Đỉnh áp lực trước Boss cuối |
| **20** | Vua Kỷ Phấn Trắng *(Boss 4)* | Tự chọn 1/4 Deck | Cả 4 loài + Đại Boss | 10 | Kiểm định toàn bộ kỹ năng: Merge lên VIP, khắc chế bay + giáp, giữ căn cứ | Hoàn tất chiến dịch 20 màn MVP |

---

## 6. Chẩn đoán & Kế hoạch Cân bằng Vòng 2

### Kết quả sweep thực tế vừa chạy (`can-bang-bai-simulator.py`, `1.000` trận/deck, `seed=42`, `--no-vip-shop`)

| Kịch bản | Yếu (MT `20–30%`) | Trung bình (MT `45–55%`) | VIP (MT `70–80%`) | Tốc độ VIP/Yếu (MT `>= 2.0x`) | Ghi nhận chính |
|---|---:|---:|---:|---:|---|
| `v1 baseline` (`--no-vip-shop`) | `27.6%` (`121.5s`) | `74.5%` (`114.9s`) | `99.9%` (`92.9s`) | `1.31x` (`FAIL`) | Trung bình & VIP thắng quá dễ; chênh tốc độ chưa đạt `2.0x` |
| `late_hp=1.10` | `0.3%` (`121.8s`) | `17.7%` (`119.0s`) | `93.6%` (`99.2s`) | `1.23x` (`FAIL`) | "Vách đá `15s`": chỉ tăng `10%` máu đợt cuối đã làm deck Yếu sụp về `0.3%` |
| `late_hp=1.15, vip_mult=3.0` | `0.1%` (`124.0s`) | `2.2%` (`119.6s`) | `80.4%` (`103.8s`) | `1.19x` (`FAIL`) | Tụt quá dốc ở Yếu & Trung bình |

### 3 chỉnh sửa bắt buộc cho Simulator ở Milestone 1
1. **Bỏ "vách đá 15s" (all-or-nothing):** Thay bằng mô hình **nhiều con địch trong 1 đợt** xuất phát giãn cách — các con bị giết trước khi chạm tường không gây sát thương; chỉ phần địch sống sót sau khi vượt `x = 48` mới cắn căn cứ. Điều này xóa hiện tượng tăng `10%` HP làm win rate rơi từ `74,5%` xuống `17,7%`.
2. **Thêm hành động Merge 2→1 thật vào vòng lặp mô phỏng:** Người chơi AI trong simulator giữ cặp bài giống nhau tối đa `1` turn để Merge thành Hiếm/Sử thi/VIP, phản ánh đúng luật `#13` vừa chốt.
3. **Tăng trọng số DPS chủ động của lá bài so với DPS nền (`ally_base_dps`):** Giảm bớt DPS mặc định không từ bài để deck VIP (nhiều Sử thi/VIP + Merge) đạt tỷ lệ thắng `70–80%` và tốc độ clear nhanh gấp **`>= 2.0x`** deck Yếu (`20–30%`), đồng thời giữ tỷ lệ thua do xui `< 15%`.

---

## 7. Kiến trúc Kỹ thuật Web HTML5 / TypeScript + Canvas + `pixelfx`

```mermaid
flowchart LR
    UI["game/src/ui: HUD 3 giay + Khay bai 5..7 la + Dieu khien PC/Mobile"] --> SIM["game/src/sim: Headless TS Engine (0 DOM, seed co dinh)"]
    SIM --> STATE["Snapshot trang thai tran (wave, baseHp, xu, energy, hand, entities)"]
    STATE --> RENDER["game/src/render: Canvas 320x180 + pixelfx composite()"]
    FX["src/core + src/fx: 244 hieu ung pixelfx"] --> RENDER
    SPR["game/src/sprites: Khung long, linh, can cu, tileset PAL"] --> RENDER
    STATE --> AUD["game/src/audio: Web Audio 8-bit SFX (M4)"]
```

- **Tách lõi `game/src/sim/` hoàn toàn không phụ thuộc DOM/Canvas (Headless TypeScript):**
  - `rng.ts` (PRNG theo seed), `types.ts`, `cards.ts` (24 lá v1 + nhiệm vụ), `deck.ts` (rút bài, tay max `7`, Merge 2→1), `combat.ts` (4 loài địch, hitbox, cận chiến 3 nhát, hit-stop), `shop.ts` (`61/29/10/0%`, đổi bài tăng dần), `levels.ts` (20 màn), `engine.ts` (tick cố định `60 Hz`).
  - Lợi ích: cùng 1 logic chạy cho cả trình duyệt lẫn test tự động `1.000` trận trong Node.
- **Lớp hiển thị `game/src/render/`:**
  - Dùng trực tiếp API của [src/core/index.js](file:///d:/NHANTH/Pixcel/pixelfx_nhankotu/src/core/index.js): `createFrame(320, 180)`, `clearFrame(frame)`, `createFx(mod, opts)`, `createAct(...)`, `composite(frame, img.data, bg)` → vẽ 2 lớp `"back"` (sau nhân vật) và `"front"` (trước nhân vật), xuất ra `<canvas width="320" height="180">` và scale nguyên lần bằng CSS `image-rendering: pixelated`.
- **Tối ưu hiệu năng Web/Mobile:** Tái sử dụng `frame` và `ImageData` duy nhất mỗi tick; giới hạn pool tối đa `12–16` hiệu ứng `pixelfx` chạy song song (`ui/*` & `impacts/*` ưu tiên cao).
- **Công cụ build:** Dùng sẵn `esbuild` đã có trong [package.json](file:///d:/NHANTH/Pixcel/pixelfx_nhankotu/package.json) + `tsc --noEmit` để kiểm tra kiểu TypeScript.

---

## 8. Bản đồ Asset & Hiệu ứng `pixelfx`

### Asset ngoài VFX (theo `skills/pixel-art-assets/references/palettes-and-grid.md`)
- Dùng đúng bảng màu `PAL` của `src/core/color.js` (`INK = #0b0a10`, nguồn sáng trên-trái, tối đa `4–6` màu/sprite):
  - **Nhân vật chính:** `16×24` (hoặc `24×38` dùng stock `HERO`/`HERO2` của `pixelfx`), pivot chân giữa.
  - **4 loài địch:** `Raptor 16×16`, `Pterodactyl 24×16`, `Ankylosaurus 24×16`, `T-Rex 32×32` (bắt buộc có frame wind-up `0,5s`).
  - **Quân lính & công trình:** `Lính bắn / Kỹ sư / Lính khiên 16×20`, `Tường 16×32` (3 mức nứt), `Bẫy gai / Mìn 16×8`, `Tileset đất + bệ cao 16×16`.
  - **Khung thẻ bài UI:** `40×56` / `48×64`, màu viền khóa theo độ hiếm (`stone` Thường / `ice` Hiếm / `arcane` Sử thi / `gold` VIP).

### Hiệu ứng `pixelfx` dùng trực tiếp (đã kiểm chứng có file trong `src/fx/`)
- **Cận chiến & Tác động:** `moves/sword-combo`, `melee/sword-slash`, `melee/heavy-cleave`, `impacts/bullet-impact`, `impacts/crit-hit`, `impacts/hit-flash`, `impacts/hit-spark`, `impacts/shield-block`, `impacts/ground-slam`.
- **Trạng thái & Tiền tệ:** `status/burning`, `status/frozen`, `status/slowed`, `status/stunned`, `status/rage`, `status/haste`, `spawn/coin-drop`, `pickups/coin-spin`, `pickups/collect-burst`, `pickups/chest-open`.
- **UI & Nhịp trận:** `ui/damage-number`, `ui/crit-number`, `ui/combo-counter`, `ui/coin-collect`, `ui/health-bar-hit`, `ui/level-up`, `ui/quest-complete`, `ui/countdown`.

---

## 9. Lộ trình 6 Milestone (M0 → M5) & Tiêu chí Nghiệm thu

| Milestone | Mục tiêu chính | Sản phẩm bàn giao | Tiêu chí nghiệm thu (Exit Criteria) |
|---|---|---|---|
| **M0** *(Đã xong)* | Chuẩn hóa repo, rules & kế hoạch | Đủ 313 file `pixelfx`, `AGENTS.md`, `game-balance-sim`, `pixel-art-assets`, file `09` | CLI `pixelfx` chạy sạch, simulator chạy được với seed cố định |
| **M1** *(Đã xong)* | Lõi thuật toán & Cân bằng V2 | Simulator Python V2 + lõi `game/src/sim/` (`10/10` test) + `game/tools/benchmark-sim.ts` (`4` Deck & `20` Màn) | Đạt 4/4 KPI ở `1.000` trận cả Python (`2.04x`) lẫn `engine.ts` (`seed=42`: `22.8%/47.2%/79.2%`, `2.02x`, `152.9s/131.6s`; `seed=99`: `21.4%/52.4%/79.2%`, `2.08x`), `0` lá OP/chết |
| **M2** *(Đã xong)* | Prototype Chơi được (Canvas + `pixelfx`) | `game/index.html`, `pixel-sprites.ts`, `fx-pool.ts`, `renderer.ts` (`320×180`), `main.ts`, `serve-game.mjs` & `build-game.mjs` (`dist/`), mở đủ `4` Deck & `20` Màn | `test:sim` (`10/10`), `test:render` (`3/3`), `build:game` PASS; kiểm thử trình duyệt thật `0` lỗi console/network |
| **M3** | Đủ 4 Deck chuyên & Chiến dịch 20 màn | Toàn bộ 24 lá bài, hệ thống nhiệm vụ mở khóa, 4 chương (20 màn đầu), UI chọn deck & xem trước sóng | Pass mô phỏng 20 màn không kẹt logic; không vi phạm quy tắc 1 việc/lá |
| **M4** | Đánh bóng 3 giây & Âm thanh Retro | Sprite pixel hoàn chỉnh theo `PAL`, hiệu ứng UI `pixelfx`, Web Audio 8-bit SFX, responsive PC + chạm Mobile | Đọc rõ tình huống trong `3` giây; test trên cả desktop và màn hình mobile hẹp |
| **M5** | Playtest thật & Chốt phát hành Web | Playtest `3–5` người thật (ghi 3 câu hỏi `01-nguyen-tac-thuat-toan.md`), tinh chỉnh số vòng cuối, build `dist/` | Người chơi hiểu luật `< 60s`, muốn chơi tiếp sau màn 5; chốt các mục mở còn lại ở `08` |

---

## 10. Rủi ro, Các mục vẫn giữ mở & Kiểm soát Phạm vi

### Các mục còn giữ `[CHƯA CHỐT]` trong `tai-lieu-github/08-phieu-rap.md`
Giữ nguyên trạng thái trống (sẽ chốt trong M4–M5 dựa trên playtest thật):
- Câu `#5, #6`: Câu mô tả 1 phút đầu và điểm khác 3 giây cuối cùng để quảng bá.
- Câu `#14, #15, #16`: Độ khó nhiệm vụ `Rồng lửa` (thắng Màn 10 hay thắng bất kỳ màn 10 đợt), tên/nhóm cuối cùng của 4 deck chuyên, và bộ tham số cân bằng vòng 2 chính thức.
- Toàn bộ nhánh Puzzle (`#17–#19`) và War (`#20–#25`) — **tạm đóng**, không đụng tới trong MVP này.

### 4 Rủi ro chính & Cách giảm thiểu
1. **Lệch cân bằng dạng "vách đá" ở đợt cuối:** Đã thấy trong sweep `late_hp=1.10` (`74,5% -> 17,7%`). Giải quyết ở M1 bằng mô hình từng con địch rời rạc thay vì 1 cục HP/15s.
2. **Nghẽn CPU khi `composite()` nhiều hiệu ứng trên trình duyệt mobile:** Giữ canvas nội bộ `320×180` (`57.600` pixel/frame), tái sử dụng bộ đệm, giới hạn số FX hoạt động đồng thời (`<= 16`).
3. **UI thẻ bài 7 lá bị chật trên màn hình điện thoại dọc/ngang nhỏ:** Khi chọn lá trên mobile, phóng to thẻ xem trước + tách nút `Đánh` / `Merge` rõ ràng tránh bấm nhầm.
4. **Hòa màu giữa sprite nền/địch với VFX `pixelfx`:** Áp dụng phân tầng độ sáng trong `palettes-and-grid.md` (nền `night`/`earth` tối, nhân vật bậc giữa, VFX dùng bậc sáng nhất + `light`).
