# Tái tạo toàn bộ đồ án bằng một lệnh:  make all
PY ?= python3
VENV := .venv
BIN := $(VENV)/bin
export PYTHONPATH := src
# Đo thời gian trên 1 luồng CPU để so sánh công bằng
export OMP_NUM_THREADS := 1
export OPENBLAS_NUM_THREADS := 1
export MKL_NUM_THREADS := 1

.PHONY: all setup data bench friedman figures examples viz gifs demo test clean

all: setup data bench friedman figures examples viz   ## tải dữ liệu, chạy thực nghiệm, vẽ biểu đồ, dựng trang trực quan

$(BIN)/python:
	$(PY) -m venv $(VENV)
	$(BIN)/pip install -q --upgrade pip
	$(BIN)/pip install -q -r requirements.txt
	-$(BIN)/pip install -q unrar-cffi==0.2.2 || echo "Không cài được unrar-cffi, sẽ dùng bsdtar/unar để giải nén"

setup: $(BIN)/python

data: setup                          ## tải kho VNTC (~77 MB) và tạo embedding
	$(BIN)/python -c "from vsearch.bench import prepare; prepare()"

bench: data                          ## so sánh vét cạn và IVF, kiểm định Wilcoxon
	$(BIN)/python -m vsearch.bench

figures: bench
	$(BIN)/python -m vsearch.figures

examples: data
	$(BIN)/python -m vsearch.examples

viz:                                 ## ghép trang HTML trực quan hóa, nhúng kết quả
	sh viz/build.sh

gifs: viz                            ## (tùy chọn) xuất GIF, cần Node.js + Playwright
	cd viz && node gifs.js && ../$(BIN)/python make_gifs.py

demo: data                           ## hỏi đáp thử trên dòng lệnh
	$(BIN)/python -m vsearch.demo

test: setup
	$(BIN)/python -m unittest discover -s tests -v

clean:
	rm -rf results data/*.npz data/*.pkl

friedman: data                       ## kiểm định Friedman cho 4 cấu hình (vét cạn, IVF nprobe 4/8/16)
	$(BIN)/python -m vsearch.friedman
