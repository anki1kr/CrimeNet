import os
import cv2
import numpy as np
import subprocess
import tempfile
from fastapi import FastAPI, UploadFile, File, Depends, Header, HTTPException, status
from fastapi.responses import Response

app = FastAPI(title="Document Enhancement Service")

import hmac

INTERNAL_SERVICE_KEY = os.environ.get("INTERNAL_SERVICE_KEY")
if not INTERNAL_SERVICE_KEY:
    raise RuntimeError("INTERNAL_SERVICE_KEY environment variable is required")

MAX_IMAGE_BYTES = 10 * 1024 * 1024  # 10MB
MAX_IMAGE_DIM = 4096

async def verify_internal_key(x_internal_service_key: str = Header(...)):
    if not hmac.compare_digest(x_internal_service_key.encode(), INTERNAL_SERVICE_KEY.encode()):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid internal service key")
    return x_internal_service_key

@app.get("/healthz")
def healthz():
    return {"status": "ok"}

def preprocess_image(img):
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    
    # Deskew
    thresh = cv2.threshold(gray, 0, 255, cv2.THRESH_BINARY_INV + cv2.THRESH_OTSU)[1]
    coords = np.column_stack(np.where(thresh > 0))
    if len(coords) > 0:
        angle = cv2.minAreaRect(coords)[-1]
        if angle < -45:
            angle = -(90 + angle)
        else:
            angle = -angle
            
        if abs(angle) > 0.5 and abs(angle) < 45:
            (h, w) = gray.shape[:2]
            center = (w // 2, h // 2)
            M = cv2.getRotationMatrix2D(center, angle, 1.0)
            gray = cv2.warpAffine(gray, M, (w, h), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
            
    # Contrast enhancement
    clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8,8))
    gray = clahe.apply(gray)
    
    # Denoise
    gray = cv2.fastNlMeansDenoising(gray, h=10)
    
    # Binarize
    enhanced = cv2.threshold(gray, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)[1]
    return enhanced

@app.post("/enhance-image")
def enhance_image(file: UploadFile = File(...), key: str = Depends(verify_internal_key)):
    if not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="Invalid file type. Please upload an image.")
        
    contents = file.file.read()
    
    if len(contents) > MAX_IMAGE_BYTES:
        raise HTTPException(status_code=413, detail=f"Image exceeds maximum size of {MAX_IMAGE_BYTES} bytes")
        
    nparr = np.frombuffer(contents, np.uint8)
    img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
    
    if img is None:
        raise HTTPException(status_code=400, detail="Could not decode image.")
        
    h, w = img.shape[:2]
    if h > MAX_IMAGE_DIM or w > MAX_IMAGE_DIM:
        raise HTTPException(status_code=413, detail=f"Image dimensions ({w}x{h}) exceed maximum of {MAX_IMAGE_DIM}x{MAX_IMAGE_DIM}")

    enhanced = preprocess_image(img)
    
    # Encode back to PNG
    success, encoded = cv2.imencode(".png", enhanced)
    if not success:
        raise HTTPException(status_code=500, detail="Failed to encode enhanced image")
        
    return Response(content=encoded.tobytes(), media_type="image/png")

# Using ocrmypdf directly on the whole PDF is a valid alternative approach per the prompt.
# We chose this because Node doesn't natively have PDF rendering dependencies (like canvas or ghostscript),
# and sending the whole PDF to ocrmypdf with --skip-text cleanly processes only the blank/scanned pages
# without affecting already searchable text. This integrates effortlessly with the Node side.
@app.post("/ocr-pdf")
def ocr_pdf(file: UploadFile = File(...), key: str = Depends(verify_internal_key)):
    if file.content_type != "application/pdf":
        raise HTTPException(status_code=400, detail="Invalid file type. Please upload a PDF.")
        
    contents = file.file.read()
    
    with tempfile.NamedTemporaryFile(suffix=".pdf", delete=False) as in_file:
        in_file.write(contents)
        in_file_path = in_file.name
        
    out_file_path = in_file_path + "_ocr.pdf"
    
    try:
        # --skip-text ensures we only OCR pages without a text layer
        # --optimize 1 performs light optimization
        result = subprocess.run(
            ["ocrmypdf", "--skip-text", "--optimize", "1", in_file_path, out_file_path], 
            check=False, capture_output=True
        )
        if result.returncode not in (0, 6): # 6 means file already contains text, which is fine!
            raise HTTPException(status_code=500, detail=f"OCR failed: {result.stderr.decode()}")
            
        # ocrmypdf might not create an output file if returncode is 6 and it did nothing,
        # wait actually ocrmypdf creates the output file even with 6 if it skips.
        # But if it didn't, we can just return the original contents.
        if os.path.exists(out_file_path):
            with open(out_file_path, "rb") as f:
                out_contents = f.read()
            return Response(content=out_contents, media_type="application/pdf")
        else:
            return Response(content=contents, media_type="application/pdf")
    finally:
        if os.path.exists(in_file_path):
            os.remove(in_file_path)
        if os.path.exists(out_file_path):
            os.remove(out_file_path)
