"""Tests for the desktop speech boundary. No audio fixture and no network."""

from __future__ import annotations

import base64
import http.client
import json
import os
import threading
from pathlib import Path

from speech.s9 import load_s9_questions, extract_amounts_and_dates
from speech.server import create_server
from speech.transcribe import transcribe_audio, transcribe_request


class FakeEngine:
    def __init__(self) -> None:
        self.paths: list[str] = []

    def transcribe(self, path: str) -> dict:
        self.paths.append(path)
        return {
            "text": "Did the invoice total 1500 on 2026-11-02?",
            "segments": [{"text": "Did the invoice total 1500 on 2026-11-02?", "confidence": 0.91}],
            "ambiguousTerms": [{"kind": "amount", "first": "1500", "second": "15000"}],
        }


def test_transcribe_audio_deletes_temporary_input_when_not_kept() -> None:
    engine = FakeEngine()
    out = transcribe_audio(b"RIFFfake-wav", "audio/wav", engine)
    assert out["text"].startswith("Did the invoice")
    assert len(engine.paths) == 1
    assert not Path(engine.paths[0]).exists()


def test_transcribe_request_is_not_set_up_without_a_configured_engine() -> None:
    body = {"content_b64": base64.b64encode(b"RIFFfake-wav").decode(), "mime": "audio/wav"}
    status, payload = transcribe_request(body, environ={})
    assert status == 503
    assert payload == {"error": "not_set_up"}


def test_transcribe_request_uses_the_configured_engine_and_returns_segments() -> None:
    engine = FakeEngine()
    body = {"content_b64": base64.b64encode(b"RIFFfake-wav").decode(), "mime": "audio/wav"}
    status, payload = transcribe_request(body, environ={"LIFEOS_SPEECH_ENGINE": "fake"}, engine_factory=lambda _env: engine)
    assert status == 200
    assert payload["segments"][0]["confidence"] == 0.91
    assert payload["ambiguousTerms"][0]["first"] == "1500"


def test_transcribe_request_rejects_bad_audio_without_calling_the_engine() -> None:
    engine = FakeEngine()
    status, payload = transcribe_request({"content_b64": "", "mime": "audio/wav"}, environ={}, engine_factory=lambda _env: engine)
    assert status == 422
    assert payload == {"error": "unreadable"}
    assert engine.paths == []


def test_s9_question_bank_has_twenty_english_questions_with_amounts_and_dates() -> None:
    questions = load_s9_questions()
    assert len(questions) == 20
    assert all(q["language"] == "en" for q in questions)
    assert sum(1 for q in questions if extract_amounts_and_dates(q["text"])["amounts"]) >= 8
    assert sum(1 for q in questions if extract_amounts_and_dates(q["text"])["dates"]) >= 8


def test_amount_and_date_extraction_keeps_the_question_context() -> None:
    found = extract_amounts_and_dates("Did the invoice total 1500 on 2026-11-02?")
    assert found["amounts"] == ["1500"]
    assert found["dates"] == ["2026-11-02"]


def test_whisper_cpp_with_missing_local_files_is_not_set_up() -> None:
    from speech.transcribe import WhisperCppEngine

    body = {"content_b64": base64.b64encode(b"RIFFfake-wav").decode(), "mime": "audio/wav"}
    engine = WhisperCppEngine("/absent/whisper-cli", "/absent/model.bin")
    status, payload = transcribe_request(body, environ={}, engine_factory=lambda _env: engine)
    assert status == 503
    assert payload == {"error": "not_set_up"}


def _post_json(port: int, path: str, body: dict, token: str = "") -> tuple[int, dict]:
    connection = http.client.HTTPConnection("127.0.0.1", port, timeout=5)
    headers = {"content-type": "application/json"}
    if token:
        headers["authorization"] = f"Bearer {token}"
    connection.request("POST", path, body=json.dumps(body), headers=headers)
    response = connection.getresponse()
    payload = json.loads(response.read() or b"{}")
    connection.close()
    return response.status, payload


def test_transcribe_endpoint_requires_the_loopback_token() -> None:
    server = create_server(port=0, environ={"LIFEOS_OCR_TOKEN": "test-token"}, engine_factory=lambda _env: FakeEngine())
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    try:
        port = server.server_address[1]
        body = {"content_b64": base64.b64encode(b"RIFFfake-wav").decode(), "mime": "audio/wav"}
        status, _payload = _post_json(port, "/transcribe", body)
        assert status == 401
    finally:
        server.shutdown()
        server.server_close()
        thread.join(timeout=5)


def test_transcribe_endpoint_returns_a_transcript_without_keeping_audio() -> None:
    engine = FakeEngine()
    server = create_server(port=0, environ={"LIFEOS_OCR_TOKEN": "test-token"}, engine_factory=lambda _env: engine)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    try:
        port = server.server_address[1]
        body = {"content_b64": base64.b64encode(b"RIFFfake-wav").decode(), "mime": "audio/wav"}
        status, payload = _post_json(port, "/transcribe", body, token="test-token")
        assert status == 200
        assert payload["text"].startswith("Did the invoice")
        assert len(engine.paths) == 1
        assert not Path(engine.paths[0]).exists()
    finally:
        server.shutdown()
        server.server_close()
        thread.join(timeout=5)


def test_browser_codec_parameters_are_normalised_before_transcription() -> None:
    engine = FakeEngine()
    body = {"content_b64": base64.b64encode(b"webm-audio").decode(), "mime": "audio/webm;codecs=opus"}
    status, payload = transcribe_request(body, environ={}, engine_factory=lambda _env: engine)
    assert status == 200
    assert payload["text"].startswith("Did the invoice")
