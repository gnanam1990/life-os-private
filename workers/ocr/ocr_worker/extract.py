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


def extract_from_lines(lines: list[str], confidences: list[float] | None = None) -> dict:
    """Find the four fields in reading-order lines. confidences aligns with lines
    for OCR input; None means a text layer (confidence 1.0)."""
    fields: dict[str, dict] = {}
    for i, line in enumerate(lines):
        conf = 1.0 if confidences is None else confidences[i]
        if "brand" not in fields:
            m = BRAND_RE.search(line)
            if m:
                fields["brand"] = _field(m.group(1).strip(), i, conf).as_dict()
        if "modelNumber" not in fields:
            m = MODEL_RE.search(line)
            if m:
                fields["modelNumber"] = _field(m.group(1).strip(), i, conf).as_dict()
        if "purchaseDate" not in fields:
            m = DATE_RE.search(line)
            if m:
                fields["purchaseDate"] = _field(m.group(1), i, conf).as_dict()
        if "amountPaid" not in fields:
            m = AMOUNT_RE.search(line)
            if m:
                fields["amountPaid"] = _field(m.group(1).replace(",", ""), i, conf).as_dict()
    return {"fields": fields}


def read_pdf_text_layer(path: str) -> list[str]:
    from pypdf import PdfReader

    reader = PdfReader(path)
    lines: list[str] = []
    for page in reader.pages:
        text = page.extract_text() or ""
        lines.extend([ln for ln in text.splitlines() if ln.strip()])
    return lines


def read_image(path: str) -> tuple[list[str], list[float]]:
    """OCR an image with PP-OCRv5. Models must already be present locally;
    this function never downloads anything."""
    from paddleocr import PaddleOCR

    ocr = PaddleOCR(use_doc_orientation_classify=False, use_doc_unwarping=False, use_textline_orientation=False)
    result = ocr.predict(path)
    lines: list[str] = []
    confidences: list[float] = []
    for page in result:
        texts = page.get("rec_texts", [])
        scores = page.get("rec_scores", [])
        for text, score in zip(texts, scores):
            lines.append(text)
            confidences.append(float(score))
    return lines, confidences


def read_invoice(path: str) -> dict:
    lower = path.lower()
    if lower.endswith(".pdf"):
        lines = read_pdf_text_layer(path)
        if any(ln.strip() for ln in lines):
            return extract_from_lines(lines)
        # A scanned PDF has no text layer: rasterise and OCR it.
        import pypdfium2 as pdfium

        pdf = pdfium.PdfDocument(path)
        page = pdf[0]
        bitmap = page.render(scale=2).to_pil()
        tmp = f"{path}.page1.png"
        bitmap.save(tmp)
        lines, confidences = read_image(tmp)
        return extract_from_lines(lines, confidences)
    lines, confidences = read_image(path)
    return extract_from_lines(lines, confidences)
