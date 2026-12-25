from backend.core.security import hash_password, verify_password, create_access_token, decode_access_token

def test_password_hashing():
    hashed = hash_password("a-very-long-test-password")
    assert hashed != "a-very-long-test-password"
    assert verify_password("a-very-long-test-password", hashed)
    assert not verify_password("wrong-password", hashed)

def test_token_round_trip():
    token = create_access_token("123")
    assert decode_access_token(token) == "123"
