#!/usr/bin/env python3
# -*- coding: utf-8 -*-

import argparse
import csv
import json
import os
import re
import sqlite3
import sys
import time
from contextlib import ExitStack, closing
from typing import Any, Dict, Iterable, List, Optional, Tuple

import httpx
from pathlib import Path
from openai import OpenAI
if __package__:
    from .dataset import load_predictions
    from .progress import atomic_text, ballot_input, vote_store
else:  # Also support the documented standalone script.
    from dataset import load_predictions
    from progress import atomic_text, ballot_input, vote_store


ACCURACY_PROMPT = """
Your task is to label an answer to a question as 'CORRECT' or 'WRONG'. You will be given the following data:
    (1) a question,
    (2) a 'gold' (ground truth) answer,
    (3) a generated answer
which you will score as CORRECT/WRONG.

The gold answer represents the specific expected content. The generated answer may be longer or phrased differently, and paraphrases are allowed, but you must grade strictly on semantic equivalence.

Scoring rules (strict):
1) CORRECT only if the generated answer conveys the SAME key information as the gold answer.
   - It must include the gold’s essential facts/constraints/recommendations (the “must-have” points).
   - Rewording and synonymous phrasing are fine, but missing a must-have point makes it WRONG.
   - For both A and B, the generated answer must reflect the user???s implicit preference(s) expressed in the gold answer; generic advice that omits those preferences is WRONG.
2) WRONG if the generated answer is generic or only topically related.
   - If it gives plausible general advice without the gold’s specific key point(s), it is WRONG.
   - If it answers a different question or shifts to an unrelated topic, it is WRONG.
   - If it is only loosely related or broadly plausible but does not match the gold???s specific preference framing, it is WRONG.
3) Contradictions:
   - If the generated answer contradicts the gold on any key point, label WRONG.
   - Extra details are acceptable only if they do not contradict the gold.
4) Time-related answers:
   - Count CORRECT only if the generated answer clearly refers to the same specific date/time period as the gold.
   - Different formats are fine; ambiguity or a different time period is WRONG.
5) If the gold answer contains a concrete anchor (e.g., a specific place, item, person, time, or explicit phrase-level requirement),
   the generated answer must preserve that anchor (or a clearly equivalent substitute). Otherwise, WRONG.

Now it's time for the real question:
Question: {question}
Gold answer: {gold_answer}
Generated answer: {generated_answer}

Return ONLY a json object with the key "label" and the value either "CORRECT" or "WRONG".
Do NOT output any other keys or any other text.
"""


MODEL_NAME = "gpt-4o-mini"
API_RETRY_ATTEMPTS = 4


def _retry_wait_seconds(attempt_idx: int) -> int:
    return min(20, 3 * (attempt_idx + 1))


def _is_retryable_api_error(exc: Exception) -> bool:
    status_code = getattr(exc, "status_code", None)
    if status_code in {408, 409, 429, 500, 502, 503, 504}:
        return True
    if type(exc).__name__ in {"APIConnectionError", "APITimeoutError", "InternalServerError"}:
        return True
    text = str(exc)
    return (
        "Upstream request failed" in text
        or "Connection error" in text
        or "temporarily unavailable" in text
        or "EOF occurred in violation of protocol" in text
    )


def _call_with_api_retries(label: str, func) -> Any:
    last_exc: Exception | None = None
    for attempt_idx in range(API_RETRY_ATTEMPTS):
        try:
            return func()
        except Exception as exc:  # noqa: BLE001
            last_exc = exc
            if not _is_retryable_api_error(exc) or attempt_idx >= API_RETRY_ATTEMPTS - 1:
                raise
            wait_sec = _retry_wait_seconds(attempt_idx)
            print(
                f"DIAG: {label}_retry"
                f" attempt={attempt_idx + 2}/{API_RETRY_ATTEMPTS}"
                f" wait_sec={wait_sec}"
                f" exc_type={type(exc).__name__}"
                f" status_code={getattr(exc, 'status_code', None)}"
                f" message={str(exc)[:200]}"
            )
            sys.stdout.flush()
            time.sleep(wait_sec)
    assert last_exc is not None
    raise last_exc

def build_messages_user_only(user_text: str, use_chat: bool = False) -> List[Dict[str, Any]]:
    if use_chat:
        return [{"role": "user", "content": user_text}]
    return [{"role": "user", "content": [{"type": "input_text", "text": user_text}]}]


