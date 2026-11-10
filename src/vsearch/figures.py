"""Vẽ biểu đồ cho báo cáo từ results/results.json → results/fig_*.png"""
import json
from pathlib import Path

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

from .bench import RES

BF, IV = "#d99a06", "#3b4fd8"
plt.rcParams.update({"font.family": "DejaVu Sans", "font.size": 11, "axes.spines.top": False, "axes.spines.right": False,
                     "axes.grid": True, "grid.color": "#dde3ea", "grid.linewidth": 0.8, "savefig.dpi": 200})


def vn(x, d=2):
    return f"{x:.{d}f}".replace(".", ",")


def main():
    D = json.loads((RES / "results.json").read_text(encoding="utf-8"))
    rows, tests = D["rows"], D["tests"]
    ns = sorted({r["n"] for r in rows})
    main_p = tests[0]["nprobe"]
    bf = [next(r for r in rows if r["n"] == n and r["algo"] == "brute") for n in ns]
    probes = sorted({r["nprobe"] for r in rows if r["algo"] == "ivf"})
    pal = plt.cm.viridis([i / max(1, len(probes) - 1) for i in range(len(probes))])

    # 1. thời gian theo n
    fig, ax = plt.subplots(figsize=(7, 4.2))
    ax.plot(ns, [r["ms_median"] for r in bf], "o-", color=BF, lw=2.5, label="Vét cạn")
    for p, c in zip(probes, pal):
        pts = [(n, r["ms_median"]) for n in ns for r in rows if r["n"] == n and r["algo"] == "ivf" and r["nprobe"] == p]
        ax.plot(*zip(*pts), "o-", color=c, lw=2.5 if p == main_p else 1.2, alpha=1 if p == main_p else 0.7, label=f"IVF nprobe={p}")
    ax.set_xscale("log"); ax.set_yscale("log"); ax.set_xlabel("n (số bài báo)"); ax.set_ylabel("thời gian / truy vấn (ms)")
    ax.legend(fontsize=9, ncol=2); fig.tight_layout(); fig.savefig(RES / "fig_time_vs_n.png"); plt.close(fig)

    # 2. số phép tính theo n
    fig, ax = plt.subplots(figsize=(7, 4.2))
    ax.plot(ns, [r["ops"] for r in bf], "o-", color=BF, lw=2.5, label="Vét cạn: n")
    pts = [(n, r["ops"]) for n in ns for r in rows if r["n"] == n and r["algo"] == "ivf" and r["nprobe"] == main_p]
    ax.plot(*zip(*pts), "o-", color=IV, lw=2.5, label=f"IVF nprobe={main_p} (đo được)")
    ax.plot(ns, [n ** 0.5 + main_p * n ** 0.5 for n in ns], "--", color=IV, alpha=0.6, label="lý thuyết √n + nprobe·√n")
    ax.set_xscale("log"); ax.set_yscale("log"); ax.set_xlabel("n"); ax.set_ylabel("số phép tính khoảng cách / truy vấn")
    ax.legend(fontsize=9); fig.tight_layout(); fig.savefig(RES / "fig_ops_vs_n.png"); plt.close(fig)

    # 3. đánh đổi recall – thời gian ở n lớn nhất
    nM = ns[-1]; pr = [r for r in rows if r["n"] == nM and r["algo"] == "ivf"]
    fig, ax = plt.subplots(figsize=(7, 4.2))
    ax.plot([r["ms_median"] for r in pr], [r["recall"] for r in pr], "o-", color=IV, lw=2.5, label="IVF")
    for r in pr:
        ax.annotate(f"nprobe={r['nprobe']}", (r["ms_median"], r["recall"]), textcoords="offset points", xytext=(6, -12), fontsize=9)
    ax.plot([bf[-1]["ms_median"]], [1.0], "s", color=BF, ms=10, label="Vét cạn")
    ax.set_xscale("log"); ax.set_xlabel("thời gian / truy vấn (ms)"); ax.set_ylabel("recall@5"); ax.set_title(f"n = {nM:,}".replace(",", "."))
    ax.legend(); fig.tight_layout(); fig.savefig(RES / "fig_tradeoff.png"); plt.close(fig)

    # 4. recall theo nprobe cho từng n
    fig, ax = plt.subplots(figsize=(7, 4.2))
    cm = plt.cm.plasma([i / max(1, len(ns) - 1) for i in range(len(ns))])
    for n, c in zip(ns, cm):
        pts = [(r["nprobe"], r["recall"]) for r in rows if r["n"] == n and r["algo"] == "ivf"]
        ax.plot(*zip(*pts), "o-", color=c, label=f"n={n:,}".replace(",", "."))
    ax.set_xscale("log", base=2); ax.set_xlabel("nprobe"); ax.set_ylabel("recall@5"); ax.legend(fontsize=9)
    fig.tight_layout(); fig.savefig(RES / "fig_recall_vs_nprobe.png"); plt.close(fig)

    # 5. phân bố thời gian từng truy vấn (dữ liệu của kiểm định Wilcoxon), n lớn nhất
    t = tests[-1]
    fig, ax = plt.subplots(figsize=(7, 3.6))
    bp = ax.boxplot([t["bf_times_ms"], t["ivf_times_ms"]], vert=False, widths=0.5, patch_artist=True)
    ax.set_yticks([1, 2], ["Vét cạn", f"IVF nprobe={t['nprobe']}"])
    for patch, c in zip(bp["boxes"], [BF, IV]):
        patch.set_facecolor(c); patch.set_alpha(0.55)
    ax.set_xscale("log"); ax.set_xlabel(f"thời gian từng truy vấn (ms), n = {t['n']:,}".replace(",", "."))
    fig.tight_layout(); fig.savefig(RES / "fig_box.png"); plt.close(fig)

    # 6. thời gian xây chỉ mục
    fig, ax = plt.subplots(figsize=(7, 3.8))
    bt = [next(r for r in rows if r["n"] == n and r["algo"] == "ivf")["build_s"] for n in ns]
    ax.plot(ns, bt, "o-", color=IV, lw=2.5, label="IVF: k-means + danh sách ngược")
    ax.set_xscale("log"); ax.set_yscale("log"); ax.set_xlabel("n"); ax.set_ylabel("thời gian xây chỉ mục (s)"); ax.legend()
    fig.tight_layout(); fig.savefig(RES / "fig_build.png"); plt.close(fig)
    print("Đã vẽ", len(list(RES.glob("fig_*.png"))), "biểu đồ")


if __name__ == "__main__":
    main()
