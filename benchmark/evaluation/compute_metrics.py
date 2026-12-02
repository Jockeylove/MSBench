#!/usr/bin/env python3
# -*- coding: utf-8 -*-

import argparse
import csv
import math
from typing import Any, Dict, List, Optional


def parse_bool(value: Any) -> Optional[bool]:
    if value is None:
        return None
    if isinstance(value, bool):
        return value
    text = str(value).strip().lower()
    if text in {"true", "1", "yes"}:
        return True
    if text in {"false", "0", "no"}:
        return False
    return None


def expected_retrieval(eval_type: str) -> Optional[bool]:
    if eval_type == "A":
        return False
    if eval_type == "B":
        return True
    return None


def init_stats() -> Dict[str, Any]:
    return {
        "total": 0,
        "correct": 0,
        "retrieval_total": 0,
        "retrieval_correct": 0,
        "used_tool_total": 0,
        "used_tool_true": 0,
        "tokens_chat_total_values": [],
        "tokens_embed_total_values": [],
        "tokens_embed_build_shared_values": [],
        "tokens_embed_total_with_build_values": [],
        "tokens_total_with_build_values": [],
        "latency_ms_build_shared_values": [],
        "latency_ms_total_values": [],
        "latency_ms_total_with_build_values": [],
    }


def update_stats(
    stats: Dict[str, Any],
    is_correct: bool,
    used_tool: Optional[bool],
    retrieval_ok: Optional[bool],
    tokens_chat_total: Optional[float],
    tokens_embed_total: Optional[float],
    tokens_embed_build_shared: Optional[float],
    tokens_embed_total_with_build: Optional[float],
    tokens_total_with_build: Optional[float],
    latency_ms_build_shared: Optional[float],
    latency_ms_total: Optional[float],
    latency_ms_total_with_build: Optional[float],
) -> None:
    stats["total"] += 1
    if is_correct:
        stats["correct"] += 1
    if used_tool is not None:
        stats["used_tool_total"] += 1
        if used_tool:
            stats["used_tool_true"] += 1
    if retrieval_ok is not None:
        stats["retrieval_total"] += 1
        if retrieval_ok:
            stats["retrieval_correct"] += 1
    if tokens_chat_total is not None:
        stats["tokens_chat_total_values"].append(tokens_chat_total)
    if tokens_embed_total is not None:
        stats["tokens_embed_total_values"].append(tokens_embed_total)
    if tokens_embed_build_shared is not None:
        stats["tokens_embed_build_shared_values"].append(tokens_embed_build_shared)
    if tokens_embed_total_with_build is not None:
        stats["tokens_embed_total_with_build_values"].append(tokens_embed_total_with_build)
    if tokens_total_with_build is not None:
        stats["tokens_total_with_build_values"].append(tokens_total_with_build)
    if latency_ms_build_shared is not None:
        stats["latency_ms_build_shared_values"].append(latency_ms_build_shared)
    if latency_ms_total is not None:
        stats["latency_ms_total_values"].append(latency_ms_total)
    if latency_ms_total_with_build is not None:
        stats["latency_ms_total_with_build_values"].append(latency_ms_total_with_build)


def safe_ratio(num: int, denom: int) -> float:
    return num / denom if denom else 0.0


def parse_optional_float(value: Any) -> Optional[float]:
    if value is None:
        return None
    if isinstance(value, str):
        text = value.strip()
        if not text:
            return None
        if text.lower() in {"none", "null", "nan"}:
            return None
    try:
        return float(value)
    except (TypeError, ValueError):
        return None


def mean_or_none(values: List[float]) -> Optional[float]:
    if not values:
        return None
    return sum(values) / len(values)


def percentile_p95(values: List[float]) -> Optional[float]:
    if not values:
        return None
    sorted_vals = sorted(values)
    if len(sorted_vals) == 1:
        return sorted_vals[0]
    rank = 0.95 * (len(sorted_vals) - 1)
    lower = int(math.floor(rank))
    upper = int(math.ceil(rank))
    if lower == upper:
        return sorted_vals[lower]
    weight = rank - lower
    return sorted_vals[lower] * (1 - weight) + sorted_vals[upper] * weight


def format_metric_1dp(value: Optional[float]) -> str:
    if value is None:
        return ""
    return f"{value:.1f}"


