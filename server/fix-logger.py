import os
import re

for root, dirs, files in os.walk('src'):
    for file in files:
        if file.endswith('.ts'):
            filepath = os.path.join(root, file)
            with open(filepath, 'r', encoding='utf-8') as f:
                content = f.read()

            # Find logger.error/warn with two arguments where first is string
            # This regex looks for logger.error("...", err)
            def replacer(m):
                method = m.group(1)
                msg = m.group(2)
                err = m.group(3)
                return f"logger.{method}({err}, {msg})"
                
            # Replace logger.error('msg', err)
            # Match logger.(error|warn)( <string> , <expr> )
            # Be careful with nested parens
            
            # Since there are only a few, I can just use a simple regex for the ones that failed
            new_content = re.sub(r'logger\.(error|warn|info)\((\'[^\']*\'|"[^"]*"|[^]*)\s*,\s*([^)]+)\)', replacer, content)
            
            if new_content != content:
                with open(filepath, 'w', encoding='utf-8') as f:
                    f.write(new_content)