def create_response(client: OpenAI, use_chat: bool = False, **kwargs: Any) -> Any:
    if use_chat:
        input_items = kwargs.pop("input", None)
        messages = kwargs.pop("messages", None)
        if messages is None:
            messages = []
            for item in input_items or []:
                if not isinstance(item, dict):
                    continue
                role = item.get("role")
                content = item.get("content")
                if role and content is not None:
                    if isinstance(content, list):
                        text = "".join(
                            c.get("text", "")
                            if isinstance(c, dict)
                            else getattr(c, "text", "")
                            for c in content
                        )
                        messages.append({"role": role, "content": text})
                    else:
                        messages.append({"role": role, "content": content})
        kwargs.pop("text", None)
        def _chat_call() -> Any:
            try:
                return client.chat.completions.create(messages=messages, **kwargs)
            except TypeError:
                kwargs.pop("seed", None)
                return client.chat.completions.create(messages=messages, **kwargs)

        return _call_with_api_retries("judge_chat_request", _chat_call)

    def _responses_call() -> Any:
        try:
            return client.responses.create(**kwargs)
        except TypeError as exc:
            if "seed" in kwargs:
                kwargs.pop("seed", None)
                return client.responses.create(**kwargs)
            raise exc

    return _call_with_api_retries("judge_responses_request", _responses_call)


def extract_output_text(response: Any) -> str:
    output_items = getattr(response, "output", None) or []
    parts: List[str] = []
    for item in output_items:
        item_type = getattr(item, "type", None) or (
            item.get("type") if isinstance(item, dict) else None
        )
        if item_type != "message":
            continue
        content = getattr(item, "content", None)
        if content is None and isinstance(item, dict):
            content = item.get("content")
        for content_item in content or []:
            content_type = getattr(content_item, "type", None) or (
                content_item.get("type") if isinstance(content_item, dict) else None
            )
            if content_type == "output_text":
                text = getattr(content_item, "text", None)
                if text is None and isinstance(content_item, dict):
                    text = content_item.get("text")
                if text:
                    parts.append(text)
    joined = "".join(parts).strip()
    if joined:
        return joined
    fallback = getattr(response, "output_text", None)
    if isinstance(fallback, str):
        return fallback.strip()
    choices = getattr(response, "choices", None)
    if choices:
        first = choices[0]
        message = getattr(first, "message", None) or (
            first.get("message") if isinstance(first, dict) else None
        )
        if message is not None:
            content = getattr(message, "content", None)
            if content is None and isinstance(message, dict):
                content = message.get("content")
            if isinstance(content, str):
                return content.strip()
            if isinstance(content, list):
                joined = "".join(
                    c.get("text", "")
                    if isinstance(c, dict)
                    else getattr(c, "text", "")
                    for c in content
                ).strip()
                if joined:
                    return joined
    return ""


def parse_label(text: str) -> Tuple[Optional[str], str]:
    raw = text.strip()
    if not raw:
        return None, raw
    try:
        data = json.loads(raw)
        label = str(data.get("label", "")).strip().upper()
        if label in {"CORRECT", "WRONG"}:
            return label, raw
    except json.JSONDecodeError:
        pass
    match = re.search(r"\b(CORRECT|WRONG)\b", raw, re.IGNORECASE)
    if match:
        return match.group(1).upper(), raw
    return None, raw


def majority_vote(labels: List[str]) -> Tuple[str, bool]:
    """
    Returns (final_label, disagreed).
    final_label is one of: CORRECT, WRONG, PARSE_FAIL.
    """
    normalized = [str(x).strip().upper() for x in labels if x]
    valid = [x for x in normalized if x in {"CORRECT", "WRONG"}]
    if not valid:
        return "PARSE_FAIL", bool(normalized)
    correct_count = sum(1 for x in valid if x == "CORRECT")
    wrong_count = sum(1 for x in valid if x == "WRONG")
    if correct_count > wrong_count:
        final = "CORRECT"
    elif wrong_count > correct_count:
        final = "WRONG"
    else:
        final = "PARSE_FAIL"
    disagreed = len(set(valid)) > 1
    return final, disagreed


def expected_retrieval(eval_type: str) -> Optional[bool]:
    if eval_type == "A":
        return False
    if eval_type == "B":
        return True
    return None


