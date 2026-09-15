from fastapi import FastAPI, Depends, HTTPException, Header, status
from pydantic import BaseModel
import spacy
import re
import os
from typing import List, Dict, Any

# Ensure INTERNAL_SERVICE_KEY is present; fail to start if it isn't.
INTERNAL_SERVICE_KEY = os.environ["INTERNAL_SERVICE_KEY"]

app = FastAPI()

# Load lightweight spaCy model
nlp = spacy.load("en_core_web_sm")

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

# Regex for Indian vehicle plates (e.g., MH 01 AB 1234, DL-4C-AQ-1234)
INDIAN_PLATE_REGEX = re.compile(r'\b[A-Z]{2}[- \s]?[0-9]{1,2}[- \s]?[A-Z]{1,3}[- \s]?[0-9]{4}\b', re.IGNORECASE)
# Regex for phone numbers (simple international or 10 digit)
PHONE_REGEX = re.compile(r'\b(?:\+?\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}\b')

# 50,000 chars is a reasonable ceiling to prevent unbounded spaCy tokenization times
MAX_TEXT_LENGTH = 50000

async def verify_internal_key(x_internal_service_key: str = Header(...)):
    if x_internal_service_key != INTERNAL_SERVICE_KEY:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid internal service key")
    return x_internal_service_key

@app.post("/extract", response_model=ExtractResponse)
def extract_entities(req: ExtractRequest, key: str = Depends(verify_internal_key)):
    if len(req.text) > MAX_TEXT_LENGTH:
        raise HTTPException(status_code=422, detail=f"Text exceeds maximum length of {MAX_TEXT_LENGTH} characters")

    doc = nlp(req.text)
    
    entities = []
    # Use spaCy for general NER
    for ent in doc.ents:
        label = ent.label_
        if label == "PERSON":
            entities.append(Entity(text=ent.text, label="person"))
        elif label == "GPE" or label == "LOC":
            entities.append(Entity(text=ent.text, label="location"))
        elif label == "ORG":
            entities.append(Entity(text=ent.text, label="organization"))
        elif label == "DATE":
            entities.append(Entity(text=ent.text, label="date"))

    # Use regex for vehicles and phones
    for match in INDIAN_PLATE_REGEX.finditer(req.text):
        entities.append(Entity(text=match.group(), label="vehicle"))
        
    for match in PHONE_REGEX.finditer(req.text):
        entities.append(Entity(text=match.group(), label="phone"))

    # Simplistic Subject-Verb-Object extraction for relations
    relations = []
    for token in doc:
        if token.pos_ == "VERB":
            subjects = [w for w in token.lefts if w.dep_ in ("nsubj", "nsubjpass")]
            objects = [w for w in token.rights if w.dep_ in ("dobj", "pobj", "attr", "prep")]
            
            # handle prep -> pobj (e.g., talked to X)
            expanded_objects = []
            for obj in objects:
                if obj.dep_ == "prep":
                    expanded_objects.extend([w for w in obj.rights if w.dep_ == "pobj"])
                else:
                    expanded_objects.append(obj)
                    
            for sub in subjects:
                for obj in expanded_objects:
                    # Simplify to text, but normally you'd map these to the extracted entities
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

    return ExtractResponse(entities=unique_entities, relations=relations)

@app.get("/healthz")
def healthz():
    return {"status": "ok"}
