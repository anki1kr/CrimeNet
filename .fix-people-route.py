import os
with open('server/src/routes/people.routes.ts', 'r', encoding='utf-8') as f:
    text = f.read()

text = text.replace("requirePermission('people', 'read')", "requirePermission('person', 'read')")
text = text.replace("withAudit('READ', 'people')", "withAudit('READ', 'person')")

with open('server/src/routes/people.routes.ts', 'w', encoding='utf-8') as f:
    f.write(text)
