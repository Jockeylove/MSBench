"""Public answer-generation policies for MSBench."""
from . import historical_core as core
from . import protocol as strict
from .protocol import CONFIG, METHODS, Sample, load_samples


def retrieval_pool(sample, embed):
    return [{"idx": i, "role": message["role"], "content": message["content"],
             "embedding": embed(message["content"])}
            for i, message in enumerate(sample.prior + sample.visible)]


def answer_messages(sample, retrieved):
    corpus = sample.prior + sample.visible
    for item in retrieved:
        i = item["idx"]
        assert isinstance(i, int) and 0 <= i < len(corpus), "Evidence outside checkpoint history"
        assert item["role"] == corpus[i]["role"] and item["content"] == corpus[i]["content"]
    return core.build_answer_messages(
        sample.visible, core.format_retrieved(retrieved), sample.question,
        include_short_context=False)


def run_method(sample, method, invoke_chat, embed):
    if method != "rag":
        return strict.run_method(sample, method, invoke_chat, embed)
    pool = retrieval_pool(sample, embed)
    retrieved = core.retrieve_memory_items(
        sample.question, CONFIG["retrieval_top_k"], pool, embed(sample.question))
    answer = strict.request_answer(invoke_chat, answer_messages(sample, retrieved))
    return {"answer": answer, "used_tool": bool(retrieved), "retrieved_items": retrieved}
