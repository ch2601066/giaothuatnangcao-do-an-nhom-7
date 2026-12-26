"""So sánh từ ba cấu hình trở lên bằng kiểm định Friedman (Demšar, 2006).

Trên toàn bộ kho, đo thời gian từng câu hỏi của 4 cấu hình: vét cạn, IVF nprobe = 4, 8, 16.
- Friedman trên thời gian (200 câu hỏi là 200 "khối"), hạng trung bình, khoảng cách tới hạn Nemenyi.
- Hậu kiểm từng cặp bằng Wilcoxon, hiệu chỉnh Holm.
- Friedman trên recall@5 của IVF với nprobe ∈ {1, 2, 4, 8, 16, 32}.
Chạy: python -m vsearch.friedman  → results/friedman.json, results/fig_friedman.png
"""
import json
from itertools import combinations

import numpy as np
from scipy import stats

from .bench import RES, prepare, sysinfo, timed
from .index import IVF, BruteForce

# Giá trị tới hạn q_0,05 của Nemenyi (Demšar 2006, Bảng 5a), theo số thuật toán k
Q05 = {2: 1.960, 3: 2.343, 4: 2.569, 5: 2.728, 6: 2.850, 7: 2.949}


def holm(pvals):
    order = np.argsort(pvals)
    m, adj, run = len(pvals), np.empty(len(pvals)), 0.0
    for i, j in enumerate(order):
        run = max(run, min(1.0, (m - i) * pvals[j]))
        adj[j] = run
    return adj


def friedman_block(M, names):
    """M: ma trận (số khối × số thuật toán), giá trị nhỏ hơn là tốt hơn."""
    N, k = M.shape
    st = stats.friedmanchisquare(*[M[:, j] for j in range(k)])
    ranks = np.apply_along_axis(stats.rankdata, 1, M)
    avg = ranks.mean(axis=0)
    # Thống kê F của Iman–Davenport (Demšar khuyến nghị, ít bảo thủ hơn chi-square)
    chi2 = float(st.statistic)
    FF = (N - 1) * chi2 / (N * (k - 1) - chi2) if N * (k - 1) - chi2 > 0 else float("inf")
    pF = float(stats.f.sf(FF, k - 1, (k - 1) * (N - 1))) if np.isfinite(FF) else 0.0
    cd = Q05[k] * np.sqrt(k * (k + 1) / (6 * N))
    pairs = []
    for a, b in combinations(range(k), 2):
        d = M[:, a] - M[:, b]
        p = 1.0 if np.allclose(d, 0) else float(stats.wilcoxon(M[:, a], M[:, b], zero_method="zsplit").pvalue)
        pairs.append({"a": names[a], "b": names[b], "p": p, "rank_diff": float(abs(avg[a] - avg[b]))})
    for pr, adj in zip(pairs, holm(np.array([p["p"] for p in pairs]))):
        pr["p_holm"] = float(adj); pr["nemenyi_sig"] = bool(pr["rank_diff"] > cd)
    return {"names": names, "N": N, "k": k, "chi2": chi2, "p": float(st.pvalue), "FF": FF, "p_FF": pF,
            "avg_rank": avg.tolist(), "cd": float(cd), "pairs": pairs}


def run(k=5, reps=5, probes_time=(4, 8, 16), probes_recall=(1, 2, 4, 8, 16, 32)):
    docs, queries, corpus, X, Q = prepare()
    bf = BruteForce().build(X)
    ivf = IVF(nprobe=8).build(X)
    for q in Q[:10]:
        bf.search(q, k); ivf.search(q, k)
    names = ["Vét cạn"] + [f"IVF nprobe={p}" for p in probes_time]
    T = np.zeros((len(Q), len(names)))
    truth = []
    for i, q in enumerate(Q):
        t, r = timed(lambda: bf.search(q, k), reps); T[i, 0] = 1e3 * t; truth.append(set(r.tolist()))
        for j, p in enumerate(probes_time, 1):
            t, _ = timed(lambda: ivf.search(q, k, p), reps); T[i, j] = 1e3 * t
    time_res = friedman_block(T, names)
    time_res["median_ms"] = np.median(T, axis=0).tolist()
    # recall: giá trị lớn hơn là tốt hơn → xếp hạng trên (1 − recall)
    Rc = np.zeros((len(Q), len(probes_recall)))
    for i, q in enumerate(Q):
        for j, p in enumerate(probes_recall):
            Rc[i, j] = len(set(ivf.search(q, k, p).tolist()) & truth[i]) / k
    rec_res = friedman_block(1 - Rc, [f"nprobe={p}" for p in probes_recall])
    rec_res["mean_recall"] = Rc.mean(axis=0).tolist()
    out = {"sys": sysinfo(), "n": int(X.shape[0]), "nlist": ivf.nlist, "time": time_res, "recall": rec_res}
    (RES / "friedman.json").write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
    plot(out)
    print(f"Friedman thời gian: chi2={time_res['chi2']:.1f}, p={time_res['p']:.2e}, hạng TB={np.round(time_res['avg_rank'], 2)}, CD={time_res['cd']:.3f}")
    print(f"Friedman recall: chi2={rec_res['chi2']:.1f}, p={rec_res['p']:.2e}, hạng TB={np.round(rec_res['avg_rank'], 2)}")
    return out


def plot(out):
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    fig, axes = plt.subplots(1, 2, figsize=(11, 3.6))
    for ax, key, title in [(axes[0], "time", "Thời gian (hạng 1 = nhanh nhất)"), (axes[1], "recall", "recall@5 (hạng 1 = chính xác nhất)")]:
        r = out[key]; avg = np.array(r["avg_rank"]); order = np.argsort(avg)
        y = np.arange(len(avg))
        ax.barh(y, avg[order], color="#2f6fd0", height=0.55)
        ax.set_yticks(y); ax.set_yticklabels([r["names"][i] for i in order]); ax.invert_yaxis()
        ax.errorbar(avg[order], y, xerr=r["cd"] / 2, fmt="none", ecolor="#d2322d", capsize=4, lw=1.5)
        for yy, v in zip(y, avg[order]):
            ax.text(v + 0.06, yy - 0.18, f"{v:.2f}", fontsize=9)
        ax.set_xlim(0, r["k"] + 0.6); ax.set_xlabel(f"Hạng trung bình (thanh đỏ: ± CD/2 = {r['cd'] / 2:.2f})")
        ax.set_title(title, fontsize=11)
    fig.tight_layout(); fig.savefig(RES / "fig_friedman.png", dpi=160); plt.close(fig)


if __name__ == "__main__":
    run()
