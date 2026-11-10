"""Demo: gõ câu hỏi, xem 5 bài báo gần nhất theo vét cạn và IVF, cùng thời gian tìm.

Chạy: python -m vsearch.demo            (chế độ hỏi liên tục)
      python -m vsearch.demo "giá vàng tăng mạnh"
"""
import pickle
import sys
import time

import numpy as np

from .bench import DATA, prepare
from .index import IVF, BruteForce


def main():
    docs, queries, corpus, X, Q = prepare()
    with open(DATA / "embedder_lsa_256.pkl", "rb") as f:
        emb = pickle.load(f)
    bf = BruteForce().build(X)
    ivf = IVF(nprobe=8).build(X)
    print(f"Kho: {X.shape[0]:,} bài báo, vector {X.shape[1]} chiều. IVF: {ivf.nlist} cụm, xây trong {ivf.build_time:.1f}s.\n")
    asks = sys.argv[1:] or iter(lambda: input("Câu hỏi (Enter để thoát): ").strip(), "")
    for ask in asks:
        q = emb.transform([ask])[0]
        for algo, fn in [("Vét cạn", lambda: bf.search(q, 5)), ("IVF nprobe=8", lambda: ivf.search(q, 5))]:
            t = time.perf_counter(); r = fn(); ms = 1e3 * (time.perf_counter() - t)
            print(f"\n[{algo}] {ms:.2f} ms, {getattr(bf if algo == 'Vét cạn' else ivf, 'last_ops'):,} phép tính")
            for i in r:
                print(f"  {float(X[i] @ q):.3f}  [{corpus[i]['topic']}] {corpus[i]['title'][:100]}")
        print()


if __name__ == "__main__":
    main()
