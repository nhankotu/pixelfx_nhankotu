# 05 — Thủ căn cứ khủng long, màn hình ngang: game gốc + prototype pixel

Nguồn: `workspace/goals/thi-t-k-h-a-game/files/tham-khao/youtube-game-3XLFYMS3yUo-2026-12-04.md` và `workspace/goals/thi-t-k-h-a-game/files/tham-khao/prototype-dino-defence-pixel-2026-12-04.md`.
Ngày: 2026-12-04. Quyết định user chốt: **giữ màn hình ngang, chiến đấu phải phong phú hơn.**

## 1. Game trong video YouTube là game nào?

- Video: https://www.youtube.com/watch?v=3XLFYMS3yUo — tiêu đề "Game khủng long sống lại - tiêu diệt khủng long".
- Tên tiếng Anh khớp nhất: **Army Defence Dino Shoot** (còn ghi Army Defence: Dino Shoot), nhà phát triển YAD.com (theo Kizi).
- Mức chắc chắn: cao, nhưng không 100% — video chỉ ghi tên tiếng Việt, không ghi tên tiếng Anh hay nhà phát triển.
- Ngày phát hành: Kizi ghi 3/10/2024; một trang thư mục khác ghi 16/8/2025 — hai nguồn mâu thuẫn, chưa xác minh được.
- Thể loại: defense shooter / thủ căn cứ theo đợt, HTML5 browser, miễn phí.
- **Bản gốc là 3D low-poly, không phải pixel.** Cơ chế chuyển rất tốt sang pixel 2D / 2.5D.

## 2. Cơ chế chính của game gốc — 3 điểm

1. **Thủ 1 căn cứ cố định (Mobile Command Vehicle) trước sóng khủng long** — đợt sau đông hơn, to hơn, nhanh hơn, trâu hơn (raptor, T-Rex, Spinosaurus…). Một nguồn ghi mở khóa đủ 18 loài thì thắng và sang map mới.
2. **Hạ địch rơi đồ hộp / lon thiếc làm tiền** — dùng để thuê lính (tự bắn) và kỹ sư (xây / sửa tường), và nâng cấp nhân vật chính trên 3 trục tách biệt: **Firepower** (sát thương) / **Fire Rate** (tốc độ bắn) / **Gun** (đổi súng).
3. **2 quyết định nối nhau:** trong lúc đánh (bắn con nào trước — ưu tiên con gần căn cứ nhất) và giữa các đợt (tiền bỏ vào lính / tường / nâng cấp). Bắn giỏi giữ được căn cứ lúc này, nâng cấp đúng mới sống được đợt sau.

## 3. Prototype pixel màn hình ngang — khung đề xuất (chưa chốt)

- **Góc nhìn:** màn hình ngang 16:9, nhìn từ bên hông (side view). Căn cứ bên trái, địch tràn từ phải sang trái. Không làm top-down nữa.
- **Engine đề xuất:** Pyxel (Python) — làm prototype nhanh nhất để test cơ chế. Muốn lên 2.5D sau thì chuyển sang Godot, dùng lại số liệu dưới đây.
- **Độ phân giải:** 320 x 180, tile 16x16. Map 20 x 11 tile. Căn cứ chiếm 3 cột trái (x 0–48), mặt đất ở hàng cuối, 1 bệ cao ở giữa căn cứ.
- **Người chơi:** di chuyển trái–phải dọc tuyến căn cứ (x 16–80), nhảy lên bệ cao để bắn xa hơn. Bắn tầm xa (ngắm ngang, ngắm lên để bắn địch bay), chém cận chiến khi địch tới gần.
- **Máu căn cứ:** 100. Địch chạm căn cứ: trừ máu theo sát thương loài đó, rồi địch biến mất. Hết đợt: hồi 10 máu, tối đa 100.

## 4. Chiến đấu phong phú — 4 lớp, làm lớp A + C trước

| Lớp | Nội dung | Làm khi nào |
|---|---|---|
| A. Cận chiến + combo | Chém 3 nhát: nhát 1–2 sát thương 6, nhát 3 sát thương 12 + khựng địch 0,14 giây (pixelfx `moves/sword-combo`). Sau 3 combo đầy, được 1 đòn quét rộng (sát thương 15, đẩy địch lùi 16 px). Chém trúng hồi 1 năng lượng kỹ năng. Địch to luôn có wind-up 0,5 giây trước khi cắn để người chơi kịp né | Làm trước |
| B. Nhiều súng + kỹ năng | Shotgun (tỏa 3 viên, tầm ngắn), súng tỉa (đạn xuyên 2 con, tầm xa). Kỹ năng: Frost Nova (`ice/frost-nova`, đóng băng 2 giây trong bán kính 48 px, hồi chiêu 12 giây), Fireball (`moves/fireball-throw`, nổ diện rộng 20 sát thương, hồi chiêu 8 giây), Lightning Call (`moves/lightning-call`, sét đánh con trâu nhất, 30 sát thương, hồi chiêu 15 giây) | Làm sau lớp A |
| C. Địch nhiều vai — chỉ 4 loài cho prototype | Xem bảng dưới | Làm trước |
| D. Địa hình + bẫy | Bệ cao (bắn xa hơn 20%), hào (địch mặt đất chậm 50%), bẫy gai (12 lon, 8 sát thương / lần dẫm, dùng 3 lần), tường 2 lớp (mỗi lớp 20 máu) | Làm sau lớp C |

