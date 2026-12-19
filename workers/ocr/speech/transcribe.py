"""Speech transcription boundary for the loopback OCR/speech worker.

The worker receives audio bytes in the request body. It writes one temporary
file only because local speech engines consume files, always deletes that file
in a finally block, and never keeps or logs audio. Engine selection is explicit:
without S9's `LIFEOS_SPEECH_ENGINE` configuration the honest result is
`not_set_up`.
"""

from __future__ import annotations

import base64
import os
import re
import subprocess
import tempfile
from pathlib import Path
from typing import Callable, Mapping, Protocol

MAX_AUDIO_BYTES = 10 * 1024 * 1024
TRANSCRIBE_TIMEOUT_SECONDS = 30
SUPPORTED_MIMES = {
    "audio/wav": ".wav",
    "audio/x-wav": ".wav",
    "audio/wave": ".wav",
    "audio/webm": ".webm",
    "audio/mp4": ".m4a",
    "audio/mpeg": ".mp3",
    "application/octet-stream": ".wav",
}


class SpeechNotConfigured(Exception):
    pass


class SpeechUnreadable(Exception):
    pass


class SpeechTimeout(Exception):
    pass


class SpeechEngine(Protocol):
    def transcribe(self, path: str) -> dict:
        """Return transcript text, segments and optional ambiguity alternatives."""


def _timestamped_text(line: str) -> str:
    # whisper.cpp text output commonly prefixes [00:00:00.000 --> ...].
    return re.sub(r"^\s*\[[^\]]+\]\s*", "", line).strip()


def _validate_payload(value: dict) -> dict:
    text = value.get("text")
    raw_segments = value.get("segments")
    if not isinstance(text, str) or not text.strip() or not isinstance(raw_segments, list):
        raise SpeechUnreadable("engine returned no transcript")
    segments: list[dict] = []
    for raw in raw_segments:
        if not isinstance(raw, dict) or not isinstance(raw.get("text"), str):
            raise SpeechUnreadable("engine returned a bad segment")
        confidence = raw.get("confidence", 0.0)
        if not isinstance(confidence, (int, float)):
            confidence = 0.0
        segments.append({"text": raw["text"], "confidence": max(0.0, min(1.0, float(confidence)))})
    out = {"text": text.strip(), "segments": segments}
    terms = value.get("ambiguousTerms")
    if isinstance(terms, list):
        clean_terms = []
        for raw in terms:
            if (
                isinstance(raw, dict)
                and raw.get("kind") in {"amount", "date"}
                and isinstance(raw.get("first"), str)
                and isinstance(raw.get("second"), str)
            ):
                clean_terms.append({"kind": raw["kind"], "first": raw["first"], "second": raw["second"]})
        out["ambiguousTerms"] = clean_terms
    return out


class WhisperCppEngine:
    """Candidate offline engine adapter. It is active only when S9 chooses it
    and the owner supplies a local binary and model path through configuration."""

    def __init__(self, binary: str, model: str) -> None:
        self.binary = binary
        self.model = model

    def transcribe(self, path: str) -> dict:
        if not Path(self.binary).exists() or not Path(self.model).exists():
            raise SpeechNotConfigured("whisper.cpp binary or model is absent")
        command = [self.binary, "-m", self.model, "-f", path, "-l", "en", "--no-timestamps"]
        try:
            completed = subprocess.run(
                command,
                check=False,
                capture_output=True,
                text=True,
                timeout=TRANSCRIBE_TIMEOUT_SECONDS,
            )
        except subprocess.TimeoutExpired as exc:
            raise SpeechTimeout("whisper.cpp timed out") from exc
        if completed.returncode != 0:
            raise SpeechUnreadable("whisper.cpp could not read the audio")
        lines = [_timestamped_text(line) for line in completed.stdout.splitlines()]
        text = " ".join(line for line in lines if line).strip()
        if not text:
            raise SpeechUnreadable("whisper.cpp returned an empty transcript")
        # This adapter does not invent confidence: zero means the engine did
        # not supply a calibrated score, so the UI confirms uncertain terms.
        return {"text": text, "segments": [{"text": text, "confidence": 0.0}], "ambiguousTerms": []}


def engine_from_environ(environ: Mapping[str, str]) -> SpeechEngine | None:
    engine = environ.get("LIFEOS_SPEECH_ENGINE", "")
    if engine == "":
        return None
    if engine == "whisper_cpp":
        binary = environ.get("LIFEOS_WHISPER_CPP_BIN", "")
        model = environ.get("LIFEOS_WHISPER_CPP_MODEL", "")
        if binary == "" or model == "":
            return None
        return WhisperCppEngine(binary, model)
    return None


def transcribe_audio(content: bytes, mime: str, engine: SpeechEngine) -> dict:
    if not content or len(content) > MAX_AUDIO_BYTES or mime not in SUPPORTED_MIMES:
        raise SpeechUnreadable("unsupported or empty audio")
    suffix = SUPPORTED_MIMES[mime]
    temp_path = ""
    try:
        with tempfile.NamedTemporaryFile(prefix="lifeos-speech-", suffix=suffix, delete=False) as temp:
            temp.write(content)
            temp.flush()
            temp_path = temp.name
        return _validate_payload(engine.transcribe(temp_path))
    finally:
        if temp_path:
            try:
                os.unlink(temp_path)
            except FileNotFoundError:
                pass


def _decode_request(body: object) -> tuple[bytes, str]:
    if not isinstance(body, dict):
        raise SpeechUnreadable("request must be an object")
    encoded = body.get("content_b64")
    mime = body.get("mime")
    if not isinstance(encoded, str) or not isinstance(mime, str):
        raise SpeechUnreadable("content and mime are required")
    try:
        content = base64.b64decode(encoded, validate=True)
    except ValueError as exc:
        raise SpeechUnreadable("content is not valid base64") from exc
    return content, mime.split(";", 1)[0].strip().lower()


def transcribe_request(
    body: object,
    environ: Mapping[str, str] | None = None,
    engine_factory: Callable[[Mapping[str, str]], SpeechEngine | None] | None = None,
) -> tuple[int, dict]:
    env = os.environ if environ is None else environ
    factory = engine_from_environ if engine_factory is None else engine_factory
    try:
        content, mime = _decode_request(body)
    except SpeechUnreadable:
        return 422, {"error": "unreadable"}
    engine = factory(env)
    if engine is None:
        return 503, {"error": "not_set_up"}
    try:
        return 200, transcribe_audio(content, mime, engine)
    except SpeechTimeout:
        return 504, {"error": "timeout"}
    except SpeechNotConfigured:
        return 503, {"error": "not_set_up"}
    except SpeechUnreadable:
        return 422, {"error": "unreadable"}
