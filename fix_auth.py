with open('server/prisma/schema/auth.prisma', encoding='utf-8') as f:
    content = f.read()

old = '  personMerges        PersonMerge[]\n\n  @@map("user")'
new_val = '  personMerges        PersonMerge[]\n  unmaskLogs          PersonUnmaskLog[]\n\n  @@map("user")'
result = content.replace(old, new_val, 1)

with open('server/prisma/schema/auth.prisma', 'w', encoding='utf-8') as f:
    f.write(result)

print('done, unmaskLogs in result:', 'unmaskLogs' in result)
