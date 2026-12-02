"""Verify the public four-method entry point without a live key or model call."""
import json
from pathlib import Path
import sys
import tempfile
from types import SimpleNamespace
import unittest
from unittest.mock import patch

BENCH = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BENCH))
import generation
from generation.__main__ import main


def response(text):
    return SimpleNamespace(output=[], output_text=text, status="completed")


class PublicMethods(unittest.TestCase):
    def setUp(self):
        self.visible = [{"role": "user", "content": f"visible-number-{i:02}"} for i in range(16)]
        self.prior = [{"role": "user", "content": f"old-number-{i:02}"} for i in range(19)]
        self.sample = generation.Sample("offline", "Question?", self.visible, self.prior)

    def test_rag_ranks_visible_and_prior_but_does_not_append_window(self):
        sent = []

        def invoke(**kwargs):
            sent.append(kwargs["input"])
            return response("an answer")

        def embed(text):
            return [1, 0] if text == self.sample.question or text.startswith("old-") or text == "visible-number-00" else [0, 1]

        result = generation.run_method(self.sample, "rag", invoke, embed)
        self.assertTrue(result["used_tool"])
        self.assertEqual([x["idx"] for x in result["retrieved_items"]], list(range(20)))
        self.assertIn("visible-number-00", json.dumps(sent))
        self.assertNotIn("visible-number-15", json.dumps(sent))

    def test_gate_prior_answer_has_no_visible_turn(self):
        requests = []

        def invoke(**kwargs):
            requests.append(kwargs)
            if len(requests) == 1:
                return SimpleNamespace(output_text="", output=[{"type": "function_call", "call_id": "1",
                    "name": "retrieve_memory", "arguments": '{"query":"old","top_k":1}'}])
            return response("an answer")

        result = generation.run_method(self.sample, "prompted_gate", invoke, lambda _: [1, 0])
        self.assertTrue(result["used_tool"])
        self.assertEqual(len(requests), 2)
        self.assertIn("visible-number-15", json.dumps(requests[0]))
        self.assertNotIn("visible-number-", json.dumps(requests[1]))
        self.assertIn("old-number-", json.dumps(requests[1]))

    def test_msr_uses_only_the_routed_source_for_final_answer(self):
        sample = generation.Sample("offline", "Question?", self.visible, self.prior[:2])
        for prior in (True, False):
            with self.subTest(prior=prior):
                requests = []
                atom = {"atom_id": "A1", "text": "requested fact",
                        "visible_evidence_ids": [] if prior else ["visible:0"],
                        "preview_evidence_ids": ["preview:corpus:1"] if prior else []}

                def invoke(**kwargs):
                    requests.append(kwargs["input"])
                    return response(json.dumps({"atoms": [atom]}) if len(requests) == 1 else "an answer")

                r = generation.run_method(sample, "msr", invoke, lambda _: [1, 0])
                self.assertEqual(r["used_tool"], prior)
                self.assertEqual(len(requests), 2)
                self.assertIn("old-number-" if prior else "visible-number-", json.dumps(requests[1]))
                self.assertNotIn("visible-number-" if prior else "old-number-", json.dumps(requests[1]))

    def test_public_cli_emits_judge_schema_without_exposing_question_id(self):
        with tempfile.TemporaryDirectory() as directory, patch("generation.__main__.OpenAI") as sdk:
            path = Path(directory) / "predictions.jsonl"
            client = sdk.return_value.__enter__.return_value
            client.responses.create.return_value = response("test answer")
            main(["--methods", "no_memory", "--limit", "1", "--out", str(path)])
            row = json.loads(path.read_text(encoding="utf-8"))
            self.assertEqual(row, {"question_id": "scene_001_checkpoint_01_recent",
                                   "baseline": "no_memory", "answer": "test answer", "used_tool": False})
            client.embeddings.create.assert_not_called()
            self.assertNotIn(row["question_id"], json.dumps(client.responses.create.call_args.kwargs))


if __name__ == "__main__":
    unittest.main()
