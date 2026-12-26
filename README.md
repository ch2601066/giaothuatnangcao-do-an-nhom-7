# Tìm đoạn văn liên quan cho chatbot: vét cạn và IVF

Đồ án học phần *Phân tích và đánh giá thuật toán nâng cao* – Nhóm 7, lớp CTK34CHA, Trường Đại học Đà Lạt.
Học viên: Võ Thành Danh, Trần Khánh Thiện, Đoàn Lê Công Nguyên. GVHD: TS. Nguyễn Thị Lương.

Bước *retrieval* của chatbot RAG: cho câu hỏi, tìm k = 5 bài báo có vector gần nhất (cosine) trong kho n bài.
So sánh hai thuật toán tự cài đặt bằng NumPy:

| | Vét cạn | IVF (k-means, nlist = √n) |
|---|---|---|
| Xây chỉ mục | không | O(t·n·nlist·d) |
| Mỗi truy vấn | O(n·d) | O(nlist·d + n·d·nprobe/nlist) |
| Độ chính xác | 100% | recall@5 < 1, tăng theo nprobe |

## Chạy lại toàn bộ bằng một lệnh

```bash
make all      # tạo .venv, tải kho VNTC (~77 MB), embedding, thực nghiệm, biểu đồ, trang HTML
```

Yêu cầu: Python ≥ 3.10, `make`, có mạng để tải dữ liệu lần đầu. Toàn bộ mất khoảng 10–15 phút trên laptop.

Các lệnh khác:

```bash
make demo     # gõ câu hỏi, so sánh 5 kết quả và thời gian của vét cạn và IVF
make test     # kiểm thử đơn vị
make gifs     # (tùy chọn) xuất GIF minh họa, cần Node.js và Playwright
```

## Cấu trúc

```
src/vsearch/data.py      tải và đọc kho VNTC, bỏ bài trùng
src/vsearch/embed.py     embedding: TF-IDF + SVD (mặc định) hoặc sentence-transformers (tùy chọn)
src/vsearch/index.py     BruteForce, k-means, IVF
src/vsearch/bench.py     thực nghiệm + kiểm định Wilcoxon → results/results.json, results.csv
src/vsearch/friedman.py  kiểm định Friedman cho ≥ 3 cấu hình + hậu kiểm → results/friedman.json, fig_friedman.png
src/vsearch/figures.py   biểu đồ → results/fig_*.png
src/vsearch/examples.py  câu hỏi ví dụ → results/examples.json
src/vsearch/demo.py      demo dòng lệnh
viz/                     trang trực quan hóa (HTML) và mã xuất GIF
docs/                    báo cáo (Word, PDF) và slide bảo vệ
tests/                   kiểm thử
```

## Dữ liệu

VNTC – A Large-scale Vietnamese News Text Classification Corpus (C. D. V. Hoang và cộng sự, RIVF 2007), giấy phép MIT,
https://github.com/duyvuleo/VNTC. Dùng tập Test_Full (10 chủ đề); sau khi bỏ bài trùng còn 48.958 bài:
200 bài làm câu hỏi (dùng tiêu đề), 48.758 bài làm kho.

## Ghi chú về embedding

Mặc định dùng TF-IDF trên âm tiết và cặp âm tiết, rút gọn SVD còn 256 chiều (LSA), để chạy offline và tái tạo đúng số liệu.
Có thể đổi sang mô hình sentence-transformers đa ngôn ngữ trong `embed.py` (`make("sbert")`, cần `pip install sentence-transformers`).
Hai thuật toán tìm kiếm không phụ thuộc cách tạo vector.

## Đo thời gian

Mọi phép đo chạy trên 1 luồng CPU (`OMP_NUM_THREADS=1`); mỗi truy vấn đo 5 lần, lấy thời gian nhỏ nhất.
Cấu hình máy được ghi tự động vào `results/results.json`.
