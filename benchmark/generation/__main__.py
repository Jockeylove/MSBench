"""Generate MSBench predictions (run from benchmark: python -m generation --help)."""
from __future__ import annotations

import argparse
import json
from functools import cache
from itertools import islice
from pathlib import Path

from openai import OpenAI

from . import CONFIG, METHODS, load_samples, run_method


def main(argv=None):
    parser = argparse.ArgumentParser(description="Generate predictions using the MSBench release protocols.")
    parser.add_argument("--data", type=Path, default=Path(__file__).resolve().parents[1] / "data")
    parser.add_argument("--methods", nargs="+", choices=METHODS, default=list(METHODS))
    parser.add_argument("--limit", type=int, help="Run the first N questions (default: entire dataset).")
    parser.add_argument("--out", type=Path, required=True, help="New predictions JSONL file.")
    args = parser.parse_args(argv)
    if args.limit is not None and args.limit <= 0:
        parser.error("--limit must be positive")
    if len(set(args.methods)) != len(args.methods):
        parser.error("list each method only once")
    samples, items = load_samples(args.data)
    args.out.parent.mkdir(parents=True, exist_ok=True)
    with OpenAI(base_url=CONFIG["base_url"], timeout=180.0) as client, args.out.open("x", encoding="utf-8") as stream:
        @cache
        def embed(text):
            return client.embeddings.create(model=CONFIG["embedding_model"], input=[text]).data[0].embedding

        def invoke(**kwargs):
            response = client.responses.create(**kwargs)
            if response.status != "completed":
                raise RuntimeError(f"Incomplete response: {response.status}")
            return response

        scene_id = None
        for qid, sample in islice(samples.items(), args.limit):
            if scene_id != items[qid]["scene_id"]:
                scene_id = items[qid]["scene_id"]
                embed.cache_clear()
            for name in args.methods:
                result = run_method(sample, name, invoke, embed)
                if not result["answer"].strip():
                    raise ValueError(f"Empty answer for {qid} ({name})")
                row = {"question_id": qid, "baseline": name, "answer": result["answer"],
                       "used_tool": result["used_tool"]}
                print(json.dumps(row, ensure_ascii=False), file=stream, flush=True)


if __name__ == "__main__":
    main()
