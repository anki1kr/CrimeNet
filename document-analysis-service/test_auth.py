import importlib

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

POSTS = ["/analyze", "/enhance-image", "/convert", "/rasterize-svg", "/watermark/embed", "/watermark/trace", "/render"]


@pytest.mark.parametrize("path", POSTS)
@pytest.mark.parametrize("sent", [{}, {"x-internal-service-key": "wrong-key"}])
def test_missing_or_wrong_key_is_401(client, path, sent):
    assert client.post(path, headers=sent).status_code == 401


def test_health_check_needs_no_key(client):
    assert client.get("/healthz").status_code == 200


def test_watermarking_without_a_key_is_not_configured(monkeypatch):
    """No built-in key: with none set, nothing is accepted, the old "fallback" value included."""
    import watermark_ops

    monkeypatch.delenv("INTERNAL_SERVICE_KEY")
    try:
        app = FastAPI()
        app.include_router(importlib.reload(watermark_ops).router)
        client = TestClient(app)
        for path in ("/watermark/embed", "/watermark/trace"):
            response = client.post(path, headers={"x-internal-service-key": "fallback"},
                                   data={"payload": "ab"}, files={"file": ("a.png", b"x", "image/png")})
            assert response.status_code == 503
            assert "not configured" in response.json()["detail"].lower()
    finally:
        monkeypatch.undo()
        importlib.reload(watermark_ops)
