import os
import re

with open('server/prisma/schema/entities.prisma', 'r', encoding='utf-8') as f:
    text = f.read()

person_additions = """
  nameNormalized   String?
  phoneticKeyLat   String?
  phoneticKeyIndic String?
  mergedIntoId     String?
  mergedInto       Person? @relation("PersonMergedInto", fields: [mergedIntoId], references: [id])
  mergedFrom       Person[] @relation("PersonMergedInto")
  
  mergesAsSource   PersonMerge[] @relation("MergeSourcePerson")
  mergesAsTarget   PersonMerge[] @relation("MergeTargetPerson")
"""

text = text.replace('@@index([status])', f"{person_additions}\n  @@index([status])")

merge_model = """

model PersonMerge {
  id             String    @id @default(cuid())
  sourceId       String
  sourcePerson   Person    @relation("MergeSourcePerson", fields: [sourceId], references: [id])
  targetId       String
  targetPerson   Person    @relation("MergeTargetPerson", fields: [targetId], references: [id])
  mergedById     String
  mergedBy       User      @relation(fields: [mergedById], references: [id])
  reason         String?
  sourceSnapshot Json
  mergedAt       DateTime  @default(now())
  undoneAt       DateTime?

  @@index([targetId])
  @@index([sourceId])
  @@map("person_merge")
}
"""

text += merge_model

with open('server/prisma/schema/entities.prisma', 'w', encoding='utf-8') as f:
    f.write(text)
