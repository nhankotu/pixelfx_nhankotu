# 08 — Phiếu ráp: câu hỏi cần user chốt

Nguyên tắc của phiếu này: **chưa chốt gì thì để trống, đừng bịa quyết định thay user.** Điền khi đã suy nghĩ xong, mỗi câu chỉ chọn 1 đáp án.

## 1. Câu hỏi chung

| # | Câu hỏi | Lựa chọn của user | Vì sao chọn vậy? |
|---|---|---|---|
| 1 | Làm game nào trước: thủ căn cứ + bài, puzzle flow/sort, hay war nhiều người chơi? | Thủ căn cứ màn hình ngang 16:9 + Hệ bài (`goal_44e54aba8933`) | Đã có luật v1, simulator và 244 VFX `pixelfx` khớp nhất (chốt 2026-12-04) |
| 2 | Ván dài bao lâu? (2–3 phút / 5–15 phút / 10–30 phút / vài giờ / theo mùa 7–50 ngày) | 2–4 phút/màn (mỗi đợt ~15–20 giây) | Nhịp nhanh cho Web/Mobile, đủ xoay vòng deck 20 lá trong 10 đợt mà không mỏi (chốt 2026-12-04) |
| 3 | Real-time hay theo lượt? | Real-time trong đợt + làm chậm thời gian (~25%) khi giữ/chọn bài hoặc Merge, nghỉ ở Shop | Giữ kịch tính hành động nhưng đủ thời gian đọc và gộp bài trên cả PC/Mobile (chốt 2026-12-04) |
| 4 | Nền tảng? (mobile / PC / web) | Web (PC & mobile trên trình duyệt) | Chơi thử ngay không cần cài đặt (chốt 2026-12-04) |
| 5 | Core 1 câu: người chơi làm gì trong 1 phút đầu? | | |
| 6 | Điểm khác nhìn thấy trong 3 giây là gì? (không phải "chiếm vùng" / "thủ căn cứ") | | |
| 7 | Người yếu có đường sống nào? | Cứu nguy 1 lần/trận: căn cứ tụt dưới 30% HP lần đầu hồi ngay +2 Năng lượng & đẩy lùi địch sát tường | Đường sống khi gặp chuỗi bài xấu mà không phá trần cân bằng (chốt 2026-12-04) |

## 2. Câu hỏi riêng: thủ căn cứ + bài (file 05, 06, 07)

| # | Câu hỏi | Lựa chọn của user | Vì sao chọn vậy? |
|---|---|---|---|
| 8 | Prototype bằng Pyxel trước, hay làm thẳng bằng Godot? | Web HTML5 / TypeScript + Canvas (`esbuild`) | Dùng thẳng code `pixelfx` trong repo, không cần export sheet (chốt 2026-12-04) |
| 9 | Làm lớp cận chiến + địch nhiều vai trước (lớp A + C), hay thêm luôn súng + kỹ năng (lớp B) ngay từ đầu? | Gộp thống nhất từ đầu: Hệ bài (4 deck chuyên, tiền `xu`) + Cận chiến/Súng + 4 loài địch + 20 màn đầu | Giữ 1 loại tiền duy nhất `xu`, khớp hệ bài ngay từ MVP (chốt 2026-12-04) |
| 10 | Giữ chủ đề khủng long, hay đổi sang kiến / chủ đề khác? | Giữ chủ đề Khủng long 4 loài (`Raptor`, `T-Rex`, `Pterodactyl`, `Ankylosaurus`) | Khớp trực tiếp file `05` (chốt 2026-12-04) |
| 11 | Deck 20 lá có giữ nguyên không, hay tăng lên 25 lá? | Khởi đầu gọn `12` lá (sàn `8`, trần `25` lá); mua thêm mỗi round vào thẳng tay/đỉnh cọc rút + thêm 4 thẻ Cộng chỉ số vĩnh viễn (`v1 — cần test tiếp`) | Cho phép bồi đắp deck theo từng round, xoay vòng nhanh để ghép VIP và giữ chỉ số tích lũy suốt trận (cập nhật 2026-12-05) |
| 12 | Tay tối đa 7 lá có hợp không, hay giảm xuống 5 lá cho căng hơn? | Tay tối đa `10` lá (mỗi round rút thêm `+5` lá mới + rút chủ động tốn `1` Năng lượng) | Triệt tiêu kẹt tay khi ôm bài chờ ép VIP (`Merge 2→1`) hoặc ghép thẻ Cộng chỉ số lãi kép (cập nhật 2026-12-05) |
| 13 | Bài VIP: cho mua trực tiếp ở shop từ đợt 6 (giá 400 xu, như bảng giá file 06), hay chỉ merge mới có? — File luật gốc có 2 chỗ ghi mâu thuẫn nhau, cần chốt 1 đáp án | Chỉ Merge 2 lá Sử thi / Nhiệm vụ mở khóa (không bán ở shop) | A/B simulator 1.000 trận cho thấy win rate tương đương (`27,0%` vs `27,6%`); ưu tiên chiều sâu thuật toán (chốt 2026-12-04) |
| 14 | Nhiệm vụ mở bài "Rồng lửa" (thắng 1 màn lần đầu) có quá khó không? | | |
| 15 | 4 deck chuyên ở file 06 mục 1 (Vũ khí / Phép / Quân lính / Phòng thủ) có giữ nguyên không, hay gộp / đổi tên? | | |
| 16 | Chỉnh cân bằng vòng 2 theo hướng nào: giảm sức mạnh shop, tăng máu địch đợt 9–10, hay giảm hệ số VIP từ 3,5 xuống 3,0? (xem file 07 mục 5) | | |

