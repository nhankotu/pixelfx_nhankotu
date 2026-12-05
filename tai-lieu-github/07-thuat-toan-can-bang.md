# 07 — Thuật toán cân bằng: công thức, thời gian win, kết quả mô phỏng

Nguồn: `workspace/goals/thi-t-k-h-a-game/files/tham-khao/he-bai-thu-can-cu-2026-12-04.md` (mục 8–9) và `workspace/goals/thi-t-k-h-a-game/files/tham-khao/can-bang-bai-simulator.py`.
Ngày: 2026-12-04. Trạng thái: đã chạy mô phỏng thật 1 lần. **Hướng đúng, số chưa đạt mục tiêu.**

## 1. Nguyên tắc cân bằng của user

- **Bài mạnh / VIP thì win nhanh, thắng dễ. Bài yếu thì khó win, win lâu hơn.** Đây không phải cảm tính — tính ra được bằng số (mục 3).
- Không cân bằng bằng cảm tính. Phải thử đi thử lại bằng mô phỏng, chỉnh số theo luật, rồi chạy lại.

## 2. Công thức sức mạnh 1 lá (bản v1)

```
Sức mạnh lá = (Sát thương x Tốc độ) x Hệ số cấp x Hệ số combo
             / (Năng lượng tốn + Thời gian nạp + 1)
```

Chia cho (năng lượng + nạp + 1) để lá nạp lâu bị phạt nặng hơn và tránh chia cho 0. Hệ số cấp: Thường x1,0 / Hiếm x1,6 / Sử thi x2,5 / VIP x3,5.

Ví dụ:
- Súng trường Thường: sát thương 10, tốc 1,0/giây, cấp x1,0, tốn 1 năng lượng, nạp 0 → 10 / 2 = 5,0 (theo công thức simulator).
- Shotgun Hiếm: sát thương 18, tốc 0,8/giây, cấp x1,6, tốn 2, nạp 0 → (18 x 0,8 x 1,6) / 3 = 7,7.
- Lá VIP: sát thương 60, cấp x3,5, tốn 4, nạp 2 → (60 x 3,5) / 7 = 30,0 — mạnh nhất, nhưng chờ lâu nhất.

## 3. Sức mạnh cả deck + độ khó theo đợt

```
DPS deck = (tổng sức mạnh các lá trong tay trung bình mỗi turn
           + DPS của lính đang có, mặc định +12)
           x (1 + 5% x số đợt) — vì giữa các đợt người chơi mua thêm bài / nâng cấp
```

Độ khó theo đợt (bản v1, máu căn cứ 600):

| Đợt | Tổng máu địch | DPS địch vào căn cứ | Cần gì |
|---|---|---|---|
| 1 | 200 | 5 / giây | Làm quen |
| 3 | 600 | 12 / giây | Cần 1 lá Hiếm |
| 5 | 1.200 | 25 / giây | Cần 2–3 lá Hiếm / 1 Sử thi |
| 8 | 2.100 | 40 / giây | Cần 1–2 lá Sử thi |
| 10 (boss) | 3.000 | 55 / giây | Cần 1 lá VIP hoặc 2 Sử thi + lính đủ |

Mô hình simulator: địch mất 15 giây mới tới căn cứ — giết địch trước 15 giây thì căn cứ không mất máu. Sau mỗi đợt kỹ sư sửa 20 máu. Giữa các đợt người chơi mua thêm 1 lá từ shop (theo tỷ lệ file 06), thay 1 lá Thường nếu có.

## 4. Thời gian win — công thức

```
Thời gian thắng 1 đợt = Tổng máu địch / DPS deck
```

Ví dụ ở đợt 5 (tổng máu địch 1.200): deck DPS ~25 → 48 giây; deck DPS ~50 → 24 giây; deck DPS ~80 → 15 giây. DPS càng cao, win càng nhanh — đúng nguyên tắc của user.

## 5. Kết quả mô phỏng thật — 1.000 trận mỗi loại, ngày 2026-12-04

File chạy: `can-bang-bai-simulator.py` (chạy bằng `python3 can-bang-bai-simulator.py`). Số dao động nhẹ mỗi lần chạy vì ngẫu nhiên.