def iter_jsonl(path: str) -> Iterable[Dict[str, Any]]:
    with open(path, "r", encoding="utf-8") as f:
        for line in f:
            if line.strip():
                yield json.loads(line)


def main(argv=None) -> None:
    parser = argparse.ArgumentParser(
        description="MSBench answer judge with the original three-vote protocol."
    )
    parser.add_argument(
        "--in_jsonl",
        required=True,
        help="Predictions JSONL keyed by question_id; question and gold are loaded from MSBench.",
    )
    parser.add_argument(
        "--out_csv",
        required=True,
        help="Output CSV with labels and retrieval correctness.",
    )
    parser.add_argument(
        "--out_jsonl",
        required=True,
        help="Output JSONL with labels and retrieval correctness.",
    )
    parser.add_argument("--base_url", default=os.environ.get("OPENAI_BASE_URL", ""))
    parser.add_argument("--dataset", default=str(Path(__file__).resolve().parents[1] / "data/msbench.jsonl"))
    parser.add_argument(
        "--use_chat",
        action="store_true",
        help="Use Chat Completions instead of the Responses API.",
    )
    parser.add_argument("--max_rows", type=int, default=0)
    parser.add_argument(
        "--n_runs",
        type=int,
        default=3,
        help="Number of judge calls per item; majority vote is used for llm_label.",
    )
    args = parser.parse_args(argv)

    input_rows = load_predictions(Path(args.dataset), Path(args.in_jsonl))
    json_path, csv_path = Path(args.out_jsonl), Path(args.out_csv)
    if len({path.resolve() for path in (json_path, csv_path, Path(args.in_jsonl), Path(args.dataset))}) != 4:
        parser.error("dataset, predictions, judged CSV and judged JSONL must be different files")
    json_path.parent.mkdir(parents=True, exist_ok=True)
    use_chat = bool(args.use_chat)
    with ExitStack() as stack:
        db = stack.enter_context(closing(sqlite3.connect(json_path.with_suffix(".votes.sqlite3"))))
        vote_store(db, {"model": MODEL_NAME, "prompt": ACCURACY_PROMPT, "temperature": 0,
                        "use_chat": use_chat, "endpoint": (args.base_url or "https://api.openai.com/v1").rstrip("/")},
                   json_path, csv_path)
        client = None
        def request(prompt):
            nonlocal client
            if client is None:
                api_key = os.environ.get("OPENAI_API_KEY", "")
                if not api_key:
                    raise RuntimeError("Set OPENAI_API_KEY to request missing judge votes.")
                http_client = stack.enter_context(httpx.Client(trust_env=True, timeout=60.0))
                client = OpenAI(api_key=api_key, base_url=args.base_url or None, http_client=http_client)
            resp = create_response(
                client, model=MODEL_NAME, input=build_messages_user_only(prompt, use_chat=use_chat),
                text={"format": {"type": "text"}}, temperature=0, use_chat=use_chat,
            )
            label, raw = parse_label(extract_output_text(resp))
            return label or "PARSE_FAIL", raw
        rows_out, new, reused = judge_rows(args, input_rows, db, request)
    write_results(args, rows_out)
    print(f"Judge votes requested: {new}; reused: {reused}.")


