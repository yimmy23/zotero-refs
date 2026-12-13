"""Synthetic-only regression checks for the boundary experiment."""

import itertools
import unittest

import models
import numpy as np


def doc(key, n=6):
    lines = []
    for i in range(n):
        start = i % 2 == 0
        lines.append(
            {
                "text": f"[{i // 2 + 1}] Smith J. Test entry"
                if start
                else "wrapped title. 2024;1:12-15.",
                "page": i // 4,
                "x": 80 if start else 90,
                "y": 800 - (i % 4) * 12,
                "height": 10,
                "width": 350 if start else 250,
            }
        )
    return {"id": key, "lines": lines, "starts": list(range(0, n, 2))}


class ModelTests(unittest.TestCase):
    def test_decoder_matches_exhaustive_conditional_paths(self):
        scores = np.array([[0.2, -0.5], [0.9, -0.2]])
        for logits in ([9.0], [-7.0, 0.2], [-9.0, 0.2, -0.7, 1.2, -0.5, 0.4]):
            paths = np.array(
                [(1, *p) for p in itertools.product((0, 1), repeat=len(logits) - 1)]
            )
            log_mass = paths @ logits + scores[paths[:, :-1], paths[:, 1:]].sum(axis=1)
            weights = np.exp(log_mass - log_mass.max())
            starts, probs = models.decode(np.array(logits), scores)
            self.assertEqual(starts, np.flatnonzero(paths[log_mass.argmax()]).tolist())
            np.testing.assert_allclose(probs, weights @ paths / weights.sum())

    def test_document_transitions_do_not_cross_boundaries(self):
        ys = [np.array([1, 0]), np.array([1, 1, 0])]
        counts = np.array([[1, 1], [3, 2]])  # Laplace + B-I twice and B-B once
        expected = (counts / counts.sum(axis=1, keepdims=True)) / (
            counts.sum(axis=0) / counts.sum()
        )
        np.testing.assert_allclose(np.exp(models.transition_scores(ys)), expected)

    def test_ablation_removes_its_features(self):
        lines = doc("a")["lines"]
        plain = [dict(l, text=l["text"].split("] ")[-1]) for l in lines]
        flat = [dict(l, x=10, y=10, width=200, height=5, page=1) for l in lines]
        for variant, other in (("ml_no_geometry", flat), ("ml_no_number", plain)):
            np.testing.assert_array_equal(
                models.features(lines, variant), models.features(other, variant)
            )
            self.assertFalse(
                np.array_equal(models.features(lines), models.features(other))
            )

    def test_test_labels_ids_order_and_empty_inputs(self):
        train = [doc("a", 6), doc("b", 5), doc("c", 8)]
        test = [doc("blind"), doc("changed"), doc("empty", 0), doc("one", 1)]
        del test[0]["starts"]
        test[1]["starts"] = ["invalid: never read"]
        a = models.experiment(train, test, epochs=2, repeats=1)["methods"]
        b = models.experiment(train, test[::-1], epochs=2, repeats=1)["methods"]
        self.assertEqual(
            set(a), {"ml", "prob", "deep", "hybrid", "ml_no_geometry", "ml_no_number"}
        )
        for name, rows in a.items():
            for key in ("starts", "probs"):
                self.assertEqual(rows["blind"][key], rows["changed"][key])
                self.assertEqual(rows["blind"][key], b[name]["blind"][key])
                self.assertEqual(rows["empty"][key], [])
            self.assertEqual(rows["one"]["starts"], [0])
            self.assertEqual(rows["one"]["probs"], [1.0])
            self.assertEqual(rows["blind"]["probs"][0], 1.0)
            self.assertEqual(len(rows["blind"]["probs"]), 6)
            self.assertTrue(all(0 <= p <= 1 for p in rows["blind"]["probs"]))
            self.assertGreater(rows["blind"]["ms"], 0)
        self.assertEqual(a["ml"]["blind"]["starts"], [0, 2, 4])

    def test_bad_training_boundaries_are_rejected(self):
        for starts in ([], [1], [0, 2, 2], [0, -1], [0, 8], [0, 3, 2]):
            with self.assertRaises(ValueError):
                models.labels(dict(doc("bad"), starts=starts))


if __name__ == "__main__":
    unittest.main()
