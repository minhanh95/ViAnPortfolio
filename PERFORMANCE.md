# VAN.LAB · Tối ưu hiệu năng

Yêu cầu của chủ dự án ngày 18/12/2026

> ok, triển khai giai đoạn 1 và 2 trước cho tôi, đảm bảo giữ nguyên giao diện và hiệu ứng hiện tại nhé lên kế hoạch check point cụ thể không làm chung 1 session để đỡ tốn token

Website tĩnh trên GitHub Pages. Giữ nguyên bố cục, nội dung, font, màu, tỷ lệ ảnh, chú thích, thao tác, hiệu ứng, thông số chuyển động, chế độ sáng/tối và EN/VI. Không đổi framework, hosting hay file ảnh gốc. Chỉ làm giai đoạn 1 và 2 tại máy, không tự commit, push hoặc deploy.

## Mỗi phiên một checkpoint

| Phiên | Phạm vi và tiêu chí nghiệm thu | Trạng thái |
|---|---|---|
| 1A | Ảnh. Sửa preload Feature, chọn AVIF → WebP → JPG đúng một lần cho ảnh chi tiết, giữ GIF và khung mobile. Kiểm tra ảnh dự phòng, kích thước và lượng tải. | Đạt cục bộ |
| 1B | Video và gallery. Chỉ gán nguồn MP4 khi cần, dùng ảnh đại diện khi chờ, tránh tải các bản sao ngoài màn hình. Downy ở màn hình mở đầu 390 px phải gọi 0 MP4. Kiểm tra phát, dừng, controls, vuốt nhanh hai chiều qua điểm nối, bộ đếm, đổi ngôn ngữ, cả video đầu tiên và poster. Giữ vòng lặp và ngưỡng phát. | Đạt cục bộ |
| 2A | Mobile. Đo tải và dịch chuyển bố cục khi cuộn Feature, chi tiết và Index ở 320, 390, 768 px, DPR 1/2/3. Giữ chỗ ảnh theo tỷ lệ thật, tối ưu chọn ảnh theo màn hình khi có lợi. Tránh tải dư trên cảm ứng. Kiểm tra xoay màn hình, bộ lọc và Back khôi phục vị trí. | Đạt cục bộ |
| 2B | Hiệu ứng và nghiệm thu. Đo vòng lặp lúc đứng yên và khi cuộn, giảm công việc dư của con trỏ, Lenis và gallery khi an toàn. Giữ easing, scale, parallax, reveal, hover, cuộn quán tính và reduced motion. Đối chiếu lại cả hai giai đoạn trên 4 trang, ghi kết quả, dừng chuỗi. | Đạt cục bộ · Kết thúc |

Trước mỗi phiên đọc bảng, kiểm tra git status, bảo toàn thay đổi của người dùng và các phiên trước. So sánh với phiên liền trước và bản gốc b3c0824. Chụp trước/sau khi cần. Đo riêng byte ảnh, yêu cầu MP4 và lỗi JS. Kiểm tra kích thước hiển thị sau tải, không dựa vào naturalWidth khi srcset khai báo mật độ. Không đổi hiệu ứng để lấy điểm. Ghi ngắn kết quả, hạn chế và cập nhật bảng.

Sau khi đạt, mở đúng một phiên mới bằng Codex create_thread trong cùng project ViAnPortfolio, môi trường local, tiêu đề “VAN.LAB · [mã] · [phạm vi]”. Chỉ truyền yêu cầu gốc, đường dẫn tài liệu này, mã kế tiếp và yêu cầu tiếp tục quy trình. Kiểm tra tránh mở trùng. Nếu người dùng dừng, có file node_modules/perf-qa/PAUSE, có lỗi chưa giải quyết hoặc đã xong 2B thì không mở thêm phiên. Không chạy song song. Phản hồi bằng tiếng Việt.

## Kiểm tra cục bộ

Script và ảnh QA tạm nằm trong node_modules/perf-qa/ được Git bỏ qua. Chạy từ thư mục gốc với Node và Chrome. Kiểm thử dùng Playwright có sẵn ở máy này, HTTP loopback có hỗ trợ Range, không tải font và nhúng bên ngoài. Không cần cài gói. Không ghi đè thư mục before.

- `node node_modules/perf-qa/check.cjs cp1b` chụp màn hình, đo ảnh tĩnh theo dung lượng file duy nhất được yêu cầu, đếm URL MP4, so với before. Đổi nhãn cho phiên sau. GIF, đồng hồ, ảnh nén và thời điểm tải có thể gây sai khác điểm ảnh.
- `node node_modules/perf-qa/projects.cjs` kiểm tra mở 32 trang chi tiết và 2 trường hợp dự phòng trên Color Key. Chặn MP4, cần kiểm riêng phát video.
- `node node_modules/perf-qa/home.cjs` cuộn 14 ảnh. So sánh 3 số cuối từng dòng (rộng, cao, vị trí). Hai số đầu là kích thước tự nhiên có điều chỉnh mật độ.
- Khi tự động chuyển slide, gửi pointerdown vào #projectGallery trước scrollIntoView để mô phỏng thao tác. Trang giữ khung mở đầu khi chưa tương tác.

