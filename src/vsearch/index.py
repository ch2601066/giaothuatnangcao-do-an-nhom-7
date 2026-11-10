"""Hai thuật toán tìm k láng giềng gần nhất theo cosine (vector đã chuẩn hóa).

BruteForce: so câu hỏi với mọi vector, O(n·d) mỗi truy vấn.
IVF: phân cụm k-means thành nlist cụm; mỗi truy vấn chỉ xét nprobe cụm gần nhất,
     O(nlist·d + n·d·nprobe/nlist) mỗi truy vấn khi các cụm đều nhau.
"""
import time
import numpy as np


def topk(scores, k):
    """Chỉ số k điểm lớn nhất, sắp giảm dần. argpartition O(n) + sắp k phần tử."""
    k = min(k, scores.shape[0])
    idx = np.argpartition(-scores, k - 1)[:k]
    return idx[np.argsort(-scores[idx])]


class BruteForce:
    name = "Vét cạn"

    def build(self, X):
        t = time.perf_counter()
        self.X = np.ascontiguousarray(X, dtype=np.float32)
        self.build_time = time.perf_counter() - t
        return self

    def search(self, q, k=5):
        s = self.X @ q                      # n tích vô hướng, mỗi cái d phép nhân
        self.last_ops = self.X.shape[0]     # số phép tính khoảng cách
        return topk(s, k)


def kmeans(X, nlist, iters=20, seed=2026, sample=None, history=None):
    """K-means cầu (cosine): khởi tạo k-means++ trên mẫu, rồi lặp Lloyd.

    Mỗi vòng Lloyd: gán điểm về tâm gần nhất O(n·nlist·d), cập nhật tâm O(n·d).
    """
    rng = np.random.default_rng(seed)
    n = X.shape[0]
    S = X if sample is None or sample >= n else X[rng.choice(n, sample, replace=False)]
    # k-means++ (Arthur & Vassilvitskii, 2007)
    C = np.empty((nlist, X.shape[1]), dtype=np.float32)
    C[0] = S[rng.integers(len(S))]
    d2 = 2 - 2 * (S @ C[0])
    for j in range(1, nlist):
        p = np.maximum(d2, 0); p = p / p.sum() if p.sum() > 0 else None
        C[j] = S[rng.choice(len(S), p=p)]
        d2 = np.minimum(d2, 2 - 2 * (S @ C[j]))
    for it in range(iters):
        a = np.argmax(X @ C.T, axis=1)
        if history is not None:
            history.append((C.copy(), a.copy()))
        newC = np.zeros_like(C)
        np.add.at(newC, a, X)
        cnt = np.bincount(a, minlength=nlist)
        empty = cnt == 0
        if empty.any():                      # cụm rỗng: lấy điểm ngẫu nhiên làm tâm mới
            newC[empty] = X[rng.choice(n, empty.sum(), replace=False)]
        newC /= np.maximum(np.linalg.norm(newC, axis=1, keepdims=True), 1e-12)
        shift = float(np.max(1 - np.sum(newC * C, axis=1)))
        C = newC.astype(np.float32)
        if shift < 1e-6:
            break
    a = np.argmax(X @ C.T, axis=1)
    return C, a


class IVF:
    name = "IVF"

    def __init__(self, nlist=None, nprobe=4, iters=20, seed=2026):
        self.nlist, self.nprobe, self.iters, self.seed = nlist, nprobe, iters, seed

    def build(self, X):
        t = time.perf_counter()
        X = np.ascontiguousarray(X, dtype=np.float32)
        n = X.shape[0]
        self.nlist = self.nlist or max(1, int(round(np.sqrt(n))))
        C, a = kmeans(X, self.nlist, self.iters, self.seed, sample=min(n, 50 * self.nlist))
        order = np.argsort(a, kind="stable")              # danh sách ngược: gom id theo cụm
        self.ids = order.astype(np.int64)
        self.Xs = X[order]                                 # vector sắp theo cụm, liên tục trong bộ nhớ
        self.offsets = np.concatenate([[0], np.cumsum(np.bincount(a, minlength=self.nlist))])
        self.C = C
        self.build_time = time.perf_counter() - t
        return self

    def search(self, q, k=5, nprobe=None):
        nprobe = min(nprobe or self.nprobe, self.nlist)
        cs = topk(self.C @ q, nprobe)                      # nlist phép tính với tâm cụm
        sl = [(self.offsets[c], self.offsets[c + 1]) for c in cs]
        s = np.concatenate([self.Xs[a:b] @ q for a, b in sl])   # chỉ tính trong nprobe cụm
        ids = np.concatenate([self.ids[a:b] for a, b in sl])
        self.last_ops = self.nlist + s.shape[0]
        return ids[topk(s, k)]

    def cluster_sizes(self):
        return np.diff(self.offsets)
