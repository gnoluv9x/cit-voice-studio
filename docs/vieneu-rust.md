# VieNeu Rust trong CIT Voice Studio 1.0.11

Trong **Cài đặt → Mô hình**, chọn **Tải về & Áp dụng**. Nên thử **Turbo Q8** trước trên máy dùng CPU. Chuyển sang Turbo INT8 bất cứ lúc nào để dùng lại bản đi kèm.

| Bản Windows x64 | Giọng có sẵn | Tần số | Trọng số, gồm thành phần nhân bản |
| --- | ---: | ---: | ---: |
| Turbo Q8 (GGUF) | 33 | 48 kHz | 247 MiB |
| Turbo Base (FP32) | 33 | 48 kHz | 388 MiB |
| Nano (ONNX) | 11 | 24 kHz | 400 MiB |

Lần đầu tải thêm khoảng 13 MiB cho [VieNeu-TTS-Rust v0.2.8](https://github.com/vuisme/VieNeu-TTS-Rust/releases/tag/v0.2.8). Các tệp đã có đúng SHA-256 có thể được dùng lại. Ứng dụng lưu gói trong `addons/vieneu-rust/v0.2.8` cạnh tệp chạy hoặc bên trong `%LOCALAPPDATA%\CitVoiceStudio` nếu thư mục cài đặt không ghi được. Sau khi tải, ứng dụng tổng hợp giọng cục bộ.

## Tuỳ chỉnh

Sau khi chọn mô hình Rust, mở **Đọc văn bản**. Các tuỳ chọn nằm ngay phía trên ô nhập văn bản và danh sách giọng. Phần **Cài đặt → Mô hình** vẫn dùng để tải, đổi và gỡ mô hình.

- Chọn thời gian giải phóng bộ nhớ sau khi ngừng đọc. Mặc định là 20 giây. Lần đọc tiếp theo có thể mất thêm thời gian nạp lại.
- Với Turbo, chọn ngữ điệu và thử cảm xúc. Cường độ áp dụng cho vui, buồn, giận và gấp gáp. Khi chọn thêm giọng tham chiếu, mức pha cao có thể làm thay đổi âm sắc.
- Bấm **Lưu tuỳ chọn** để áp dụng từ lần đọc sau. Hai bản Turbo dùng chung tuỳ chọn cảm xúc. Nano dùng nhóm giọng riêng.
- Muốn gỡ trọng số, chọn mô hình khác trước. Ứng dụng giữ giọng đã lưu, bộ chạy và các tệp cần cho bản Rust còn lại.

## Đo trên máy Intel Core i5-1135G7

Mỗi mô hình chạy trong tiến trình mới, dùng CPU, khởi động bằng một câu rồi đọc ba lần với seed 7, temperature 0,8. Giọng Hải Đăng cho Turbo và Minh Quân cho Nano. Bảng ghi trung vị. RTF là thời gian tạo chia cho thời lượng âm thanh, càng thấp càng nhanh.

> Hôm nay trời trong xanh, chúng ta sẽ cùng nhau khám phá những câu chuyện thú vị về cuộc sống và con người Việt Nam.

| Mô hình | Tạo (giây) | Âm thanh (giây) | RTF | RAM đỉnh Python (MiB) | RAM đỉnh Rust (MiB) |
| --- | ---: | ---: | ---: | ---: | ---: |
| Turbo INT8 | 4,18 | 5,76 | 0,726 | 992 | — |
| Turbo FP32 | 5,41 | 5,60 | 0,967 | 1.558 | — |
| Turbo d3 FP32 | 5,98 | 6,24 | 0,959 | 1.637 | — |
| Rust Turbo Q8 | 2,25 | 5,52 | 0,407 | 70 | 489 |
| Rust Turbo Base | 3,96 | 5,92 | 0,670 | 70 | 719 |
| Rust Nano | 2,91 | 6,08 | 0,479 | 73 | 369 |

RAM là mức đỉnh riêng của từng tiến trình theo Windows, có thể đạt ở các thời điểm khác nhau. Phép đo chỉ tính khâu tổng hợp khi mô hình đã nạp, không gồm giao diện và xuất tệp. Mẫu ngắn này chưa đánh giá độ tự nhiên, phát âm hay hiệu năng khi đọc sách dài.
