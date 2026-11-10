import unittest

import numpy as np

from vsearch.index import IVF, BruteForce, topk


class TestIndex(unittest.TestCase):
    def setUp(self):
        rng = np.random.default_rng(0)
        X = rng.normal(size=(2000, 32)).astype(np.float32)
        self.X = X / np.linalg.norm(X, axis=1, keepdims=True)
        self.q = self.X[17] + 0.01 * rng.normal(size=32).astype(np.float32)

    def test_topk_sorted(self):
        s = np.array([0.1, 0.9, 0.5, 0.7])
        self.assertEqual(topk(s, 2).tolist(), [1, 3])

    def test_bruteforce_finds_itself(self):
        self.assertEqual(BruteForce().build(self.X).search(self.X[5], 1)[0], 5)

    def test_ivf_full_probe_equals_bruteforce(self):
        ivf = IVF(nlist=20).build(self.X)
        self.assertEqual(set(ivf.search(self.q, 10, nprobe=20)), set(BruteForce().build(self.X).search(self.q, 10)))

    def test_ivf_lists_partition_data(self):
        ivf = IVF(nlist=20).build(self.X)
        self.assertEqual(sorted(ivf.ids.tolist()), list(range(2000)))
        self.assertEqual(int(ivf.cluster_sizes().sum()), 2000)


if __name__ == "__main__":
    unittest.main()
