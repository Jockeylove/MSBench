"""Generate MSBench predictions (run from benchmark: python -m generation --help)."""
from __future__ import annotations

import argparse
import hashlib
import json
import os
from contextlib import ExitStack
from functools import cache
from itertools import islice
from pathlib import Path

from openai import OpenAI
from evaluation.progress import atomic_text, prediction_keys

from . import CONFIG, METHODS, load_samples, run_method


def bind_inputs(out, samples, items):
    # The digest decides whether we can reuse paid answers without copying the
    # entire replay history into the run. Golds are not generation inputs.
    digest = hashlib.sha256()
    def include(value):
        digest.update(json.dumps(value, ensure_ascii=False, separators=(",", ":"), sort_keys=True).encode("utf-8"))
        digest.update(b"\n")
    checkpoints = set()
    for qid in sorted(samples):
        sample, cp = samples[qid], items[qid]["checkpoint_id"]
        if cp not in checkpoints:
            include([cp, sample.visible, sample.prior])
            checkpoints.add(cp)
        include([qid, cp, sample.question])
    profile = {"config": CONFIG, "model_inputs": digest.hexdigest()}
    path = out.with_suffix(out.suffix + ".inputs.json")
    if path.exists():
        if json.loads(path.read_text(encoding="utf-8")) != profile:
            raise ValueError("Generation inputs or configuration changed. Use a new run directory or --out.")
    else:
        with atomic_text(path) as f:
            json.dump(profile, f)


def main(argv=None):
    parser = argparse.ArgumentParser(description="Generate predictions using the MSBench release protocols.")
    parser.add_argument("--data", type=Path, default=Path(__file__).resolve().parents[1] / "data")
    parser.add_argument("--methods", nargs="+", choices=METHODS, default=list(METHODS))
    parser.add_argument("--limit", type=int, help="Run the first N questions (default: entire dataset).")
    parser.add_argument("--out", type=Path, required=True, help="Predictions JSONL; an existing run is resumed.")
    args = parser.parse_args(argv)
    if args.limit is not None and args.limit <= 0:
        parser.error("--limit must be positive")
    if len(set(args.methods)) != len(args.methods):
        parser.error("list each method only once")
    samples, items = load_samples(args.data)
    args.out.parent.mkdir(parents=True, exist_ok=True)
    with ExitStack() as stack:
        stream = stack.enter_context(args.out.open("a+b"))
        bind_inputs(args.out, samples, items)
        done = prediction_keys(stream, samples)
        client = None
        @cache
        def embed(text):
            return client.embeddings.create(model=CONFIG["embedding_model"], input=[text]).data[0].embedding

        def invoke(**kwargs):
            response = client.responses.create(**kwargs)
            if response.status != "completed":
                raise RuntimeError(f"Incomplete response: {response.status}")
            return response

        scene_id = None
        written = skipped = 0
        for qid, sample in islice(samples.items(), args.limit):
            if scene_id != items[qid]["scene_id"]:
                scene_id = items[qid]["scene_id"]
                embed.cache_clear()
            for name in args.methods:
                if (name, qid) in done:
                    skipped += 1
                    continue
                if client is None:
                    client = stack.enter_context(OpenAI(base_url=CONFIG["base_url"], timeout=180.0))
                result = run_method(sample, name, invoke, embed)
                if not result["answer"].strip():
                    raise ValueError(f"Empty answer for {qid} ({name})")
                row = {"question_id": qid, "baseline": name, "answer": result["answer"],
                       "used_tool": result["used_tool"]}
                stream.write((json.dumps(row, ensure_ascii=False) + "\n").encode("utf-8"))
                stream.flush()
                os.fsync(stream.fileno())
                written += 1
        print(f"Generated: {written}; reused: {skipped}. {args.out}")


if __name__ == "__main__":
    main()
