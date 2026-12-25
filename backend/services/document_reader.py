from io import BytesIO
from backend.core.config import get_settings

def _ocr_image(image) -> str:
    try: import pytesseract
    except ImportError: raise RuntimeError("Install pytesseract and the Tesseract OCR application with Indian-language data files.")
    try:
        return pytesseract.image_to_string(image, lang=get_settings().ocr_languages)
    except pytesseract.pytesseract.TesseractNotFoundError as exc:
        raise RuntimeError("Tesseract OCR is not installed or is not available on PATH. Install Tesseract and the selected language data.") from exc

def extract_document(data: bytes, content_type: str) -> tuple[str, str]:
    if content_type == "application/pdf":
        try: import fitz
        except ImportError: raise RuntimeError("PDF extraction dependency is not installed")
        try:
            doc=fitz.open(stream=data,filetype="pdf")
            if doc.page_count > 20: raise RuntimeError("PDF exceeds the 20-page processing limit")
            text="\n\n".join(page.get_text("text") for page in doc)
            if text.strip(): doc.close(); return text[:40000],"pdf_text"
            try:
                from PIL import Image
                import pytesseract
                pages=[]
                for page in doc:
                    pix=page.get_pixmap(matrix=fitz.Matrix(1.3,1.3),alpha=False)
                    image=Image.open(BytesIO(pix.tobytes("png"))).convert("RGB")
                    pages.append(_ocr_image(image))
                doc.close()
                return "\n\n".join(pages)[:40000],"pdf_ocr"
            except ImportError: doc.close(); return "","scanned_pdf_requires_ocr"
        except RuntimeError: raise
        except Exception as exc: raise RuntimeError("PDF could not be read or is damaged") from exc
    try:
        from PIL import Image
        image=Image.open(BytesIO(data)).convert("RGB")
        return _ocr_image(image)[:40000],"image_ocr"
    except RuntimeError: raise
    except Exception as exc: raise RuntimeError("Image could not be read. Check that it is a valid image and OCR is installed.") from exc
