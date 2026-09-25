import os

def strip_bom(filepath):
    try:
        with open(filepath, 'rb') as f:
            content = f.read()
        
        # Check if it's UTF-16 LE
        if content.startswith(b'\xff\xfe') or content.startswith(b'\xfe\xff'):
            # decode from UTF-16 and encode to UTF-8
            text = content.decode('utf-16')
            content = text.encode('utf-8')

        modified = False
        # Remove mid-file BOM or start-file BOM in UTF-8
        # UTF-8 BOM is \xef\xbb\xbf
        if b'\xef\xbb\xbf' in content:
            content = content.replace(b'\xef\xbb\xbf', b'')
            modified = True
            
        if modified or filepath.endswith('cypher-generator.service.ts') or filepath.endswith('metaphone.d.ts'):
            # Just to be safe for those two files, they were UTF-16, which we handled above
            with open(filepath, 'wb') as f:
                f.write(content)
            print(f"Fixed {filepath}")
    except Exception as e:
        pass

for root, dirs, files in os.walk('c:/Users/mehul/master/CrimeNet'):
    if '.git' in root or 'node_modules' in root or 'out' in root or 'dist' in root or '.next' in root:
        continue
    for file in files:
        if file.endswith('.ts') or file.endswith('.tsx') or file.endswith('.md') or file.endswith('.json') or file.endswith('.py') or file.endswith('.css'):
            strip_bom(os.path.join(root, file))
