"""Offline interruption and replay tests. Exercise the real four policies, with fake service replies."""
import csv
import io
import json
import os
import sqlite3
import subprocess
import sys
import tempfile
import unittest
from collections import Counter
from contextlib import ExitStack, closing, redirect_stderr, redirect_stdout
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
import generation
import msbench
from evaluation import judge_answers as judge
from evaluation.dataset import read_jsonl
from generation import __main__ as gen


def response(text="", output=()):
    return SimpleNamespace(status="completed", output=output, output_text=text)


class OfflineRun(unittest.TestCase):
    def setUp(self):
        stack = self.stack = ExitStack()
        self.addCleanup(stack.close)
        self.root = Path(stack.enter_context(tempfile.TemporaryDirectory()))
        self.run = self.root / "run"
        stack.enter_context(redirect_stdout(io.StringIO()))
        stack.enter_context(redirect_stderr(io.StringIO()))
        stack.enter_context(patch.dict(os.environ, {"OPENAI_API_KEY": "offline-test", "OPENAI_BASE_URL": ""}))
        stack.enter_context(patch("socket.socket.connect", side_effect=AssertionError("network is forbidden")))
        self.sdk = stack.enter_context(patch.object(gen, "OpenAI"))
        self.judge_sdk = stack.enter_context(patch.object(judge, "OpenAI"))
        stack.enter_context(patch.object(judge.httpx, "Client"))
        client = self.sdk.return_value.__enter__.return_value
        client.responses.create.side_effect = self.chat
        client.embeddings.create.return_value = SimpleNamespace(data=[SimpleNamespace(embedding=[1., 0.])])
        self.attempts, self.finished, self.voted = [], [], Counter()
        self.break_generation = self.break_vote = None
        def track(sample, method, invoke, embed):
            self.current = (method, sample.question_id)
            self.attempts.append(self.current)
            result = generation.run_method(sample, method, invoke, embed)
            self.finished.append(self.current)
            return result
        stack.enter_context(patch.object(gen, "run_method", side_effect=track))
        self.vote_request = stack.enter_context(patch.object(judge, "create_response", side_effect=self.vote))

    def cli(self, command, *args):
        msbench.main([command, "--run-dir", str(self.run), *args])

    def chat(self, **kwargs):
        if len(self.finished) == self.break_generation:
            self.break_generation = None
            raise KeyboardInterrupt("simulated interrupted generation")
        method, qid = self.current
        prior = qid.endswith("_prior")
        messages = [part["text"] for msg in kwargs["input"] for part in msg["content"]
                    if isinstance(part, dict) and "text" in part]
        prompt = "\n".join(messages)
        if "\nALLOWED IDS:\n" in prompt:
            ids = json.loads(prompt.split("\nALLOWED IDS:\n")[1].split("\n\nVISIBLE EVIDENCE:")[0])
            atom = {"atom_id": "A1", "text": "fixture fact",
                    "visible_evidence_ids": [] if prior else ids["visible_evidence_ids"][:1],
                    "preview_evidence_ids": ids["preview_evidence_ids"][:1] if prior else []}
            return response(json.dumps({"atoms": [atom]}))
        if method == "prompted_gate" and "tools" in kwargs and prior:
            return response(output=[{"type": "function_call", "call_id": "1",
                                     "name": "retrieve_memory", "arguments": '{"query":"fixture","top_k":1}'}])
        return response(f"fixture answer {method} {qid}")

    def vote(self, _client, **kwargs):
        if self.break_vote is not None and sum(self.voted.values()) == self.break_vote:
            self.break_vote = None
            raise KeyboardInterrupt("simulated interrupted vote")
        self.assertEqual((kwargs["model"], kwargs["temperature"]), ("gpt-4o-mini", 0))
        prompt = kwargs["input"][0]["content"][0]["text"]
        self.voted[prompt] += 1
        n = self.voted[prompt]
        if n == 2:
            return response("no label")   # A completed PARSE_FAIL vote must also be reused.
        label = "WRONG" if "fixture answer rag " in prompt else "CORRECT"
        return response(json.dumps({"label": label, "reason": f"offline ballot {n}"}))

    def test_interrupted_four_method_run_equals_uninterrupted(self):
        args = ("--methods", *generation.METHODS, "--limit", "2")
        self.break_generation = 3
        with self.assertRaises(KeyboardInterrupt):
            self.cli("generate", *args)
        first = self.finished.copy()
        predictions = self.run / "predictions.jsonl"
        self.assertEqual(len(read_jsonl(predictions)), 3)
        self.cli("generate", *args)
        self.assertEqual(len(self.finished), 8)
        self.assertEqual(len(set(self.finished)), 8)
        self.assertEqual([self.attempts.count(key) for key in first], [1, 1, 1])
        pairs = {(r["baseline"], r["question_id"].split("_")[-1]): r["used_tool"] for r in read_jsonl(predictions)}
        self.assertEqual(pairs, {(m, q): m == "rag" or (m != "no_memory" and q == "prior")
                                 for m in generation.METHODS for q in ("recent", "prior")})

        self.break_vote = 5
        with self.assertRaises(KeyboardInterrupt):
            self.cli("judge")
        with closing(sqlite3.connect(self.run / "judged.votes.sqlite3")) as db:
            self.assertEqual(db.execute("SELECT COUNT(*) FROM votes").fetchone()[0], 5)
        self.assertFalse((self.run / "judged.csv").exists())
        previous_requests = self.vote_request.call_count
        self.cli("judge")
        self.assertEqual(self.vote_request.call_count - previous_requests, 19)
        self.assertEqual(list(self.voted.values()), [3] * 8)
        self.cli("score")
        with (self.run / "metrics.csv").open(encoding="utf-8", newline="") as stream:
            summary = list(csv.DictReader(stream))
        self.assertEqual(len(summary), 12)
        overall = {r["baseline"]: (r["n"], r["acc"], r["retrieval_acc"]) for r in summary if r["eval_type"] == "AB"}
        self.assertEqual(overall, {"msr": ("2", "1.000", "1.000"), "prompted_gate": ("2", "1.000", "1.000"),
                                   "no_memory": ("2", "1.000", "0.500"), "rag": ("2", "0.000", "0.500")})
        files = ("predictions.jsonl", "judged.jsonl", "judged.csv", "metrics.csv")
        resumed = [(self.run / f).read_bytes() for f in files]
        with patch.dict(os.environ, {"OPENAI_API_KEY": ""}):
            self.sdk.reset_mock()
            self.judge_sdk.reset_mock()
            self.cli("generate", *args)
            self.cli("judge")
            self.cli("score")
            self.sdk.assert_not_called()
            self.judge_sdk.assert_not_called()
        self.run = self.root / "uninterrupted"
        self.voted.clear()
        self.cli("generate", *args)
        self.cli("judge")
        self.cli("score")
        self.assertEqual(resumed, [(self.run / f).read_bytes() for f in files])

    def test_extending_limit_and_switching_methods(self):
        self.cli("generate", "--limit", "1")  # Default is MSR.
        self.cli("judge")
        self.cli("generate", "--methods", "rag", "msr", "--limit", "2")
        self.assertEqual(len(self.finished), 4)
        self.assertEqual(len(set(self.finished)), 4)
        with self.assertRaises(SystemExit):
            self.cli("score")   # The old export is missing the three new answers.
        self.cli("judge")
        self.assertEqual(sum(self.voted.values()), 12)
        self.assertEqual(len(self.voted), 4)
        self.cli("score")

    def test_old_outputs_and_exact_vote_inputs(self):
        self.cli("generate", "--methods", "no_memory", "--limit", "2")
        self.cli("judge")
        old = read_jsonl(self.run / "judged.jsonl")
        # Same formats as the earlier standalone scripts, before sidecars existed.
        (self.run / "judged.votes.sqlite3").unlink()
        (self.run / "predictions.jsonl.inputs.json").unlink()
        self.sdk.reset_mock()
        self.judge_sdk.reset_mock()
        self.cli("generate", "--methods", "no_memory", "--limit", "2")
        self.cli("judge")
        self.sdk.assert_not_called()
        self.judge_sdk.assert_not_called()
        self.assertEqual(old, read_jsonl(self.run / "judged.jsonl"))
        path = self.run / "predictions.jsonl"
        rows = read_jsonl(path)
        rows[1]["answer"] = "a different submitted answer"
        path.write_text("".join(json.dumps(r) + "\n" for r in rows), encoding="utf-8")
        n = self.vote_request.call_count
        self.cli("judge")
        self.assertEqual(self.vote_request.call_count - n, 3)
        with self.assertRaisesRegex(ValueError, "settings changed"):
            self.cli("judge", "--use_chat")

    def test_empty_answers_do_not_need_a_key(self):
        self.run.mkdir()
        row = {"baseline": "custom", "question_id": "scene_001_checkpoint_01_recent",
               "answer": None, "used_tool": False}
        (self.run / "predictions.jsonl").write_text(json.dumps(row), encoding="utf-8")
        with patch.dict(os.environ, {"OPENAI_API_KEY": ""}):
            self.cli("judge")
            self.cli("score")
        self.assertEqual(read_jsonl(self.run / "judged.jsonl")[0]["llm_label_runs"], ["WRONG"])
        self.judge_sdk.assert_not_called()

    def test_old_complete_csv_and_interrupted_json_do_not_repeat_votes(self):
        self.cli("generate", "--methods", "rag", "--limit", "2")
        self.cli("judge")
        ledger = self.run / "judged.votes.sqlite3"
        path = self.run / "judged.jsonl"
        committed, _ = path.read_bytes().splitlines()
        old = read_jsonl(path)
        ledger.unlink()
        path.write_bytes(committed + b'\n{"baseline":"ra')
        self.judge_sdk.reset_mock()
        self.cli("judge")
        self.judge_sdk.assert_not_called()
        imported = read_jsonl(path)
        self.assertEqual(imported[0], old[0])
        self.assertEqual(imported[1]["llm_label_runs"], old[1]["llm_label_runs"])
        self.assertEqual(imported[1]["llm_raw_runs"], [None] * 3)

    def test_torn_prediction_tail_preserves_completed_answer(self):
        self.cli("generate", "--methods", "no_memory", "--limit", "1")
        with (self.run / "predictions.jsonl").open("ab") as stream:
            stream.write(b'{"question_id":"partial')
        self.cli("generate", "--methods", "no_memory", "--limit", "2")
        self.assertEqual(len(set(self.finished)), len(self.finished))
        self.assertEqual(len(read_jsonl(self.run / "predictions.jsonl")), 2)

    def test_changed_gold_reuses_generation_but_changed_context_does_not(self):
        qid = "scene_001_checkpoint_01_recent"
        turns = [{"role": "user", "content": "original fixture input"}]
        sample = generation.Sample(qid, "fixture question?", turns, [])
        item = {"scene_id": "scene_001", "checkpoint_id": "scene_001_checkpoint_01", "gold_answer": "first"}
        with patch.object(gen, "load_samples", return_value=({qid: sample}, {qid: item})):
            self.cli("generate", "--methods", "no_memory")
            self.sdk.reset_mock()
            item["gold_answer"] = "corrected reference"
            self.cli("generate", "--methods", "no_memory")
            turns[0]["content"] = "different visible evidence"
            with self.assertRaisesRegex(ValueError, "Generation inputs"):
                self.cli("generate", "--methods", "no_memory")
            self.sdk.assert_not_called()

    def test_votes_survive_process_exit_without_python_cleanup(self):
        self.cli("generate", "--methods", "no_memory", "--limit", "1")
        child = """
import os, runpy, socket, sys
from types import SimpleNamespace
from unittest.mock import patch
from evaluation import judge_answers as judge
calls = 0
def vote(*args, **kwargs):
    global calls
    calls += 1
    if calls == 3:
        os._exit(71)
    return SimpleNamespace(output=[], output_text='{"label":"CORRECT"}')
sys.argv = ["msbench", "judge", "--run-dir", sys.argv[1]]
with patch.object(socket.socket, "connect", side_effect=AssertionError("network forbidden")), \\
     patch.object(judge, "OpenAI"), patch.object(judge, "create_response", side_effect=vote):
    runpy.run_module("msbench", run_name="__main__")
"""
        child_run = subprocess.run([sys.executable, "-c", child, str(self.run)], cwd=ROOT,
                                   capture_output=True, text=True, timeout=30)
        self.assertEqual(child_run.returncode, 71, child_run.stderr)
        self.cli("judge")
        self.assertEqual(self.vote_request.call_count, 1)
        self.assertEqual(read_jsonl(self.run / "judged.jsonl")[0]["llm_label_runs"], ["CORRECT"] * 3)


if __name__ == "__main__":
    unittest.main()
