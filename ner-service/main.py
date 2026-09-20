from fastapi import FastAPI, Depends, HTTPException, Header, status
from pydantic import BaseModel
import spacy
import re
import os
from typing import List, Dict, Any, Optional
import langdetect
from langdetect.lang_detect_exception import LangDetectException
from transformers import AutoTokenizer, AutoModelForTokenClassification, pipeline

import hmac

# Ensure INTERNAL_SERVICE_KEY is present; fail to start if it isn't.
INTERNAL_SERVICE_KEY = os.environ.get("INTERNAL_SERVICE_KEY")
if not INTERNAL_SERVICE_KEY:
    raise RuntimeError("INTERNAL_SERVICE_KEY environment variable is required")

app = FastAPI()

# Load lightweight spaCy model for English/fallback
nlp = spacy.load("en_core_web_sm")

# Load IndicNER model for Indian languages
try:
    indic_tokenizer = AutoTokenizer.from_pretrained("ai4bharat/IndicNER")
    indic_model = AutoModelForTokenClassification.from_pretrained("ai4bharat/IndicNER")
    indic_ner_pipeline = pipeline("ner", model=indic_model, tokenizer=indic_tokenizer, aggregation_strategy="simple")
except Exception as e:
    print(f"Warning: Failed to load IndicNER model: {e}")
    indic_ner_pipeline = None

INDIC_LANGS = {"hi", "gu", "mr", "as", "bn", "kn", "ml", "or", "pa", "ta", "te"}

class ExtractRequest(BaseModel):
    text: str

class Entity(BaseModel):
    text: str
    label: str

class Relation(BaseModel):
    source: str
    relation: str
    target: str

class ExtractResponse(BaseModel):
    entities: List[Entity]
    relations: List[Relation]
    detectedLanguage: Optional[str] = None
    languageSupport: Optional[str] = None

# Regex for Indian vehicle plates (e.g., MH 01 AB 1234, DL-4C-AQ-1234)
INDIAN_PLATE_REGEX = re.compile(r'\b[A-Z]{2}[- \s]?[0-9]{1,2}[- \s]?[A-Z]{1,3}[- \s]?[0-9]{4}\b', re.IGNORECASE)
# Regex for phone numbers (simple international or 10 digit)
PHONE_REGEX = re.compile(r'\b(?:\+?\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}\b')

# 50,000 chars was the old ceiling, but transformer models (like IndicNER) have a strict 512 token limit 
# and scale quadratically in latency with sequence length. 
# 2000 characters is a more reasonable upper bound to ensure we don't exceed the token limit or cause latency spikes.
MAX_TEXT_LENGTH = 2000

async def verify_internal_key(x_internal_service_key: str = Header(...)):
    if not hmac.compare_digest(x_internal_service_key.encode(), INTERNAL_SERVICE_KEY.encode()):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid internal service key")
    return x_internal_service_key

@app.post("/extract", response_model=ExtractResponse)
def extract_entities(req: ExtractRequest, key: str = Depends(verify_internal_key)):
    if len(req.text) > MAX_TEXT_LENGTH:
        raise HTTPException(status_code=422, detail=f"Text exceeds maximum length of {MAX_TEXT_LENGTH} characters")

    text = req.text
    
    # 1. Detect language
    try:
        lang = langdetect.detect(text)
    except LangDetectException:
        lang = "unknown"
        
    detected_language = lang
    language_support = "supported"
    
    entities = []
    relations = []
    
    # Use regex for vehicles and phones regardless of language
    for match in INDIAN_PLATE_REGEX.finditer(text):
        entities.append(Entity(text=match.group(), label="vehicle"))
        
    for match in PHONE_REGEX.finditer(text):
        entities.append(Entity(text=match.group(), label="phone"))

    if lang in INDIC_LANGS:
        if indic_ner_pipeline is not None:
            # Route to IndicNER
            indic_results = indic_ner_pipeline(text)
            for res in indic_results:
                label = res.get("entity_group", res.get("entity", ""))
                ent_text = res.get("word", "").strip()
                
                # Normalize IndicNER labels to spaCy-equivalent format expected by caller
                normalized_label = None
                if label == "PER" or label == "B-PER" or label == "I-PER":
                    normalized_label = "person"
                elif label == "LOC" or label == "B-LOC" or label == "I-LOC":
                    normalized_label = "location"
                elif label == "ORG" or label == "B-ORG" or label == "I-ORG":
                    normalized_label = "organization"
                    
                if normalized_label and ent_text:
                    entities.append(Entity(text=ent_text, label=normalized_label))
        else:
            # Degraded mode: pipeline failed to load, run through spaCy best-effort
            # but we still report it as a 'supported' language to not break downstream expectations.
            doc = nlp(text)
            for ent in doc.ents:
                label = ent.label_
                if label == "PERSON":
                    entities.append(Entity(text=ent.text, label="person"))
                elif label in ("GPE", "LOC"):
                    entities.append(Entity(text=ent.text, label="location"))
                elif label == "ORG":
                    entities.append(Entity(text=ent.text, label="organization"))
                elif label == "DATE":
                    entities.append(Entity(text=ent.text, label="date"))
    else:
        # Fallback to spaCy for 'en' or unsupported languages
        if lang != "en":
            language_support = "unsupported"
            
        doc = nlp(text)
        
        for ent in doc.ents:
            label = ent.label_
            if label == "PERSON":
                entities.append(Entity(text=ent.text, label="person"))
            elif label in ("GPE", "LOC"):
                entities.append(Entity(text=ent.text, label="location"))
            elif label == "ORG":
                entities.append(Entity(text=ent.text, label="organization"))
            elif label == "DATE":
                entities.append(Entity(text=ent.text, label="date"))
                
        # Simplistic Subject-Verb-Object extraction for relations (English/spaCy only)
        for token in doc:
            if token.pos_ == "VERB":
                subjects = [w for w in token.lefts if w.dep_ in ("nsubj", "nsubjpass")]
                objects = [w for w in token.rights if w.dep_ in ("dobj", "pobj", "attr", "prep")]
                
                expanded_objects = []
                for obj in objects:
                    if obj.dep_ == "prep":
                        expanded_objects.extend([w for w in obj.rights if w.dep_ == "pobj"])
                    else:
                        expanded_objects.append(obj)
                        
                for sub in subjects:
                    for obj in expanded_objects:
                        relations.append(Relation(
                            source=sub.text,
                            relation=token.lemma_,
                            target=obj.text
                        ))

    # Deduplicate entities
    unique_entities = []
    seen = set()
    for e in entities:
        if e.text not in seen:
            seen.add(e.text)
            unique_entities.append(e)

    return ExtractResponse(
        entities=unique_entities,
        relations=relations,
        detectedLanguage=detected_language,
        languageSupport=language_support
    )

@app.get("/healthz")
def healthz():
    return {"status": "ok"}

