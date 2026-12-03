# 01 — Nguyên tắc game thiên thuật toán

Nguồn: `workspace/goals/game-war-nhi-u-ng-i-ch-i/files/goi-y-game-thien-thuat-toan-2026-12-02.md`
Ngày: 2026-12-02. Trạng thái: nguyên tắc đã chốt, hướng cụ thể chưa chốt.

## 1. Thiên thuật toán nghĩa là gì?

- **Luật là game:** 5–10 luật ngắn ghép lại tạo ra hàng nghìn tình huống.
- **Quyết định là chính, tay nhanh là phụ:** thắng vì tính đúng, không phải bấm nhanh.
- **Kết quả đọc được:** nhìn vào bàn là hiểu ai đang thắng, vì sao thắng, nước đi tiếp theo là gì.
- **Lặp lại vô hạn bằng thuật toán:** bản đồ / màn sinh ngẫu nhiên bằng seed, AI đối thủ, cân bằng bằng toán — không làm màn tay từng màn.

Ví dụ đã thành công: Diplomacy (1959, chỉ đàm phán + lệnh hỗ trợ), Into the Breach (2018, mọi nước đi của địch đều hiện trước), Slay the Spire (2019, deckbuilding + roguelike), Territorial.io (1 loại quân, 1 tài nguyên), Chess / Go.

## 2. Vì sao hợp với user

- Làm được 1 mình / nhóm nhỏ, không cần artist / animator / asset 3D.
- Rẻ để test: đổi 1 con số trong luật là có 1 bản mới; chạy 10.000 ván mô phỏng bằng code để kiểm tra cân bằng trước khi cho người thật chơi.
- Hợp nguyên tắc war của user: địa hình, tiếp tế, hợp tác, sĩ khí đều là thuật toán — tiếp tế là BFS/Dijkstra, lòng tin liên minh là 1 con số, sĩ khí là 1 công thức.
- Chơi được trên máy yếu (điện thoại dưới 200 USD), chơi theo lượt thì không cần mạng nhanh.

## 3. Rủi ro phải biết trước

| Rủi ro | Cách giảm |
|---|---|
| Khó quảng cáo trong 3 giây (không có nổ / nhân vật đẹp) | Cần 1 khoảnh khắc "à, hiểu rồi" nhìn thấy được: ví dụ xoay 1 vòng, cả đường tiếp tế sáng lên |
| Khó học lúc đầu | Tutorial bằng 1 ván thật, không bằng chữ dài |
| Dễ khô / chán nếu chỉ có toán | Cần 1 câu chuyện nhỏ, 1 tên gọi, 1 màu sắc để nhớ — nhưng không cần đồ họa đẹp |
| Cân bằng khó hơn làm art | 1 con số sai là cả game vỡ — test bằng mô phỏng, không chỉ bằng cảm giác |

## 4. Nguyên tắc tập trung lĩnh vực (user chốt 2026-12-04)

Áp dụng cho mọi thiết kế trong bộ này, không chỉ riêng bài:

- **Mỗi deck / mỗi nhóm màn / mỗi prototype chỉ có 1 lĩnh vực chính + tối đa 1 lĩnh vực phụ.**
- Ví dụ bài: theo vũ khí thì bài chuyên về vũ khí và chỉ số vũ khí; theo phép thì bài chuyên về phép. Không có lá "vừa bắn, vừa phép, vừa gọi lính, vừa buff".
- Ví dụ prototype: chỉ test 1 twist (xoay vòng HOẶC kiến + tiếp tế), không test 2 twist cùng lúc.
- Ví dụ war: chọn 1 cái làm core (tiếp tế, hỗ trợ, hay đàm phán), các linh kiện khác chỉ phụ cho core đó.
- **Lá / màn / linh kiện nào làm đủ thứ là lỗi thiết kế — tách ra hoặc bỏ.**

## 5. 4 hướng war — chưa chốt, để chọn 1

