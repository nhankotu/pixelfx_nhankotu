---
name: game-balance-sim
description: >-
  Run and iterate Monte Carlo balance simulations for the side-view base-defense
  card system using deterministic rules, KPI thresholds, and A/B parameter
  sweeps. Use this skill when tuning card stats, rarity multipliers, shop odds,
  wave HP/DPS curves, or validating balance KPIs against tai-lieu-github/06 and 07.
---

# Game Balance Simulator (`game-balance-sim`)

Cân bằng bằng thuật toán và mô phỏng lặp lại — **không chỉnh thông số theo cảm tính**.

Tài liệu tham chiếu:
- Luật hệ bài: [tai-lieu-github/06-he-bai.md](../../tai-lieu-github/06-he-bai.md)
- Công thức & KPI: [tai-lieu-github/07-thuat-toan-can-bang.md](../../tai-lieu-github/07-thuat-toan-can-bang.md)
- Bảng KPI & luật chỉnh chi tiết: [references/kpi-and-tuning-rules.md](./references/kpi-and-tuning-rules.md)

## Quy trình 5 bước

### Bước 1: Kiểm tra nguyên tắc tập trung lĩnh vực trước khi chạy số
Trước khi thêm/sửa lá bài hay bộ số mới, xác nhận đủ 3 điều kiện:
1. Mỗi lá bài chỉ làm **1 việc** (không có lá vừa bắn, vừa phép, vừa gọi lính, vừa buff).
2. Mỗi deck chỉ có **1 lĩnh vực chính + tối đa 1 lĩnh vực phụ** (Vũ khí / Phép / Quân lính / Phòng thủ).
3. Không trộn tiền tệ giữa prototype dino (`lon`) và hệ bài (`xu`).

### Bước 2: Chạy Baseline (`>= 1000` trận, có `seed`)
```bash
python skills/game-balance-sim/scripts/can-bang-bai-simulator.py --runs 1000 --seed 42
```

### Bước 3: Đọc đủ 4 nhóm KPI
Kiểm tra output theo bảng trong [references/kpi-and-tuning-rules.md](./references/kpi-and-tuning-rules.md):
1. **Tỷ lệ thắng màn (Win Rate):** Deck Yếu `20–30%`, Trung bình `45–55%`, VIP `70–80%`.
2. **Tỷ lệ tốc độ thắng:** Thời gian thắng trung bình của deck VIP phải nhanh hơn deck Yếu **ít nhất 2,0 lần** (`t_weak / t_vip >= 2.0`).
3. **Tỷ lệ thua vì xui:** `< 15%` (nếu cao hơn cần tăng pity hoặc cơ chế đổi bài).
4. **Độ lệch lá bài:** Lá xuất hiện trong `> 80%` trận thắng là quá mạnh (OP); lá `< 5%` là lá chết.

### Bước 4: Thử chỉnh tham số và đối chiếu A/B
Không sửa cứng ngay vào tài liệu khi chưa test. Chạy thử qua tham số CLI hoặc `--config <file.json>`:
```bash
# Ví dụ vòng chỉnh 2 theo ghi chú file 07: giảm VIP mult xuống 3.0, tăng máu đợt cuối
python skills/game-balance-sim/scripts/can-bang-bai-simulator.py \
  --runs 1000 --seed 42 --vip-mult 3.0 --late-hp-mult 1.4

# Đối chiếu A/B câu hỏi mở ở 08-phieu-rap.md (VIP bán ở shop vs chỉ merge)
python skills/game-balance-sim/scripts/can-bang-bai-simulator.py \
  --runs 1000 --seed 42 --no-vip-shop
```
Mỗi vòng chỉ thay đổi **1–2 nhóm tham số** để biết rõ nguyên nhân biến động.

### Bước 5: Báo cáo kết quả & giữ nhãn `v1`
- Ghi rõ bảng so sánh **Trước / Sau**, lệnh đã chạy và `--seed` để tái lập.
- Nếu còn chỉ số `FAIL` hoặc quyết định chưa được user chốt trong `08-phieu-rap.md`, **không tự chốt** — trình bày số liệu đối chiếu để user chọn.