## 1A · 18/12/2026

Sửa index.html, project.js và project.css. Bỏ tải trước bằng phần tử rời, giữ hiệu ứng hiện ảnh và khung ở breakpoint 720 px. Đủ AVIF và WebP cho 254 JPG chính. Chrome 390×844 sáng VI và 1440×900 tối EN. So sánh before với cp1, cùng kích thước và vị trí hiển thị sau khi tải 14 cover, cùng khung slide và chú thích ở Vinamilk Sure, Downy Luxe, Sóc Văn Hóa. 34/34 kiểm tra mở trang và dự phòng đạt. Vinamilk Sure tải ảnh ban đầu 3.634 → 534 KB ở cả hai cỡ, chưa tính code, font hay video. Ảnh nén có thể khác nhẹ về điểm ảnh. Downy vẫn gọi 9 MP4 trước 1B. Chưa đo trên thiết bị thật hay bản công khai.

## 1B · 18/12/2026

Sửa project.js và project.html. Chuẩn bị poster JPG cách tối đa một chiều rộng gallery, gán nguồn khi video vào khung với preload="none", giữ controls, muted, playsinline, loop và ngưỡng tự phát 50%. Nạp project.css như stylesheet thông thường để đo đúng ba dải slide. Bước này có thể làm khung đầu chờ CSS trên mạng chậm, tránh tải poster của cả ba dải khi chưa có bố cục.

Chrome cục bộ, Downy Luxe khi mở. Theo thứ tự b3c0824 → 1A → 1B, dung lượng ảnh tĩnh 390×844 là 946 → 609 → 167 KB và 1440×900 là 1.314 → 609 → 245 KB. Cả hai cỡ từ 9 → 9 → 0 URL MP4, không có yêu cầu MP4 ở 1B. Kích thước và vị trí trong cả 8 mẫu cp1b khớp cp1, 6 mẫu chi tiết khớp before. Ảnh chụp mở đầu 3 trang chi tiết khớp 1A ở cả hai cỡ. Đạt 34/34 kiểm tra mở trang và dự phòng, không ghi nhận lỗi JS.

Chạy thêm `node node_modules/perf-qa/video.cjs cp1b` và `node node_modules/perf-qa/threshold.cjs cp1b`. Đạt các ca chờ MP4, chậm CSS 900 ms, hiện 45% → 55% → 45% (dừng → phát → dừng), điều khiển gốc cả video ngang, phát lặp, vuốt cảm ứng giả lập hai chiều qua điểm nối, bộ đếm, EN/VI và video ở slide đầu (mô phỏng bỏ cover). Chưa kiểm tra trên thiết bị thật, Safari hay bản công khai.

## 2A · 18/12/2026

Feature giữ chỗ theo tỷ lệ gốc, nạp base.css và feature.css trước khi đo bố cục. Preload ảnh đầu khớp lựa chọn của picture. Feature và chi tiết dùng thêm 208 bản AVIF/WebP rộng 480 hoặc 864 px (12,07 MB trên đĩa) khi tiết kiệm ít nhất 20% mỗi file. Giữ nguyên ảnh gốc và GIF. Script tạo lại là `node scripts/build-mobile-images.cjs` với sharp, cập nhật mobileWidths trong projects-data.js. Nếu đổi cover đầu, đồng bộ imagesrcset trong index.html. CSS có thể làm chậm khung đầu trên mạng chậm, ảnh nén có thể khác nhẹ về điểm ảnh.

Chrome cảm ứng giả lập, VI sáng, ảnh trễ 120 ms. Kiểm tra 320×640, 390×844, 768×1024, mỗi cỡ DPR 1/2/3. Cả 27 ca khớp kích thước và vị trí sau tải với b3c0824 và 1B. CLS khi mở và cuộn bằng 0, không tràn ngang, không lỗi JS, không gọi MP4 trên ba trang đo. Feature 320/390 trước đó có CLS 0,17–0,43 ở 1B. Bảng tính KB ảnh duy nhất khi cuộn hết trang, làm tròn, trong từng ô 2A theo thứ tự DPR 1 / 2 / 3.

| Trang | b3c0824 | 1B | 2A ở 320 và 390 px | 2A ở 768 px |
|---|---:|---:|---:|---:|
| Feature, 14 ảnh | 1895 | 1895 | 431 / 894 / 1895 | 431 / 894 / 1895 |
| Vinamilk Sure, 21 ảnh | 15895 | 2768 | 1058 / 2064 / 2768 | 2064 / 2768 / 2768 |
| Index, 32 dòng | 0 | 0 | 0 / 0 / 0 | 0 / 0 / 0 |

