import re
import os

def fix_math_random(filepath):
    try:
        with open(filepath, 'r', encoding='utf-8') as f:
            content = f.read()
        
        # Look for const traceId = `req_${Math.random()...}`
        # or const reqId = ...
        if 'Math.random()' in content and 'useState' not in content:
            # We might need to import useState
            if 'import' in content and 'useState' not in content:
                content = content.replace("import React from 'react'", "import React, { useState } from 'react'")
                content = content.replace("import { useEffect }", "import { useEffect, useState }")
                content = re.sub(r"import\s*\{\s*(.*?)\s*\}\s*from\s*'react'", lambda m: f"import {{ useState, {m.group(1)} }} from 'react'" if 'useState' not in m.group(1) else m.group(0), content)
            
            # replace const traceId = `req_${Math.random()...}` with const [traceId] = useState(() => ...)
            content = re.sub(r"const\s+(\w+)\s*=\s*(`[^`]*Math\.random\(\)[^`]*`)", r"const [\1] = useState(() => \2)", content)
            content = re.sub(r"const\s+(\w+)\s*=\s*(Math\.random\(\)[^;]*)", r"const [\1] = useState(() => \2)", content)
            
            with open(filepath, 'w', encoding='utf-8') as f:
                f.write(content)
            print(f"Fixed Math.random in {filepath}")
    except Exception as e:
        print(f"Error {filepath}: {e}")

def fix_set_mounted(filepath):
    try:
        with open(filepath, 'r', encoding='utf-8') as f:
            content = f.read()
        
        if 'setMounted(true)' in content:
            if 'useSyncExternalStore' not in content:
                if "import { useState, useEffect" in content:
                    content = content.replace("import { useState, useEffect", "import { useState, useEffect, useSyncExternalStore")
                elif "import { useEffect" in content:
                    content = content.replace("import { useEffect", "import { useEffect, useSyncExternalStore")
                elif "import React, { useState, useEffect" in content:
                    content = content.replace("import React, { useState, useEffect", "import React, { useState, useEffect, useSyncExternalStore")
                elif "import * as React" in content:
                    # just append import
                    content = "import { useSyncExternalStore } from 'react';\n" + content
                else:
                    content = "import { useSyncExternalStore } from 'react';\n" + content
            
            # Replace const [mounted, setMounted] = useState(false);
            content = re.sub(r"const\s*\[mounted,\s*setMounted\]\s*=\s*useState\(false\);?", "const mounted = useSyncExternalStore(() => () => {}, () => true, () => false);", content)
            
            # Remove useEffect(() => { setMounted(true); }, []);
            content = re.sub(r"useEffect\(\s*\(\)\s*=>\s*\{\s*setMounted\(true\);\s*\},\s*\[\]\);?", "", content)
            
            with open(filepath, 'w', encoding='utf-8') as f:
                f.write(content)
            print(f"Fixed setMounted in {filepath}")
    except Exception as e:
        print(f"Error {filepath}: {e}")

files_with_random = [
    "client/app/(protected)/error.tsx",
    "client/app/global-error.tsx",
    "client/app/not-found.tsx",
    "client/features/auth/components/error-pages/error-401.tsx",
    "client/features/auth/components/error-pages/error-403.tsx",
]

for f in files_with_random:
    fix_math_random(f)

files_with_mounted = [
    "client/features/auth/components/mfa-interstitial.tsx",
    "client/features/core/components/sandbox-ribbon.tsx",
    "client/features/core/components/theme-toggle.tsx",
]

for f in files_with_mounted:
    fix_set_mounted(f)
