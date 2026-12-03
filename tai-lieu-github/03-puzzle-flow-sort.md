# 03 — Puzzle Flow / Sort: số liệu, thuật toán, 3 mẫu ráp

Nguồn: `workspace/goals/thi-t-k-h-a-game/files/tham-khao/flow-sort-dao-sau-2026-12-02.md` và `workspace/goals/thi-t-k-h-a-game/files/tham-khao/game-top-cuoi-2026-12-02.md`.
Ngày: 2026-12-02. Trạng thái: đã đào sâu, chưa chốt mẫu ráp nào (A / B / C).

## 1. Flow / Sort là gì, trong 1 câu

Đồ vật chạy trên 1 đường (băng chuyền, đường kiến, vòng lặp), người chơi chọn thứ tự đưa đồ vào, xếp đúng màu / đúng chỗ vào bộ đệm có giới hạn, đầy bộ đệm mà không dọn được thì thua.

**3 từ khóa:** thứ tự, bộ đệm, đường đi.

## 2. Vì sao nó đang hot — số liệu Q3 2026 (AppMagic, top 10 hybrid-casual puzzle theo IAP)

| Hạng | Game | IAP Q3 2026 |
|---|---|---|
| 1 | Pixel Flow! | 31,3 triệu USD |
| 2 | Block Out! | 20,7 triệu USD |
| 3 | Magic Sort! | 20,4 triệu USD |
| 7 | Colony Flow! | 13,7 triệu USD (mới) |
| 9 | Jelly Busters | 12,4 triệu USD (+792%) |
| 10 | Cube Land | 9,9 triệu USD (+1.225%) |

6 game flow / conveyor trong top 10 tạo **97,5 triệu USD IAP trong Q3 2026**.
Jelly Busters: 12,4 triệu USD trên chỉ 2,3 triệu tải, khoảng **5,40 USD IAP / cài**, ngang Pixel Flow! (~5,60 USD) và gấp 4 lần Colony Flow! (~1,40 USD). Cùng core, tiền / người chơi khác nhau rất xa — khác nhau ở progression và monetization, không phải ở core.

## 3. Giải phẫu 1 game flow/sort — 5 bộ phận

**Công thức:** Game = 1 Nguồn + 1 Đường đi + 1 Bộ đệm (số slot) + 1 Đích + 1 Cách kẹt. Đổi 1 bộ phận là có 1 game mới.

1. **Nguồn:** chồng hộp / ống / cuộn chờ mở (Colony Flow!: chồng hộp kiến 3 cột).
2. **Đường đi:** băng chuyền, đường kiến, sợi len, ống nước.
3. **Bộ đệm:** chỗ chứa tạm, có giới hạn. Colony Flow!: 5 slot. Đầy bộ đệm = thua.
4. **Đích:** tranh pixel, thùng cùng màu, cửa cùng màu. Đủ 3–4 cái cùng màu thì dọn.
5. **Trạng thái thua:** không phải hết máu, mà là kẹt — tất cả slot đều chứa màu không còn gì để dọn.

Luật quan trọng nhất của Colony Flow!: "Ants only eat tiles of their color that they can reach from open ground — buried tiles must be uncovered first." Màu bị chôn dưới lớp khác thì chưa tồn tại. Gỡ lớp ngoài trước, lớp trong mới lộ ra.

Độ khó tăng theo lịch cố định: hộp "?" ẩn màu từ level 8, hộp khóa (phải dọn hộp trên nó trước) từ level 12, lỗ tổ thứ 2 từ level 18. Booster: Extra Slot (level 3, 40 xu), Shuffle (level 4, 40 xu), Pick Up (level 6, 50 xu), Vacuum (level 9, 60 xu).

## 4. Thuật toán nằm ở đâu — phần thiên thuật toán

### 4.1 Solver trước, generator sau
- Viết solver trước: solver là luật game không có đồ họa.
- Quy trình chuẩn: sinh màn ngẫu nhiên từ seed → chạy solver → không có lời giải thì bỏ → có lời giải thì đo độ khó → chỉ giữ màn có độ khó vừa với vị trí cần lấp.
- BFS cho ra độ dài lời giải ngắn nhất, là tín hiệu độ khó đầu tiên. Giới hạn số trạng thái (ví dụ 200.000) để solver không chạy mãi.

