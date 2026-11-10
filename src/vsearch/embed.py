"""Biến văn bản thành vector (embedding) đã chuẩn hóa độ dài 1, để tích vô hướng = cosine.

- "lsa" (mặc định, chạy offline): TF-IDF trên âm tiết và cặp âm tiết, rồi rút gọn SVD còn d chiều.
- "sbert" (tùy chọn, cần mạng để tải mô hình): sentence-transformers đa ngôn ngữ.
"""
import numpy as np


def normalize(X):
    X = np.asarray(X, dtype=np.float32)
    return X / np.maximum(np.linalg.norm(X, axis=1, keepdims=True), 1e-12)


class LSAEmbedder:
    def __init__(self, dim: int = 256, seed: int = 2026):
        from sklearn.decomposition import TruncatedSVD
        from sklearn.feature_extraction.text import TfidfVectorizer
        self.tfidf = TfidfVectorizer(lowercase=True, ngram_range=(1, 2), min_df=3, max_df=0.5,
                                     max_features=200_000, sublinear_tf=True, token_pattern=r"(?u)\b\w+\b")
        self.svd = TruncatedSVD(n_components=dim, random_state=seed)

    def fit_transform(self, texts):
        return normalize(self.svd.fit_transform(self.tfidf.fit_transform(texts)))

    def transform(self, texts):
        return normalize(self.svd.transform(self.tfidf.transform(texts)))


class SBERTEmbedder:
    def __init__(self, model: str = "sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2"):
        from sentence_transformers import SentenceTransformer  # type: ignore
        self.m = SentenceTransformer(model)

    def fit_transform(self, texts):
        return self.transform(texts)

    def transform(self, texts):
        return normalize(self.m.encode(list(texts), batch_size=64, show_progress_bar=True))


def make(kind: str = "lsa", dim: int = 256):
    return SBERTEmbedder() if kind == "sbert" else LSAEmbedder(dim)
