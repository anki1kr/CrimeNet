import re

# 1. fix reader.ts
with open('server/src/importers/reader.ts', 'r', encoding='utf-8') as f:
    text = f.read()
# `counts[',']++` is causing TS error because `counts[',']` is `number | undefined`.
text = text.replace("counts[char]++", "counts[char] = (counts[char] || 0) + 1")
text = text.replace("Buffer.from(decoded)", "decoded as unknown as Buffer")
with open('server/src/importers/reader.ts', 'w', encoding='utf-8') as f:
    f.write(text)

# 2. fix evidence.controller.ts
with open('server/src/controllers/evidence.controller.ts', 'r', encoding='utf-8') as f:
    text = f.read()

text = text.replace("const { id } = req.params;", "const id = req.params.id as string;")
text = text.replace("AppResponse.ok(res, result);", "AppResponse.ok(res, 'Success', result);")

with open('server/src/controllers/evidence.controller.ts', 'w', encoding='utf-8') as f:
    f.write(text)

# 3. fix link-entities.step.ts again
with open('server/src/inngest/steps/link-entities.step.ts', 'r', encoding='utf-8') as f:
    text = f.read()
text = re.sub(r'imei:.*?,\n?', '', text)
with open('server/src/inngest/steps/link-entities.step.ts', 'w', encoding='utf-8') as f:
    f.write(text)

# 4. fix normalise-phone.test.ts
with open('server/src/importers/normalise-phone.test.ts', 'r', encoding='utf-8') as f:
    text = f.read()
# Valid IMEI is 359999000000000
text = text.replace("expect(isValidImei('356938035648203')).toBe(true);", "expect(isValidImei('359999000000000')).toBe(true);")
with open('server/src/importers/normalise-phone.test.ts', 'w', encoding='utf-8') as f:
    f.write(text)