DPR 3 vẫn dùng ảnh lớn để giữ độ nét. Ở 390 px DPR 1, Feature khi mở giảm 278 → 43 KB so với 1B trong phép đo có trễ. Downy khi mở vẫn 0 MP4 ở 390/1440 px. Các thẻ Feature ngoài màn hình nay có chiều cao đúng ngay lúc mở, nên so sau khi tải hết. Desktop 1440×900 khớp cả 14 ảnh với 1B.

Đạt 34/34 ca mở trang và dự phòng, thêm 3 ca 404 ảnh nhỏ. Xoay dọc/ngang ở ba cỡ DPR 2 giữ slide 01 và 07, Feature trở về đúng hàng. Nút Quay lại và lịch sử trình duyệt khôi phục vị trí cuộn, từ khóa, bộ lọc và trạng thái mở/đóng. Chưa thử thiết bị thật, Safari, font và nhúng ngoài hoặc trang công khai.

QA trong node_modules/perf-qa/ dùng `node node_modules/perf-qa/mobile.cjs cp2a` (đổi nhãn ở 2B), flow.cjs, history.cjs và missing.cjs cùng cách gọi. Dữ liệu mobile0, mobile1b, cp2a trong mobile.json của từng thư mục. projects.cjs đã phân biệt các dự án chỉ có WebP với dự án có AVIF.

## 2B · 18/12/2026

Trong portfolio.js, con trỏ giữ hệ số 0,22 và nghỉ khi sai số dưới 0,001 px. Lenis 1.1.14 chạy khi cuộn mượt, đặt lại mốc thời gian sau khi nghỉ, giữ easing và thời lượng cũ. Khi nâng Lenis cần kiểm tra lại wheel và scrollTo. Trong project.js, bộ đếm và hiệu ứng phóng dùng chung kích thước slide mỗi khung. Danh sách slide được tạo lại khi đổi ngôn ngữ. Giữ nguyên CSS, ngưỡng phát video và thông số quán tính.

Chrome headless 1440×900, EN tối và VI sáng với giảm chuyển động. Số callback requestAnimationFrame của trang trong 1 giây đứng yên tùy máy, không phải FPS.

| Phép đo ở chế độ thường | b3c0824 | 2A | 2B |
|---|---:|---:|---:|
| Feature đứng yên | 404 | 406 | 0 |
| Index đứng yên | 201 | 202 | 0 |
| Chi tiết và About đứng yên | 0 | 0 | 0 |
| Lượt đọc kích thước slide khi cuộn Vinamilk Sure, 77 sự kiện scroll | 10.233 | 10.233 | 5.382 |

Ở 2B, cả bốn trang cũng về 0 callback trong giây đo sau khi cuộn xong. Khớp cả 78 trạng thái quán tính và 416 mẫu qua 13 vị trí gallery so với 2A và bản gốc, gồm bộ đếm, scale và lớp trước. Kiểm tra hover, parallax, reveal, cuộn sau khi nghỉ, đảo chiều, bàn phím, về đầu trang và đổi EN/VI, sáng/tối. Index khi mở tải 0 KB ảnh, rê chuột lần lượt qua 5 dòng tải 665 KB ở cả ba bản.

Đủ 27/27 ca mobile khớp bố cục sau tải với 2A và bản gốc, dung lượng ảnh khi cuộn khớp bảng 2A, CLS 0, không tràn ngang, không yêu cầu MP4 và không lỗi JS. Tám mẫu mở trang ở 390/1440 px khớp hình học với 2A. Ảnh chụp Feature khác ở đồng hồ, ảnh nén và nội dung động có thể khác điểm ảnh.

Desktop khớp 14 cover sau cuộn với bản gốc và 2A. Đạt 34/34 ca mở chi tiết và dự phòng, thêm 3 ca ảnh nhỏ trả 404. Downy mở ở 390/1440 px tải 167/245 KB ảnh và 0 MP4. Đạt kiểm tra poster, điều khiển, phát lặp, ngưỡng 45% → 55% → 45%, vuốt qua điểm nối, xoay màn hình, bộ lọc và cả hai cách quay lại. Không ghi nhận lỗi JS.

Đối chiếu trong node_modules/perf-qa/ bằng `node node_modules/perf-qa/compare2b.cjs`. Mẫu chuyển động trong effects0, effects2a, effects2b và cp2b/steps.json. Chưa kiểm tra thiết bị thật, Safari, font và nhúng ngoài hay trang công khai. Dừng sau 2B, chưa commit, push hoặc deploy.