| Deck | Tỷ lệ thắng (thực tế) | Thời gian win trung bình (thực tế) | Mục tiêu |
|---|---|---|---|
| Yếu (toàn Thường) | ~7–9% | ~143 giây | 20–30% |
| Trung bình | ~94% | ~127 giây | 45–55% |
| VIP | ~100% | ~107 giây | 70–80% |

Tỷ lệ rút shop qua 10.000 lần mô phỏng: Thường ~60% / Hiếm ~28% / Sử thi ~10% / VIP ~2% — khớp với tỷ lệ thiết kế ở file 06.

**Đọc kết quả thẳng thắn:**
- Hướng đúng: VIP win nhanh nhất (~107 giây), yếu win lâu nhất (~143 giây). Bài mạnh win nhanh / thắng dễ, bài yếu khó win / win lâu — đã chứng minh bằng số.
- Chưa đạt mục tiêu: deck trung bình thắng quá dễ (~94% thay vì 45–55%), deck yếu thắng quá khó (~7–9% thay vì 20–30%). Deck VIP thắng gần như chắc chắn (~100% thay vì 70–80%).
- Vòng chỉnh tiếp theo (đã ghi trong file luật gốc): giảm sức mạnh shop / tăng máu địch đợt 9–10, hoặc giảm hệ số VIP từ 3,5 xuống 3,0.

## 6. Quy trình test cân bằng — lặp lại, không chỉnh 1 lần rồi thôi

1. **Chạy mô phỏng:** 1.000 trận cho mỗi bản số, dùng file `can-bang-bai-simulator.py`.
2. **Đọc 3 chỉ số:** tỷ lệ thắng màn (mục tiêu ở bảng mục 5); thời gian thắng trung bình (deck VIP phải nhanh hơn deck Thường ít nhất 2 lần — hiện tại mới nhanh hơn ~1,3 lần, chưa đạt); tỷ lệ "thua vì xui" (thua mà nguyên nhân chính là bốc bài xấu) phải dưới 15% — nếu cao hơn thì tăng pity / cho rút lại.
3. **Chỉnh số theo luật:**
   - Deck VIP win quá nhanh (<10 giây / đợt): tăng thời gian nạp VIP từ 2 lên 3 ván, hoặc tăng năng lượng tốn từ 4 lên 5.
   - Deck yếu không bao giờ win: giảm máu địch đợt 1–3 xuống 10%, hoặc tăng xu thưởng qua đợt.
   - 1 lá được dùng trong >80% trận thắng: lá đó quá mạnh, giảm hệ số cấp của nó xuống 0,2.
   - 1 lá không ai dùng: tăng sức mạnh của nó lên 20% hoặc giảm năng lượng tốn xuống 1.
4. **Lặp lại:** chỉnh → chạy lại 1.000 trận → đọc lại 3 chỉ số. Lặp tới khi đạt mục tiêu ở bước 2 thì khóa số lại.

## 7. Áp dụng cho puzzle flow/sort (xem file 03)

Cùng 1 quy trình, khác công cụ đo: solver BFS cho độ dài lời giải ngắn nhất, sinh ngược từ trạng thái đã giải xong để màn luôn giải được, đo thêm dead-end rate, số màu phải nhớ cùng lúc, buffer pressure, số lớp chôn. 1 màn không giải được thì đừng đưa cho người chơi.

## 8. Kết quả mô phỏng Vòng 2 (`2026-12-04`, đã đạt 4/4 KPI)

File chạy: `skills/game-balance-sim/scripts/can-bang-bai-simulator.py` (V2).
Các nâng cấp mô hình so với v1:
- Áp dụng luật đã chốt `2026-12-04`: shop `61% / 29% / 10% / 0%` VIP (`--no-vip-shop`), VIP có từ Merge `2→1` trên tay hoặc Nhiệm vụ mở khóa.
- Bỏ "vách đá 15s": mô phỏng từng con địch rời rạc tại `dt = 0.25s`, áp dụng biến thiên áp lực màn chơi (`0.58–1.72`), bài `1–2` NL làm chậm địch mặt đất tối đa `16%`, lá VIP nạp `3` đợt (`--vip-recharge 3`, `--early-hp-mult 0.56`, `--late-hp-mult 1.06`, `--ally-dps 2.5`).