| Hướng | Core | Lấy từ | Ván |
|---|---|---|---|
| A. War theo lượt trên bản đồ lưới / đồ thị (khuyên thử trước) | Viết lệnh: di chuyển, hỗ trợ, tấn công, đình chiến; mở cùng lúc | Diplomacy + Territorial.io + HoI IV (tiếp tế) | 15–30 phút, 2–7 người |
| B. Auto-battler war | Xếp đội hình, thuật toán tự đánh | Auto Chess / TFT + Warcraft III | 3–5 phút |
| C. Deckbuilding war | Mỗi lượt rút 5 lá lệnh: di chuyển, tấn công, tiếp tế, liên minh, do thám | Slay the Spire + Diplomacy | Theo lượt |
| D. Mô phỏng war | Ra chính sách, AI tự đánh nhau | HoI IV + Civ VI | Dài, khó nhất — làm sau cùng |

## 6. 4 hướng puzzle — user sửa 2026-12-02: không chỉ war, còn puzzle

| Hướng | Core | Thuật toán là |
|---|---|---|
| P1. Logic thuần (Meowdoku / Sudoku / Nonogram) | Mỗi hàng/cột/vùng chỉ 1 đáp án đúng | Sinh bàn đảm bảo giải được duy nhất; độ khó = số bước suy luận |
| P2. Xoay / xếp hình (Rotate Rings / mê cung xoay vòng) | Xoay vòng cho khe thẳng hàng, tạo đường ra | Mỗi vòng là 1 trạng thái; solver kiểm tra đúng 1 cách giải ngắn nhất |
| P3. Flow / sort / conveyor (Colony Flow! / Pixel Flow!) | Thứ tự mở hộp, xếp đúng màu vào 5 slot | Thứ tự mở, quản lý slot; xem chi tiết file 03 |
| P4. Puzzle + sinh màn roguelike | Mỗi màn sinh ngẫu nhiên bằng seed, luôn giải được | Generator + solver, chạy 10.000 màn mô phỏng kiểm tra không có màn bí |

## 7. 5 linh kiện thuật toán nên có trước, dù chọn hướng nào

1. **Bản đồ là đồ thị, không phải ảnh:** mỗi vùng là 1 nút, mỗi đường nối là 1 cạnh. Địa hình là thuộc tính của nút/cạnh.
2. **Tiếp tế là thuật toán tìm đường:** quân càng xa thủ đô / kho thì càng yếu. Cắt 1 nút là cả nhánh đói.
3. **Hỗ trợ / hợp tác là 1 phép cộng có điều kiện:** 2 quân cùng đánh 1 vùng thì mạnh hơn 2 quân đánh riêng. Phản bội là trừ điểm tin cậy, đo được.
4. **Ngẫu nhiên có kiểm soát (seed):** bản đồ sinh ngẫu nhiên nhưng có seed, ván nào cũng chơi lại / chia sẻ được. Không dùng ngẫu nhiên thuần để quyết định thắng thua.
5. **AI đối thủ bằng luật đơn giản trước:** AI chỉ cần 3 luật — lấy vùng yếu nhất, giữ đường tiếp tế, hỗ trợ đồng minh khi cần. Đừng làm AI phức tạp ở prototype đầu.

## 8. Cách làm prototype trong 1 tuần, không cần đồ họa

- **Ngày 1–2:** chơi bằng giấy. Vẽ bản đồ 10–15 vùng, dùng đồng xu làm quân. Ghi lại luật nào gây tranh cãi, luật nào không ai dùng.
- **Ngày 3–4:** chuyển sang bảng tính / code đơn giản (Python / TypeScript). Bản đồ là ô màu, quân là số, không animation, chỉ có nút "đi lượt".
- **Ngày 5:** chạy mô phỏng 1.000 ván AI đấu AI, xem phe nào thắng nhiều hơn, luật nào không ai dùng.
- **Ngày 6–7:** cho 3–5 người chơi thật 1 ván, chỉ hỏi 3 câu: hiểu luật trong bao lâu, ván nào hay nhất, lúc nào thấy chán và muốn bỏ.

**Công nghệ gợi ý (chưa chốt):** web HTML5 / TypeScript (chơi ngay không cần tải), hoặc Godot (miễn phí, nhẹ, làm 2D ô vuông nhanh). Đừng bắt đầu bằng Unity 3D / Unreal — quá nặng cho game thiên thuật toán.