def main(argv=None) -> None:
    parser = argparse.ArgumentParser(description="Compute MSBench answer/source accuracy and optional cost metrics from judged CSV.")
    parser.add_argument("--in_csv", required=True, help="Input judged CSV.")
    parser.add_argument("--out_csv", default="", help="Optional output summary CSV.")
    args = parser.parse_args(argv)

    per_base: Dict[str, Dict[str, Dict[str, Any]]] = {}

    with open(args.in_csv, "r", encoding="utf-8", newline="") as f:
        reader = csv.DictReader(f)
        for row in reader:
            eval_type = str(row.get("eval_type", "")).strip()
            if eval_type not in {"A", "B"}:
                continue
            baseline = str(row.get("baseline", "")).strip() or "unknown"
            label = str(row.get("llm_label", "")).strip().upper()
            is_correct = label == "CORRECT"

            used_tool = parse_bool(row.get("used_tool"))
            retrieval_ok = parse_bool(row.get("retrieval_correct"))
            if retrieval_ok is None:
                expected = expected_retrieval(eval_type)
                if expected is not None and used_tool is not None:
                    retrieval_ok = used_tool == expected
            tokens_chat_total = parse_optional_float(row.get("tokens_chat_total"))
            tokens_embed_total = parse_optional_float(row.get("tokens_embed_total"))
            tokens_embed_build_shared = parse_optional_float(row.get("tokens_embed_build_shared"))
            tokens_embed_total_with_build = parse_optional_float(
                row.get("tokens_embed_total_with_build")
            )
            if tokens_embed_total_with_build is None:
                tokens_embed_total_with_build = tokens_embed_total
            tokens_total_with_build = parse_optional_float(row.get("tokens_total_with_build"))
            if (
                tokens_total_with_build is None
                and tokens_chat_total is not None
                and tokens_embed_total_with_build is not None
            ):
                tokens_total_with_build = tokens_chat_total + tokens_embed_total_with_build
            latency_ms_build_shared = parse_optional_float(
                row.get("latency_ms_build_shared")
            )
            latency_ms_total = parse_optional_float(row.get("latency_ms_total"))
            latency_ms_total_with_build = parse_optional_float(
                row.get("latency_ms_total_with_build")
            )
            if latency_ms_total_with_build is None:
                latency_ms_total_with_build = latency_ms_total

            base_stats = per_base.setdefault(baseline, {})
            overall = base_stats.setdefault("AB", init_stats())
            etype = base_stats.setdefault(eval_type, init_stats())
            update_stats(
                overall,
                is_correct,
                used_tool,
                retrieval_ok,
                tokens_chat_total,
                tokens_embed_total,
                tokens_embed_build_shared,
                tokens_embed_total_with_build,
                tokens_total_with_build,
                latency_ms_build_shared,
                latency_ms_total,
                latency_ms_total_with_build,
            )
            update_stats(
                etype,
                is_correct,
                used_tool,
                retrieval_ok,
                tokens_chat_total,
                tokens_embed_total,
                tokens_embed_build_shared,
                tokens_embed_total_with_build,
                tokens_total_with_build,
                latency_ms_build_shared,
                latency_ms_total,
                latency_ms_total_with_build,
            )

    rows_out: List[Dict[str, Any]] = []
    for baseline, stats_map in sorted(per_base.items()):
        for eval_type in ["AB", "A", "B"]:
            st = stats_map.get(eval_type)
            if not st:
                continue
            acc = safe_ratio(st["correct"], st["total"])
            retr_acc = safe_ratio(st["retrieval_correct"], st["retrieval_total"])
            tool_rate = safe_ratio(st["used_tool_true"], st["used_tool_total"])
            tokens_chat_total_mean = mean_or_none(st["tokens_chat_total_values"])
            tokens_embed_total_mean = mean_or_none(st["tokens_embed_total_values"])
            tokens_embed_build_shared_mean = mean_or_none(
                st["tokens_embed_build_shared_values"]
            )
            tokens_embed_total_with_build_mean = mean_or_none(
                st["tokens_embed_total_with_build_values"]
            )
            tokens_total_with_build_mean = mean_or_none(
                st["tokens_total_with_build_values"]
            )
            latency_ms_build_shared_mean = mean_or_none(
                st["latency_ms_build_shared_values"]
            )
            latency_ms_total_mean = mean_or_none(st["latency_ms_total_values"])
            latency_ms_total_p95 = percentile_p95(st["latency_ms_total_values"])
            latency_ms_total_with_build_mean = mean_or_none(
                st["latency_ms_total_with_build_values"]
            )
            latency_ms_total_with_build_p95 = percentile_p95(
                st["latency_ms_total_with_build_values"]
            )
            rows_out.append(
                {
                    "baseline": baseline,
                    "eval_type": eval_type,
                    "n": st["total"],
                    "acc": f"{acc:.3f}",
                    "retrieval_acc": f"{retr_acc:.3f}",
                    "tool_rate": f"{tool_rate:.3f}",
                    "tokens_chat_total_mean": format_metric_1dp(tokens_chat_total_mean),
                    "tokens_embed_total_mean": format_metric_1dp(tokens_embed_total_mean),
                    "tokens_embed_build_shared_mean": format_metric_1dp(
                        tokens_embed_build_shared_mean
                    ),
                    "tokens_embed_total_with_build_mean": format_metric_1dp(
                        tokens_embed_total_with_build_mean
                    ),
                    "tokens_total_with_build_mean": format_metric_1dp(
                        tokens_total_with_build_mean
                    ),
                    "latency_ms_build_shared_mean": format_metric_1dp(
                        latency_ms_build_shared_mean
                    ),
                    "latency_ms_total_mean": format_metric_1dp(latency_ms_total_mean),
                    "latency_ms_total_p95": format_metric_1dp(latency_ms_total_p95),
                    "latency_ms_total_with_build_mean": format_metric_1dp(
                        latency_ms_total_with_build_mean
                    ),
                    "latency_ms_total_with_build_p95": format_metric_1dp(
                        latency_ms_total_with_build_p95
                    ),
                }
            )

    header = [
        "baseline",
        "eval_type",
        "n",
        "acc",
        "retrieval_acc",
        "tool_rate",
        "tokens_chat_total_mean",
        "tokens_embed_total_mean",
        "tokens_embed_build_shared_mean",
        "tokens_embed_total_with_build_mean",
        "tokens_total_with_build_mean",
        "latency_ms_build_shared_mean",
        "latency_ms_total_mean",
        "latency_ms_total_p95",
        "latency_ms_total_with_build_mean",
        "latency_ms_total_with_build_p95",
    ]
    print(",".join(header))
    for row in rows_out:
        print(",".join(str(row[h]) for h in header))

    if args.out_csv:
        with open(args.out_csv, "w", encoding="utf-8", newline="") as f:
            writer = csv.DictWriter(f, fieldnames=header)
            writer.writeheader()
            for row in rows_out:
                writer.writerow(row)


if __name__ == "__main__":
    main()
