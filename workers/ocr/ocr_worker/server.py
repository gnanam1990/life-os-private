"""Loopback HTTP worker for invoice reading. Binds 127.0.0.1 only.

POST /read {"path": "<absolute path on this machine>"} -> OcrReading JSON.
The file never leaves the device and is never logged.
"""

from __future__ import annotations

import json
from http.server import BaseHTTPRequestHandler, HTTPServer

from .extract import read_invoice

BIND_HOST = "127.0.0.1"
BIND_PORT = 8791


class Handler(BaseHTTPRequestHandler):
    def do_POST(self) -> None:  # noqa: N802 (stdlib API)
        if self.path != "/read":
            self.send_response(404)
            self.end_headers()
            return
        length = int(self.headers.get("content-length", "0"))
        try:
            body = json.loads(self.rfile.read(length) or b"{}")
            path = body.get("path")
            if not isinstance(path, str) or path == "":
                raise ValueError("path required")
            reading = read_invoice(path)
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
        # Never log: paths and content are the owner's private data.
        return


def serve(port: int = BIND_PORT) -> HTTPServer:
    server = HTTPServer((BIND_HOST, port), Handler)
    server.serve_forever()
    return server


if __name__ == "__main__":
    serve()
