"""Thực nghiệm: so sánh vét cạn và IVF theo kích thước n và tham số nprobe.

Chạy: python -m vsearch.bench  (đọc cấu hình trong main()).
Kết quả: results/*.json, results/*.csv.
"""
import json
import os
import pickle
import platform
import time
from pathlib import Path

import numpy as np
from scipy import stats

from .data import load_corpus
from .embed import make
from .index import IVF, BruteForce

ROOT = Path(os.environ.get("VS_ROOT", Path(__file__).resolve().parents[2]))
DATA, RES = ROOT / "data", ROOT / "results"


def sysinfo():
    info = {"platform": platform.platform(), "python": platform.python_version(), "numpy": np.__version__,
            "cpu": platform.processor() or platform.machine(), "cores": os.cpu_count(),
            "threads": os.environ.get("OMP_NUM_THREADS", "mặc định")}
    try:
        for line in open("/proc/cpuinfo"):
            if line.startswith("model name"):
                info["cpu"] = line.split(":", 1)[1].strip(); break
        for line in open("/proc/meminfo"):
            if line.startswith("MemTotal"):
                info["ram_gb"] = round(int(line.split()[1]) / 1e6, 1); break
    except OSError:
        pass
    return info


def timed(fn, reps=5):
    """Thời gian nhỏ nhất qua reps lần chạy (giảm nhiễu hệ điều hành)."""
    best, out = float("inf"), None
    for _ in range(reps):
        t = time.perf_counter(); out = fn(); best = min(best, time.perf_counter() - t)
    return best, out


def prepare(embed_kind="lsa", dim=256, n_queries=200):
    RES.mkdir(parents=True, exist_ok=True)
    docs = load_corpus(DATA)
    queries, corpus = docs[:n_queries], docs[n_queries:]
    cache = DATA / f"emb_{embed_kind}_{dim}.npz"
    if cache.exists():
        z = np.load(cache); X, Q = z["X"], z["Q"]
    else:
        t = time.perf_counter()
        emb = make(embed_kind, dim)
        X = emb.fit_transform([d["title"] + ". " + d["text"] for d in corpus])
        Q = emb.transform([d["title"] for d in queries])
        print(f"Embedding {len(corpus)} bài trong {time.perf_counter() - t:.1f}s")
        np.savez(cache, X=X, Q=Q)
        with open(DATA / f"embedder_{embed_kind}_{dim}.pkl", "wb") as f:
            pickle.dump(emb, f)
    return docs, queries, corpus, X, Q


def run(sizes=(1000, 2000, 5000, 10000, 20000, None), probes=(1, 2, 4, 8, 16, 32), main_probe=8, k=5, reps=5):
    docs, queries, corpus, X, Q = prepare()
    topics = np.array([d["topic"] for d in corpus]); qtop = np.array([d["topic"] for d in queries])
    rows, tests = [], []
    for n in sizes:
        n = n or X.shape[0]
        Xn = X[:n]
        bf = BruteForce().build(Xn)
        ivf = IVF(nprobe=main_probe).build(Xn)
        for q in Q[:10]:                       # làm nóng bộ nhớ đệm
            bf.search(q, k); ivf.search(q, k)
        bf_t, bf_res = [], []
        for q in Q:
            t, r = timed(lambda: bf.search(q, k), reps); bf_t.append(t); bf_res.append(r)
        bf_t = np.array(bf_t)
        bf_prec = np.array([np.mean(topics[r] == qt) for r, qt in zip(bf_res, qtop)])
        row_bf = {"n": n, "algo": "brute", "nprobe": None, "nlist": None, "recall": 1.0, "ms_median": 1e3 * float(np.median(bf_t)),
                  "ms_mean": 1e3 * float(bf_t.mean()), "ops": n, "build_s": bf.build_time, "topic_prec": float(bf_prec.mean())}
        rows.append(row_bf)
        for p in probes:
            if p > ivf.nlist:
                continue
            ts, rec, ops, prec = [], [], [], []
            for q, r0, qt in zip(Q, bf_res, qtop):
                t, r = timed(lambda: ivf.search(q, k, p), reps)
                ts.append(t); ops.append(ivf.last_ops)
                rec.append(len(set(r.tolist()) & set(r0.tolist())) / k)
                prec.append(np.mean(topics[r] == qt))
            ts = np.array(ts)
            rows.append({"n": n, "algo": "ivf", "nprobe": p, "nlist": ivf.nlist, "recall": float(np.mean(rec)),
                         "ms_median": 1e3 * float(np.median(ts)), "ms_mean": 1e3 * float(ts.mean()), "ops": float(np.mean(ops)),
                         "build_s": ivf.build_time, "topic_prec": float(np.mean(prec))})
            if p == main_probe:
                w = stats.wilcoxon(bf_t, ts)
                z = stats.norm.isf(w.pvalue / 2) if w.pvalue > 0 else 37.0
                wq = stats.wilcoxon(bf_prec, prec, zero_method="zsplit") if not np.allclose(bf_prec, prec) else None
                tests.append({"n": n, "nlist": ivf.nlist, "nprobe": p, "bf_ms": 1e3 * float(np.median(bf_t)), "ivf_ms": 1e3 * float(np.median(ts)),
                              "W": float(w.statistic), "p": float(w.pvalue), "r": float(z / np.sqrt(len(ts))),
                              "faster_share": float(np.mean(ts < bf_t)), "speedup": float(np.median(bf_t / ts)),
                              "prec_bf": float(bf_prec.mean()), "prec_ivf": float(np.mean(prec)),
                              "W_prec": None if wq is None else float(wq.statistic), "p_prec": None if wq is None else float(wq.pvalue),
                              "bf_times_ms": (1e3 * bf_t).round(4).tolist(), "ivf_times_ms": (1e3 * ts).round(4).tolist()})
        print(f"n={n:6d} nlist={ivf.nlist:4d} build IVF {ivf.build_time:.2f}s | vét cạn {row_bf['ms_median']:.3f} ms | " +
              " ".join(f"p{r['nprobe']}:{r['ms_median']:.3f}ms/{r['recall']:.3f}" for r in rows if r['n'] == n and r['algo'] == 'ivf'))
    out = {"sys": sysinfo(), "rows": rows, "tests": tests, "n_corpus": int(X.shape[0]), "dim": int(X.shape[1]), "n_queries": int(Q.shape[0]), "k": k}
    (RES / "results.json").write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
    with open(RES / "results.csv", "w", encoding="utf-8") as f:
        f.write("n,algo,nprobe,nlist,recall,ms_median,ms_mean,ops,build_s,topic_prec\n")
        for r in rows:
            f.write(",".join(str(r[c]) for c in ["n", "algo", "nprobe", "nlist", "recall", "ms_median", "ms_mean", "ops", "build_s", "topic_prec"]) + "\n")
    return out


if __name__ == "__main__":
    run()
