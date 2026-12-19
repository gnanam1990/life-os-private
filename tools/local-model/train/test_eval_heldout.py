"""Unit tests for the held-out scoring and promotion rules (no GPU, no Ollama)."""

import pytest

from eval_heldout import accuracy, decide, first_listed, majority_baseline, parse_choice
from train_lora import check_gate, split_example

ALTS = ["repair", "replace"]


def test_parse_choice_accepts_only_a_listed_alternative():
    assert parse_choice('{"choice": "repair"}', ALTS) == "repair"
    assert parse_choice('text {"choice":" replace "} text', ALTS) == "replace"
    for reply in ["", "repair", '{"choice":"wait"}', '{"choice":1}', "{bad}", "[]"]:
        assert parse_choice(reply, ALTS) is None


def test_baselines():
    ex = {"alternatives": ALTS}
    assert first_listed(ex, None) == "repair"
    assert majority_baseline(ex, "replace") == "replace"
    assert majority_baseline(ex, "wait") == "repair"
    assert majority_baseline(ex, None) == "repair"


def test_accuracy_counts_invalid_as_wrong():
    assert accuracy(["repair", None, "replace"], ["repair", "repair", "replace"]) == pytest.approx(2 / 3)
    assert accuracy([], []) is None


def _report(adapter, base=0.5, first=0.5, majority=0.5):
    return {"accuracy": {"adapter": adapter, "base_model": base, "first_listed": first, "majority": majority}}


def test_decide_requires_open_gate_and_beating_every_baseline():
    open_gate = {"gate": {"open": True}}
    assert decide(_report(0.8), open_gate) == (True, [])
    ok, reasons = decide(_report(0.8), {"gate": {"open": False}})
    assert not ok and any("gate" in r for r in reasons)
    ok, reasons = decide(_report(0.6, base=0.6), open_gate)
    assert not ok and reasons == ["adapter does not beat the base_model baseline"]
    ok, _ = decide(_report(None), open_gate)
    assert not ok


def test_check_gate_exits_when_closed_unless_overridden(capsys):
    closed = {"gate": {"open": False, "train": 9, "minEligibleEffective": 400, "heldOut": 3, "heldOutRequired": 100}}
    with pytest.raises(SystemExit):
        check_gate(closed, below_gate=False)
    check_gate(closed, below_gate=True)
    assert "must not be promoted" in capsys.readouterr().out
    check_gate({"gate": {"open": True}}, below_gate=False)


def test_split_example_requires_the_answer_last():
    prompt, answer = split_example([{"role": "system", "content": "s"}, {"role": "assistant", "content": "a"}])
    assert prompt == [{"role": "system", "content": "s"}] and answer == "a"
    with pytest.raises(ValueError):
        split_example([{"role": "user", "content": "u"}])
