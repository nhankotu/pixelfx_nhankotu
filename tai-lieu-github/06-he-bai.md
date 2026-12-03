# 06 — Hệ bài thủ căn cứ màn hình ngang: luật đầy đủ (bản nháp v1)

Nguồn: `workspace/goals/thi-t-k-h-a-game/files/tham-khao/he-bai-thu-can-cu-2026-12-04.md`.
Ngày: 2026-12-04. Trạng thái: luật v1 đã viết đầy đủ, số đã chạy mô phỏng 1 lần (xem file 07) nhưng **chưa đạt mục tiêu cân bằng** — cần vòng chỉnh tiếp theo.
Gốc: Army Defence Dino Shoot + deckbuilder + merge bài. Màn hình ngang 16:9, pixel 2D / 2.5D.

## 1. Nguyên tắc thiết kế bài — tập trung lĩnh vực (user chốt 2026-12-04)

> Khi thiết kế bài, tập trung vào 1 số lĩnh vực nhất định thôi. Ví dụ theo vũ khí thì bài chuyên về vũ khí và chỉ số, theo phép thì chuyên về phép. Tránh thành 1 mớ hổ lốn, cái gì cũng nhét vào.

Áp dụng cứng trong hệ bài này:

- **Mỗi deck chỉ có 1 lĩnh vực chính + tối đa 1 lĩnh vực phụ.** Không có deck "cái gì cũng có".
- **Mỗi lá chỉ làm 1 việc.** Lá nào vừa bắn, vừa phép, vừa gọi lính, vừa buff là lá lỗi — tách ra hoặc bỏ.
- 4 deck chuyên môn hóa (người chơi chọn 1 deck chính mỗi trận, không trộn tất cả):

| Deck chuyên | Lĩnh vực chính | Chỉ số duy nhất nó đụng tới | Lĩnh vực phụ cho phép (tối đa 1) | Cấm |
|---|---|---|---|---|
| **Vũ khí** | Súng / chém | Sát thương, tốc độ bắn, tầm bắn | Cộng chỉ số vũ khí | Không có phép, không gọi lính |
| **Phép** | Phép nguyên tố | Sát thương phép, hệ (Lửa / Băng / Sét), hồi chiêu / nạp | Buff phép | Không có vũ khí, không gọi lính |
| **Quân lính** | Triệu hồi + chỉ huy lính | Máu lính, sát thương lính, số lính | Sửa tường (kỹ sư) | Không có phép tấn công |
| **Phòng thủ / Bẫy** | Tường + bẫy | Máu tường, sát thương bẫy, làm chậm | Cộng máu căn cứ | Không có vũ khí, không có phép tấn công |

- Combo hệ vẫn giữ: 2 lá cùng hệ (Lửa / Băng / Sét) trong 1 turn → +25% sát thương hệ đó trong turn. Combo chỉ tính trong cùng 1 lĩnh vực, không tính chéo deck.

## 2. Vòng chơi 1 trận

1. **Chuẩn bị:** chọn deck 20 lá từ bộ sưu tập (thuộc 1 deck chuyên ở mục 1). Tay cầm tối đa 7 lá.
2. **Mỗi turn (1 đợt địch):** rút bài tới khi tay đủ 5 lá đầu turn (tay còn 2 lá → chỉ rút 3 lá; không phải bốc thêm 5 lá mới mỗi turn). Đánh bài trong giới hạn năng lượng. Lính + vũ khí + phép tự chạy theo bài đã đánh, địch đi từ phải sang trái.
3. **Thua:** căn cứ hết máu. **Thắng 1 màn:** qua đủ 10 đợt.

## 3. Tài nguyên — 3 thứ, không gộp chung

