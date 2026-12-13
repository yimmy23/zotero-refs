"""Offline boundary experiment on preselected, ordered PDF bibliography lines.

B=1 starts a printed entry, I=0 continues it. Condition on B at line zero.
No document identity, learned vocabulary or test labels enter the estimators.
"""

import argparse
import json
import math
import os
import re
import resource
import sys
import unicodedata
from pathlib import Path
from statistics import median
from time import perf_counter

for key in (
    "OMP_NUM_THREADS",
    "OPENBLAS_NUM_THREADS",
    "MKL_NUM_THREADS",
    "VECLIB_MAXIMUM_THREADS",
    "NUMEXPR_NUM_THREADS",
):
    os.environ[key] = "1"

import numpy as np
import sklearn
import torch
from scipy.special import expit
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from torch import nn
from torch.nn.utils.rnn import pack_padded_sequence, pad_packed_sequence, pad_sequence

torch.set_num_threads(1)
torch.set_num_interop_threads(1)

MARK = re.compile(
    r"^(?:\[\s*(\d{1,4})\s*\]|\(\s*(\d{1,4})\s*\)|(\d{1,4})[.)、]|(\d{1,4})\s+)(?=\s*[^\W\d_]|\s*$)"
)
AUTHOR = re.compile(
    r"^(?:[A-ZÀ-Þ][\w’'-]+,?\s+(?:[A-Z]\.?){1,4}(?=[.,;\s]|$)|(?:[A-Z]\.\s*){1,3}[A-Z][a-z]+|[一-鿿]{2,6}[,，、])"
)
YEAR = re.compile(r"\b(?:1[6-9]|20)\d{2}[a-z]?\b")
END = re.compile(
    r"(?:\d+\s*[-–—:]\s*[A-Za-z]?\d+|10\.\d{4,9}/\S+|PMID:\s*\d+|\(\d{4}\))[.;。]?$",
    re.IGNORECASE,
)
MODES = ("ml", "ml_no_geometry", "ml_no_number")


def features(lines, mode="ml"):
    """Use only visible structure. Strip a marker before all lexical features,
    including in the marker ablation. Geometry is local and scale-normalized."""
    rows = []
    previous, last_number = "", None
    for i, line in enumerate(lines):
        text = unicodedata.normalize("NFKC", line["text"]).strip()
        mark = MARK.match(text)
        number = int(mark[mark.lastindex]) if mark else None
        if number and 1500 <= number <= 2199 and mark.lastindex >= 3:
            mark, number = None, None
        body = text[mark.end() :].strip() if mark else text
        first = body[:1]
        row = [
            math.log1p(len(body)),
            first.isupper(),
            first.islower(),
            first.isdigit(),
            bool(re.match(r"[一-鿿]", first)),
            bool(AUTHOR.match(body)),
            bool(YEAR.search(body)),
            bool(END.search(body)),
            body.endswith((".", "。")),
            previous.endswith((".", "。", ";")),
            previous.endswith((",", "-", "–", "，")),
            bool(END.search(previous)),
            math.log1p(len(previous)),
        ]
        if mode != "ml_no_number":
            row.extend(
                [
                    bool(mark),
                    bool(mark and mark.lastindex <= 2),
                    last_number is not None and number == last_number + 1,
                ]
            )
        if mode != "ml_no_geometry":
            prev, nxt = lines[max(0, i - 1)], lines[min(len(lines) - 1, i + 1)]
            h = max(0.1, abs(line["height"]))
            dy = (prev["y"] - line["y"]) / h
            jump = prev["page"] != line["page"] or dy < -1
            dx = 0 if jump else (line["x"] - prev["x"]) / h
            ahead = (
                0
                if nxt["page"] != line["page"] or nxt["y"] > line["y"] + h
                else (nxt["x"] - line["x"]) / h
            )
            row.extend(
                [
                    jump,
                    0 if jump else min(6, dy),
                    max(-6, min(6, dx)),
                    max(-6, min(6, ahead)),
                    dx < -0.4,
                    ahead > 0.4,
                    line["width"] / h,
                    prev["width"] / h,
                ]
            )
        rows.append(row)
        if number:
            last_number = number
        previous = body
    return np.asarray(rows, dtype=np.float32)


