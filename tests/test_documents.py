from backend.api.routes.documents import _matches_file_signature

def test_document_signatures():
    assert _matches_file_signature(b"%PDF-1.7", "application/pdf")
    assert _matches_file_signature(b"\x89PNG\r\n\x1a\nrest", "image/png")
    assert _matches_file_signature(b"\xff\xd8\xffrest", "image/jpeg")
    assert _matches_file_signature(b"RIFF1234WEBP", "image/webp")
    assert not _matches_file_signature(b"not a pdf", "application/pdf")
    assert not _matches_file_signature(b"%PDF-1.7", "image/png")
