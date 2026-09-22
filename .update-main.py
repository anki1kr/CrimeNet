import os
import re

with open('ner-service/main.py', 'r', encoding='utf-8') as f:
    text = f.read()

new_endpoint = """
class TransliterateRequest(BaseModel):
    text: str

@app.post("/transliterate")
def transliterate(req: TransliterateRequest, key: str = Depends(verify_internal_key)):
    from indic_transliteration import sanscript
    from indic_transliteration.sanscript import SchemeMap, SCHEMES, transliterate
    
    # Simple heuristic to detect Devnagari/Indic vs Latin
    # If it contains Devnagari characters, transliterate to Latin
    text = req.text
    if re.search(r'[\u0900-\u097F]', text):
        transliterated = transliterate(text, sanscript.DEVANAGARI, sanscript.ITRANS)
        return {"text": transliterated.lower()}
    
    return {"text": text.lower()}
"""

text = text.replace('@app.get("/readyz")', new_endpoint + '\n@app.get("/readyz")')

with open('ner-service/main.py', 'w', encoding='utf-8') as f:
    f.write(text)
