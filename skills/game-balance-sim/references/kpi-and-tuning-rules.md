# KPI Cân Bằng & Luật Điều Chỉnh (từ `06` & `07`)

## 1. Công thức sức mạnh 1 lá (`v1`)

```text
Sức mạnh lá = (Sát thương × Tốc độ) × Hệ số cấp × Hệ số combo
              / (Năng lượng tốn + Thời gian nạp + 1)
```

| Cấp | Hệ số (`v1`) | Năng lượng tốn | Nạp | Tỷ lệ shop (đã chốt) | Thưởng qua đợt | Giá mua / bán (`xu`) |
|---|---:|---:|---:|---:|---:|---|
| Thường | `x1.0` | `1` | `0` | `61%` | `70%` | `30 / 10` |
| Hiếm | `x1.6` | `2` | `0` | `29%` | `25%` | `70 / 25` |
| Sử thi | `x2.5` | `3` | `0` (phép lớn `1`) | `10%` | `5%` | `150 / 60` |
| VIP | `x3.5` | `4` | `3` *(V2)* | `0%` *(chỉ Merge / NV)* | `0%` | `Không bán ở shop / 150` |

*Đã chốt 2026-12-04 (`08-phieu-rap.md #13`): VIP chỉ có từ Merge 2 lá Sử thi hoặc Nhiệm vụ mở khóa (dùng `--vip-shop` khi cần test A/B). Mô hình V2 sử dụng mô phỏng địch rời rạc `dt = 0.25s`, Merge 2→1 thật trên tay và cơ chế áp chế tuyến đầu (`1–2` NL) vs bùng nổ VIP.*

- **Combo hệ:** đánh `>= 2` lá cùng hệ (Lửa / Băng / Sét) trong cùng 1 lĩnh vực ở cùng 1 turn → `+25%` sát thương hệ đó (`combo_mult = 1.25`).
- **Tài nguyên trận (`v1`):** máu căn cứ `600`, địch đi tới căn cứ mất `15s`, kỹ sư hồi `+20` máu căn cứ sau mỗi đợt, DPS lính mặc định `+12`, hồi `3` năng lượng/turn (tối đa `10`).

## 2. Đường cong 10 đợt địch (`v1`)

| Đợt | Tổng máu địch | DPS địch vào căn cứ | Mốc kiểm tra |
|---:|---:|---:|---|
| 1 | 200 | 5 / giây | Làm quen |
| 2 | 400 | 8.5 / giây | Nội suy |
| 3 | 600 | 12 / giây | Cần 1 lá Hiếm |
| 4 | 900 | 18.5 / giây | Nội suy |
| 5 | 1.200 | 25 / giây | Cần 2–3 Hiếm / 1 Sử thi |
| 6 | 1.500 | 30 / giây | Mở VIP shop (nếu bật) |
| 7 | 1.800 | 35 / giây | Nội suy |
| 8 | 2.100 | 40 / giây | Cần 1–2 Sử thi |
| 9 | 2.550 | 47.5 / giây | Nội suy |
| 10 (Boss) | 3.000 | 55 / giây | Cần 1 VIP hoặc 2 Sử thi + lính đủ |

## 3. Bảng KPI mục tiêu

| Chỉ số | Mục tiêu đạt chuẩn | Ghi chú |
|---|---|---|
| Win Rate — Deck Yếu (toàn Thường) | `20% – 30%` | Đủ cơ hội qua nếu đánh tối ưu + shop ổn |
| Win Rate — Deck Trung bình | `45% – 55%` | Ngưỡng thử thách cốt lõi |
| Win Rate — Deck VIP | `70% – 80%` | Mạnh rõ nhưng không auto-win 100% |
| Tỷ lệ tốc độ thắng (`t_weak / t_vip`) | `>= 2.0x` | Bài VIP phải thắng nhanh gấp đôi bài Thường |
| Tỷ lệ "thua vì xui" | `< 15%` | Số trận thua có chất lượng rút bài/shop ở nhóm thấp nhất |
| Tỷ lệ dùng lá trong trận thắng | `5% – 80%` | `> 80%` = OP; `< 5%` = lá chết |

## 4. Luật điều chỉnh từng vòng

| Dấu hiệu phát hiện | Hành động ưu tiên |
|---|---|
| Deck VIP thắng quá nhanh / thắng gần 100% | Giảm `--vip-mult` (`3.5 -> 3.0`), tăng `--vip-recharge` (`2 -> 3`) hoặc `--vip-energy` (`4 -> 5`), hoặc tăng `--late-hp-mult` |
| Deck Yếu thắng `< 20%` | Giảm `--early-hp-mult` (ví dụ `0.9`), hoặc tăng nhẹ thưởng xu qua đợt |
| Deck Trung bình thắng `> 60%` | Giảm `--shop-scale` hoặc tăng `--late-hp-mult` (đợt 7–10) |
| Tỷ lệ "thua vì xui" `>= 15%` | Giảm độ lệch shop (tăng pity) hoặc tăng số lần đổi bài miễn phí |
| Lá dùng `> 80%` trận thắng | Giảm hệ số/sát thương lá đó ~20% |
| Lá dùng `< 5%` trận thắng | Tăng sức mạnh +20% hoặc giảm năng lượng tốn `1` điểm |
