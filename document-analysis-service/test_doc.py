from fastapi.testclient import TestClient
from main import app
import os
from io import BytesIO
from PIL import Image

# Setup key
os.environ["INTERNAL_SERVICE_KEY"] = "test-key"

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