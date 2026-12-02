"""Local run files. No model calls or evaluation decisions live here."""
import csv
import json
import os
from contextlib import contextmanager
from pathlib import Path
from tempfile import NamedTemporaryFile


@contextmanager
def atomic_text(path):
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = NamedTemporaryFile(mode="w", encoding="utf-8", newline="", dir=path.parent,
                             prefix=path.name + ".", suffix=".tmp", delete=False)
    try:
        with tmp:
            yield tmp
        os.replace(tmp.name, path)
    finally:
        Path(tmp.name).unlink(missing_ok=True)


def prediction_keys(stream, questions):
    """Read committed JSONL records; a torn final write is not a completed answer."""
    stream.seek(0)
    done = set()
    while True:
        offset = stream.tell()
        line = stream.readline()
        if not line:
            break
        if not line.strip():
            continue
        try:
            row = json.loads(line)
        except (UnicodeDecodeError, json.JSONDecodeError):
            if line.endswith(b"\n"):
                raise
            stream.truncate(offset)
            break
        key = row["baseline"], row["question_id"]
        if (key in done or key[1] not in questions or not isinstance(row["used_tool"], bool)
                or not isinstance(row["answer"], str) or not row["answer"].strip()):
            raise ValueError(f"Invalid or duplicate generated prediction: {key}")
        done.add(key)
        if not line.endswith(b"\n"):
            stream.write(b"\n")
    return done


def legacy_ballots(json_path, csv_path):
    if json_path.is_file():
        with json_path.open("rb") as stream:
            for line in stream:
                if not line.strip():
                    continue
                try:
                    row = json.loads(line)
                except (UnicodeDecodeError, json.JSONDecodeError):
                    if line.endswith(b"\n"):
                        raise
                    break  # Old exporter was interrupted while writing its final record.
                yield row, row["llm_label_runs"], row.get("llm_raw_runs")
    if csv_path.is_file():
        with csv_path.open(encoding="utf-8", newline="") as stream:
            for row in csv.DictReader(stream):
                if not row.get("llm_label_runs") and None in row.values():
                    continue  # An interrupted final CSV row with no per-vote results.
                yield row, json.loads(row["llm_label_runs"]), None


def vote_store(db, profile, json_path, csv_path):
    db.execute("CREATE TABLE IF NOT EXISTS settings (profile TEXT NOT NULL)")
    db.execute("""CREATE TABLE IF NOT EXISTS votes (
        method TEXT, qid TEXT, prompt TEXT, ordinal INTEGER, label TEXT, raw TEXT,
        PRIMARY KEY (method, qid, prompt, ordinal))""")
    saved = db.execute("SELECT profile FROM settings").fetchone()
    profile = json.dumps(profile, sort_keys=True)
    if saved:
        if saved[0] != profile:
            raise ValueError("Judge settings changed. Use a different run directory or output path.")
        return
    # The previous CLI exported individual votes but no sidecar. Only import votes
    # that actually exist, never manufacture three votes from one majority label.
    with db:
        db.execute("INSERT INTO settings VALUES (?)", (profile,))
        for row, labels, raws in legacy_ballots(json_path, csv_path):
            if raws is None:
                raws = [None] * len(labels)   # The old CSV records labels, not raw responses.
            if len(raws) != len(labels) or any(label not in {"CORRECT", "WRONG", "PARSE_FAIL"} for label in labels):
                raise ValueError("Invalid per-vote history in existing judged output")
            key = (row["baseline"], row["question_id"],
                   ballot_input(row["question"], row["gold_answer"], row["answer"] or ""))
            for i, (label, raw) in enumerate(zip(labels, raws), 1):
                stored = db.execute("""INSERT INTO votes VALUES (?, ?, ?, ?, ?, ?)
                    ON CONFLICT(method, qid, prompt, ordinal) DO UPDATE SET raw=COALESCE(votes.raw, excluded.raw)
                    WHERE votes.label=excluded.label""", (*key, i, label, raw))
                if not stored.rowcount:
                    raise ValueError(f"Conflicting saved labels for {key[:2]}, vote {i}")


def ballot_input(question, gold, answer):
    return json.dumps([question, gold, answer], ensure_ascii=False)