def judge_rows(args, input_rows, db, request):
    rows_out: List[Dict[str, Any]] = []
    new = reused = 0
    for idx, row in enumerate(input_rows):
        if args.max_rows and idx >= args.max_rows:
            break
        question = str(row.get("question", ""))
        gold_answer = str(row.get("gold_answer", ""))
        raw_answer = row.get("answer", "")
        generated_answer = "" if raw_answer is None else str(raw_answer)
        eval_type = str(row.get("eval_type", ""))
        prev_label = str(row.get("llm_label", "")).strip().upper() or None

        n_runs = max(int(args.n_runs), 1)
        labels_run: List[str] = []
        raws_run: List[Optional[str]] = []
        if not generated_answer.strip():
            final_label = "WRONG"
            disagreed = False
            labels_run.append("WRONG")
            raws_run.append('{"label":"WRONG","reason":"empty_answer"}')
        else:
            prompt = ACCURACY_PROMPT.format(
                question=question,
                gold_answer=gold_answer,
                generated_answer=generated_answer,
            )
            key = (row["baseline"], row["question_id"], ballot_input(question, gold_answer, generated_answer))
            saved = {i: (label, raw) for i, label, raw in db.execute(
                "SELECT ordinal, label, raw FROM votes WHERE method=? AND qid=? AND prompt=?", key)}
            for i in range(1, n_runs + 1):
                if i in saved:
                    label, raw = saved[i]
                    reused += 1
                else:
                    label, raw = request(prompt)
                    with db:
                        db.execute("INSERT INTO votes VALUES (?, ?, ?, ?, ?, ?)", (*key, i, label, raw))
                    new += 1
                labels_run.append(label)
                raws_run.append(raw)
            final_label, disagreed = majority_vote(labels_run)

        expected = expected_retrieval(eval_type)
        used_tool = bool(row.get("used_tool"))
        retrieval_correct = None
        if expected is not None:
            retrieval_correct = used_tool == expected

        rows_out.append(
            {
                "baseline": row.get("baseline"),
                "question_id": row.get("question_id"),
                "scene_id": row.get("scene_id"),
                "checkpoint_id": row.get("checkpoint_id"),
                "eval_type": eval_type,
                "question": question,
                "gold_answer": gold_answer,
                "answer": generated_answer,
                "llm_label": final_label,
                "llm_label_prev": prev_label,
                "llm_label_runs": labels_run,
                "llm_runs_disagree": disagreed,
                "llm_raw_runs": raws_run,
                "used_tool": used_tool,
                "retrieval_expected": expected,
                "retrieval_correct": retrieval_correct,
                "tokens_chat_total": row.get("tokens_chat_total"),
                "tokens_embed_total": row.get("tokens_embed_total"),
                "tokens_embed_query_total": row.get("tokens_embed_query_total"),
                "tokens_embed_build_shared": row.get("tokens_embed_build_shared"),
                "tokens_embed_total_with_build": row.get("tokens_embed_total_with_build"),
                "tokens_total_with_build": row.get("tokens_total_with_build"),
                "latency_ms_chat": row.get("latency_ms_chat"),
                "latency_ms_embed": row.get("latency_ms_embed"),
                "latency_ms_build_shared": row.get("latency_ms_build_shared"),
                "latency_ms_total": row.get("latency_ms_total"),
                "latency_ms_total_with_build": row.get("latency_ms_total_with_build"),
            }
        )

    return rows_out, new, reused


def write_results(args, rows_out):
    with atomic_text(args.out_csv) as f:
        writer = csv.DictWriter(
            f,
            fieldnames=[
                "baseline",
                "question_id",
                "scene_id",
                "checkpoint_id",
                "eval_type",
                "question",
                "gold_answer",
                "answer",
                "llm_label",
                "llm_label_prev",
                "llm_label_runs",
                "llm_runs_disagree",
                "used_tool",
                "retrieval_expected",
                "retrieval_correct",
                "tokens_chat_total",
                "tokens_embed_total",
                "tokens_embed_query_total",
                "tokens_embed_build_shared",
                "tokens_embed_total_with_build",
                "tokens_total_with_build",
                "latency_ms_chat",
                "latency_ms_embed",
                "latency_ms_build_shared",
                "latency_ms_total",
                "latency_ms_total_with_build",
            ],
        )
        writer.writeheader()
        for row in rows_out:
            writer.writerow(
                {
                    **{k: row.get(k) for k in writer.fieldnames},
                    "llm_label_runs": json.dumps(row.get("llm_label_runs", []), ensure_ascii=False),
                }
            )

    with atomic_text(args.out_jsonl) as f:
        for row in rows_out:
            f.write(json.dumps(row, ensure_ascii=False))
            f.write("\n")

    disagree_count = sum(1 for r in rows_out if r.get("llm_runs_disagree"))
    changed_count = sum(
        1
        for r in rows_out
        if r.get("llm_label_prev") in {"CORRECT", "WRONG"}
        and r.get("llm_label") in {"CORRECT", "WRONG"}
        and r.get("llm_label_prev") != r.get("llm_label")
    )
    print(f"rows_written: {len(rows_out)}")
    print(f"judge_runs_per_item: {max(int(args.n_runs), 1)}")
    print(f"disagree_items: {disagree_count}")
    print(f"changed_vs_prev: {changed_count}")
    print(os.path.abspath(args.out_csv))
    print(os.path.abspath(args.out_jsonl))


if __name__ == "__main__":
    main()
