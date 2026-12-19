"""Loopback HTTP endpoint for speech transcription.

POST /transcribe accepts the same token discipline as the OCR worker. The
handler only passes request bytes to the transcription boundary; it never
opens owner files, writes audio, or logs request content.
"""

from __future__ import annotations

import json
import os
import socketserver
from http.server import BaseHTTPRequestHandler
from typing import Callable, Mapping

from ocr_worker.server import BIND_HOST, BoundedThreadingHTTPServer

from .transcribe import SpeechEngine, transcribe_request

SPEECH_BIND_PORT = 8792
MAX_REQUEST_BYTES = 14 * 1024 * 1024
REQUEST_TIMEOUT_SECONDS = 30


def _send_json(handler: BaseHTTPRequestHandler, status: int, payload: dict) -> None:
    body = json.dumps(payload).encode()
    handler.send_response(status)
    handler.send_header("content-type", "application/json")
    handler.send_header("content-length", str(len(body)))
    handler.end_headers()
    handler.wfile.write(body)


class SpeechHTTPServer(BoundedThreadingHTTPServer):
    """Bounded loopback server without a reverse-DNS lookup at startup."""

    def server_bind(self) -> None:
        socketserver.TCPServer.server_bind(self)
        self.server_name = BIND_HOST
        self.server_port = self.server_address[1]


def create_server(
    port: int = SPEECH_BIND_PORT,
    environ: Mapping[str, str] | None = None,
    engine_factory: Callable[[Mapping[str, str]], SpeechEngine | None] | None = None,
) -> BoundedThreadingHTTPServer:
    env = os.environ if environ is None else environ

    class SpeechHandler(BaseHTTPRequestHandler):
        timeout = REQUEST_TIMEOUT_SECONDS

        def do_POST(self) -> None:  # noqa: N802 (stdlib API)
            token = env.get("LIFEOS_OCR_TOKEN", "")
            if token == "" or self.headers.get("authorization") != f"Bearer {token}":
                _send_json(self, 401, {"error": "unauthorised"})
                return
            if self.path != "/transcribe":
                _send_json(self, 404, {"error": "not_found"})
                return
            try:
                length = int(self.headers.get("content-length", "0"))
            except ValueError:
                _send_json(self, 422, {"error": "unreadable"})
                return
            if length <= 0 or length > MAX_REQUEST_BYTES:
                _send_json(self, 422, {"error": "unreadable"})
                return
            try:
                body = json.loads(self.rfile.read(length) or b"{}")
            except (UnicodeDecodeError, json.JSONDecodeError):
                _send_json(self, 422, {"error": "unreadable"})
                return
            status, payload = transcribe_request(body, env, engine_factory)
            _send_json(self, status, payload)

        def log_message(self, format: str, *args: object) -> None:  # noqa: A002
            # Never log: the request carries the owner's voice.
            return

    return SpeechHTTPServer((BIND_HOST, port), SpeechHandler)


def serve(port: int = SPEECH_BIND_PORT) -> BoundedThreadingHTTPServer:
    server = create_server(port)
    server.serve_forever()
    return server


if __name__ == "__main__":
    serve()
