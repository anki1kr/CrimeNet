import re
with open('ner-service/main.py', 'r', encoding='utf-8') as f:
    text = f.read()

# Remove the broken TransliterateRequest and transliterate block
text = re.sub(r'class TransliterateRequest.*?(?=@app\.get\("/readyz"\))', '', text, flags=re.DOTALL)

new_endpoint = '''class TransliterateRequest(BaseModel):
    text: str

@app.post("/transliterate")
def transliterate(req: TransliterateRequest, key: str = Depends(verify_internal_key)):
    import re
    from indic_transliteration import sanscript
    from indic_transliteration.sanscript import transliterate as indic_transliterate
    
    text = req.text
    if re.search(r"[\u0900-\u097F]", text):
        transliterated = indic_transliterate(text, sanscript.DEVANAGARI, sanscript.ITRANS)
        return {"text": transliterated.lower()}
    
    return {"text": text.lower()}

'''

text = text.replace('@app.get("/readyz")', new_endpoint + '@app.get("/readyz")')

with open('ner-service/main.py', 'w', encoding='utf-8') as f:
    f.write(text)
