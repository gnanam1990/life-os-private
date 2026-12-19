"""Loopback HTTP worker for invoice reading. Binds 127.0.0.1 only.

POST /read with {"content_b64": ..., "mime": ...} -> OcrReading JSON.
The bytes arrive in the request; the worker never opens owner files itself.
A shared token (LIFEOS_OCR_TOKEN, set by the shell that spawns the worker)
keeps other local accounts out. Nothing is logged.
"""

from __future__ import annotations

import base64
import json
import os
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

from .extract import read_invoice_bytes

BIND_HOST = "127.0.0.1"
BIND_PORT = 8791


class Handler(BaseHTTPRequestHandler):
    timeout = 30  # a stalled body never blocks the worker

    def do_POST(self) -> None:  # noqa: N802 (stdlib API)
        token = os.environ.get("LIFEOS_OCR_TOKEN", "")
        if token == "" or self.headers.get("authorization") != f"Bearer {token}":
            self.send_response(401)
            self.end_headers()
            return
        if self.path != "/read":
            self.send_response(404)
            self.end_headers()
            return
        length = int(self.headers.get("content-length", "0"))
        try:
            body = json.loads(self.rfile.read(length) or b"{}")
            content = base64.b64decode(body.get("content_b64", ""))
            mime = body.get("mime", "")
            if not content or not isinstance(mime, str):
                raise ValueError("content required")
            reading = read_invoice_bytes(content, mime)
            payload = json.dumps(reading).encode()
            self.send_response(200)
        except Exception:
            self.send_response(422)
            payload = json.dumps({"error": "unreadable"}).encode()
        self.send_header("content-type", "application/json")
        self.send_header("content-length", str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)

    def log_message(self, format: str, *args: object) -> None:  # noqa: A002
        # Never log: invoice content is the owner's private data.
        return


def serve(port: int = BIND_PORT) -> ThreadingHTTPServer:
    server = ThreadingHTTPServer((BIND_HOST, port), Handler)
    server.serve_forever()
    return server


if __name__ == "__main__":
    serve()
