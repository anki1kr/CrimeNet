"""Fix anomaly detection TS issues"""
with open('server/src/graph/anomaly/anomaly-detection.service.ts', 'r', encoding='utf-8') as f:
    text = f.read()

text = text.replace("fromAccountId: string;", "fromAccountId: string | null;")
text = text.replace("toAccountId: string;", "toAccountId: string | null;")

with open('server/src/graph/anomaly/anomaly-detection.service.ts', 'w', encoding='utf-8') as f:
    f.write(text)
