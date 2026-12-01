# Cá lớn nuốt cá bé · TikTok LIVE

Game tương tác cho TikTok LIVE: người xem thả tim, bình luận, tặng quà để nuôi cá, chia hai phe và đánh boss. Không tặng quà vẫn chơi được.

## Cài và chạy (Windows)

1. Cài [Node.js](https://nodejs.org) 22 trở lên.
2. Tải mã nguồn: **Code → Download ZIP** rồi giải nén.
3. Mở cửa sổ lệnh trong thư mục game, chạy `npm install` (chỉ lần đầu).
4. Chạy `START-GAME.cmd`. Bảng điều khiển mở tại http://localhost:3210

## Lên live

1. Trong OBS hoặc TikTok LIVE Studio, thêm **Browser Source**: `http://localhost:3210/overlay`, cỡ **1080 × 1920**.
2. Trong OBS, bật **Control audio via OBS** để live có tiếng game.
3. Nhập username đang LIVE ở bảng điều khiển rồi bấm **Kết nối**. Không cần mật khẩu TikTok.

Muốn chơi thử không cần live: bấm **▶ Cho game tự chơi**.

## Người xem chơi thế nào

| Tương tác | Được gì |
|---|---|
| Thả tim | Cá lớn lên. Mỗi 20 tim tăng tốc, 60 tim hút mồi, 150 tim tung **Sóng Thần** |
| Gõ `1` / `2` | Chọn Phe Cá Mập / Cá Voi |
| Gõ `danh` / `luot` | Đánh boss / lướt né |
| Gõ `khien` | Bật khiên |
| Gõ `doi` / `vet` | Đổi nón / vệt bơi đã mở |
| Gõ chữ hiện trên màn | **Gõ chữ nhanh**: 5 bạn nhanh nhất được thưởng, gõ đúng sau đó vẫn có EXP |
| Chia sẻ / Follow | Điểm ×2 / lớn nhanh |

| Quà mặc định | Tác dụng |
|---|---|
| Rose · TikTok · GG (1 xu) | Khổng lồ · Giật điện · Cắn lén (thả tim để né) |
| Finger Heart (5 xu) · Rosa (10 xu) | Gọi hộ vệ · Megalodon |
| Quà chưa gán từ 99 · 500 · 1.000 xu | Long Ngư · Poseidon · Thần Biển |

Đổi quà, mốc tim và hiệu ứng ở **Cài đặt tương tác**.

## Trong game

- Mỗi ván mặc định 10 phút: kiếm ăn → sóng gió → boss (ván dài có 2 boss) → quyết chiến. Đổi thời gian ở **Cài đặt game**.
- 5 boss, 15 bậc cá, sự kiện Săn Vua và Thủy triều đỏ, trang trí Noel theo mùa.
- Nón và vệt bơi mở theo thành tích, chỉ để làm đẹp.
- MC giọng nam đọc diễn biến trận đấu; phòng vắng thì nhắc người xem cách chơi (tắt được trong Cài đặt game). Giọng tạo bằng [VieNeu-TTS](https://github.com/pnnbao97/VieNeu-TTS); sửa lời ở `scripts/voice-lines.json` rồi chạy `python scripts/make_voice.py`.

## Lưu ý

- Kết nối LIVE dùng [TikTok-Live-Connector](https://github.com/zerodytrash/TikTok-Live-Connector), thư viện không chính thức. Nếu dịch vụ ký yêu cầu API key, đặt biến môi trường `TIKTOK_SIGN_API_KEY`. Nút **Lấy quà từ phòng LIVE** có thể cần gói trả phí của dịch vụ ký; không có nó game vẫn chơi bình thường.
- Dữ liệu người chơi lưu trong thư mục `data/` trên máy bạn.
- Kiểm tra code: `npm test`

## Bản quyền

Dự án **không kèm giấy phép sử dụng lại**. Một phần hình ảnh, âm thanh thuộc bên khác và **không có giấy phép thương mại**; đọc kỹ trước khi live kiếm tiền, đăng lại hoặc bán.

| Nguồn | Tình trạng |
|---|---|
| Feeding Frenzy (PopCap): cá, nền, hiệu ứng, thủy lôi | Không có giấy phép thương mại |
| Feeding-Frenzy-master: âm thanh, rương, huy hiệu, số đếm | Chưa xác minh quyền |
| Fish Pack của Andrew Tidey: xu, kim cương, sứa nhỏ | CC0 |
| Clipart clker (rùa), tiếng pháo hoa | Cần tự kiểm tra tại nguồn |
