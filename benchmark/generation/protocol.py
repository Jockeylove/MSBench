"""Strict binary source execution with frozen historical prompts.

Callers provide chat/embedding functions explicitly. There is no API client,
environment loading, score computation, or automatic experiment launcher here.
"""
from __future__ import annotations

import json
from dataclasses import dataclass
from pathlib import Path
from typing import Callable

from . import historical_core as core

CONFIG = json.loads(Path(__file__).with_name("config.json").read_text(encoding="utf-8"))
METHODS = ("no_memory", "rag", "prompted_gate", "msr")
HISTORICAL_NAMES = {
    "no_memory": "never_recall",
    "rag": "always_recall",
    "prompted_gate": "vanilla_tool",
    "msr": "msr_voi_evidence_gate_explicit_gain_oneshot_v12",
}


@dataclass(frozen=True)
class Sample:
    question_id: str
    question: str
    visible: list[dict]
    prior: list[dict]


def read_jsonl(path):
    return [json.loads(line) for line in Path(path).read_text(encoding="utf-8").splitlines() if line.strip()]


def load_samples(data_dir):
    """Return model inputs separately from evaluation targets."""
    data_dir = Path(data_dir)
    items = read_jsonl(data_dir / "msbench.jsonl")
    scenes = {p.stem: json.loads(p.read_text(encoding="utf-8"))
              for p in (data_dir / "scenes").glob("*.json")}
    checkpoints = {cp["checkpoint_id"]: cp for scene in scenes.values() for cp in scene["checkpoints"]}
    samples = {}
    for item in items:
        cp = checkpoints[item["checkpoint_id"]]
        visible, corpus = cp["short_context"], cp["memory_corpus"]
        assert len(visible) == CONFIG["window_messages"] and corpus[-len(visible):] == visible
        assert cp["end_index"] + 1 == len(corpus)
        qid = item["question_id"]
        assert qid not in samples
        samples[qid] = Sample(qid, item["question"], visible, corpus[:-len(visible)])
    return samples, {i["question_id"]: i for i in items}


def msr_messages(messages):
    """The historical MSR loader strips message edges (not baseline behavior)."""
    result = [{"role": str(m.get("role", "user") or "user").strip() or "user",
               "content": str(m.get("content", "")).strip()} for m in messages]
    assert all(m["content"] for m in result), "Empty scene turn would change source indices"
    return result


def retrieval_pool(sample, embed: Callable, *, msr=False):
    # MSR's monitor needs the complete split to identify visible support. Its
    # frozen core excludes the visible suffix for preview AND prior retrieval.
    messages = msr_messages(sample.prior + sample.visible) if msr else sample.prior
    pool = []
    for i, m in enumerate(messages):
        item = {"idx": f"corpus:{i}" if msr else i, "role": m["role"],
                "content": m["content"], "embedding": embed(m["content"])}
        if msr:
            source = "raw" if i < len(sample.prior) else "working"
            item.update(primary_source=source, supporting_sources=[source], metadata={
                "message_index": i, "base_source": "corpus", "visible_start": len(sample.prior),
                "corpus_length": len(messages)})
        pool.append(item)
    return pool


def visible_answer_messages(sample):
    return core.build_answer_messages(sample.visible, "", sample.question, include_short_context=True)


def prior_answer_messages(sample, retrieved, *, msr=False):
    for item in retrieved:
        i = int(str(item["idx"]).split(":")[-1])
        assert 0 <= i < len(sample.prior), "Visible or future evidence in prior answer"
        expected = msr_messages([sample.prior[i]])[0] if msr else sample.prior[i]
        assert item["role"] == expected["role"] and item["content"] == expected["content"]
    text = core.format_support_exchange_retrieved(retrieved) if msr else core.format_retrieved(retrieved)
    return core.build_answer_messages([], text, sample.question, include_short_context=False)


def gate_request(sample):
    prompt = core.build_vanilla_control_prompt(core.format_context(sample.visible), sample.question, "tool")
    return {"model": CONFIG["model"], "input": core.build_messages_user_only(prompt),
            "tools": [core.build_tool_schema()], "tool_choice": "auto",
            "text": {"format": {"type": "text"}}}


