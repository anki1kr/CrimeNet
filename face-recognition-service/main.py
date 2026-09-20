from fastapi import FastAPI, UploadFile, File, HTTPException, Depends, Header, status
import cv2
import numpy as np
import os
from insightface.app import FaceAnalysis
from typing import List, Dict, Any

import hmac

# Ensure INTERNAL_SERVICE_KEY is present; fail to start if it isn't.
INTERNAL_SERVICE_KEY = os.environ.get("INTERNAL_SERVICE_KEY")
if not INTERNAL_SERVICE_KEY:
    raise RuntimeError("INTERNAL_SERVICE_KEY environment variable is required")

app = FastAPI()

# Initialize InsightFace model
# providers=['CPUExecutionProvider'] used for baseline compatibility without GPU
app.state.face_app = FaceAnalysis(name='buffalo_l', providers=['CPUExecutionProvider'])
app.state.face_app.prepare(ctx_id=0, det_size=(640, 640))

MAX_IMAGE_BYTES = 10 * 1024 * 1024 # 10 MB limit to prevent excessive memory consumption
MAX_IMAGE_DIM = 8000 # 8000px cap to prevent decompression bombs

# Filters out low-confidence face detections before they reach the embedding/matching pipeline downstream.
MIN_DET_SCORE = float(os.environ.get("MIN_FACE_DET_SCORE", "0.5"))
MID_QUALITY_DET_SCORE_THRESHOLD = float(os.environ.get("MID_QUALITY_DET_SCORE_THRESHOLD", "0.75"))

import logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Try to load GFPGAN for face restoration of borderline-quality faces.
# Research context: GFPGAN improves downstream recognition accuracy on genuinely low-quality 
# (e.g. CCTV-grade) inputs. However, restoration models optimized for perceptual quality can 
# hallucinate identity-inconsistent detail. Thus, we only restore when quality is borderline, 
# and validate the restored embedding's det_score is actually better before using it.
try:
    from gfpgan import GFPGANer
    app.state.restorer = GFPGANer(
        model_path='https://github.com/TencentARC/GFPGAN/releases/download/v1.3.0/GFPGANv1.4.pth',
        upscale=2,
        arch='clean',
        channel_multiplier=2,
        bg_upsampler=None
    )
    logger.info("GFPGAN restoration model loaded successfully.")
except Exception as e:
    logger.warning(f"Restoration disabled, all faces processed as-is with quality gating only. GFPGAN load failed: {e}")
    app.state.restorer = None

async def verify_internal_key(x_internal_service_key: str = Header(...)):
    if not hmac.compare_digest(x_internal_service_key.encode(), INTERNAL_SERVICE_KEY.encode()):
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
        det_score = float(face.det_score)
        if det_score < MIN_DET_SCORE:
            continue
            
        original_embedding = face.normed_embedding.tolist()
        bbox = face.bbox.tolist()
        restored_flag = False

        # Borderline quality handling (validate, don't blindly trust restoration)
        if det_score < MID_QUALITY_DET_SCORE_THRESHOLD and app.state.restorer is not None:
            x1, y1, x2, y2 = [int(v) for v in bbox]
            
            # Add 20% padding for the crop
            pad_x = int((x2 - x1) * 0.2)
            pad_y = int((y2 - y1) * 0.2)
            
            cx1 = max(0, x1 - pad_x)
            cy1 = max(0, y1 - pad_y)
            cx2 = min(w, x2 + pad_x)
            cy2 = min(h, y2 + pad_y)
            
            crop = img[cy1:cy2, cx1:cx2]
            
            if crop.size > 0:
                # 1. Run through restoration model
                try:
                    _, _, restored_crop = app.state.restorer.enhance(crop, has_aligned=False, only_center_face=True, paste_back=True)
                    if restored_crop is not None:
                        # 2. Extract embedding on BOTH original crop and restored crop for a fair comparison
                        orig_crop_faces = app.state.face_app.get(crop)
                        restored_faces = app.state.face_app.get(restored_crop)
                        
                        if len(orig_crop_faces) > 0 and len(restored_faces) > 0:
                            best_orig_crop = max(orig_crop_faces, key=lambda f: float(f.det_score))
                            best_restored = max(restored_faces, key=lambda f: float(f.det_score))
                            
                            # Compare: only use the restored embedding if its det_score is meaningfully higher
                            if float(best_restored.det_score) > float(best_orig_crop.det_score) + 0.05:
                                original_embedding = best_restored.normed_embedding.tolist()
                                restored_flag = True
                except Exception as e:
                    logger.error(f"Restoration failed for face crop: {e}")

        results.append({
            "bbox": bbox,
            "det_score": det_score,
            "embedding": original_embedding,
            "restored": restored_flag
        })

    return {"faces": results}

@app.get("/healthz")
def healthz():
    return {"status": "ok"}