| Tài nguyên | Kiếm bằng | Dùng để |
|---|---|---|
| **Xu** | Hạ địch (+2 xu / con thường, +10 / con to, +50 / boss), thưởng qua đợt (+20 + 5 x số đợt) | Mua bài ở shop, mua lính, sửa tường |
| **Năng lượng** | Hồi 3 điểm mỗi turn, tối đa 10 điểm | Đánh bài trong turn. Hết năng lượng thì không đánh thêm được. Không dùng xu để mua năng lượng |
| **Quân lính** | Mua bằng xu, hoặc triệu hồi bằng bài Triệu hồi. Tối đa 6 lính trên sân | Đứng thủ, tự bắn / chém. Lính chết thì mất, phải mua lại |

## 4. Loại bài — 6 loại, mỗi loại thuộc 1 deck chuyên

| Loại | Ví dụ | Tác dụng | Thuộc deck |
|---|---|---|---|
| Vũ khí | Súng trường, Shotgun, Súng tỉa | Gắn cho nhân vật chính, đổi cách bắn | Vũ khí |
| Phép | Cầu lửa, Nova băng, Sét đánh | Sát thương ngay, có nạp năng lượng | Phép |
| Buff | Tăng tốc bắn, Tăng giáp | Buff cho phe mình trong 1–2 turn | Theo lĩnh vực nó buff (vũ khí hoặc phép) — không buff chéo |
| Cộng chỉ số | +10 sát thương, +20 máu căn cứ | Tăng vĩnh viễn trong trận đó | Theo lĩnh vực nó cộng |
| Triệu hồi lính | Lính bắn, Kỹ sư, Lính khiên | Gọi 1 lính ra sân, tốn năng lượng | Quân lính |
| Bẫy | Bẫy gai, Mìn | Đặt xuống đất, địch dẫm vào thì nổ / chậm lại | Phòng thủ / Bẫy |

## 5. Độ hiếm + tỷ lệ — bản v1

### 5.1 Cấp bài

| Cấp | Tên | Cách có | Hệ số sức mạnh |
|---|---|---|---|
| 1 | Thường | Rút / mua thường | x1,0 |
| 2 | Hiếm | Rút hiếm, hoặc merge 2 lá Thường giống nhau | x1,6 |
| 3 | Sử thi | Rút sử thi, hoặc merge 2 lá Hiếm giống nhau | x2,5 |
| 4 | VIP | Merge 2 lá Sử thi giống nhau; shop chỉ bán từ đợt 6 (xem 5.3) | x3,5 |

Merge: **2 lá giống nhau, cùng cấp → 1 lá cấp cao hơn, giữ nguyên tên + hệ.** Không merge khác tên, khác hệ.
Lưu ý: hệ số VIP bản nháp đầu là x4,0, đã giảm xuống x3,5 vì mô phỏng cho thấy VIP thắng quá dễ (xem file 07).

### 5.2 Tỷ lệ rút bài

**Shop giữa các đợt — 3 lá ngẫu nhiên mỗi lần mở:**

| Độ hiếm | Tỷ lệ |
|---|---|
| Thường | 60% |
| Hiếm | 28% |
| Sử thi | 10% |
| VIP | 2% (chỉ xuất hiện ở shop từ đợt 6 trở đi) |

**Thưởng qua đợt (rút 1 lá miễn phí):** Thường 70% / Hiếm 25% / Sử thi 5% / VIP 0% (không tặng VIP).

**Gói bài mua bằng xu (1 gói = 3 lá, giá 100 xu):** tỷ lệ như shop, có bảo hiểm pity — mở 10 gói mà chưa ra Sử thi thì gói thứ 10 chắc chắn có 1 lá Sử thi.

**Rút trong deck khi đánh:** không có tỷ lệ riêng — rút ngẫu nhiên từ deck 20 lá của người chơi. Deck càng nhiều lá mạnh thì xác suất rút được bài mạnh càng cao.

### 5.3 Giá mua — bài VIP giá đắt hơn bài thường rất nhiều (user chốt 2026-12-04)