def labels(doc):
    n = len(doc["lines"])
    starts = doc["starts"]
    if (
        not n
        or not starts
        or starts[0] != 0
        or any(type(i) is not int or i < 0 or i >= n for i in starts)
        or starts != sorted(set(starts))
    ):
        raise ValueError(f"Invalid training boundaries for {doc['id']}")
    y = np.zeros(n, dtype=np.int64)
    y[starts] = 1
    return y


def transition_scores(sequences):
    """HMM-style decoder with separately trained discriminative emissions.
    Correct posterior odds for the training class prior before adding transitions.
    Counts are smoothed (+1), with no transition across document boundaries.
    """
    counts = np.ones((2, 2))
    for y in sequences:
        np.add.at(counts, (y[:-1], y[1:]), 1)
    return np.log(counts / counts.sum(axis=1, keepdims=True)) - np.log(
        counts.sum(axis=0) / counts.sum()
    )


def decode(logits, trans=None):
    """Return MAP boundaries and marginal B probabilities, conditional on B0."""
    if not len(logits):
        return [], []
    if trans is None:
        prob = expit(logits)
        prob[0] = 1
        return np.flatnonzero(prob >= 0.5).tolist(), prob.tolist()

    # Track only log odds B:I. Viterbi takes max, forward-backward sums paths.
    (ii, ib), (bi, bb) = trans
    fwd = np.empty(len(logits))
    fwd[0] = v = math.inf
    back = []
    for t in range(1, len(logits)):
        prev = fwd[t - 1]
        if t == 1:  # The only possible previous state is B.
            fwd[t] = v = logits[t] + bb - bi
            back.append((1, 1))
            continue
        back.append((int(v + bi > ii), int(v + bb > ib)))
        v = logits[t] + max(ib, v + bb) - max(ii, v + bi)
        fwd[t] = logits[t] + np.logaddexp(ib, prev + bb) - np.logaddexp(ii, prev + bi)
    path = [int(v >= 0)]
    beta = 0
    for t in range(len(logits) - 1, 0, -1):
        path.append(back[t - 1][path[-1]])
        fwd[t] += beta
        z = logits[t] + beta
        beta = np.logaddexp(bi, bb + z) - np.logaddexp(ii, ib + z)
    return np.flatnonzero(path[::-1]).tolist(), expit(fwd).tolist()


class BoundaryGRU(nn.Module):
    def __init__(self, width):
        super().__init__()
        self.gru = nn.GRU(width, 16, batch_first=True, bidirectional=True)
        self.head = nn.Linear(32, 1)

    def forward(self, x):
        states, _ = self.gru(x)
        if isinstance(states, nn.utils.rnn.PackedSequence):
            states = pad_packed_sequence(states, batch_first=True)[0]
        return self.head(states).squeeze(-1)


def fit_gru(xs, ys, seed, epochs, on_fit=None):
    torch.manual_seed(seed)
    rng = np.random.default_rng(seed)
    scaler = StandardScaler().fit(np.vstack(xs))
    inputs = [torch.from_numpy(scaler.transform(x)) for x in xs]
    targets = [torch.tensor(y, dtype=torch.float32) for y in ys]
    model = BoundaryGRU(inputs[0].shape[1])
    opt = torch.optim.AdamW(model.parameters(), lr=0.01)
    for _ in range(epochs):
        # Pack independent documents to prevent padding or neighbours affecting states.
        order = rng.permutation(len(inputs))
        for start in range(0, len(order), 16):
            ids = order[start : start + 16]
            batch = [inputs[i] for i in ids]
            x = pack_padded_sequence(
                pad_sequence(batch, batch_first=True),
                list(map(len, batch)),
                batch_first=True,
                enforce_sorted=False,
            )
            y = pad_sequence(
                [targets[i] for i in ids], batch_first=True, padding_value=-1
            )
            y[:, 0] = -1
            mask = y >= 0
            if not mask.any():
                continue
            opt.zero_grad(set_to_none=True)
            loss = nn.functional.binary_cross_entropy_with_logits(
                model(x)[mask], y[mask]
            )
            loss.backward()
            nn.utils.clip_grad_norm_(model.parameters(), 1.0)
            opt.step()
    model.eval()
    if on_fit:
        on_fit(scaler, model)

    @torch.inference_mode()
    def predict(x):
        return model(torch.from_numpy(scaler.transform(x))[None])[0].numpy()

    return predict