### Địch 4 loài (prototype)

| Loài | Máu | Tốc độ | Cách đi | Cách đánh khác |
|---|---|---|---|---|
| Raptor | 10 | nhanh (60 px/giây) | Chạy mặt đất, theo bầy | Cần tốc độ bắn / shotgun |
| T-Rex | 60 | chậm (20 px/giây) | Đi mặt đất, cắn tường / căn cứ, wind-up 0,5 giây | Cần sát thương lớn, né rồi chém |
| Pterodactyl (bay) | 15 | vừa (40 px/giây) | Bay trên cao, lượn qua tường | Phải ngắm lên / dùng súng tỉa, tường không chặn |
| Ankylosaurus (giáp) | 40 | rất chậm (12 px/giây) | Đi mặt đất, giáp giảm 50% sát thương đạn thường | Phải dùng lựu đạn / fireball / chém nhát cuối mới vỡ giáp |

### Công thức sóng (số nháp v1, để chỉnh khi test)

- Số địch đợt `n` = `4 + 2 x n` — đợt 1: 6 con, đợt 5: 14 con, đợt 10: 24 con.
- Máu địch đợt `n` = máu gốc x `(1 + 0,15 x (n - 1))`.
- Tỉ lệ loài: đợt 1–2 chỉ Raptor, đợt 3 thêm T-Rex, đợt 5 thêm Pterodactyl, đợt 7 thêm Ankylosaurus.

## 5. Tiền và nâng cấp (bản prototype — khác với hệ bài ở file 06)

- Hạ 1 địch = 2 lon, tự cộng vào ví (không nhặt tay).
- Lính (Soldier): 10 lon. Đứng trên bệ cao, tự bắn địch trong tầm 80 px, sát thương 4, tốc độ 1 phát/giây.
- Kỹ sư (Engineer): 8 lon. Xây / sửa 1 đoạn tường 20 máu, tốn 5 lon mỗi đoạn.
- Tối đa 3 lính + 2 kỹ sư trong prototype.
- Nâng cấp 3 trục, chi phí tăng dần: Firepower (+2 sát thương, giá 8 x cấp), Fire Rate (+0,5 phát/giây, giá 8 x cấp), Gun (shotgun 20 lon, súng tỉa 40 lon).

Lưu ý: số tiền / giá ở file này là của **prototype dino** (lon). Hệ bài ở file 06 dùng **xu** với bảng giá riêng. Đừng trộn 2 bảng giá vào nhau — khi ráp game thật, chỉ giữ 1 loại tiền.

## 6. 4 câu hỏi prototype này phải trả lời

1. Vòng lặp có gây nghiện không: người chơi có muốn "thêm một đợt nữa" sau đợt 5 không?
2. Cận chiến có thật sự cần không: có đợt nào mà chỉ bắn từ xa là thua, phải chém mới sống không?
3. Lựa chọn lính vs tường vs bẫy có thật không: có đợt nào mà chỉ mua lính là thua, chỉ xây tường là thua không?
4. Chi phí nâng cấp có đúng không: người chơi có max hết mọi thứ quá sớm (trước đợt 6) không?

## 7. Không làm trong prototype này

- Không làm 18 loài, không làm skin, không làm idle / tiền offline.
- Không làm đồ họa 3D, không làm map lớn hay di chuyển tự do.
- Không làm 2.5D isometric — chỉ chuyển sang khi bản màn hình ngang này đã chứng minh vòng lặp hay.

## 8. Hiệu ứng pixel lấy từ kho đã có

Dùng pixelfx: đạn `projectiles/bullet-tracer`, chém `melee/sword-slash`, combo `moves/sword-combo`, nổ khi hạ T-Rex `explosions/big-explosion`, chí mạng `impacts/critical-hit`, đóng băng `ice/frost-nova`, nhặt lon `pickups/coin-spin`. Xuất sheet rồi dùng trong Pyxel / Godot, không cần vẽ hiệu ứng tay.
