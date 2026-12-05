export type GuideTab = "loop" | "cards" | "dinos" | "controls";

export function renderGuideTabHtml(tab: GuideTab): string {
  switch (tab) {
    case "loop":
      return `
        <div class="guide-hero-banner">
          <img class="guide-hero-sprite" src="./assets/sprites/hero.png" alt="Chiến binh bảo vệ căn cứ" />
          <div>
            <h3>Mục tiêu: Giữ vững Căn cứ (600 HP) trước từng đợt Khủng long</h3>
            <p>Bạn chọn <strong>1 Deck chuyên biệt</strong> (12–25 lá), vừa điều khiển Tướng bắn tỉa / chém cận chiến từ <strong>Bệ cao hoặc Mặt đất</strong>, vừa đánh bài &amp; <strong>Gộp 2→1</strong> để tạo lá bài đột phá.</p>
          </div>
        </div>
        <div class="guide-grid-2">
          <article class="guide-card">
            <h4>1. Chuẩn bị trước trận (Prep)</h4>
            <p>Đầu màn quái chưa xuất phát ngay. Hãy xem trước thành phần đợt quái góc trên phải, bấm <strong>⚡ Gộp</strong> ghép các cặp giống nhau trên tay hoặc mở <strong>🛒 Cửa hàng</strong> tiêu <strong>40 xu</strong> khởi đầu trước khi bấm <strong>⚔ VÀO TRẬN</strong>.</p>
          </article>
          <article class="guide-card">
            <h4>2. Năng lượng &amp; Rút bài mỗi đợt</h4>
            <p>Mỗi đợt mới hồi <strong>+3 ⚡ NL</strong> (tối đa 10) và tự động rút thêm <strong>+5 lá</strong> (tay giữ tối đa 10 lá). Click thẻ hoặc bấm phím <strong>1–9, 0</strong> để tung chiêu; bấm <strong>Chồng rút (R)</strong> tốn <strong>⚡1 NL</strong> để rút thêm ngay trong đợt.</p>
          </article>
          <article class="guide-card">
            <h4>3. Mua bài giữa trận &amp; Sau đợt</h4>
            <p>Hạ khủng long nhặt <strong>xu</strong>. Nếu vòng trước thiếu tiền, bấm <strong>🛒 Cửa hàng (M)</strong> ngay trong đợt để tạm dừng và mua nốt thẻ đang chào bán (<em>trong trận khóa nút Đổi mới</em>). Qua đợt được hồi <strong>+20 HP</strong> căn cứ &amp; mở Shop mới.</p>
          </article>
          <article class="guide-card warn-border">
            <h4>4. Cứu nguy khẩn cấp (&lt; 30% HP)</h4>
            <p>Duy nhất <strong>1 lần mỗi trận</strong>, khi máu Căn cứ tụt dưới <strong>30%</strong>, căn cứ tự phát sóng chấn động hất lùi &amp; làm choáng quái sát tường kèm thưởng ngay <strong>+2 ⚡ NL</strong> để phản công.</p>
          </article>
        </div>
      `;

    case "cards":
      return `
        <div class="guide-tier-flow">
          <span class="tier-chip common">★ Thường (1×)</span>
          <span class="tier-arrow">→ Gộp 2→1 →</span>
          <span class="tier-chip rare">★★ Hiếm (1.6×)</span>
          <span class="tier-arrow">→ Gộp 2→1 →</span>
          <span class="tier-chip epic">★★★ Sử thi (2.5×)</span>
          <span class="tier-arrow">→ Gộp 2→1 →</span>
          <span class="tier-chip vip">👑 VIP (4.2× · Chỉ từ Gộp!)</span>
        </div>
        <div class="guide-grid-2">
          <article class="guide-card guide-media-card">
            <img class="guide-card-thumb" src="./assets/cards/w_power_core.png" alt="Thẻ Cường hóa vĩnh viễn" />
            <div>
              <h4>🔥 Thẻ Cường hóa Vĩnh viễn (Tiêu hao)</h4>
              <p>Đánh ra cộng thẳng % sát thương / máu suốt cả trận rồi biến mất khỏi Deck. <strong>Mẹo:</strong> Gộp lên <strong>★★ / ★★★ / 👑</strong> trước khi dùng để hưởng hệ số cộng dồn <strong>1× → 2.5× → 6× → 14×</strong>!</p>
            </div>
          </article>
          <article class="guide-card guide-media-card">
            <img class="guide-card-thumb" src="./assets/cards/m_dragon_fire.png" alt="Combo Nguyên tố & Thẻ VIP" />
            <div>
              <h4>⚡ Combo Hệ +25% &amp; Nạp lại VIP</h4>
              <p>Đánh <strong>2 lá cùng nguyên tố</strong> trong 1 đợt kích hoạt <strong>COMBO HỆ +25%</strong> sát thương. Shop không bán thẻ VIP (0%); sau khi đánh lá <strong>👑 VIP</strong> sẽ cần chờ nạp lại 2–3 đợt.</p>
            </div>
          </article>
        </div>
        <div class="guide-domains-row">
          <div class="guide-domain-pill"><strong>🔫 Vũ khí:</strong> Đổi súng Hero (Tỉa, Shotgun, Kiếm nặng) &amp; bắn dồn</div>
          <div class="guide-domain-pill"><strong>🔥 Phép:</strong> Cầu lửa, Thương băng, Sét chuỗi &amp; Băng nổ</div>
          <div class="guide-domain-pill"><strong>🛡️ Quân lính:</strong> Triệu hồi Lính bắn, Kỹ sư, Lính khiên (tối đa 6)</div>
          <div class="guide-domain-pill"><strong>🏰 Phòng thủ:</strong> Dựng tường thép, bẫy gai/mìn/bùn &amp; gia cố căn cứ</div>
        </div>
      `;

    case "dinos":
      return `
        <div class="guide-grid-2">
          <article class="guide-dino-card">
            <img class="guide-sprite" src="./assets/sprites/raptor.png" alt="Velociraptor" />
            <div>
              <h4>Velociraptor <span class="dino-tag fast">Chạy nhanh · Đi bầy</span></h4>
              <p>Lao nhanh áp sát tường và cắn liên tục. <strong>Khắc chế:</strong> Tiểu liên, Shotgun, Bẫy gai hoặc Bẫy bùn làm chậm.</p>
            </div>
          </article>
          <article class="guide-dino-card">
            <img class="guide-sprite" src="./assets/sprites/trex.png" alt="T-Rex" />
            <div>
              <h4>T-Rex <span class="dino-tag heavy">Máu trâu · Gồng 0.5s</span></h4>
              <p>Trước khi cắn sẽ gồng đỏ <strong>0.5s (SẮP CẮN!)</strong>. <strong>Khắc chế:</strong> Canh <strong>đòn chém thứ 3 (Space)</strong> hoặc Sét / Đóng băng để ngắt gồng!</p>
            </div>
          </article>
          <article class="guide-dino-card">
            <img class="guide-sprite" src="./assets/sprites/ptero.png" alt="Pterodactyl" />
            <div>
              <h4>Pterodactyl <span class="dino-tag air">Bay vượt tường</span></h4>
              <p>Bay thẳng qua tường &amp; lính bộ để phun độc vào Căn cứ. <strong>Khắc chế:</strong> Nhảy lên <strong>▲ Bệ cao (W)</strong> (+20% tầm, +35% ST bay), Súng tỉa hoặc Sét.</p>
            </div>
          </article>
          <article class="guide-dino-card">
            <img class="guide-sprite" src="./assets/sprites/anky.png" alt="Ankylosaurus" />
            <div>
              <h4>Ankylosaurus <span class="dino-tag armor">Giáp cứng -50% ST</span></h4>
              <p>Giảm 50% sát thương đạn vật lý thường. <strong>Khắc chế:</strong> Đòn <strong>Xuyên giáp</strong> (Súng tỉa, Shotgun Lửa, Mìn nổ, Chém đòn 3) hoặc Phép.</p>
            </div>
          </article>
        </div>
      `;

    case "controls":
      return `
        <div class="guide-kbd-grid">
          <div class="guide-kbd-col">
            <h4>🎮 Điều khiển Tướng</h4>
            <ul>
              <li><kbd>A</kbd> / <kbd>D</kbd> hoặc <kbd>◀</kbd> <kbd>▶</kbd> — Di chuyển trái / phải</li>
              <li><kbd>W</kbd> / <kbd>▲</kbd> — Lên / Xuống <strong>Bệ cao</strong> (+20% tầm &amp; +35% ST quái bay)</li>
              <li><kbd>Space</kbd> / <kbd>J</kbd> — Chém 3 đòn (đòn 3 <strong>xuyên giáp, choáng, +1 ⚡NL</strong>; Tướng cũng tự hỗ trợ chém khi quái áp sát tường ở mặt đất)</li>
              <li><kbd>Q</kbd> hoặc <strong>Chuột phải</strong> — Bật <strong>Ngắm chậm 25%</strong> để chọn &amp; gộp bài bình tĩnh</li>
            </ul>
          </div>
          <div class="guide-kbd-col">
            <h4>🃏 Thẻ bài &amp; Giao diện</h4>
            <ul>
              <li><kbd>1</kbd>–<kbd>9</kbd>, <kbd>0</kbd> hoặc Click — Đánh lá bài tương ứng</li>
              <li><kbd>R</kbd> / Click Chồng rút — Rút thêm 1 lá (tốn <strong>⚡1 NL</strong>)</li>
              <li><kbd>M</kbd> — Mở / Thu gọn <strong>Cửa hàng</strong> (cả trước &amp; trong trận)</li>
              <li><kbd>B</kbd> — Xem toàn bộ <strong>Bộ bài</strong> &amp; 29 lá (4 hệ)</li>
              <li><kbd>H</kbd> / <kbd>?</kbd> — Mở Hướng dẫn · <kbd>Esc</kbd> — Đóng bảng đang mở</li>
            </ul>
          </div>
        </div>
        <div class="guide-tips-bar">
          <strong>💡 Mẹo giữ Deck khỏe:</strong> Giữ bộ bài gọn <strong>10–15 lá</strong> bằng cách ghép 2→1 và bán bớt lá Thường yếu trong Shop; dùng nút <strong>⚡ Gộp</strong> ngay khi thấy 2 lá trùng tên phát sáng viền vàng!
        </div>
      `;
  }
}