def peak_mib():
    units = 1024**2 if sys.platform == "darwin" else 1024
    return resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / units


def experiment(train, test, seed=42, epochs=12, repeats=5, on_fit=None):
    if not train or not test or epochs < 1 or repeats < 1:
        raise ValueError("Expected nonempty train/test and positive epochs/repeats")
    if len({d["id"] for d in test}) != len(test):
        raise ValueError("Duplicate test ids")
    ys = [labels(d) for d in train]
    y = np.concatenate([seq[1:] for seq in ys])
    if len(np.unique(y)) != 2:
        raise ValueError("Need both B and I labels after the forced first lines")

    methods, training = {}, {}
    t = perf_counter()
    trans = transition_scores(ys)
    transition_ms = 1000 * (perf_counter() - t)

    def measure(name, mode, infer, decoder, train_ms):
        def predict(lines):
            if not lines:
                return [], []
            return decode(infer(features(lines, mode)), decoder)

        predictions = {}
        for doc in test:
            lines = doc["lines"]
            starts, probs = predict(lines)
            timings = []
            for _ in range(repeats):
                t = perf_counter()
                predict(lines)
                timings.append(1000 * (perf_counter() - t))
            predictions[doc["id"]] = {
                "starts": starts,
                "probs": probs,
                "ms": median(timings),
            }
        methods[name] = predictions
        training[name] = train_ms + (transition_ms if decoder is not None else 0)

    for mode in (*MODES, "deep"):
        t = perf_counter()
        xs = [features(d["lines"], mode) for d in train]
        if mode == "deep":
            callback = (
                (lambda scaler, model: on_fit("deep", scaler, model, trans))
                if on_fit
                else None
            )
            infer = fit_gru(xs, ys, seed, epochs, callback)
        else:
            model = make_pipeline(
                StandardScaler(), LogisticRegression(max_iter=500, random_state=seed)
            )
            model.fit(np.vstack([x[1:] for x in xs]), y)
            if on_fit and mode == "ml":
                on_fit("ml", model[0], model[1], trans)
            infer = model.decision_function
        train_ms = 1000 * (perf_counter() - t)
        measure(mode, mode, infer, None, train_ms)
        if mode in ("ml", "deep"):
            measure("prob" if mode == "ml" else "hybrid", mode, infer, trans, train_ms)

    return {
        "methods": methods,
        "meta": {
            "seed": seed,
            "epochs": epochs,
            "threads": 1,
            "torch": torch.__version__,
            "sklearn": sklearn.__version__,
            "numpy": np.__version__,
            "train_docs": len(ys),
            "train_lines": sum(map(len, ys)),
            "train_ms": training,
            "training_note": "Standalone wall time including features. prob reuses ml; hybrid reuses deep.",
            "decoder": "Laplace-smoothed first-order Markov transitions with prior-corrected discriminative emissions; Viterbi starts, forward-backward B marginals; B0 forced.",
            "transitions_ms": transition_ms,
            "warm_repeats": repeats,
            "timing_note": "Per-document median after one warmup; features, inference, decoding and arrays; excludes loading and JSON.",
            "peak_rss_mib": peak_mib(),
            "rss_note": "Whole-process high water including Python, torch, training and predictions; not isolated per model.",
        },
    }


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    for arg in ("train", "test", "out"):
        cli.add_argument("--" + arg, type=Path, required=True)
    cli.add_argument("--seed", type=int, default=42)
    cli.add_argument("--epochs", type=int, default=12)
    cli.add_argument("--repeats", type=int, default=5)
    args = cli.parse_args()
    train, test = (
        json.loads(p.read_text(encoding="utf-8")) for p in (args.train, args.test)
    )
    result = experiment(train, test, args.seed, args.epochs, args.repeats)
    args.out.write_text(
        json.dumps(result, ensure_ascii=False, allow_nan=False) + "\n", encoding="utf-8"
    )
    print(json.dumps(result["meta"], ensure_ascii=False))


if __name__ == "__main__":
    main()
