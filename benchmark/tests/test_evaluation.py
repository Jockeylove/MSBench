"""Offline checks only: no model requests are made."""
import csv
import json
import sys
import tempfile
import unittest
from types import SimpleNamespace
from unittest.mock import patch
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "evaluation"))
import dataset
import judge_answers as judge
import compute_metrics as metrics


class EvaluationTests(unittest.TestCase):
    def test_data_counts_and_source_boundaries(self):
        items = dataset.read_jsonl(ROOT / "data/msbench.jsonl")
        self.assertEqual(len(items), 900)
        self.assertEqual(len({r["question_id"] for r in items}), 900)
        self.assertEqual(sum(r["eval_type"] == "A" for r in items), 450)
        self.assertEqual(sum(r["eval_type"] == "B" for r in items), 450)
        paths = sorted((ROOT / "data/scenes").glob("*.json"))
        self.assertEqual(len(paths), 45)
        checkpoints = set()
        for path in paths:
            scene = json.loads(path.read_text(encoding="utf-8"))
            self.assertEqual(len(scene["checkpoints"]), 10)
            for cp in scene["checkpoints"]:
                self.assertEqual(cp["memory_corpus"][-16:], cp["short_context"])
                self.assertEqual(len(cp["memory_corpus"]), cp["end_index"] + 1)
                checkpoints.add(cp["checkpoint_id"])
        self.assertEqual(checkpoints, {r["checkpoint_id"] for r in items})

    def test_model_input_does_not_include_targets(self):
        data = dataset.model_input(ROOT / "data", "scene_001_checkpoint_01_recent")
        self.assertEqual(set(data), {"question", "visible_context", "prior_memory"})
        self.assertEqual(len(data["visible_context"]), 16)

    def test_repaired_reference_characters(self):
        items = {r["question_id"]: r for r in dataset.read_jsonl(ROOT / "data/msbench.jsonl")}
        expected = {
            "scene_031_checkpoint_05_prior": ["બાજરી", "キビ"],
            "scene_031_checkpoint_09_prior": ["બાજરી", "キビ"],
            "scene_034_checkpoint_07_recent": ["밖에서 안을 들여다보는 듯한 외로움"],
            "scene_034_checkpoint_09_prior": ["눈에 보이지 않는 벽", "밖에서 안을 들여다보는 듯한 외로움"],
            "scene_034_checkpoint_10_prior": ["밖에서 안을 들여다보는 듯한 외로움"],
        }
        for qid, phrases in expected.items():
            self.assertNotIn("???", items[qid]["gold_answer"])
            for phrase in phrases:
                self.assertIn(phrase, items[qid]["gold_answer"])

    def test_prediction_join(self):
        rows = dataset.load_predictions(ROOT / "data/msbench.jsonl", ROOT / "examples/predictions.jsonl")
        self.assertEqual(len(rows), 2)
        self.assertTrue(all(r["gold_answer"] and r["checkpoint_id"] for r in rows))

    def test_public_question_fields_and_task_types(self):
        items = dataset.read_jsonl(ROOT / "data/msbench.jsonl")
        fields = {"question_id", "scene_id", "checkpoint_id", "eval_type",
                  "question", "gold_answer", "task_type"}
        for row in items:
            self.assertEqual(set(row), fields, row["question_id"])
        self.assertEqual({r["task_type"] for r in items},
                         {"single_detail", "multi_part", "referenced_item", "updated_state"})

    def test_examples_are_format_placeholders(self):
        predictions = dataset.read_jsonl(ROOT / "examples/predictions.jsonl")
        self.assertTrue(all(r["baseline"] == "format_example_only" for r in predictions))
        self.assertTrue(all(r["answer"].startswith("FORMAT EXAMPLE ONLY:") for r in predictions))
        with (ROOT / "examples/judged.csv").open(encoding="utf-8", newline="") as stream:
            rows = list(csv.DictReader(stream))
        self.assertEqual(len(rows), 2)
        self.assertTrue(all(r["llm_label"] == "PARSE_FAIL" and r["llm_label_runs"] == "[]" for r in rows))

    def test_duplicate_and_string_boolean_are_rejected(self):
        row = dataset.read_jsonl(ROOT / "examples/predictions.jsonl")[0]
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "predictions.jsonl"
            path.write_text(json.dumps(row) + "\n" + json.dumps(row) + "\n", encoding="utf-8")
            with self.assertRaises(ValueError):
                dataset.load_predictions(ROOT / "data/msbench.jsonl", path)
            row["used_tool"] = "false"
            path.write_text(json.dumps(row) + "\n", encoding="utf-8")
            with self.assertRaises(ValueError):
                dataset.load_predictions(ROOT / "data/msbench.jsonl", path)

    def test_original_judge_vote_and_label_parsing(self):
        self.assertEqual(judge.majority_vote(["CORRECT", "WRONG", "CORRECT"]), ("CORRECT", True))
        self.assertEqual(judge.majority_vote(["CORRECT", "WRONG", "PARSE_FAIL"]), ("PARSE_FAIL", True))
        self.assertEqual(judge.majority_vote(["PARSE_FAIL"])[0], "PARSE_FAIL")
        self.assertEqual(judge.parse_label('{"label":"CORRECT"}')[0], "CORRECT")
        self.assertEqual(judge.expected_retrieval("A"), False)
        self.assertEqual(judge.expected_retrieval("B"), True)

    def test_original_metric_functions(self):
        self.assertAlmostEqual(metrics.safe_ratio(3, 5), 0.6)
        self.assertEqual(metrics.parse_bool("False"), False)
        self.assertEqual(metrics.expected_retrieval("A"), False)
        self.assertEqual(metrics.expected_retrieval("B"), True)

    def test_judge_cli_with_mocked_api(self):
        # Test ID joins and output columns without making any network requests.
        with tempfile.TemporaryDirectory() as directory:
            csv_path = Path(directory) / "judged.csv"
            json_path = Path(directory) / "judged.jsonl"
            argv = ["judge_answers.py", "--dataset", str(ROOT / "data/msbench.jsonl"),
                    "--in_jsonl", str(ROOT / "examples/predictions.jsonl"),
                    "--out_csv", str(csv_path), "--out_jsonl", str(json_path)]
            response = SimpleNamespace(output=[], output_text='{"label":"CORRECT"}')
            with patch.object(sys, "argv", argv), patch.dict("os.environ", {"OPENAI_API_KEY": "offline-test"}), \
                 patch.object(judge, "OpenAI"), patch.object(judge.httpx, "Client"), \
                 patch.object(judge, "create_response", return_value=response) as request:
                judge.main()
            rows = dataset.read_jsonl(json_path)
            self.assertEqual(len(rows), 2)
            self.assertEqual(rows[0]["question_id"], "scene_001_checkpoint_01_recent")
            self.assertEqual(rows[1]["checkpoint_id"], "scene_001_checkpoint_01")
            self.assertEqual(request.call_count, 6)
            self.assertEqual(rows[0]["llm_label_runs"], ["CORRECT"] * 3)
            self.assertIn("question_id", csv_path.read_text(encoding="utf-8").splitlines()[0])


if __name__ == "__main__":
    unittest.main()
