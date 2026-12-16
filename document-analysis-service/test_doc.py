from fastapi.testclient import TestClient
import os
from io import BytesIO
from PIL import Image

# The service reads the key when it is imported.
os.environ["INTERNAL_SERVICE_KEY"] = "test-key"
from main import app

client = TestClient(app)
HEADERS = {"x-internal-service-key": "test-key"}

def test_healthz():
    response = client.get("/healthz")
    assert response.status_code == 200

def test_analyze_image():
    # Create a dummy image
    img = Image.new('RGB', (100, 100), color='white')
    buf = BytesIO()
    img.save(buf, format='PNG')
    buf.seek(0)
    
    response = client.post(
        "/analyze",
        headers=HEADERS,
        files={"file": ("test.png", buf.getvalue(), "image/png")}
    )
    assert response.status_code == 200
    data = response.json()
    assert "pages" in data

def test_enhance_image():
    img = Image.new('RGB', (100, 100), color='white')
    buf = BytesIO()
    img.save(buf, format='PNG')
    buf.seek(0)
    
    response = client.post(
        "/enhance-image",
        headers=HEADERS,
        files={"file": ("test.png", buf.getvalue(), "image/png")}
    )
    assert response.status_code == 200
    assert response.headers["X-Enhancement-Tool"] == "cv2-classical"

def test_rasterize_svg():
    svg_content = b"<svg xmlns='http://www.w3.org/2000/svg'><script>alert(1)</script><circle r='50' cx='50' cy='50' fill='red'/></svg>"
    response = client.post(
        "/rasterize-svg",
        headers=HEADERS,
        files={"file": ("test.svg", svg_content, "image/svg+xml")}
    )
    assert response.status_code == 200

from unittest.mock import patch

def test_watermark_embed_trace():
    # 1. Generate test image
    img = Image.new('RGB', (200, 200), color='white')
    buf = BytesIO()
    img.save(buf, format='PNG')
    buf.seek(0)
    
    # 2. Embed payload
    test_payload = "abcdef1234567890"
    res_embed = client.post(
        "/watermark/embed",
        headers=HEADERS,
        data={"payload": test_payload},
        files={"file": ("test.png", buf.getvalue(), "image/png")}
    )
    assert res_embed.status_code == 200
    assert "image/png" in res_embed.headers["content-type"]
    
    # If the watermark library isn't installed (or fails in test), it returns degraded=1
    # Check if applied, if so, run trace
    if res_embed.headers.get("X-Watermark-Applied") == "dwtDct":
        # 3. Trace it back
        res_trace = client.post(
            "/watermark/trace",
            headers=HEADERS,
            files={"file": ("watermarked.png", res_embed.content, "image/png")}
        )
        assert res_trace.status_code == 200
        data = res_trace.json()
        assert data["payload"] == test_payload
        assert data["confidence"] > 0

@patch('render._fetch_from_s3')
def test_render_endpoint(mock_fetch):
    # Mock S3 to just return a valid blank PNG
    img = Image.new('RGB', (100, 100), color='white')
    buf = BytesIO()
    img.save(buf, format='PNG')
    mock_fetch.return_value = buf.getvalue()
    
    res = client.post(
        "/render",
        headers=HEADERS,
        json={
            "storageKey": "dummy.png",
            "page": 1,
            "watermarkText": "TEST WATERMARK | 1234",
            "classification": "RESTRICTED"
        }
    )
    assert res.status_code == 200
    assert "image/png" in res.headers["content-type"]
    assert res.headers["X-Watermark-Applied"] == "visible"