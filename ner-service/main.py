from fastapi import FastAPI, Depends, HTTPException, Header, status
from pydantic import BaseModel
import os
from typing import List, Dict, Any, Optional
import langdetect
from langdetect.lang_detect_exception import LangDetectException
import hmac

from rules import extract_rules
from models import extract_models, merge_spans

INTERNAL_SERVICE_KEY = os.environ.get("INTERNAL_SERVICE_KEY")
if not INTERNAL_SERVICE_KEY:
    # No built-in fallback: a guessable key would open the service to anyone on the network.
    raise RuntimeError("INTERNAL_SERVICE_KEY environment variable is required")

app = FastAPI()

class ExtractRequest(BaseModel):
    text: str

class Entity(BaseModel):
    start: int
    end: int
    text: str
    label: str
    normalized: str
    confidence: float
    source: str

class Relation(BaseModel):
    subject: str
    predicate: str
    object: str
    evidenceSpan: Optional[str] = None
    confidence: Optional[float] = None

class ExtractResponse(BaseModel):
    entities: List[Entity]
    relations: List[Relation]

async def verify_internal_key(x_internal_service_key: str = Header(...)):
    if not hmac.compare_digest(x_internal_service_key.encode(), INTERNAL_SERVICE_KEY.encode()):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid internal service key")
    return x_internal_service_key

@app.post("/extract", response_model=ExtractResponse)
def extract_entities(req: ExtractRequest, key: str = Depends(verify_internal_key)):
    text = req.text
    
    try:
        lang = langdetect.detect(text)
    except LangDetectException:
        lang = "unknown"
        
    rule_results = extract_rules(text)
    rule_entities = rule_results["entities"]
    relations = rule_results["relations"]
    
    model_entities = extract_models(text, lang)
    
    all_entities = rule_entities + model_entities
    merged_entities = merge_spans(all_entities)
    
    return ExtractResponse(entities=merged_entities, relations=relations)


class TransliterateRequest(BaseModel):
    text: str

@app.post("/transliterate")
def transliterate(req: TransliterateRequest, key: str = Depends(verify_internal_key)):
    import re
    from indic_transliteration import sanscript
    from indic_transliteration.sanscript import transliterate as indic_transliterate
    
    text = req.text
    if re.search(r"[ऀ-ॿ]", text):
        transliterated = indic_transliterate(text, sanscript.DEVANAGARI, sanscript.ITRANS)
        return {"text": transliterated.lower()}
    
    return {"text": text.lower()}

@app.get("/readyz")
def readyz():
    return {"status": "ok"}
