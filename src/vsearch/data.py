"""Tải và đọc kho tin tức tiếng Việt VNTC (Hoang và cộng sự, 2007; giấy phép MIT).

Mỗi bài báo là một tệp .txt mã hóa UTF-16, dòng đầu là tiêu đề.
"""
import json
import os
import random
import re
import shutil
import subprocess
import urllib.request
from pathlib import Path

URL = "https://raw.githubusercontent.com/duyvuleo/VNTC/master/Data/10Topics/Ver1.1/Test_Full.rar"
TOPIC = {"Chinh tri Xa hoi": "Chính trị – Xã hội", "Doi song": "Đời sống", "Khoa hoc": "Khoa học",
         "Kinh doanh": "Kinh doanh", "Phap luat": "Pháp luật", "Suc khoe": "Sức khỏe", "The gioi": "Thế giới",
         "The thao": "Thể thao", "Van hoa": "Văn hóa", "Vi tinh": "Vi tính"}


def download(dest: Path) -> Path:
    dest.mkdir(parents=True, exist_ok=True)
    rar = dest / "Test_Full.rar"
    if not rar.exists() or rar.stat().st_size < 70_000_000:
        print(f"Tải {URL} ...")
        urllib.request.urlretrieve(URL, rar)
    return rar


def _iter_rar(rar: Path):
    """Đọc từng tệp trong .rar. Thử unrar-cffi, sau đó bsdtar (có sẵn trên macOS)."""
    try:
        from unrar.cffi.rarfile import InMemoryCollector  # type: ignore
        from unrar.cffi.unrarlib import RarArchive  # type: ignore
        with RarArchive.open_for_processing(str(rar)) as arc:   # đọc một lượt qua cả kho
            for h in arc.iterate_headers():
                if h.FileNameW.endswith(".txt"):
                    cb = InMemoryCollector(); h.test(cb)
                    yield h.FileNameW, cb.bytes_io.getvalue()
                else:
                    h.skip()
        return
    except ImportError:
        pass
    out = rar.parent / "extracted"
    if not out.exists():
        tool = shutil.which("bsdtar") or shutil.which("unar") or shutil.which("unrar")
        if tool is None:
            raise RuntimeError("Cần unrar-cffi (pip) hoặc bsdtar/unar/unrar để giải nén .rar")
        out.mkdir()
        if tool.endswith("unrar"):
            subprocess.run([tool, "x", "-inul", str(rar), str(out) + "/"], check=True)
        elif tool.endswith("unar"):
            subprocess.run([tool, "-q", "-o", str(out), str(rar)], check=True)
        else:
            subprocess.run([tool, "-xf", str(rar), "-C", str(out)], check=True)
    for p in sorted(out.rglob("*.txt")):
        yield str(p.relative_to(out)), p.read_bytes()


def clean(text: str) -> str:
    return re.sub(r"\s+", " ", text).strip()


def load_corpus(dest: Path, max_words: int = 200, seed: int = 2026):
    """Trả về danh sách bài báo {id, topic, title, text}, cache ở dest/corpus.jsonl."""
    cache = dest / "corpus.jsonl"
    if cache.exists():
        return [json.loads(l) for l in cache.read_text(encoding="utf-8").splitlines()]
    rar = download(dest)
    docs, seen = [], set()
    for name, raw in _iter_rar(rar):
        try:
            s = raw.decode("utf-16")
        except UnicodeDecodeError:
            s = raw.decode("utf-8", errors="ignore")
        lines = [l.strip() for l in s.splitlines() if l.strip()]
        if len(lines) < 2:
            continue
        topic = name.replace("\\", "/").split("/")[-2].strip()
        body = clean(" ".join(lines[1:]))
        words = body.split()
        if len(words) < 30:
            continue
        key = " ".join(words[:60])
        if key in seen:              # bỏ bài trùng lặp
            continue
        seen.add(key)
        docs.append({"topic": TOPIC.get(topic, topic), "title": " ".join(clean(lines[0]).split()[:30]), "text": " ".join(words[:max_words])})
    random.Random(seed).shuffle(docs)
    for i, d in enumerate(docs):
        d["id"] = i
    with cache.open("w", encoding="utf-8") as f:
        for d in docs:
            f.write(json.dumps(d, ensure_ascii=False) + "\n")
    return docs
