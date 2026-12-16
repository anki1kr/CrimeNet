import os
import cv2
import numpy as np
import subprocess
import tempfile
import hmac
import json
from fastapi import FastAPI, UploadFile, File, Form, Depends, Header, HTTPException, status, Request
from fastapi.responses import Response, JSONResponse
import pdfplumber
from rapidocr_onnxruntime import RapidOCR
from defusedxml import ElementTree
import cairosvg
from pillow_heif import register_heif_opener
from PIL import Image

# X2 DLP submodules
from render import router as render_router
from watermark_ops import router as watermark_router

register_heif_opener()

app = FastAPI(title="Document Analysis Service")
# Mount X2 routers
app.include_router(render_router)
app.include_router(watermark_router)

INTERNAL_SERVICE_KEY = os.environ.get("INTERNAL_SERVICE_KEY")
if not INTERNAL_SERVICE_KEY:
    # No built-in fallback: a guessable key would open the service to anyone on the network.
    raise RuntimeError("INTERNAL_SERVICE_KEY environment variable is required")

async def verify_internal_key(x_internal_service_key: str = Header(...)):
    if not hmac.compare_digest(x_internal_service_key.encode(), INTERNAL_SERVICE_KEY.encode()):
        raise HTTPException(status_code=401, detail="Invalid internal service key")
    return x_internal_service_key

@app.get("/healthz")
def healthz():
    return {"status": "ok"}

def mean_score(ocr_result):
    """How sure the reader was, 0 to 1; None when it found nothing."""
    if not ocr_result:
        return None
    return sum(float(r[2]) for r in ocr_result) / len(ocr_result)

@app.post("/analyze")
def analyze(file: UploadFile = File(...), password: str = Form(None), key: str = Depends(verify_internal_key)):
    contents = file.file.read()
    
    if file.filename.lower().endswith(".pdf") or file.content_type == "application/pdf":
        with tempfile.NamedTemporaryFile(suffix=".pdf", delete=False) as f:
            f.write(contents)
            tmp_path = f.name
            
        decrypted_path = tmp_path
        try:
            if password:
                decrypted_path = tmp_path + "_dec.pdf"
                subprocess.run(["qpdf", "--password=" + password, "--decrypt", tmp_path, decrypted_path], check=True)
            
            pages_data = []
            ocr = RapidOCR()
            
            with pdfplumber.open(decrypted_path) as pdf:
                for i, page in enumerate(pdf.pages):
                    text = page.extract_text() or ""
                    tables = page.extract_tables() or []
                    
                    page_class = "text" if len(text.strip()) > 50 else "scan"
                    
                    confidence = None

                    # Page-level OCR if needed
                    if page_class == "scan":
                        pil_img = page.to_image(resolution=200).original
                        img_arr = np.array(pil_img)
                        ocr_result, _ = ocr(img_arr)
                        if ocr_result:
                            text = "\n".join([r[1] for r in ocr_result])
                            confidence = mean_score(ocr_result)

                    pages_data.append({
                        "pageNumber": i + 1,
                        "text": text,
                        "tables": tables,
                        "pageClass": page_class,
                        "confidence": confidence,
                        "quality": {"dpi": 200}
                    })
                    
            return JSONResponse({"pages": pages_data, "totalPages": len(pages_data)})
        except Exception as e:
            raise HTTPException(500, str(e))
        finally:
            if os.path.exists(tmp_path): os.remove(tmp_path)
            if decrypted_path != tmp_path and os.path.exists(decrypted_path): os.remove(decrypted_path)
    else:
        try:
            img = Image.open(file.file)
            ocr = RapidOCR()
            ocr_result, _ = ocr(np.array(img))
            text = "\n".join([r[1] for r in ocr_result]) if ocr_result else ""
            return JSONResponse({"pages": [{
                "pageNumber": 1,
                "text": text,
                "tables": [],
                "pageClass": "scan",
                "confidence": mean_score(ocr_result),
                "quality": {}
            }], "totalPages": 1})
        except Exception as e:
            raise HTTPException(400, "Could not process image")

@app.post("/enhance-image")
def enhance_image(file: UploadFile = File(...), key: str = Depends(verify_internal_key)):
    contents = file.file.read()
    nparr = np.frombuffer(contents, np.uint8)
    img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
    
    if img is None:
        raise HTTPException(400, "Invalid image")
        
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    
    coords = np.column_stack(np.where(gray > 0))
    if len(coords) > 0:
        angle = cv2.minAreaRect(coords)[-1]
        if angle < -45: angle = -(90 + angle)
        else: angle = -angle
        
        if abs(angle) > 0.5 and abs(angle) < 45:
            (h, w) = gray.shape[:2]
            M = cv2.getRotationMatrix2D((w // 2, h // 2), angle, 1.0)
            gray = cv2.warpAffine(gray, M, (w, h), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
            
    binary = cv2.adaptiveThreshold(gray, 255, cv2.ADAPTIVE_THRESH_GAUSSIAN_C, cv2.THRESH_BINARY, 11, 2)
    binary = cv2.fastNlMeansDenoising(binary, h=10)
    
    success, encoded = cv2.imencode(".png", binary)
    return Response(content=encoded.tobytes(), media_type="image/png", headers={"X-Enhancement-Tool": "cv2-classical", "X-Enhancement-Version": "1.0"})

@app.post("/convert")
def convert_document(file: UploadFile = File(...), key: str = Depends(verify_internal_key)):
    with tempfile.NamedTemporaryFile(delete=False, suffix=os.path.splitext(file.filename)[1]) as f:
        f.write(file.file.read())
        tmp_path = f.name
        
    out_dir = tempfile.mkdtemp()
    try:
        subprocess.run([
            "libreoffice", "--headless", "--convert-to", "pdf", 
            tmp_path, "--outdir", out_dir
        ], check=True, timeout=60, capture_output=True)
        
        pdf_file = [f for f in os.listdir(out_dir) if f.endswith(".pdf")][0]
        with open(os.path.join(out_dir, pdf_file), "rb") as pdf:
            return Response(content=pdf.read(), media_type="application/pdf")
    except Exception as e:
        raise HTTPException(500, f"Conversion failed: {e}")
    finally:
        if os.path.exists(tmp_path): os.remove(tmp_path)
        for f in os.listdir(out_dir): os.remove(os.path.join(out_dir, f))
        os.rmdir(out_dir)

@app.post("/rasterize-svg")
def rasterize_svg(file: UploadFile = File(...), key: str = Depends(verify_internal_key)):
    contents = file.file.read()
    try:
        tree = ElementTree.fromstring(contents)
        for elem in tree.iter():
            if 'script' in elem.tag.lower() or 'foreignobject' in elem.tag.lower():
                elem.clear()
        sanitized = ElementTree.tostring(tree)
        # An SVG may declare no size; fall back to the 300x150 a browser would use.
        png_data = cairosvg.svg2png(bytestring=sanitized, parent_width=300, parent_height=150)
        return Response(content=png_data, media_type="image/png")
    except Exception:
        raise HTTPException(400, "Invalid or hostile SVG")
