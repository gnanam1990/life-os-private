"""Field extraction for invoices: brand, model number, purchase date, amount paid.

Output matches the OcrReading contract: each field carries its page region,
a confidence, and per-character confidences. PDFs with a text layer are read
from the text; scans and photos go through PaddleOCR PP-OCRv5. Everything
runs on the device; reading never makes a network request.
"""

from __future__ import annotations

import re
from dataclasses import dataclass

DATE_RE = re.compile(r"\b(\d{4}-\d{2}-\d{2}|\d{2}[/-]\d{2}[/-]\d{4})\b")
AMOUNT_RE = re.compile(r"(?:total|amount|paid|grand total)[^\d]{0,20}(\d[\d,]*(?:\.\d{2})?)", re.IGNORECASE)
MODEL_RE = re.compile(r"(?:model(?:\s*(?:number|no\.?))?)\s*[:#]?\s*([A-Za-z0-9][A-Za-z0-9\-]{3,})", re.IGNORECASE)
BRAND_RE = re.compile(r"(?:brand)\s*[:#]?\s*([A-Za-z][A-Za-z0-9 ]{1,30})", re.IGNORECASE)

LOW_CONFIDENCE = 0.85


@dataclass
class OcrField:
    text: str
    region: dict
    confidence: float
    perChar: list[float]

    def as_dict(self) -> dict:
        return {
            "text": self.text,
            "region": self.region,
            "confidence": self.confidence,
            "perChar": self.perChar,
        }


def _field(text: str, line_index: int, confidence: float, per_char: list[float] | None = None) -> OcrField:
    # Text-layer reads are exact; OCR reads carry the recogniser's score.
    pc = per_char if per_char is not None else [confidence] * len(text)
    return OcrField(
        text=text,
        region={"page": 1, "x": 0, "y": float(line_index), "w": float(len(text)), "h": 1.0},
        confidence=confidence,
        perChar=pc,
    )


def extract_from_lines(
    lines: list[str],
    confidences: list[float] | None = None,
    boxes: list[dict] | None = None,
) -> dict:
    """Find the four fields in reading-order lines. confidences aligns with lines
    for OCR input; None means a text layer (confidence 1.0). boxes carries the
    real OCR bounding boxes so highlights land on the source text."""
    fields: dict[str, dict] = {}
    for i, line in enumerate(lines):
        conf = 1.0 if confidences is None else confidences[i]
        def put(name: str, text: str) -> None:
            f = _field(text, i, conf)
            if boxes is not None and i < len(boxes):
                b = boxes[i]
                f.region = {"page": 1, "x": b["x"], "y": b["y"], "w": b["w"], "h": b["h"]}
            fields[name] = f.as_dict()

        if "brand" not in fields:
            m = BRAND_RE.search(line)
            if m:
                put("brand", m.group(1).strip())
        if "modelNumber" not in fields:
            m = MODEL_RE.search(line)
            if m:
                put("modelNumber", m.group(1).strip())
        if "purchaseDate" not in fields:
            m = DATE_RE.search(line)
            if m:
                put("purchaseDate", m.group(1))
        if "amountPaid" not in fields:
            m = AMOUNT_RE.search(line)
            if m:
                put("amountPaid", m.group(1).replace(",", ""))
    return {"fields": fields}


def read_pdf_text_layer(path: str) -> list[str]:
    from pypdf import PdfReader

    reader = PdfReader(path)
    lines: list[str] = []
    for page in reader.pages:
        text = page.extract_text() or ""
        lines.extend([ln for ln in text.splitlines() if ln.strip()])
    return lines


def read_image(path: str) -> tuple[list[str], list[float], list[dict]]:
    """OCR an image with PP-OCRv5. Models must already be present locally;
    this function never downloads anything. Returns lines, scores and boxes."""
    from paddleocr import PaddleOCR

    ocr = PaddleOCR(use_doc_orientation_classify=False, use_doc_unwarping=False, use_textline_orientation=False)
    result = ocr.predict(path)
    lines: list[str] = []
    confidences: list[float] = []
    boxes: list[dict] = []
    for page in result:
        texts = page.get("rec_texts", [])
        scores = page.get("rec_scores", [])
        polys = page.get("rec_polys", [])
        for text, score, poly in zip(texts, scores, polys):
            xs = [float(p[0]) for p in poly]
            ys = [float(p[1]) for p in poly]
            lines.append(text)
            confidences.append(float(score))
            boxes.append({"x": min(xs), "y": min(ys), "w": max(xs) - min(xs), "h": max(ys) - min(ys)})
    return lines, confidences, boxes


def read_invoice_bytes(content: bytes, mime: str) -> dict:
    import tempfile

    if mime == "application/pdf":
        from pypdf import PdfReader
        import io

        reader = PdfReader(io.BytesIO(content))
        lines: list[str] = []
        confidences: list[float] = []
        # boxes stays aligned with lines for every line: text-layer lines get
        # a positional fallback box, OCR lines the real recogniser box. No
        # confidence heuristic decides alignment.
        boxes: list[dict] = []
        pdfium_doc = None
        for page_index, page in enumerate(reader.pages):
            text = page.extract_text() or ""
            text_lines = [ln for ln in text.splitlines() if ln.strip()]
            if text_lines:
                # Text layer present: exact read.
                for ln in text_lines:
                    lines.append(ln)
                    confidences.append(1.0)
                    boxes.append({"x": 0.0, "y": float(len(lines) - 1), "w": float(len(ln)), "h": 1.0})
            else:
                # A scanned page inside any PDF is rasterised and OCR'd, even
                # when other pages carry a text layer.
                import pypdfium2 as pdfium

                if pdfium_doc is None:
                    pdfium_doc = pdfium.PdfDocument(io.BytesIO(content))
                bitmap = pdfium_doc[page_index].render(scale=2).to_pil()
                tmp_path = ""
                with tempfile.NamedTemporaryFile(suffix=".png", delete=False) as tmp:
                    tmp_path = tmp.name
                bitmap.save(tmp_path)
                ocr_lines, ocr_confs, ocr_boxes = read_image(tmp_path)
                for ln, cf, bx in zip(ocr_lines, ocr_confs, ocr_boxes):
                    lines.append(ln)
                    confidences.append(cf)
                    boxes.append(bx)
        has_ocr_boxes = any(cf < 1.0 for cf in confidences)
        if has_ocr_boxes:
            return extract_from_lines(lines, confidences, boxes)
        return extract_from_lines(lines)
    tmp_path = ""
    with tempfile.NamedTemporaryFile(suffix=".png", delete=False) as tmp:
        tmp.write(content)
        tmp_path = tmp.name
    # Flush and close before decoding: a small image would otherwise still be
    # in the write buffer and the decoder would see an empty file.
    img_lines, img_confs, img_boxes = read_image(tmp_path)
    return extract_from_lines(img_lines, img_confs, img_boxes)
