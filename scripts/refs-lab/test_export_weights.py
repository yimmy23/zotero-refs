"""Cross-runtime check using synthetic data only, with no persisted artifacts."""

import json
import subprocess
import unittest
from pathlib import Path

from export_weights import fit_weights
from test_models import doc


class ExportTests(unittest.TestCase):
    def test_inference_matches_training_runtime(self):
        train = [doc("a", 6), doc("b", 5), doc("c", 8)]
        test = [doc("empty", 0), doc("one", 1), doc("mixed", 8)]
        for item in test:
            del item["starts"]
        for line, text in zip(
            test[-1]["lines"],
            [
                "［１］ 张三，李四. 合成条目。",
                "J. Test. 2021;1:23–45.",
                "(2) S. Example, Examples",
                "2024. Journal 28.",
                "3. Li AB, Study 📜",
                "continued line;",
                "4 Müller I. Text",
                "DOI: 10.5555/test.",
            ],
            strict=True,
        ):
            line["text"] = text
        weights, methods = fit_weights(train, test, seed=7, epochs=2)
        self.assertNotIn("Smith", json.dumps(weights))
        subprocess.run(
            ["node", str(Path(__file__).with_name("test-infer.mjs"))],
            input=json.dumps([test, weights, {"methods": methods}], allow_nan=False),
            text=True,
            check=True,
        )


if __name__ == "__main__":
    unittest.main()
