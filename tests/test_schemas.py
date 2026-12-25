import pytest
from pydantic import ValidationError
from backend.schemas.ai import TextRequest

def test_text_request_limits_and_languages():
    assert TextRequest(text="hello", target_language="mr").target_language == "mr"
    with pytest.raises(ValidationError): TextRequest(text="", target_language="en")
    with pytest.raises(ValidationError): TextRequest(text="hello", target_language="xx")
