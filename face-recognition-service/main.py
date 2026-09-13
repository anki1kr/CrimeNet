from fastapi import FastAPI, UploadFile, File, HTTPException
import cv2
import numpy as np
from insightface.app import FaceAnalysis
from typing import List, Dict, Any

app = FastAPI()

# Initialize InsightFace model
# providers=['CPUExecutionProvider'] used for baseline compatibility without GPU
app.state.face_app = FaceAnalysis(name='buffalo_l', providers=['CPUExecutionProvider'])
app.state.face_app.prepare(ctx_id=0, det_size=(640, 640))

@app.post("/detect-and-embed")
async def detect_and_embed(file: UploadFile = File(...)):
    if not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="Invalid file type. Please upload an image.")
        
    contents = await file.read()
    nparr = np.frombuffer(contents, np.uint8)
    img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
    
    if img is None:
        raise HTTPException(status_code=400, detail="Could not decode image.")

    faces = app.state.face_app.get(img)
    
    results = []
    for face in faces:
        results.append({
            "bbox": face.bbox.tolist(),
            "det_score": float(face.det_score),
            "embedding": face.normed_embedding.tolist()  # 512-d vector
        })

    return {"faces": results}

@app.get("/healthz")
def healthz():
    return {"status": "ok"}
