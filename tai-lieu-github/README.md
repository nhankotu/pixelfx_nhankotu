# Bộ tài liệu nghiên cứu thuật toán và thiết kế game

Tổng hợp nghiên cứu 2026-12-02 → 2026-12-04. Đã đẩy lên GitHub ngày 2026-12-04: repo `nhankotu/pixelfx_nhankotu`, nhánh `main`, thư mục `tai-lieu-github/`.

## 3 project tách riêng — đừng lẫn

| Project | Goal | Tài liệu trong bộ này |
|---|---|---|
| Thiết kế đồ họa game (puzzle + pixel + bài) | `goal_44e54aba8933` | File 01, 03, 04, 05, 06, 07 |
| Game war nhiều người chơi | `goal_e8420580c6db` | File 01, 02 |
| Video kể chuyện (truyện tranh vườn kiến) | `goal_adde193c5c75` | Không nằm trong bộ này |

## Nguyên tắc chung — đọc trước khi đọc gì khác

1. **Thiên thuật toán, không thiên animation / đồ họa.** Cái hay nằm ở luật, hệ thống, quyết định. Hình chỉ cần đọc được trong 3 giây.
2. **Màn hình ngang 16:9, pixel 2D / 2.5D.** Căn cứ bên trái, địch tràn từ phải sang (game thủ căn cứ).
3. **Nguyên tắc tập trung lĩnh vực (user chốt 2026-12-04) — quan trọng nhất trong bộ này:**
   - Khi thiết kế bài, chỉ tập trung vào **1 số lĩnh vực nhất định**, không nhét tất cả vào 1 lá / 1 deck.
   - Ví dụ: theo vũ khí thì bài chuyên về vũ khí và chỉ số vũ khí; theo phép thì bài chuyên về phép.
   - Quy tắc cứng: **mỗi deck / mỗi nhóm màn chỉ có 1 lĩnh vực chính + tối đa 1 lĩnh vực phụ.** Lá nào làm đủ thứ (vừa bắn, vừa phép, vừa gọi lính, vừa buff) là lá lỗi thiết kế, phải tách ra hoặc bỏ.
   - Áp cho cả puzzle / war: mỗi prototype chỉ test 1 twist, không test 2 twist cùng lúc.
4. **Không đấu trực diện với game top đầu.** Lấy mô hình game hạng 11–50, 100–200, soft launch làm gốc, thêm 1 twist của riêng mình.
5. **Mọi số đều là bản nháp v1.** Số nào chưa qua mô phỏng / test người thật đều ghi rõ "v1 — cần test tiếp". Không coi số nháp là số cuối.

## Mục lục

| File | Nội dung | Nguồn gốc |
|---|---|---|
| `01-nguyen-tac-thuat-toan.md` | Nguyên tắc game thiên thuật toán, 4 hướng war + 4 hướng puzzle | `goi-y-game-thien-thuat-toan-2026-12-02.md` |
| `02-war-nhieu-nguoi-choi.md` | 14 game war, bảng linh kiện 8 nhóm | `co-che-game-war-nhieu-nguoi-choi-2026-12-02.md`, `tong-hop-tao-game-war-moi-2026-12-02.md` |
| `03-puzzle-flow-sort.md` | Flow/sort: số liệu Q3 2026, solver, 3 mẫu ráp | `flow-sort-dao-sau-2026-12-02.md`, `game-top-cuoi-2026-12-02.md` |
| `04-pixel-2d-2-5d.md` | Công cụ vẽ, engine, pixelfx 244 hiệu ứng | `github-pixel-2d-2-5d-2026-12-03.md` |
| `05-dino-defence-ngang.md` | Army Defence Dino Shoot + prototype thủ căn cứ màn hình ngang | `youtube-game-3XLFYMS3yUo-2026-12-04.md`, `prototype-dino-defence-pixel-2026-12-04.md` |
| `06-he-bai.md` | Luật hệ bài đầy đủ: tỷ lệ, giá VIP, merge, năng lượng, nhiệm vụ, lính | `he-bai-thu-can-cu-2026-12-04.md` |
| `07-thuat-toan-can-bang.md` | Công thức sức mạnh, thời gian win, kết quả mô phỏng thật | `he-bai-thu-can-cu-2026-12-04.md`, `can-bang-bai-simulator.py` |
| `08-phieu-rap.md` | Câu hỏi cần user chốt — chưa chốt thì để trống, không bịa | Tất cả các file trên |
| `09-ke-hoach-game-day-du.md` | Kế hoạch game đầy đủ (Thủ căn cứ + Hệ bài, Web TS + Canvas, 24 lá, 20 màn, M0–M5) | Tổng hợp từ quyết định user chốt 2026-12-04 |
| `10-co-che-gameplay-va-huong-dan-choi.md` | Giải thích cơ chế gameplay thực tế & hướng dẫn chơi từ đầu đến nâng cao | Mã nguồn prototype `v2` (`game/src/sim/*`) |
| `11-so-tay-29-the-bai-va-4-khung-long.md` | Bảng tra cứu 29 lá bài, 4 deck chuyên, kinh tế shop & 4 loài khủng long | Mã nguồn `cards.ts`, `combat.ts`, `shop.ts`, `levels.ts` |
| `12-review-bo-cuc-ui-ux.md` | Review bố cục giao diện, các chỉnh sửa Đợt 1 & lộ trình Đợt 2–3 | Kiểm thử UI thực tế `1280×800` & `920×760` |
| `13-nghien-cuu-da-dang-hoa-gameplay.md` | Nghiên cứu & đặc tả mở rộng `v3`: 36 thẻ (5 bậc), 6 khủng long khắc chế, 4 Tướng & Sảnh | Kiến trúc `v3` (`heroes.ts`, `cards.ts`, `combat.ts`) |

## Cách đọc

- Muốn hiểu **vì sao làm game kiểu này**: đọc 01 trước.
- Muốn ráp **game war**: đọc 01 → 02 → 08.
- Muốn ráp **game thủ căn cứ + bài**: đọc 01 → 05 → 06 → 07 → 08 → 09.
- Muốn ráp **puzzle flow/sort**: đọc 01 → 03 → 08.
- Muốn làm **đồ họa pixel**: đọc 04.

## Trạng thái (2026-12-04)

- Đã xong: đồng bộ đủ 313 file `pixelfx`, dựng `AGENTS.md` + 2 skill (`game-balance-sim`, `pixel-art-assets`), chốt 5 quyết định xương sống ở `08-phieu-rap.md` (Thủ căn cứ + Hệ bài, Web HTML5/TS + Canvas, 2D `320×180` Khủng long 4 loài, gộp MVP tiền `xu`, Deck `20`/tay `7`/VIP chỉ Merge hoặc Nhiệm vụ), và lập kế hoạch tổng thể + 20 màn đầu tại `09-ke-hoach-game-day-du.md`.
- Chưa xong: duyệt bản kế hoạch `09`, sửa simulator vòng 2 đạt đủ 4 KPI (Milestone 1), code prototype chơi được (Milestone 2–5), và chốt các mục còn trống còn lại ở `08-phieu-rap.md`.
- File gốc đầy đủ vẫn nằm ở `../tham-khao/` và `../../../game-war-nhi-u-ng-i-ch-i/files/`. Bộ này chỉ tổng hợp ý chính, không thay thế file gốc.
