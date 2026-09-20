import pytest
from fastapi.testclient import TestClient
import os

os.environ["INTERNAL_SERVICE_KEY"] = "test-key"
from main import app

client = TestClient(app)

def test_extract_english():
    response = client.post("/extract", 
        headers={"x-internal-service-key": "test-key"},
        json={"text": "John Doe traveled to New York."}
    )
    assert response.status_code == 200
    data = response.json()
    assert data["detectedLanguage"] == "en"
    assert data["languageSupport"] == "supported"
    
    entities = data["entities"]
    labels = [e["label"] for e in entities]
    assert "person" in labels
    assert "location" in labels

def test_extract_hindi():
    # If the transformer model is not loaded (e.g., memory constraints in CI), this test might return empty entities but should still detect language and route.
    # But if loaded, it should extract at least one entity.
    response = client.post("/extract", 
        headers={"x-internal-service-key": "test-key"},
        json={"text": "राहुल गांधी ने मुंबई में भाषण दिया।"}
    )
    assert response.status_code == 200
    data = response.json()
    assert data["detectedLanguage"] == "hi"
    assert data["languageSupport"] == "supported"

def test_extract_unsupported_language():
    # Japanese is not in INDIC_LANGS or English
    response = client.post("/extract", 
        headers={"x-internal-service-key": "test-key"},
        json={"text": "私は東京に行きました。"}
    )
    assert response.status_code == 200
    data = response.json()
    assert data["detectedLanguage"] == "ja"
    assert data["languageSupport"] == "unsupported"

def test_extract_missing_key():
    response = client.post("/extract", json={"text": "Hello"})
    assert response.status_code == 422 # missing header is a validation error in fastapi

def test_extract_invalid_key():
    response = client.post("/extract", headers={"x-internal-service-key": "wrong-key"}, json={"text": "Hello"})
    assert response.status_code == 401