## 3. Câu hỏi riêng: puzzle flow/sort (file 03)

| # | Câu hỏi | Lựa chọn của user | Vì sao chọn vậy? |
|---|---|---|---|
| 17 | Chọn mẫu ráp nào: A (bóc lớp), B (băng chuyền vòng lặp), hay C (sort + xoay vòng)? Chỉ chọn 1 twist cho prototype đầu | | |
| 18 | Twist nào: xoay vòng + flow/sort, hay kiến + tiếp tế? Chỉ chọn 1 | | |
| 19 | Gốc lấy từ game tầng B/C nào: Loop Sort / Marble Sort, hay Reef Busters / Colony Flow! giai đoạn soft launch? | | |

## 4. Câu hỏi riêng: war nhiều người chơi (file 02)

| # | Câu hỏi | Lựa chọn của user | Vì sao chọn vậy? |
|---|---|---|---|
| 20 | Bao nhiêu người/ván? (1v1 / team 2v2–4v4 / FFA tới 500 / 32 nước / 7 người) | | |
| 21 | Kinh tế: chọn linh kiện nào ở file 02 mục 4 (nhóm 5.1)? | | |
| 22 | Địa hình làm gì? (chọn 1–2 linh kiện ở nhóm 5.4) | | |
| 23 | Hợp tác / liên minh / phản bội hoạt động thế nào? (chọn 1 linh kiện ở nhóm 5.6) | | |
| 24 | Thắng bằng gì, ngoài quân đông? (chọn 1–2 ở nhóm 5.7) | | |
| 25 | Phanh chống "đông là thắng": chọn 1 ở nhóm 5.8 | | |

## 5. Câu hỏi riêng: đồ họa pixel (file 04)

| # | Câu hỏi | Lựa chọn của user | Vì sao chọn vậy? |
|---|---|---|---|
| 26 | Làm 2D top-down trước, hay nhảy thẳng sang 2.5D isometric? | Góc nhìn 3/4 2.5D HD (`1280×720`, 16:9): Bối cảnh tiền sử + Sprite & Thẻ bài vẽ chi tiết + VFX `pixelfx` | Sau playtest bản pixel cũ, chuyển sang bối cảnh đất tiền sử 3/4 2.5D kết hợp sprite/thẻ bài vẽ bài bản (`1280×720`) và lớp hiệu ứng bắn/phép `pixelfx` tốc độ cao (cập nhật 2026-12-05) |
| 27 | Prototype bằng Pyxel / Godot / Unity? | Web HTML5 / TypeScript + Canvas (`esbuild`) | Dùng thẳng `pixelfx` trong repo (chốt 2026-12-04) |

## 6. Kiểm tra cuối trước khi chốt 1 bản ráp

Trả lời được cả 3 câu này thì bản ráp mới đủ chắc để đi tiếp:

- (a) Nếu bỏ hết quân đi, game còn lại cái gì để chơi? (địa hình? đàm phán? tiếp tế?)
- (b) Người chơi mới hiểu luật trong bao lâu, và người chơi cũ còn gì để học sau 100 ván?
- (c) Vì sao người chơi bỏ State.io / Territorial.io / AoE / Pixel Flow! để qua chơi game này?

## 7. Việc tiếp theo (đã được user nhắc, chưa làm trong bộ này)

- Đã hoàn tất & khóa sổ **Milestone 1** (`2026-12-04`) và **Milestone 2** (`2026-12-04`), sau đó nâng cấp lên **3/4 2.5D HD (`1280×720`)** (`2026-12-05`) với bối cảnh nền đất tiền sử, nhân vật/khủng long/thẻ bài vẽ minh họa bài bản, lực đánh burst + xả đạn nhanh, và lớp VFX bắn/phép `pixelfx` tốc độ cao chạy qua `npm run dev:game` (`http://127.0.0.1:8090/game/`) và đóng gói tĩnh tại `dist/` (`npm run build:game`). Bước tiếp theo: tinh chỉnh M3/M4 (âm thanh Web Audio, mobile polish) và playtest thật M5.
- Đẩy bộ tài liệu & skills lên GitHub (`nhankotu/pixelfx_nhankotu`) khi user sẵn sàng commit/push.
