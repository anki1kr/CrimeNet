from fastapi import FastAPI, UploadFile, File, HTTPException, Depends, Header, status
import cv2
import numpy as np
import os
from insightface.app import FaceAnalysis
from typing import List, Dict, Any

# Ensure INTERNAL_SERVICE_KEY is present; fail to start if it isn't.
INTERNAL_SERVICE_KEY = os.environ["INTERNAL_SERVICE_KEY"]

app = FastAPI()

# Initialize InsightFace model
# providers=['CPUExecutionProvider'] used for baseline compatibility without GPU
app.state.face_app = FaceAnalysis(name='buffalo_l', providers=['CPUExecutionProvider'])
app.state.face_app.prepare(ctx_id=0, det_size=(640, 640))

MAX_IMAGE_BYTES = 10 * 1024 * 1024 # 10 MB limit to prevent excessive memory consumption
MAX_IMAGE_DIM = 8000 # 8000px cap to prevent decompression bombs

# Filters out low-confidence face detections before they reach the embedding/matching pipeline downstream.
MIN_DET_SCORE = float(os.environ.get("MIN_FACE_DET_SCORE", "0.5"))

async def verify_internal_key(x_internal_service_key: str = Header(...)):
    if x_internal_service_key != INTERNAL_SERVICE_KEY:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid internal service key")
    return x_internal_service_key

@app.post("/detect-and-embed")
def detect_and_embed(file: UploadFile = File(...), key: str = Depends(verify_internal_key)):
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
        raise HTTPException(status_code=413, detail=f"Image dimensions ({w}x{h}) exceed maximum allowed ({MAX_IMAGE_DIM}x{MAX_IMAGE_DIM})")

    faces = app.state.face_app.get(img)
    
    results = []
    for face in faces:
        if float(face.det_score) < MIN_DET_SCORE:
            continue
            
        results.append({
            "bbox": face.bbox.tolist(),
            "det_score": float(face.det_score),
            "embedding": face.normed_embedding.tolist()  # 512-d vector
        })

    return {"faces": results}

@app.get("/healthz")
def healthz():
    return {"status": "ok"}
