import re

with open('server/src/env.ts', 'r', encoding='utf-8') as f:
    lines = f.readlines()

out = []
out.append("# CrimeNet --- Server Environment Variables")
out.append("# Copy this to .env and fill in your values.")
out.append("# Never commit .env --- it contains secrets.")
out.append("")

for line in lines:
    line = line.strip()
    if line.startswith('//'):
        # keep comments but fix mojibake or weird unicode
        comment = line.lstrip('//').strip()
        comment = re.sub(r'[^\x00-\x7F]+', '-', comment) # replace non-ascii with hyphen
        # clean up multiple hyphens
        comment = re.sub(r'--+', '---', comment)
        if comment:
            out.append(f"# {comment}")
    elif ':' in line and ('z.string' in line or 'z.coerce' in line or 'z.enum' in line or 'stringbool' in line):
        key = line.split(':')[0].strip()
        if key.startswith('//'): continue
        if key in ['NODE_ENV']:
            out.append(f"{key}=development")
        elif 'default(' in line:
            # try to extract default
            match = re.search(r"default\(([^)]+)\)", line)
            if match:
                val = match.group(1).strip("'").strip('"')
                out.append(f"{key}={val}")
            else:
                out.append(f"{key}=")
        else:
            out.append(f"{key}=")

with open('.env.example', 'w', encoding='utf-8') as f:
    f.write('\n'.join(out) + '\n')
with open('server/.env.example', 'w', encoding='utf-8') as f:
    f.write('\n'.join(out) + '\n')
