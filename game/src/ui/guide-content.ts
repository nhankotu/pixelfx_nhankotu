export type GuideTab = "loop" | "cards" | "dinos" | "controls";

export function renderGuideTabHtml(tab: GuideTab): string {
  switch (tab) {
    case "loop":
      return `
        <div class="guide-hero-banner">
          <img class="guide-hero-sprite" src="./assets/sprites/hero.png" alt="Chiến binh bảo vệ căn cứ" />
          <div>
            <h3>Mục tiêu: Giữ vững Căn cứ trước từng đợt Khủng long &amp; Cày Mở Khóa 36 Lá Bài</h3>
            <p>Bạn chọn <strong>1 Tướng (4 lớp nhân vật Lv.1–20)</strong> và <strong>1 Deck chuyên biệt</strong> (4 hệ), vừa điều khiển Tướng dùng <strong>Kỹ năng <kbd>E</kbd></strong> / Bệ cao / Cận chiến, vừa đánh bài &amp; <strong>Gộp 2→1</strong> lên tới <strong>💎 Thức Tỉnh (5 bậc)</strong>.</p>
          </div>
        </div>
        <div class="guide-grid-2">
          <article class="guide-card">
            <h4>1. Sảnh Chiến Dịch, Tướng &amp; Tiền Tệ</h4>
            <p>Hoàn thành màn thưởng <strong>🪙 Vàng Chiến Dịch</strong>, <strong>⭐ Sao (1–3⭐)</strong> và <strong>EXP Tướng</strong>. Vàng dùng mua/nâng cấp Tướng và mở khóa thẻ tại Sảnh; trong trận vẫn dùng <strong>Xu</strong> và <strong>⚡ Năng lượng</strong> độc lập.</p>
          </article>
          <article class="guide-card">
            <h4>2. Chỉ Số Vĩnh Viễn vs Cường Hóa Tạm Thời</h4>
            <p><strong>Tướng lên cấp</strong> tăng vĩnh viễn HP, Xạ thuật, Cận chiến, Tốc bắn, Phép hoặc Chỉ huy Lính. Trong trận, thẻ thường/hiếm/VIP tạo <strong>Cường hóa Tạm thời</strong> trong đợt, còn thẻ <em>Tiêu hao</em> cộng chỉ số vĩnh viễn hết trận.</p>
          </article>
          <article class="guide-card">
            <h4>3. Mở Khóa Thẻ VIP 100% Miễn Phí</h4>
            <p>Mọi thẻ kể cả <strong>4 lá VIP Gốc</strong> (<em>Pháo Điện Từ, Rồng Lửa, Vệ Binh Cơ Giới, Tháp Sét</em>) đều mở được bằng cách cày <strong>Cấp Tướng</strong>, <strong>Tổng Sao ⭐</strong>, hoặc qua Màn — hoặc gộp 2→1 trực tiếp trong trận!</p>
          </article>
          <article class="guide-card warn-border">
            <h4>4. Cứu Nguy Khẩn Cấp (&lt; 30% HP)</h4>
            <p>Duy nhất <strong>1 lần mỗi trận</strong>, khi máu Căn cứ tụt dưới <strong>30%</strong>, căn cứ tự phát sóng chấn động hất lùi &amp; làm choáng quái sát tường kèm thưởng ngay <strong>+2 ⚡ NL</strong> để lật kèo.</p>
          </article>
        </div>
      `;

    case "cards":
      return `
        <div class="guide-tier-flow">
          <span class="tier-chip common">★ Thường (1×)</span>
          <span class="tier-arrow">→</span>
          <span class="tier-chip rare">★★ Hiếm (1.6×)</span>
          <span class="tier-arrow">→</span>
          <span class="tier-chip epic">★★★ Sử thi (2.5×)</span>
          <span class="tier-arrow">→</span>
          <span class="tier-chip vip">👑 VIP (3.5×)</span>
          <span class="tier-arrow">→ Gộp 2 VIP →</span>
          <span class="tier-chip awakened">💎 Thức Tỉnh (5.2×!)</span>
        </div>
        <div class="guide-grid-2">
          <article class="guide-card guide-media-card">
            <img class="guide-card-thumb" src="./assets/cards/w_railgun.png" alt="Thẻ VIP và Thức Tỉnh" />
            <div>
              <h4>💎 Gộp 5 Bậc Tối Đa (💎 Thức Tỉnh)</h4>
              <p>Gộp 2 lá giống hệt từ <strong>Thường → Hiếm → Sử thi → VIP → 💎 Thức Tỉnh</strong>. Thẻ <strong>💎 Thức Tỉnh</strong> mang sát thương và hệ số Cường hóa bùng nổ tối đa, cần 3 đợt hồi sau khi dùng.</p>
            </div>
          </article>
          <article class="guide-card guide-media-card">
            <img class="guide-card-thumb" src="./assets/cards/w_marksman.png" alt="Khắc chế Ngắm Chuẩn và Phá Giáp" />
            <div>
              <h4>🎯 Ngắm Chuẩn &amp; 🔩 Phá Giáp</h4>
              <p>Thẻ có nhãn <strong>🎯 Ngắm Chuẩn</strong> gây <strong>+45% sát thương</strong> lên quái nhanh/bay (Dilopho, Pterodactyl). Thẻ <strong>🔩 Phá Giáp</strong> gây <strong>+35%</strong> và đặt trạng thái <strong>🔓 Vỡ Giáp (4.5s)</strong> khiến đạn thường cũng bắn xuyên 100%!</p>
            </div>
          </article>
        </div>
        <div class="guide-domains-row">
          <div class="guide-domain-pill"><strong>🔫 Vũ khí (9 lá):</strong> Súng trường, Tiểu liên, Súng Kính 🎯, Shotgun, Pháo Điện Từ 👑</div>
          <div class="guide-domain-pill"><strong>🔥 Phép (9 lá):</strong> Cầu lửa, Mũi băng 🎯, Tia Truy Kích 🎯, Sét chuỗi 🔩, Rồng lửa 👑</div>
          <div class="guide-domain-pill"><strong>🛡️ Quân lính (9 lá):</strong> Lính bắn, Lính Tỉa 🎯, Kỹ sư, Lính khiên, Robot Giáp 🔩👑</div>
          <div class="guide-domain-pill"><strong>🏰 Phòng thủ (9 lá):</strong> Tường thép, Nỏ Tường 🎯🔩, Bẫy gai/mìn/bùn, Tháp Sét 👑</div>
        </div>
      `;

    case "dinos":
      return `
        <div class="guide-grid-2">
          <article class="guide-dino-card">
            <img class="guide-sprite" src="./assets/sprites/raptor.png" alt="Velociraptor" />
            <div>
              <h4>Velociraptor <span class="dino-tag fast">Chạy nhanh · Đi bầy</span></h4>
              <p>Lao nhanh áp sát tường. <strong>Khắc chế 🎯:</strong> Súng Kính, Tia Truy Kích, Lính Bắn Tỉa, Nỏ Tường (<strong>+45% ST Ngắm chuẩn</strong>) hoặc Bẫy bùn.</p>
            </div>
          </article>
          <article class="guide-dino-card">
            <img class="guide-sprite" src="./assets/sprites/spitter.png" alt="Dilopho Phun Độc" />
            <div>
              <h4>Dilopho (Spitter) <span class="dino-tag fast">⚡ Bắn xa · Né tránh</span></h4>
              <p>Dừng ở tầm trung (x=124) phun axit vào tuyến đầu. <strong>Khắc chế 🎯:</strong> Súng Kính, Mũi Băng, Tia Truy Kích, Lính Tỉa hoặc kỹ năng <strong>Kael / Lyra (E)</strong>.</p>
            </div>
          </article>
          <article class="guide-dino-card">
            <img class="guide-sprite" src="./assets/sprites/pachy.png" alt="Pachy Húc Giáp" />
            <div>
              <h4>Pachycephalosaurus <span class="dino-tag armor">🔩 Giáp sọ 58% · Lao nhanh</span></h4>
              <p>Giảm 58% sát thương đạn vật lý thường và húc vỡ tường. <strong>Khắc chế 🔩:</strong> Nỏ Tường, Kiếm nặng, Shotgun Lửa, Mìn, Sét, hoặc skill <strong>Grom (E)</strong> để kích <strong>🔓 Vỡ Giáp</strong>.</p>
            </div>
          </article>
          <article class="guide-dino-card">
            <img class="guide-sprite" src="./assets/sprites/anky.png" alt="Ankylosaurus" />
            <div>
              <h4>Ankylosaurus <span class="dino-tag armor">🔩 Giáp cứng -50% ST</span></h4>
              <p>Bọc giáp dày chống đạn thường. <strong>Khắc chế 🔩:</strong> Dùng đòn <strong>Phá Giáp</strong> mở giáp 4.5s rồi dồn hỏa lực liên thanh.</p>
            </div>
          </article>
          <article class="guide-dino-card">
            <img class="guide-sprite" src="./assets/sprites/ptero.png" alt="Pterodactyl" />
            <div>
              <h4>Pterodactyl <span class="dino-tag air">✈️ Bay vượt tường</span></h4>
              <p>Bay thẳng qua tường &amp; lính bộ để đánh Căn cứ. <strong>Khắc chế:</strong> Lên <strong>▲ Bệ cao (W)</strong> (+20% tầm, +35% ST bay), Súng tỉa, hoặc Nỏ Tường.</p>
            </div>
          </article>
          <article class="guide-dino-card">
            <img class="guide-sprite" src="./assets/sprites/trex.png" alt="T-Rex" />
            <div>
              <h4>T-Rex <span class="dino-tag heavy">👑 Máu trâu · Gồng 0.5s</span></h4>
              <p>Trước khi cắn sẽ gồng đỏ <strong>0.5s (SẮP CẮN!)</strong>. <strong>Khắc chế:</strong> Canh <strong>đòn chém thứ 3 (Space)</strong>, Phản chấn hoặc Sét để ngắt gồng!</p>
            </div>
          </article>
        </div>
      `;

    case "controls":
      return `
        <div class="guide-kbd-grid">
          <div class="guide-kbd-col">
            <h4>🦸 Điều khiển Tướng &amp; Kỹ năng</h4>
            <ul>
              <li><kbd>A</kbd> / <kbd>D</kbd> hoặc <kbd>◀</kbd> <kbd>▶</kbd> — Di chuyển trái / phải</li>
              <li><kbd>W</kbd> / <kbd>▲</kbd> — Lên / Xuống <strong>Bệ cao</strong> (+20% tầm &amp; +35% ST quái bay)</li>
              <li><kbd>Space</kbd> / <kbd>J</kbd> — Chém 3 đòn (đòn 3 <strong>xuyên giáp, choáng, +1 ⚡NL</strong>)</li>
              <li><kbd>E</kbd> — Kích hoạt <strong>Kỹ năng Chủ động Tướng</strong> (theo nhân vật đang chọn)</li>
              <li><kbd>Q</kbd> hoặc <strong>Chuột phải</strong> — Bật <strong>Ngắm chậm 25%</strong> để chọn &amp; gộp bài bình tĩnh</li>
            </ul>
          </div>
          <div class="guide-kbd-col">
            <h4>🃏 Thẻ bài &amp; Sảnh</h4>
            <ul>
              <li><kbd>1</kbd>–<kbd>9</kbd>, <kbd>0</kbd> hoặc Click — Đánh lá bài · <strong>⚡ Gộp 2→1</strong> trên tay</li>
              <li><kbd>R</kbd> / Click Chồng rút — Rút thêm 1 lá (tốn <strong>⚡1 NL</strong>)</li>
              <li><kbd>M</kbd> — Mở / Thu gọn <strong>Cửa hàng</strong> (trước, giữa &amp; trong đợt)</li>
              <li><kbd>B</kbd> — Xem toàn bộ <strong>Bộ bài</strong> &amp; Kho 36 lá · <strong>🏠 Sảnh</strong> — Đổi màn / Nâng Tướng</li>
              <li><kbd>H</kbd> / <kbd>?</kbd> — Mở Hướng dẫn · <kbd>Esc</kbd> — Đóng bảng đang mở</li>
            </ul>
          </div>
        </div>
      `;
  }
}
