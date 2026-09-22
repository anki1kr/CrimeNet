import re
import hashlib
import dateparser
from typing import List, Dict, Any

# Verhoeff algorithm tables
VERHOEFF_D = [
    [0,1,2,3,4,5,6,7,8,9], [1,2,3,4,0,6,7,8,9,5], [2,3,4,0,1,7,8,9,5,6],
    [3,4,0,1,2,8,9,5,6,7], [4,0,1,2,3,9,5,6,7,8], [5,9,8,7,6,0,4,3,2,1],
    [6,5,9,8,7,1,0,4,3,2], [7,6,5,9,8,2,1,0,4,3], [8,7,6,5,9,3,2,1,0,4],
    [9,8,7,6,5,4,3,2,1,0]
]
VERHOEFF_P = [
    [0,1,2,3,4,5,6,7,8,9], [1,5,7,6,2,8,3,0,9,4], [5,8,0,3,7,9,6,1,4,2],
    [8,9,1,6,0,4,3,5,2,7], [9,4,5,3,1,2,6,8,7,0], [4,2,8,6,5,7,3,9,0,1],
    [2,7,9,3,8,0,6,4,1,5], [7,0,4,6,9,1,3,2,5,8]
]
VERHOEFF_INV = [0,4,3,2,1,5,6,7,8,9]

def validate_verhoeff(num_str: str) -> bool:
    c = 0
    for i, item in enumerate(reversed(num_str)):
        c = VERHOEFF_D[c][VERHOEFF_P[i % 8][int(item)]]
    return c == 0

def validate_luhn(num_str: str) -> bool:
    digits = [int(d) for d in num_str]
    checksum = 0
    is_second = False
    for i in range(len(digits) - 1, -1, -1):
        d = digits[i]
        if is_second:
            d = d * 2
            if d > 9:
                d -= 9
        checksum += d
        is_second = not is_second
    return checksum % 10 == 0

def mask_aadhaar(aadhaar: str) -> str:
    cleaned = re.sub(r'\D', '', aadhaar)
    last4 = cleaned[-4:]
    hashed = hashlib.sha256(cleaned.encode()).hexdigest()[:8]
    return f"XXXX-XXXX-{last4}-{hashed}"

def normalize_mobile(mobile: str) -> str:
    cleaned = re.sub(r'\D', '', mobile)
    if len(cleaned) == 10:
        return f"+91{cleaned}"
    if len(cleaned) == 12 and cleaned.startswith('91'):
        return f"+{cleaned}"
    if len(cleaned) > 10:
        return f"+{cleaned}"
    return mobile

INDIAN_STATES = r'(?:AP|AR|AS|BR|CG|GA|GJ|HR|HP|JH|KA|KL|MP|MH|MN|ML|MZ|NL|OD|PB|RJ|SK|TN|TS|TR|UP|UK|WB|AN|CH|DN|DD|DL|JK|LA|LD|PY)'

PATTERNS = {
    'mobile': r'(?:\+91[-.\s]?)?(?:0)?\b[6789]\d{2}[-.\s]?\d{3}[-.\s]?\d{4}\b',
    'aadhaar': r'\b\d{4}[-\s]?\d{4}[-\s]?\d{4}\b',
    'imei': r'\b\d{15}\b',
    'pan': r'\b[A-Z]{5}[0-9]{4}[A-Z]\b',
    'ifsc': r'\b[A-Z]{4}0[A-Z0-9]{6}\b',
    'upi': r'\b[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z]{2,64}\b',
    'bank_account': r'\b\d{9,18}\b',
    'ipv4': r'\b(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\b',
    'ipv6': r'\b(?:[A-F0-9]{1,4}:){7}[A-F0-9]{1,4}\b',
    'email': r'\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,7}\b',
    'url': r'\b(?:https?://)?(?:www\.)?[-a-zA-Z0-9@:%._\+~#=]{1,256}\.[a-zA-Z0-9()]{1,6}\b(?:[-a-zA-Z0-9()@:%_\+.~#?&//=]*)\b',
    'crypto': r'\b(?:bc1|[13])[a-zA-HJ-NP-Z0-9]{25,39}\b|\b0x[a-fA-F0-9]{40}\b|\bT[A-Za-z1-9]{33}\b',
    'vehicle': rf'\b(?:{INDIAN_STATES}[-\s]?\d{{1,2}}[-\s]?[A-Z]{{1,3}}[-\s]?\d{{4}}|BH[-\s]?\d{{4}}[-\s]?[A-Z]{{1,2}})\b',
    'fir': r'\bFIR\s*(?:NO\.?|Number)?\s*\d{1,4}\s*/\s*\d{2,4}\b',
    'law_section': r'\b(?:u/s|section|sec\.?)\s*\d{1,3}[A-Z]?(?:\s*of\s*[A-Za-z\s]+)?\b',
    'amount': r'(?:rs\.?|rupees|₹|\$)\s*\d+(?:,\d+)*(?:\.\d+)?|\b\d+(?:,\d+)*(?:\.\d+)?\s*(?:rs\.?|rupees)',
    'date': r'\b(?:\d{1,2}[-/]\d{1,2}[-/]\d{2,4}|\d{4}[-/]\d{1,2}[-/]\d{1,2})\b',
}

KINSHIP_PATTERN = r'\b([A-Za-z]+(?:\s+[A-Za-z]+){0,2}?)\s+(S/o|D/o|W/o|R/o)\s+([A-Za-z]+(?:\s+[A-Za-z]+){0,2}?)\b'

def extract_rules(text: str) -> Dict[str, Any]:
    entities = []
    relations = []
    
    # Extract based on regex patterns
    for label, pattern in PATTERNS.items():
        for match in re.finditer(pattern, text, re.IGNORECASE):
            val = match.group(0)
            start, end = match.start(), match.end()
            
            normalized = None
            if label == 'aadhaar':
                cleaned = re.sub(r'\D', '', val)
                if not validate_verhoeff(cleaned): continue
                normalized = mask_aadhaar(val)
            elif label == 'imei':
                if not validate_luhn(val): continue
            elif label == 'mobile':
                normalized = normalize_mobile(val)
            elif label == 'vehicle':
                # reject if it looks like a date format (very basic check)
                if re.match(r'^\d{1,2}[-\s]?\d{1,2}[-\s]?\d{2,4}$', val):
                    continue
                val = val.upper()
            elif label == 'date':
                parsed = dateparser.parse(val)
                if parsed:
                    normalized = parsed.isoformat()
                else:
                    continue
                    
            entities.append({
                "start": start,
                "end": end,
                "text": val,
                "label": label,
                "normalized": normalized or val,
                "confidence": 1.0,
                "source": "rule"
            })
            
    # Extract kinship relations
    for match in re.finditer(KINSHIP_PATTERN, text, re.IGNORECASE):
        person, rel_type, related_person = match.groups()
        start, end = match.start(), match.end()
        person, related_person = person.strip(), related_person.strip()
        
        entities.append({"start": start, "end": start+len(person), "text": person, "label": "person", "normalized": person, "confidence": 0.9, "source": "rule"})
        entities.append({"start": match.start(3), "end": match.end(3), "text": related_person, "label": "person", "normalized": related_person, "confidence": 0.9, "source": "rule"})
        
        rel_map = {"S/o": "son_of", "D/o": "daughter_of", "W/o": "wife_of", "R/o": "resident_of"}
        relations.append({
            "subject": person,
            "predicate": rel_map.get(rel_type.capitalize(), rel_type),
            "object": related_person,
            "evidenceSpan": match.group(0),
            "confidence": 0.9
        })

    return {"entities": entities, "relations": relations}
