"""MSBench input access. Reference answers/annotations are never model inputs."""
from __future__ import annotations

import json
from pathlib import Path


def read_jsonl(path):
    with Path(path).open(encoding="utf-8") as f:
        return [json.loads(line) for line in f if line.strip()]


def load_predictions(dataset_path, predictions_path):
    items = read_jsonl(dataset_path)
    index = {item["question_id"]: item for item in items}
    if len(index) != len(items):
        raise ValueError("Duplicate question_id in dataset")
    predictions = read_jsonl(predictions_path)
    seen, joined = set(), []
    for pred in predictions:
        qid = pred["question_id"]
        baseline = pred["baseline"]
        key = (baseline, qid)
        if key in seen:
            raise ValueError(f"Duplicate prediction: {key}")
        seen.add(key)
        if not isinstance(pred["used_tool"], bool):
            raise ValueError(f"used_tool must be a JSON boolean: {qid}")
        if pred["answer"] is not None and not isinstance(pred["answer"], str):
            raise ValueError(f"answer must be a string or null: {qid}")
        item = index[qid]
        row = dict(pred)
        # Evaluation targets always come from the frozen dataset, not predictions.
        for field in ("question_id", "scene_id", "checkpoint_id", "eval_type", "question", "gold_answer"):
            row[field] = item[field]
        joined.append(row)
    if not joined:
        raise ValueError("Predictions file is empty")
    return joined


def model_input(data_dir, question_id):
    """Return exactly the question and its source-bounded input; no labels/gold."""
    data_dir = Path(data_dir)
    item = next(x for x in read_jsonl(data_dir / "msbench.jsonl") if x["question_id"] == question_id)
    scene = json.loads((data_dir / "scenes" / (item["scene_id"] + ".json")).read_text(encoding="utf-8"))
    checkpoint = next(x for x in scene["checkpoints"] if x["checkpoint_id"] == item["checkpoint_id"])
    visible = checkpoint["short_context"]
    return {"question": item["question"], "visible_context": visible,
            "prior_memory": checkpoint["memory_corpus"][:-len(visible)]}
