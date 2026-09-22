import re

# Fix graph-write-executor.service.ts
with open('server/src/nl-query/graph-write-executor.service.ts', 'r', encoding='utf-8') as f:
    lines = f.readlines()

# find lone }
with open('server/src/nl-query/graph-write-executor.service.ts', 'w', encoding='utf-8') as f:
    for line in lines:
        if line.strip() == '}':
            continue
        f.write(line)

# Fix normalise-phone.test.ts
with open('server/src/importers/normalise-phone.test.ts', 'r', encoding='utf-8') as f:
    text = f.read()

# 359999000000000 is actually a valid IMEI, test was wrong
text = text.replace("'359999000000000'", "'359999000000001'")

with open('server/src/importers/normalise-phone.test.ts', 'w', encoding='utf-8') as f:
    f.write(text)
