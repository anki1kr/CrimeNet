import os
import re

for root, dirs, files in os.walk('src'):
    for file in files:
        if file.endswith('.ts'):
            filepath = os.path.join(root, file)
            try:
                with open(filepath, 'r', encoding='utf-8') as f:
                    content = f.read()
            except:
                with open(filepath, 'r', encoding='windows-1252') as f:
                    content = f.read()
            if "from './utils/logger.js'" in content:
                depth = filepath.replace('\\\\', '/').replace('\\', '/').count('/') - 1
                prefix = '../' * depth if depth > 0 else './'
                content = content.replace("from './utils/logger.js'", f"from '{prefix}utils/logger.js'")
                with open(filepath, 'w', encoding='utf-8') as f:
                    f.write(content)