Lệnh tái lập:
```bash
python skills/game-balance-sim/scripts/can-bang-bai-simulator.py --runs 1000 --seed 42
python skills/game-balance-sim/scripts/can-bang-bai-simulator.py --runs 1000 --seed 99
```

| Seed (`1.000` trận/deck) | Yếu (`20–30%`) | Trung bình (`45–55%`) | VIP (`70–80%`) | Tốc độ VIP/Yếu (`>= 2.0x`) | Thua do xui (`< 15%`) | Lá OP/Chết |
|---|---|---|---|---|---|---|
| `--seed 42` | `22.9%` (`179.6s`) | `47.7%` (`142.3s`) | `74.4%` (`88.0s`) | **`2.04x`** (`PASS`) | `0.0–0.1%` (`PASS`) | `0` (`PASS`) |
| `--seed 99` | `24.1%` (`180.2s`) | `46.9%` (`141.8s`) | `76.4%` (`88.6s`) | **`2.03x`** (`PASS`) | `0.0–0.2%` (`PASS`) | `0` (`PASS`) |

Tỷ lệ rút shop qua `10.000` lần kiểm tra: `Thường 61.15% / Hiếm 29.01% / Sử thi 9.84% / VIP 0%` (seed 42). Bộ số liệu V2 này được đưa trực tiếp vào lõi game `game/src/sim/` để tiếp tục kiểm chứng qua playtest thật ở Milestone 5.

## 9. Kiểm định trực tiếp trên lõi TypeScript `game/src/sim/engine.ts` (`2026-12-04`, đã đạt 4/4 KPI)

File chạy: `game/tools/benchmark-sim.ts` (`1.000` trận/preset chia đều `4` deck chuyên + kiểm định chiến dịch `20` màn).
Lệnh tái lập:
```bash
npm run test:sim
npm run sim:engine
node --experimental-strip-types game/tools/benchmark-sim.ts --runs 1000 --seed 99 --campaign-runs 100
```

| Seed (`1.000` trận/preset) | Yếu (`20–30%`) | Trung bình (`45–55%`) | VIP (`70–80%`) | Tốc độ VIP/Yếu (`>= 2.0x`) | Thua do xui (`< 15%`) | Lá OP/Chết |
|---|---|---|---|---|---|---|
| `--seed 42` | `22.8%` (`152.9s`) | `47.2%` (`131.6s`) | `79.2%` (`75.7s`) | **`2.02x`** (`PASS`) | `0.0%` (`PASS`) | `0` (`PASS`) |
| `--seed 99` | `21.4%` (`156.5s`) | `52.4%` (`133.1s`) | `79.2%` (`75.3s`) | **`2.08x`** (`PASS`) | `0.0%` (`PASS`) | `0` (`PASS`) |

Đối chiếu `4` deck chuyên (`--seed 42`, `250` trận/deck mỗi preset):
- **Vũ khí (`weapon`):** Yếu `23.2%` / Trung bình `43.6%` (`130.7s`) / VIP `77.2%` (`73.2s`)
- **Phép (`spell`):** Yếu `26.0%` / Trung bình `52.0%` (`124.5s`) / VIP `77.2%` (`73.1s`)
- **Quân lính (`soldier`):** Yếu `16.8%` / Trung bình `49.6%` (`136.7s`) / VIP `76.4%` (`85.5s`)
- **Phòng thủ (`defense`):** Yếu `25.2%` / Trung bình `43.6%` (`135.2s`) / VIP `86.0%` (`71.5s`)

*(Ghi chú kỷ luật số liệu `AGENTS.md`: Toàn bộ bộ số `v1` trên `engine.ts` đã vượt qua mô phỏng `1.000` trận cho 4 deck & 20 màn, giữ nhãn `v1 — cần test tiếp` cho bước playtest người thật ở Milestone 5).*
