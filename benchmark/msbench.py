"""From benchmark/: python -m msbench {generate,judge,score} --help."""
import argparse
import csv
from pathlib import Path

from evaluation.dataset import load_predictions
from generation import METHODS

DATA = Path(__file__).resolve().parent / "data"


def main(argv=None):
    parser = argparse.ArgumentParser(description="Generate, judge and score MSBench predictions.")
    stages = parser.add_subparsers(dest="stage", required=True)
    common = argparse.ArgumentParser(add_help=False)
    common.add_argument("--run-dir", type=Path, default=Path("outputs"),
                        help="Run folder shared by all three commands (default: outputs).")
    gen = stages.add_parser("generate", parents=[common], help="Generate only missing answers.")
    gen.add_argument("--methods", nargs="+", choices=METHODS, default=["msr"],
                     help="One or more methods (default: msr).")
    gen.add_argument("--limit", type=int, help="Use the first N questions.")
    judge = stages.add_parser("judge", parents=[common], help="Complete missing votes for every method in the run.")
    judge.add_argument("--use_chat", action="store_true", help="Use Chat Completions instead of Responses.")
    stages.add_parser("score", parents=[common], help="Summarize all judged methods (offline).")
    args = parser.parse_args(argv)
    predictions = args.run_dir / "predictions.jsonl"
    judged = args.run_dir / "judged.csv"
    if args.stage == "generate":
        from generation.__main__ import main as generate
        cmd = ["--out", str(predictions), "--methods", *args.methods]
        generate(cmd + (["--limit", str(args.limit)] if args.limit is not None else []))
    elif not predictions.is_file():
        parser.error(f"No predictions at {predictions}. Run generate first.")
    elif args.stage == "judge":
        from evaluation.judge_answers import main as judge_answers
        cmd = ["--in_jsonl", str(predictions), "--out_csv", str(judged),
               "--out_jsonl", str(args.run_dir / "judged.jsonl")]
        judge_answers(cmd + (["--use_chat"] if args.use_chat else []))
    else:
        from evaluation.compute_metrics import main as score, parse_bool
        if not judged.is_file():
            parser.error("No completed judgments. Run judge first.")
        # After extending a run, do not report the previous subset as today's score.
        pending = {(r["baseline"], r["question_id"]):
                   (r["eval_type"], r["question"], r["gold_answer"], r["answer"] or "", r["used_tool"])
                   for r in load_predictions(DATA / "msbench.jsonl", predictions)}
        with judged.open(encoding="utf-8", newline="") as stream:
            for row in csv.DictReader(stream):
                key = row["baseline"], row["question_id"]
                actual = (row["eval_type"], row["question"], row["gold_answer"], row["answer"], parse_bool(row["used_tool"]))
                if pending.pop(key, None) != actual:
                    parser.error("Judgments do not match these predictions. Run judge first.")
        if pending:
            parser.error(f"{len(pending)} predictions are not in the judged output yet. Run judge first.")
        score(["--in_csv", str(judged), "--out_csv", str(args.run_dir / "metrics.csv")])


if __name__ == "__main__":
    main()
