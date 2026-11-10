"""Lưu vài câu hỏi ví dụ và kết quả của vét cạn / IVF để hiển thị trên trang trực quan hóa."""
import json
import pickle
import time

from .bench import DATA, RES, prepare
from .index import IVF, BruteForce

ASKS = ["Đội tuyển bóng đá Việt Nam thắng Thái Lan", "Giá vàng trong nước tăng mạnh", "Virus cúm gia cầm H5N1 lây sang người",
        "Microsoft phát hành bản vá lỗi bảo mật Windows", "Xét xử vụ án tham nhũng đất đai"]


def main():
    docs, queries, corpus, X, Q = prepare()
    emb = pickle.load(open(DATA / "embedder_lsa_256.pkl", "rb"))
    bf, ivf = BruteForce().build(X), IVF(nprobe=8).build(X)
    out = []
    for a in ASKS:
        q = emb.transform([a])[0]
        item = {"q": a, "runs": []}
        for name, fn, obj in [("Vét cạn", lambda: bf.search(q, 5), bf), ("IVF nprobe=1", lambda: ivf.search(q, 5, 1), ivf), ("IVF nprobe=8", lambda: ivf.search(q, 5, 8), ivf)]:
            best = 1e9
            for _ in range(5):
                t = time.perf_counter(); r = fn(); best = min(best, time.perf_counter() - t)
            item["runs"].append({"name": name, "ms": 1e3 * best, "ops": int(obj.last_ops),
                                 "hits": [{"id": int(i), "score": float(X[i] @ q), "topic": corpus[i]["topic"], "title": corpus[i]["title"][:110]} for i in r]})
        out.append(item)
    (RES / "examples.json").write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
    for it in out:
        print(it["q"]); [print("  ", r["name"], round(r["ms"], 3), r["ops"], [h["title"][:40] for h in r["hits"][:2]]) for r in it["runs"]]


if __name__ == "__main__":
    main()
