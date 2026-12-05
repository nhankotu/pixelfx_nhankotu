# 12 — Đánh Giá Bố Cục UI/UX & Lộ Trình Sửa Dần (`v1`)

Mục tiêu đánh giá: giữ triết lý **đọc luật trong 3 giây** (`tai-lieu-github/01`, `AGENTS.md`), dọn bớt chi tiết nhiễu mắt từng bước để màn chơi thoáng, nút bấm rõ trọng tâm và khung bài luôn sạch sẽ.

---

## 1. Những điểm hiện tại đã ổn (cần giữ vững)

- **Thẻ bài tràn viền (Full-Bleed):** Hình minh họa phủ `100%` thẻ với lớp phủ tối phía đáy, huy hiệu `⚡` / sao góc và 2 dòng tên + chỉ số đọc rõ cả ở `1280×800` lẫn cửa sổ hẹp `920×760` với tối đa `10` lá trên tay.
- **Sân khấu 2.5D 16:9 & Chồng rút / Chồng bỏ trực quan:** Căn cứ bên trái, địch từ phải sang, 2 cọc bài hai bên khay tay giúp hình dung ngay vòng tuần hoàn Deck mà không cần giải thích dài.
- **Phân biệt cấp bậc rõ ràng:** Viền màu (`Xám → Lam → Tím → Vàng`), hiệu ứng Gộp bài `2→1` phân tầng tăng dần độ hoành tráng theo bậc.

---

## 2. Các vấn đề bố cục đã phát hiện & Đợt 1 vừa sửa xong

| Khu vực | Vấn đề trước Đợt 1 | Đã sửa trong Đợt 1 |
|---|---|---|
| **Thiếu hướng dẫn** | Người chơi mới không biết Bệ cao (`W`), ngắt gồng T-Rex, Cứu nguy `<30%` hay cách dùng thẻ Tiêu hao | Bổ sung bảng **`📖 Hướng dẫn (H)`** 4 tab trực quan kèm ảnh sprite/thẻ bài thật |
| **Thanh HUD trên cùng** | Trùng lặp thông tin Súng (vừa có ở HUD trên, vừa hiện chip góc phải sân); ô `+0% Cường hóa` hiện trống khi chưa dùng thẻ | Ẩn `#weapon-pill` trùng lặp trên HUD; tự ẩn `+0% Cường hóa` cho tới khi kích hoạt; rút gọn tên Màn (`Màn 1 · ...`) & bọc gọn ở cửa sổ `≤ 1120px` |
| **Khay điều khiển dưới** | Bị chia 2 hàng chật: hàng nút + 1 dòng chữ hướng dẫn dài dằng dặc gây rối mắt | Gộp thành **1 hàng Tactical Bar**: Trái = điều khiển Tướng; Phải = `Lính`, `Bộ bài`, `Cửa hàng`, `Hướng dẫn` |
| **Thanh Chuẩn bị (`Prep`)** | Đặt sát góc trên trái nên che mất một phần mái chòi canh căn cứ | Căn giữa phía trên bầu trời sân khấu (`left: 50%; transform: translateX(-50%)`) |
| **Cửa hàng (`#shop-modal`)** | Ngăn kéo danh sách toàn bộ Deck mở mặc định khiến Shop cao quá khổ, phải cuộn dọc mới thấy nút `Vào đợt` | Thu gọn ngăn kéo bán bài theo mặc định (chỉ tự bung ra khi Deck đầy `25/25` cần chọn lá thay thế) |

---

## 3. Đề xuất cải tiến tiếp theo (làm từng bước nếu bạn ưng)

> **Lưu ý:** Chưa tự ý triển khai — chờ bạn chọn mục nào muốn làm trước trong **Đợt 2** & **Đợt 3**.

- **Đợt 2 (Làm sạch HUD & Sân đấu):**
  1. Đổi `⚡ NL 3/10` thành **thanh/viên ngọc Năng lượng trực quan** ngay cạnh khay bài để mắt không phải đảo lên xuống giữa góc trên màn hình và tay bài phía dưới.
  2. Gộp `#weapon-chip` + `#wave-preview-chip` góc trên phải thành **1 thẻ Trạng thái đợt gọn gàng** (có thanh tiến độ quái còn lại trong đợt, ví dụ `Còn 4/6 quái`).
  3. Chuyển các nút `A / D / W / Space` xuống dạng thu gọn hoặc ẩn tuỳ chọn trên PC để nhường thêm không gian cho thẻ bài (vẫn giữ nút bấm đầy đủ khi chơi màn hình cảm ứng/chuột).
- **Đợt 3 (Trải nghiệm xem bài & Chọn màn):**
  1. **Thẻ Phóng to khi rê chuột (`Hover Card Inspector`):** Khi di chuột lên một lá bài nhỏ ở khay `10/10`, hiện một thẻ xem trước sắc nét ngay phía trên để đọc đủ mô tả & chỉ số chi tiết mà không cần giữ tooltip hệ điều hành.
  2. **Bảng chọn 20 Màn theo 4 Chương (`Level Select Modal`):** Thay `<select>` dropdown mặc định của trình duyệt bằng lưới 4 Chương trực quan có đánh dấu màn đã qua và thẻ bài nhiệm vụ gắn từng màn.
