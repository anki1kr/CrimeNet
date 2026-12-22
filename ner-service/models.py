from typing import List, Dict, Any
from transformers import AutoTokenizer, AutoModelForTokenClassification, pipeline
from gliner import GLiNER
import torch

try:
    indic_tokenizer = AutoTokenizer.from_pretrained("ai4bharat/IndicNER")
    indic_model = AutoModelForTokenClassification.from_pretrained("ai4bharat/IndicNER")
    indic_ner_pipeline = pipeline("ner", model=indic_model, tokenizer=indic_tokenizer, aggregation_strategy="simple")
except Exception as e:
    print(f"Warning: Failed to load IndicNER model: {e}")
    indic_ner_pipeline = None

try:
    gliner_model = GLiNER.from_pretrained("urchade/gliner_multi-v2.1")
except Exception as e:
    print(f"Warning: Failed to load GLiNER model: {e}")
    gliner_model = None

INDIC_LANGS = {"hi", "gu", "mr", "as", "bn", "kn", "ml", "or", "pa", "ta", "te"}

GLINER_LABELS = [
    "person", "accused", "complainant", "victim", "witness", 
    "location", "organization", "weapon", "vehicle", "phone", "date", "amount"
]

def extract_models(text: str, lang: str) -> List[Dict[str, Any]]:
    entities = []
    
    # Run GLiNER
    if gliner_model:
        try:
            gliner_ents = gliner_model.predict_entities(text, GLINER_LABELS)
            for ent in gliner_ents:
                entities.append({
                    "start": ent["start"],
                    "end": ent["end"],
                    "text": ent["text"],
                    "label": ent["label"],
                    "normalized": ent["text"],
                    "confidence": ent.get("score", 0.8),
                    "source": "gliner"
                })
        except Exception as e:
            print(f"GLiNER prediction failed: {e}")

    # Run IndicNER if applicable
    if lang in INDIC_LANGS and indic_ner_pipeline:
        try:
            indic_results = indic_ner_pipeline(text)
            for res in indic_results:
                label = res.get("entity_group", res.get("entity", ""))
                ent_text = res.get("word", "").strip()
                score = float(res.get("score", 0.8))
                start = res.get("start", text.find(ent_text))
                end = res.get("end", start + len(ent_text))
                
                normalized_label = None
                if label in ["PER", "B-PER", "I-PER"]: normalized_label = "person"
                elif label in ["LOC", "B-LOC", "I-LOC"]: normalized_label = "location"
                elif label in ["ORG", "B-ORG", "I-ORG"]: normalized_label = "organization"
                
                if normalized_label and ent_text:
                    entities.append({
                        "start": start,
                        "end": end,
                        "text": ent_text,
                        "label": normalized_label,
                        "normalized": ent_text,
                        "confidence": score,
                        "source": "indicner"
                    })
        except Exception as e:
            print(f"IndicNER prediction failed: {e}")
            
    return entities

def corrects(rule: Dict[str, Any], model: Dict[str, Any]) -> bool:
    """True when a rule read the same thing as the model and also worked out what it should say."""
    return (
        rule.get('source') == 'rule' and model.get('source') != 'rule'
        and rule['label'] == model['label']
        and rule['start'] <= model['start'] and rule['end'] >= model['end']
        and rule.get('normalized') not in (None, rule['text'])
    )

def merge_spans(entities: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    # Sort by confidence (descending), then length (descending), then start index
    sorted_entities = sorted(entities, key=lambda x: (-x.get('confidence', 0.0), -(x['end'] - x['start']), x['start']))
    merged = []
    
    for ent in sorted_entities:
        overlap = False
        for i, m in enumerate(merged):
            if max(ent['start'], m['start']) < min(ent['end'], m['end']):
                overlap = True
                # The model is surer of the kind of thing it saw, but only the rule knows the corrected form.
                if corrects(ent, m):
                    merged[i] = ent
                break
        if not overlap:
            merged.append(ent)
            
    return merged
