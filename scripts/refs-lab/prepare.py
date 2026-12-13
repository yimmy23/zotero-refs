"""Local corpus preparation. Training uses weak labels only, never test predictions."""

import argparse
import json
import os
import re
from pathlib import Path

PREFIX = re.compile(
    r"^\s*(?:\[(\d{1,3})\]|\((\d{1,3})\)|(\d{1,3})\s*[.．)](?!\d)|(\d{1,3})\s+(?=[A-Za-z]))\s*"
)
MASK = re.compile(
    r"^\s*(?:[\[(](?:\s*\d){1,3}\s*[\])]|\d{1,3}\s*[.．)](?!\d))\s*(?=[^\d\s])"
)
FIELDS = ("text", "x", "y", "height", "width", "page")


def numbered(lines):
    """Exact ascending run only. Never infer skipped labels from a parser."""
    starts = []
    for i, line in enumerate(lines):
        if match := PREFIX.match(line["text"]):
            if int(next(x for x in match.groups() if x)) != len(starts) + 1:
                return []
            starts.append(i)
    return starts if len(starts) >= 5 and starts[0] == 0 else []


def masked(doc):
    # Independent of gold. Page fragments can be affected too, as in OCR loss.
    return {
        **doc,
        "lines": [{**r, "text": MASK.sub("", r["text"])} for r in doc["lines"]],
    }


def prepare(pool, raw, holdout, extra):
    """holdout is a mapping of id to keep indices, independent of starts."""
    by_id = {d["id"]: d for d in pool}
    if len(by_id) != len(pool):
        raise ValueError("Duplicate document ID")
    groups = {by_id[key]["group"] for key in holdout}
    used_hashes, train, test = set(), [], []
    used_keys = {by_id[key]["key"] for key in holdout}
    stats = {"numbered": 0, "unnumbered": 0, "augmented": 0}

    def clean(key):
        obj = raw[key]
        rows = [{k: row[k] for k in FIELDS} for row in obj["lines"]]
        return {"id": key, "lines": rows}

    for key, keep in holdout.items():
        doc = clean(key)
        if (
            not keep
            or any(type(i) is not int or not 0 <= i < len(doc["lines"]) for i in keep)
            or keep != sorted(set(keep))
        ):
            raise ValueError("Invalid region indices")
        doc["lines"] = [doc["lines"][i] for i in keep]
        if raw[key]["sha256"] in used_hashes:
            raise ValueError("Duplicate holdout PDF")
        used_hashes.add(raw[key]["sha256"])
        test.append(doc)
    for key, record in sorted(raw.items()):
        info = by_id[key]
        if (
            info["group"] in groups
            or info["key"] in used_keys
            or record["sha256"] in used_hashes
        ):
            continue
        doc = clean(key)
        lines = doc["lines"]
        if key in extra:
            # Explicit weak labels from reviewed training layouts, never test files.
            starts = extra[key]
            stats["unnumbered"] += 1
        elif 20 <= len(lines) <= 260 and (starts := numbered(lines)):
            stats["numbered"] += 1
        else:
            continue
        used_hashes.add(record["sha256"])
        used_keys.add(info["key"])
        doc["starts"] = starts
        train.append(doc)
        if key not in extra and int(record["sha256"][:8], 16) % 3 == 0:
            copy = masked(doc)
            if copy["lines"] != doc["lines"]:
                train.append({**copy, "id": key + "-masked"})
                stats["augmented"] += 1
    stats["train_venues"] = len(
        {by_id[d["id"]]["group"] for d in train if d["id"] in by_id}
    )
    stats["train_rows"] = sum(len(d["lines"]) for d in train)
    stats["held_venues"] = len(groups)
    return train, test, stats


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("workspace", type=Path)
    args = parser.parse_args()
    os.umask(0o077)
    work = args.workspace.resolve()

    def read(name):
        return json.loads((work / name).read_text(encoding="utf-8"))

    rows = {p.stem: read(p) for p in (work / "private").glob("*.json")}
    keep = read("keep.json")
    train, test, stats = prepare(
        read("private-pool.json"), rows, keep, read("training-extra.json")
    )
    if (work / "host/regions.json").exists():
        regions = read("host/regions.json")
        by_id = {d["id"]: d for d in regions}
        if set(keep) != set(by_id) or len(by_id) != len(regions):
            raise ValueError("Incomplete or duplicate host captures")
        projected = []
        for key, indices in keep.items():
            if by_id[key]["sha256"] != rows[key]["sha256"]:
                raise ValueError("Host PDF differs from sampled PDF")
            projected.append(
                {
                    "id": key,
                    "lines": [
                        {f: by_id[key]["lines"][i][f] for f in FIELDS} for i in indices
                    ],
                }
            )
        if (work / "native.json").exists():
            if read("native.json") != projected:
                raise ValueError("Frozen host data changed")
        else:
            (work / "native.json").write_text(json.dumps(projected, ensure_ascii=False))

    if (work / "native.json").exists():
        import unicodedata

        native = read("native.json")

        def norm(row):
            return "".join(unicodedata.normalize("NFKC", row["text"]).split())

        for offline, host in zip(test, native, strict=True):
            if host["id"] != offline["id"] or list(map(norm, host["lines"])) != list(
                map(norm, offline["lines"])
            ):
                raise ValueError("Host rows changed, re-annotate before scoring")
        test = native
    stress = [{**masked(d), "id": d["id"] + "-masked"} for d in test]
    for name, obj in [
        ("train", train),
        ("predict", test + stress),
        ("training-stats", stats),
    ]:
        (work / (name + ".json")).write_text(json.dumps(obj, ensure_ascii=False))
    print(stats)


if __name__ == "__main__":
    main()