| Cấp | Giá mua ở shop | Giá bán lại | Gấp bao nhiêu lần bài Thường |
|---|---|---|---|
| Thường | **30 xu** | 10 xu | x1 |
| Hiếm | **70 xu** | 25 xu | ~x2,3 |
| Sử thi | **150 xu** | 60 xu | x5 |
| VIP | **400 xu** (chỉ từ đợt 6) | 150 xu | **~x13,3** |

- VIP đắt nhất vì mạnh nhất (x3,5) và hiếm nhất (chỉ 2% ở shop, 0% ở thưởng qua đợt).
- Đổi bài: lần đổi đầu tiên mỗi đợt miễn phí, từ lần thứ 2 tốn 10 xu, lần thứ 3 tốn 20 xu, tăng dần +10 xu mỗi lần. Tránh đổi vô hạn để "lọc" ra bài ngon.
- Mâu thuẫn cần user chốt (ghi rõ, không tự quyết): file luật gốc mục 4.1 ghi "VIP không bán trực tiếp ở shop thường", nhưng mục 4.2 và 4.3 lại ghi shop bán VIP từ đợt 6 với giá 400 xu. Bộ tài liệu này lấy theo **bảng giá đã chốt (VIP 400 xu, bán từ đợt 6)**. Nếu user muốn VIP chỉ merge mới có thì sửa bảng này ở vòng sau.

## 6. Bài nạp năng lượng — bài mạnh phải chờ

| Loại | Luật nạp |
|---|---|
| Phép lớn (Nova băng, Cầu lửa lớn) | Dùng 1 lần → nạp 1 ván sau mới dùng lại được |
| Bài VIP | Dùng 1 lần → nạp 2 ván mới dùng lại được |
| Bài triệu hồi boss / lính elite | Cần nạp 2 ván, nhưng lính gọi ra ở lại luôn tới khi chết |

Năng lượng để đánh bài (khác với nạp): lá Thường tốn 1, Hiếm 2, Sử thi 3, VIP 4. Mỗi turn hồi 3 năng lượng — 1 turn chỉ đánh được khoảng 1 lá VIP, hoặc 3 lá Thường, hoặc 1 lá Sử thi. Phải chọn.

## 7. Quân lính

| Lính | Giá | Máu | Sát thương / giây | Vai trò |
|---|---|---|---|---|
| Lính bắn | 40 xu | 60 | 12 | Tự bắn con gần nhất |
| Kỹ sư | 40 xu | 80 | 0 | Sửa tường +10 máu / turn, xây tường mới |
| Lính khiên | 60 xu | 150 | 6 | Đứng trước, chặn địch |
| Lính elite (chỉ gọi bằng bài) | Bài | 200 | 25 | Mạnh, nhưng chỉ ở 3 turn rồi rời sân |

Tối đa 6 lính. Bài Buff / Cộng chỉ số chỉ tăng chỉ số cho lĩnh vực của nó — ví dụ bài "+10 sát thương vũ khí" chỉ tăng cho nhân vật + lính bắn, không tăng cho phép.

## 8. Nhiệm vụ mở bài — bài xịn phải làm mới có

Không phải bài nào cũng mua được bằng xu. Một số lá chỉ mở khi làm nhiệm vụ, làm 1 lần là mở vĩnh viễn:

| Lá mở khóa | Nhiệm vụ |
|---|---|
| Shotgun Lửa | Qua đợt 3 mà căn cứ còn trên 50% máu |
| Nova băng | Đóng băng / làm chậm tổng 50 con địch |
| Lính elite | Merge thành công 5 lần trong 1 trận |
| Súng tỉa Xuyên | Hạ 100 con địch bằng bài Vũ khí |
| Lá VIP "Rồng lửa" | Thắng 1 màn (qua 10 đợt) lần đầu |
| Bẫy mìn | Xây / sửa tường tổng 200 máu trong 1 trận |