### 4.2 Sinh ngược từ trạng thái đã giải xong
- Bắt đầu từ trạng thái đã giải xong rồi áp dụng nước đi ngược (ví dụ: bắt đầu từ ống đã xếp xong, rồi "đổ ngược" ngẫu nhiên). Màn sinh ra luôn giải được, chỉ cần đo độ khó — vì màn làm bằng 30 nước ngược có thể giải thật chỉ trong 4 nước.

### 4.3 Đo độ khó — không chỉ đếm số nước đi
"Lời giải dài chưa chắc đã khó. Màn 20 nước mà nước nào cũng hiển nhiên thì dễ hơn màn 8 nước có 1 mẹo giấu."
Đo cùng lúc: độ dài lời giải ngắn nhất (BFS); số nước đi sai là kẹt ngay (dead-end rate); số màu phải nhớ cùng lúc; số lần phải để trống 1 slot dự phòng (buffer pressure); số lớp chôn.
Đường cong độ khó: 3 màn dễ → 1 màn khó có chủ ý → 1 màn dễ lại (sawtooth). Đừng tăng đều.

### 4.4 3 lỗi thuật toán hay gặp
1. Màn không giải được (generator ngẫu nhiên thuần, không chạy solver).
2. Màn giải được nhưng quá dễ (sinh ngược 30 nước nhưng lời giải thật chỉ 4 nước).
3. Màn khó vì phải nhớ quá nhiều màu, không phải vì tính toán.

## 5. Chiến lược: không đấu top đầu, dựa vào top cuối

Nguyên tắc user chốt 2026-12-02: không lấy game top đầu quá, dựa vào mô hình game top cuối (hạng 11–50, 100–200, soft launch) rồi phát triển cơ chế, không cạnh tranh trực diện.

| Tầng | Định nghĩa | Ví dụ gốc tốt |
|---|---|---|
| A — Top đầu | Top 10 IAP Q3 2026 | Pixel Flow!, Block Out!, Magic Sort! — chỉ học core, không đấu |
| B — Top giữa / cuối | Hạng 11–50 | Loop Sort (~hạng 29), Marble Sort (~30), Car Sort (7,3 triệu USD Q3) — đã có người chơi, chưa bị chiếm hết |
| C — Soft launch / hạng 100–200 | Mới ra, test ở vài nước | Reef Busters (soft launch 04/2026, cá thay kiến nhưng luật không đổi nên chưa hot), Loop Master (~144–162), Hotpot Loop (~156–169) |

Gốc tốt nhất: **Loop Sort / Marble Sort** (core đơn giản, đã chứng minh có người chơi) hoặc **Reef Busters / Colony Flow! ở giai đoạn soft launch** (core bóc lớp, 5 slot).
Bài học từ Reef Busters: người chơi chê màn sau bị "setup to lose" — lỗi thuật toán, solver không kiểm tra màn có giải được không. Làm solver đúng thì đã hơn Reef Busters ở điểm này.

## 6. 3 mẫu ráp để chọn — chưa chốt, chỉ chọn 1 twist cho prototype đầu

| Mẫu | Ý tưởng | Cái hay nhìn thấy trong 3 giây | Độ khó làm |
|---|---|---|---|
| A. Bóc lớp ngoài trước | Tranh / tổ ở giữa, màu lớp ngoài che màu lớp trong; 5 slot, mở sai màu là kẹt | 1 đàn kiến mang hết khối màu đỏ ở viền, lộ ra màu xanh ở trong | Dễ nhất — solver chỉ cần tính "màu nào đang rảnh" |
| B. Băng chuyền vòng lặp | Đồ chạy quanh 1 vòng, chọn lúc nào đưa lên / lấy xuống; băng chuyền chỉ chứa được N nhóm | 4 khối cùng màu gặp nhau trên băng chuyền, hợp lại thành 1 mảnh | Khó hơn — có yếu tố thời gian / vị trí trên vòng |
| C. Sort + xoay vòng | Vòng xoay là băng chuyền: xoay vòng cho khe tới đúng màu thì màu đó mới chảy ra được | Xoay 1 vòng, khe thẳng hàng, cả đàn kiến / dòng khối chảy 1 mạch | Khó cân bằng nhất — thử sau mẫu A |

**Lưu ý về nguyên tắc tập trung lĩnh vực:** mỗi mẫu chỉ có 1 lĩnh vực chính (bóc lớp, vòng lặp, hoặc xoay vòng). Đừng gộp cả 3 mẫu vào 1 game.
