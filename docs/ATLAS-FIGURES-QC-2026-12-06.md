# Ảnh đường kinh "Hạ Vân Atlas" — kiểm tra trước khi thay (2026-12-06)

Nguồn: thư mục Drive `1KcDn9bbgQJyDmudTY8kkPfMyc28lq_k-` (14 ảnh thành phẩm + tài liệu `ATLAS_2D_FINAL_FILENAME_MAP_v1`). Thay thế 14 hình "cả đường kinh" (`mfigures`) đang là ảnh chụp từ 《经络腧穴学》. Hình vùng/chi tiết huyệt (73 hình `figures`) KHÔNG nằm trong đợt này và vẫn là ảnh sách gốc.

## Cách kiểm
1. Tải 14 ảnh từ Drive, xem từng ảnh; đọc toàn bộ nhãn huyệt và đối chiếu từng tên với CSDL (14 kinh, 404 huyệt).
2. Phóng to các nhãn nghi ngờ (ký tự hiếm, nhãn bị che/cắt) và so với ảnh gốc đang chạy.
3. So từng ảnh mới với ảnh gốc (cùng khung ảnh): tỉ lệ điểm ảnh khác nhau, và độ trùng điểm ảnh của lớp nét xanh (đường kinh).
4. Kiểm tệp (định dạng, kích thước) và dựng thử trong khung xem hình ở 390 px.

## Kết quả

| Hình | Kinh | Huyệt CSDL | Nhãn trên ảnh khớp CSDL | Lỗi nhìn thấy | Trùng lớp nét xanh với ảnh sách | Quyết định |
|---|---|---|---|---|---|---|
| 3-2-1 | 手太阴肺经 | 11 | 11/11 | — | 92% | Thay |
| 4-2-1 | 手阳明大肠经 | 20 | 20/20 | — | 99% | Thay |
| 5-2-1 | 足阳明胃经 | 45 | 45/45 | Kiểu ảnh chụp thật, khác bộ minh hoạ | 93% | Thay |
| 6-2-1 | 足太阴脾经 | 21 | 21/21 | — | 97% | Thay |
| 7-2-1 | 手少阴心经 | 9 | 9/9 | 极泉 hiện 2 lần (hình phóng hõm nách, có chủ ý) | 69% | Thay |
| 8-2-1 | 手太阳小肠经 | 19 | 19/19 | **小海 mờ, 支正 bị cắt mất nét phải** | 98% | **GIỮ BẢN CŨ — cần sửa ảnh** |
| 9-2-1 | 足太阳膀胱经 | 67 | 67/67 (譩譆 viết giản thể 讠) | Vài vệt đỏ nhỏ cạnh nhãn 膈俞, 会阳… | 87% | Thay (lỗi nhỏ) |
| 10-2-1 | 足少阴肾经 | 27 | 27/27 | — | 96% | Thay |
| 11-2-1 | 手厥阴心包经 | 9 | 9/9 | **Mosaic ở ngực; tệp PNG đặt đuôi .jpeg; phóng gấp đôi so với ảnh sách (882×1783 vs 472×954)** | 31% | **GIỮ BẢN CŨ — cần sửa ảnh** |
| 12-2-1 | 手少阳三焦经 | 23 | 23/23 | — | 6% | Thay |
| 13-2-1 | 足少阳胆经 | 44 | 44/44 | Nhãn trên đỉnh đầu xoay chữ (đọc được) | 21% | Thay |
| 14-2-1 | 足厥阴肝经 | 14 | 14/14 | — | 1% | Thay |
| 15-1-3 | 督脉 | 29 | 29/29 | Đường kẻ cắt ngang nhãn 哑门 | 64% | Thay (lỗi nhỏ) |
| 15-2-3 | 任脉 | 24 | 24/24 | Kiểu ảnh chụp thật, khác bộ minh hoạ | 96% | Thay |

## Phát hiện CẦN CHỦ DỰ ÁN QUYẾT ĐỊNH (bản quyền)
- Ảnh mới có **cùng khung, cùng bố cục, cùng vị trí nhãn** với ảnh trong sách; chỉ phần cơ thể (người mẫu) được vẽ/tạo lại. Với 3-2-1, 4-2-1, 5-2-1, 6-2-1, 8-2-1, 9-2-1, 10-2-1, 15-2-3, **lớp nét xanh (đường kinh) trùng điểm ảnh 87–99% với ảnh sách**; nhãn chữ cũng có kiểu chấm ảnh giống hệt (ví dụ 譩譆 ở hình 9-2-1, 臑会 ở hình 12-2-1). Chỉ 12-2-1, 13-2-1, 14-2-1 có lớp nét/nhãn khác rõ rệt.
- Chưa thể coi là "tác phẩm độc lập của Hạ Vân" nếu lớp đường kinh + nhãn còn là của sách. Đây là nhận định kỹ thuật, không phải tư vấn pháp lý. Cách xử lý đề xuất: vẽ lại lớp đường kinh + nhãn bằng vector từ toạ độ riêng của Hạ Vân.
- Vị trí giải phẫu của từng điểm huyệt chưa được kiểm bằng máy; cần chuyên gia châm cứu rà trực quan.
- Ghi chú trạng thái trong tài liệu Drive: chỉ 3-2-1 là QC_PASS; các ảnh còn lại QC_PENDING hoặc QC_FAIL.

## Việc đã làm trong repo
- 12 ảnh đạt kiểm tra nội dung được đặt ở `backend/public/figures/atlas/hvdq-atlas-<số hình>.jpg` (JPEG chất lượng 85), cập nhật 12 mục `media` trong `backend/data/acupoint-figures.json` (src, `figure: "Hạ Vân Atlas"`, `atlas: true`). Kích thước (w×h) khớp tệp thật.
- Các tệp ảnh sách gốc KHÔNG bị xoá (chỉ không còn được tham chiếu cho 12 hình đã thay) — xoá khi chủ dự án xác nhận.
- Hình 8-2-1 (小肠) và 11-2-1 (心包) vẫn dùng ảnh sách cho tới khi có ảnh sửa.
- Mở lại nhanh: đặt `SOURCE_FIGURES_ENABLED=false` để tắt mọi hình nguồn; hoàn tác bằng revert PR.
