import os
with open('ner-service/main.py', 'r', encoding='utf-8') as f:
    text = f.read()

text = text.replace('def transliterate(req: TransliterateRequest', 'def transliterate(req: TransliterateRequest, key: str = Depends(verify_internal_key)):\n    import re')
with open('ner-service/main.py', 'w', encoding='utf-8') as f:
    f.write(text)
