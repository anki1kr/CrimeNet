import os

import pytest
from fastapi.testclient import TestClient

os.environ.setdefault("INTERNAL_SERVICE_KEY", "test-key")
from main import app

client = TestClient(app)


@pytest.mark.parametrize("headers", [{}, {"x-internal-service-key": "wrong-key"}])
def test_missing_or_wrong_key_is_401_and_no_inference_runs(monkeypatch, headers):
    def boom(img):
        raise AssertionError("inference ran")

    monkeypatch.setattr(app.state.engine, "detect_and_embed", boom)
    with_file = client.post("/detect-and-embed", headers=headers, files={"file": ("a.jpg", b"x", "image/jpeg")})
    without_file = client.post("/detect-and-embed", headers=headers)
    assert (with_file.status_code, without_file.status_code) == (401, 401)


def test_health_check_needs_no_key():
    assert client.get("/healthz").status_code == 200
