import os
import re

with open('server/prisma/schema/resolution.prisma', 'r', encoding='utf-8') as f:
    text = f.read()

tier_enum = """
enum ResolutionTier {
  HIGH
  MEDIUM
  LOW
}
"""

text = text.replace('enum ResolutionStatus {', tier_enum + '\nenum ResolutionStatus {')

fields_add = """
  caseId            String?
  case              Case?                 @relation(fields: [caseId], references: [id])
  explanation       Json?
  tier              ResolutionTier?
  decisionReason    String?
"""

text = text.replace('  createdAt         DateTime              @default(now())', fields_add + '\n  createdAt         DateTime              @default(now())')

with open('server/prisma/schema/resolution.prisma', 'w', encoding='utf-8') as f:
    f.write(text)
