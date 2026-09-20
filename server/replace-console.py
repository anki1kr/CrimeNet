import os
import re

def process_file(filepath):
    try:
        with open(filepath, 'r', encoding='utf-8') as f:
            content = f.read()
    except UnicodeDecodeError:
        with open(filepath, 'r', encoding='windows-1252') as f:
            content = f.read()

    if 'console.' not in content:
        return

    # Check if we need to add the import
    if 'import { logger }' not in content:
        # dynamically calculate the depth
        path_parts = filepath.replace('\\\\', '/').split('/')
        depth = len(path_parts) - 2
        prefix = '../' * depth if depth > 0 else './'
        content = f"import {{ logger }} from '{prefix}utils/logger.js';\n" + content

    content = re.sub(r'console\.log\(', 'logger.info(', content)
    content = re.sub(r'console\.error\(', 'logger.error(', content)
    content = re.sub(r'console\.warn\(', 'logger.warn(', content)

    with open(filepath, 'w', encoding='utf-8') as f:
        f.write(content)

for root, dirs, files in os.walk('src'):
    for file in files:
        if file.endswith('.ts'):
            process_file(os.path.join(root, file))