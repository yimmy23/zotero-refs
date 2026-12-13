"""Export only fitted parameters from the same CPU training run as models.py."""

import argparse
import json
from pathlib import Path

from models import experiment


def fit_weights(train, test, seed=42, epochs=12):
    weights = {"format": "refs-boundaries-v1", "seed": seed, "epochs": epochs}

    def capture(kind, scaler, model, transition):
        params = {"mean": scaler.mean_.tolist(), "scale": scaler.scale_.tolist()}
        if kind == "ml":
            params["coef"] = model.coef_[0].tolist()
            params["bias"] = float(model.intercept_[0])
            weights["transition"] = transition.tolist()
        else:
            params["state"] = {
                k: tensor.tolist() for k, tensor in model.state_dict().items()
            }
        weights[kind] = params

    run = experiment(train, test, seed, epochs, repeats=1, on_fit=capture)
    return weights, run["methods"]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for name in ("train", "test", "out"):
        parser.add_argument("--" + name, type=Path, required=True)
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--epochs", type=int, default=12)
    parser.add_argument(
        "--reference",
        type=Path,
        help="Optional frozen Python predictions for reproducibility checks only.",
    )
    args = parser.parse_args()
    train, test = (
        json.loads(path.read_text(encoding="utf-8")) for path in (args.train, args.test)
    )
    weights, predictions = fit_weights(train, test, args.seed, args.epochs)
    if args.reference:
        reference = json.loads(args.reference.read_text(encoding="utf-8"))["methods"]
        for method in ("ml", "prob", "deep", "hybrid"):
            for key, pred in predictions[method].items():
                if any(
                    pred[field] != reference[method][key][field]
                    for field in ("starts", "probs")
                ):
                    raise ValueError(
                        f"{method} does not reproduce frozen Python output"
                    )
        print(f"Python predictions reproduced for {len(test)} documents × 4 methods")
    args.out.write_text(
        json.dumps(weights, allow_nan=False, separators=(",", ":")) + "\n",
        encoding="utf-8",
    )
    print(f"Exported {args.out.stat().st_size} bytes")


if __name__ == "__main__":
    main()
