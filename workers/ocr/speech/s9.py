"""Check S9 measurement harness.

The owner records the twenty fixed English questions as q01.wav ... q20.wav in
a local directory. The harness runs the configured local engine on those files
and writes only accuracy measurements and the fixed question identifiers. It
never uploads audio and never fabricates a pass mark.
"""

from __future__ import annotations

import argparse
import json
import os
import re
from pathlib import Path
from typing import Iterable

from .transcribe import SpeechEngine, engine_from_environ, transcribe_audio

DATE_RE = re.compile(r"\b(?:\d{4}-\d{2}-\d{2}|\d{1,2}\s+(?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{4})\b")
AMOUNT_RE = re.compile(r"\b\d+(?:\.\d{2})?\b")

S9_QUESTIONS = [
    {"id": "q01", "language": "en", "text": "When does the warranty expire for the washing machine on this receipt?"},
    {"id": "q02", "language": "en", "text": "Did the invoice total 1500 on 2026-11-02?"},
    {"id": "q03", "language": "en", "text": "Was the repair quote 8750 or 87500?"},
    {"id": "q04", "language": "en", "text": "What amount was paid on 15 January 2026?"},
    {"id": "q05", "language": "en", "text": "Does the coverage end on 2027-03-31?"},
    {"id": "q06", "language": "en", "text": "Is the delivery charge 250 or 2500?"},
    {"id": "q07", "language": "en", "text": "Which document mentions 2026-12-19?"},
    {"id": "q08", "language": "en", "text": "Did the technician quote 420.50 for the pump?"},
    {"id": "q09", "language": "en", "text": "Is the purchase date 2025-09-14 on the invoice?"},
    {"id": "q10", "language": "en", "text": "What is the amount due before 2027-01-05?"},
    {"id": "q11", "language": "en", "text": "Does the receipt show 64000 or 46000?"},
    {"id": "q12", "language": "en", "text": "When is the first service after 2026-06-30?"},
    {"id": "q13", "language": "en", "text": "Was 99.95 refunded on 3 February 2026?"},
    {"id": "q14", "language": "en", "text": "Does the policy require registration within 30 days?"},
    {"id": "q15", "language": "en", "text": "Is the part price 1250.75?"},
    {"id": "q16", "language": "en", "text": "What changed on 2026-10-01 in the coverage terms?"},
    {"id": "q17", "language": "en", "text": "Did the owner pay 3000 on 22 March 2026?"},
    {"id": "q18", "language": "en", "text": "Is the warranty valid until 2028-02-28?"},
    {"id": "q19", "language": "en", "text": "Does the invoice list 18 percent tax?"},
    {"id": "q20", "language": "en", "text": "Was the estimate 700 or 7000 for labour?"},
]


def load_s9_questions() -> list[dict]:
    return [dict(question) for question in S9_QUESTIONS]


def extract_amounts_and_dates(text: str) -> dict[str, list[str]]:
    dates = DATE_RE.findall(text)
    without_dates = DATE_RE.sub(" ", text)
    amounts = AMOUNT_RE.findall(without_dates)
    return {"amounts": amounts, "dates": dates}


def _normalise(text: str) -> str:
    return re.sub(r"\s+", " ", text.lower().strip())


def _score_one(question: dict, transcript: str) -> dict:
    expected = extract_amounts_and_dates(question["text"])
    heard = extract_amounts_and_dates(transcript)
    return {
        "id": question["id"],
        "exact_text": _normalise(transcript) == _normalise(question["text"]),
        "amounts_expected": expected["amounts"],
        "amounts_heard": heard["amounts"],
        "amounts_correct": sorted(expected["amounts"]) == sorted(heard["amounts"]),
        "dates_expected": expected["dates"],
        "dates_heard": heard["dates"],
        "dates_correct": sorted(expected["dates"]) == sorted(heard["dates"]),
    }


def evaluate_recordings(recordings_dir: Path, engine: SpeechEngine, questions: Iterable[dict] | None = None) -> dict:
    rows = []
    missing = []
    for question in list(questions) if questions is not None else load_s9_questions():
        path = recordings_dir / f"{question['id']}.wav"
        if not path.exists():
            missing.append(question["id"])
            continue
        transcript = transcribe_audio(path.read_bytes(), "audio/wav", engine)
        rows.append(_score_one(question, transcript["text"]))
    heard_count = len(rows)
    return {
        "questions": len(load_s9_questions()),
        "heard": heard_count,
        "missing": missing,
        "exact_text_correct": sum(1 for row in rows if row["exact_text"]),
        "amounts_correct": sum(1 for row in rows if row["amounts_correct"]),
        "dates_correct": sum(1 for row in rows if row["dates_correct"]),
        "rows": rows,
    }


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Measure S9 speech recognition on local owner recordings.")
    parser.add_argument("recordings", type=Path, help="Directory containing q01.wav through q20.wav")
    parser.add_argument("--output", type=Path, default=None, help="Optional JSON report path")
    args = parser.parse_args(argv)
    engine = engine_from_environ(os.environ)
    if engine is None:
        print(json.dumps({"error": "not_set_up"}))
        return 2
    report = evaluate_recordings(args.recordings, engine)
    rendered = json.dumps(report, indent=2, sort_keys=True)
    if args.output is not None:
        args.output.write_text(rendered + "\n", encoding="utf-8")
    print(rendered)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
