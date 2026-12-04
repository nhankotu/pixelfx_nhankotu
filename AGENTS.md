# Quy tắc dự án `pixelfx_nhankotu`

Mọi thiết kế, cân bằng số liệu, code prototype và asset trong repo này phải tuân thủ các quy tắc đã chốt trong `tai-lieu-github/` (`01`–`08`).

## 1. Tách rạch ròi 3 project — không trộn lẫn

- **Thiết kế đồ họa game (thủ căn cứ + hệ bài / puzzle + pixel):** `goal_44e54aba8933` — tài liệu `tai-lieu-github/01`, `03`, `04`, `05`, `06`, `07`.
- **Game war nhiều người chơi:** `goal_e8420580c6db` — tài liệu `tai-lieu-github/01`, `02`.
- **Video kể chuyện (truyện tranh vườn kiến):** `goal_adde193c5c75` — nằm ngoài repo này.

Không trộn cơ chế, bảng số, hoặc tài nguyên của nhánh này vào nhánh khác khi chưa có xác nhận của user.

## 2. Triết lý cốt lõi: Thiên thuật toán

- **Luật và quyết định là trung tâm;** hình ảnh chỉ cần đọc được trong **3 giây** (không chạy theo đồ họa nặng hay animation phức tạp làm mờ luật chơi).
- Màn hình game thủ căn cứ là **màn hình ngang 16:9** (căn cứ bên trái, địch tràn từ phải sang).
- Không đấu trực diện với game top đầu; lấy mô hình hạng 11–50, 100–200 hoặc soft launch làm gốc và thêm đúng 1 twist rõ ràng.

## 3. Quy tắc cứng: Tập trung lĩnh vực

- **Mỗi deck / mỗi nhóm màn / mỗi prototype chỉ có 1 lĩnh vực chính + tối đa 1 lĩnh vực phụ.**
- **Mỗi lá bài chỉ làm 1 việc.** Lá nào vừa bắn, vừa phép, vừa gọi lính, vừa buff là lỗi thiết kế — phải tách ra hoặc bỏ.
- **4 deck chuyên tách biệt** (chọn 1 deck chính mỗi trận, không trộn chéo):
  - **Vũ khí:** súng / chém + chỉ số vũ khí (cấm phép, cấm gọi lính).
  - **Phép:** phép nguyên tố Lửa / Băng / Sét + buff phép (cấm vũ khí, cấm gọi lính).
  - **Quân lính:** triệu hồi + chỉ huy lính + sửa tường kỹ sư (cấm phép tấn công).
  - **Phòng thủ / Bẫy:** tường + bẫy + cộng máu căn cứ (cấm vũ khí, cấm phép tấn công).
- Combo hệ (+25% sát thương khi 2 lá cùng hệ trong 1 turn) chỉ tính trong cùng 1 lĩnh vực.
- Mỗi prototype chỉ test **1 twist** mỗi lần (ví dụ: bóc lớp HOẶC băng chuyền vòng lặp HOẶC xoay vòng — không gộp chung).

## 4. Kỷ luật số liệu, tiền tệ & mô phỏng

- **Không cân bằng bằng cảm tính.** Mọi con số chưa qua mô phỏng (tối thiểu 1.000 trận với simulator hoặc solver BFS) hay test người thật phải ghi rõ `v1 — cần test tiếp`.
- **Không trộn 2 loại tiền tệ:** prototype dino (`tai-lieu-github/05-dino-defence-ngang.md`) dùng **lon**; hệ bài (`tai-lieu-github/06-he-bai.md`) dùng **xu**. Khi ráp bản chính chỉ giữ 1 loại tiền theo lựa chọn của user.
- Mọi hàm ngẫu nhiên trong game/mô phỏng phải dùng **seed có kiểm soát** để tái lập được.

## 5. Không tự bịa quyết định thay user

- Giữ nguyên trạng thái **chưa chốt** cho mọi mục còn trống trong `tai-lieu-github/08-phieu-rap.md` (chọn game làm trước, engine Pyxel/Godot/Unity, 2D top-down hay 2.5D isometric, deck 20 hay 25 lá, tay tối đa 7 hay 5 lá, VIP mua ở shop hay chỉ merge, mẫu puzzle A/B/C, hướng war A/B/C/D).
- Khi cần dữ liệu để user chọn phương án, chạy đối chiếu A/B (ví dụ `--vip-shop` vs `--no-vip-shop`) rồi trình bày số liệu, không tự quyết thay.

## 6. Bản đồ Skills của dự án

- **`pixelfx`** (`skills/pixelfx/SKILL.md`): Tìm hiệu ứng sẵn có trong 244 VFX (`node tools/list.mjs`), đổi palette, xuất sprite sheet PNG + JSON cho Pyxel/Godot/Unity/Canvas, hoặc tạo VFX mới theo vòng draft → render → xem → sửa.
- **`game-balance-sim`** (`skills/game-balance-sim/SKILL.md`): Chạy và tinh chỉnh mô phỏng Monte Carlo (`skills/game-balance-sim/scripts/can-bang-bai-simulator.py`) khi thiết kế/sửa chỉ số thẻ bài, độ khó đợt địch, kinh tế hoặc đối chiếu KPI cân bằng.
- **`pixel-art-assets`** (`skills/pixel-art-assets/SKILL.md`): Thiết kế/sinh sprite nhân vật, 4 loài khủng long, quân lính, căn cứ, tileset `16×16` (`320×180`), khung thẻ bài hoặc asset 2.5D đồng bộ bảng màu `PAL` và `pivot` của `pixelfx`.