def request_answer(invoke_chat, messages, *, no_memory=False):
    kwargs = {"model": CONFIG["model"], "input": messages, "text": {"format": {"type": "text"}}}
    if no_memory:
        kwargs["tool_choice"] = "none"
    return core.extract_output_text(invoke_chat(**kwargs)).strip()


def gate_after_decision(sample, first_response, invoke_chat, embed):
    """Finish a first-stage response without retaining its conversation state."""
    calls = core.parse_tool_calls(first_response)
    if not calls:
        answer = core.extract_output_text(first_response).strip()
        if not answer or answer.upper() in {"RETRIEVE", "NO_RETRIEVE"}:
            raise ValueError("Gate produced neither an answer nor a retrieval call")
        return {"answer": answer, "used_tool": False, "retrieved_items": [], "tool_calls": []}
    if len(calls) != CONFIG["gate_max_retrieval_calls"]:
        raise ValueError("Gate must use exactly one retrieval call on the memory branch")
    query, _ = core.extract_tool_call_args(calls[0])
    query = query.strip() or sample.question  # Historical empty-query rule.
    pool = retrieval_pool(sample, embed)
    retrieved = core.retrieve_memory_items(query, CONFIG["retrieval_top_k"], pool, embed(query))
    # Never send previous_response_id, tool outputs, controller text or visible
    # messages. This is a fresh final-answer call, not a tool-session followup.
    answer = request_answer(invoke_chat, prior_answer_messages(sample, retrieved))
    return {"answer": answer, "used_tool": True, "retrieved_items": retrieved, "tool_calls": calls}


def run_method(sample, method, invoke_chat, embed):
    """Execute one policy with explicitly supplied clients; never called by prepare."""
    if method == "no_memory":
        return {"answer": request_answer(invoke_chat, visible_answer_messages(sample), no_memory=True),
                "used_tool": False, "retrieved_items": []}
    if method == "rag":
        pool = retrieval_pool(sample, embed)
        retrieved = core.retrieve_memory_items(sample.question, CONFIG["retrieval_top_k"], pool, embed(sample.question))
        return {"answer": request_answer(invoke_chat, prior_answer_messages(sample, retrieved)),
                "used_tool": True, "retrieved_items": retrieved}
    if method == "prompted_gate":
        first = invoke_chat(**gate_request(sample))
        return gate_after_decision(sample, first, invoke_chat, embed)
    if method != "msr":
        raise ValueError(method)

    visible = msr_messages(sample.visible)
    pool = retrieval_pool(sample, embed, msr=True)

    def historical_chat(**kwargs):
        # Historical official Responses calls did not send temperature/seed.
        kwargs.pop("temperature", None)
        kwargs.pop("seed", None)
        return invoke_chat(**kwargs)

    answer, decision, used, retrieved, state = core.run_vanilla_voi_evidence_gate_explicit_gain_oneshot(
        invoke_chat=historical_chat, invoke_embed_query=embed,
        short_context=core.format_context(visible), short_context_messages=visible,
        question_original=sample.question, question_for_answer=sample.question,
        top_k=CONFIG["retrieval_top_k"], preview_k=CONFIG["preview_top_k"],
        retrieval_pool_full=pool, use_chat=False, model=CONFIG["model"],
        temperature=CONFIG["requested_temperature"], seed=CONFIG["requested_seed"],
        preview_source_mode="hidden_only", answer_retrieval_mode="full_pool",
        visible_answer_top_k=CONFIG["msr_visible_answer_top_k"],
        prior_retrieval_query_mode=CONFIG["msr_prior_query_mode"],
        prior_rerank_pool_k=CONFIG["msr_prior_rerank_pool_k"], prior_top_k_mode="fixed",
        prior_dynamic_top_k_max=CONFIG["msr_prior_dynamic_top_k_max"],
        prior_support_neighborhood_radius=CONFIG["msr_prior_support_neighborhood_radius"],
        answer_grounding_mode=CONFIG["msr_answer_grounding_mode"],
        recent_answer_mode=CONFIG["msr_recent_answer_mode"],
    )
    if used:
        prior_answer_messages(sample, retrieved, msr=True)
    return {"answer": answer, "used_tool": used, "retrieved_items": retrieved,
            "retrieve_decision_text": decision, "router": state}
