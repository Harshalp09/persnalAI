from backend.services.intelligence import classify_text, detect_language_hint

def test_classify_paragraph_and_message():
    assert classify_text("This is a normal paragraph with useful information.")["type"] == "paragraph"
    assert classify_text("Hello, can you help me?")["type"] == "message"

def test_sensitive_warning():
    result = classify_text("My OTP is 123456")
    assert result["sensitive_warning"] is True
    assert result["type"] in {"word_or_short_phrase", "message", "paragraph"}

def test_language_script_hints():
    assert detect_language_hint("ನಮಸ್ಕಾರ")["language"] == "kn"
    assert detect_language_hint("నమస్కారం")["language"] == "te"
    assert detect_language_hint("hello there")["language"] == "en"
