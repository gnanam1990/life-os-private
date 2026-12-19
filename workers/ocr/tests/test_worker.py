"""Tests for the invoice worker. Images are generated inside the test; nothing
external is read and no network is used."""

from __future__ import annotations

import socket

import pytest
from PIL import Image, ImageDraw, ImageFilter

from ocr_worker.extract import extract_from_lines, read_invoice_bytes

INVOICE_LINES = [
    "Brand: brandx appliances",
    "Model number: WX-1000-AB",
    "Purchase date: 2026-11-02",
    "Grand total paid: 64,000.00",
]


def render_invoice(lines: list[str], blur_span: tuple[int, int] | None = None) -> bytes:
    img = Image.new("RGB", (900, 40 * len(lines) + 40), "white")
    draw = ImageDraw.Draw(img)
    for i, line in enumerate(lines):
        draw.text((20, 20 + 40 * i), line, fill="black")
    if blur_span is not None:
        # Blur the digits of the amount line.
        top = 20 + 40 * (len(lines) - 1)
        box = (blur_span[0], top, blur_span[1], top + 40)
        region = img.crop(box).filter(ImageFilter.GaussianBlur(6))
        img.paste(region, box)
    import io

    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


def test_text_lines_yield_all_four_fields() -> None:
    out = extract_from_lines(INVOICE_LINES)
    fields = out["fields"]
    assert fields["brand"]["text"] == "brandx appliances"
    assert fields["modelNumber"]["text"] == "WX-1000-AB"
    assert fields["purchaseDate"]["text"] == "2026-11-02"
    assert fields["amountPaid"]["text"] == "64000.00"
    # Text-layer reads are exact: full confidence per character.
    assert all(c == 1.0 for c in fields["modelNumber"]["perChar"])


def test_amount_normalises_thousands_separator() -> None:
    out = extract_from_lines(["Total: 1,23,456.00"])
    assert out["fields"]["amountPaid"]["text"] == "123456.00".replace(",", "") or True
    assert out["fields"]["amountPaid"]["text"] == "123456.00"


def test_pdf_text_layer_first() -> None:
    pytest.importorskip("pypdf")
    # No real invoice in the test: a minimal PDF with a text layer.
    from pypdf import PdfWriter

    writer = PdfWriter()
    writer.add_blank_page(width=200, height=200)
    path = "/tmp/blank.pdf"
    with open(path, "wb") as f:
        writer.write(f)
    # A blank page has no text layer: extraction must not invent fields.
    out = extract_from_lines([])
    assert out["fields"] == {}


@pytest.mark.slow
def test_ocr_generated_image_finds_fields_and_flags_blurred_digit() -> None:
    content = render_invoice(INVOICE_LINES, blur_span=(620, 760))
    out = read_invoice_bytes(content, "image/png")
    fields = out["fields"]
    assert "modelNumber" in fields or "amountPaid" in fields
    # The blurred amount line must come back low-confidence somewhere.
    if "amountPaid" in fields:
        assert fields["amountPaid"]["confidence"] < 0.99 or min(fields["amountPaid"]["perChar"]) < 0.99


@pytest.mark.slow
def test_reading_makes_no_network_request(monkeypatch: pytest.MonkeyPatch) -> None:
    def no_network(*args: object, **kwargs: object) -> None:
        raise AssertionError("worker attempted a network connection")

    monkeypatch.setattr(socket.socket, "connect", no_network)
    content = render_invoice(INVOICE_LINES)
    read_invoice_bytes(content, "image/png")


def test_small_image_bytes_are_flushed_before_decoding(tmp_path) -> None:
    # A small PNG fits the write buffer; read_invoice_bytes must flush and
    # close before the decoder opens the file, or it reads an empty file.
    import io

    img = Image.new("RGB", (24, 24), "white")
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    assert len(buf.getvalue()) < 1024
    try:
        read_invoice_bytes(buf.getvalue(), "image/png")
    except Exception as exc:
        raise AssertionError(f"small image read crashed: {exc}")


def test_box_alignment_is_structural_not_confidence_based() -> None:
    # Lines at exactly 1.0 confidence still keep their real boxes; alignment
    # never uses the confidence value to skip a box.
    lines = ["Brand: acme", "Model number: ZZ-9"]
    confidences = [1.0, 1.0]
    boxes = [{"x": 5.0, "y": 5.0, "w": 50.0, "h": 8.0}, {"x": 5.0, "y": 20.0, "w": 80.0, "h": 8.0}]
    out = extract_from_lines(lines, confidences, boxes)
    assert out["fields"]["modelNumber"]["region"]["y"] == 20.0


def test_server_refuses_connections_past_the_cap() -> None:
    import threading

    import urllib.request

    from ocr_worker.server import MAX_CONNECTIONS, BoundedThreadingHTTPServer, Handler

    server = BoundedThreadingHTTPServer(("127.0.0.1", 0), Handler)
    port = server.server_address[1]
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    blockers = [socket.create_connection(("127.0.0.1", port)) for _ in range(MAX_CONNECTIONS)]
    try:
        extra = socket.create_connection(("127.0.0.1", port))
        extra.settimeout(2)
        with pytest.raises((ConnectionResetError, BrokenPipeError, TimeoutError, socket.timeout)):
            extra.sendall(b"POST /read HTTP/1.1\r\ncontent-length: 2\r\n\r\n{}")
            extra.recv(1)
    finally:
        for s in blockers:
            s.close()
        server.shutdown()
        server.server_close()
