import os
import re

files_to_fix = [
    "client/features/auth/components/error-pages/error-401.tsx",
    "client/app/not-found.tsx",
    "client/app/(protected)/error.tsx",
    "client/app/global-error.tsx"
]

for f in files_to_fix:
    if not os.path.exists(f): continue
    
    with open(f, 'r', encoding='utf-8') as file:
        content = file.read()
    
    # We want to change:
    # const [requestId, setRequestId] = useState(initialRequestId || '');
    # ...
    # useEffect(() => {
    #   if (!requestId) {
    #     const hex = Math.random().toString(36).substring(2, 10).toUpperCase();
    #     setRequestId(`REQ-XXX-${hex}`);
    #   }
    #   setTimestamp(new Date().toISOString().replace('T', ' ').substring(0, 19) + ' UTC');
    # }, [requestId]);
    
    # Or in not-found.tsx:
    # const [requestId, setRequestId] = useState('');
    # useEffect(() => {
    #   const randomHex = Math.random().toString(36).substring(2, 10).toUpperCase();
    #   setRequestId(`REQ-404-${randomHex}`);
    #   setTimestamp(...)
    # }, []);
    
    # Replace useState for requestId and timestamp:
    
    content = re.sub(r"const\s+\[requestId,\s*setRequestId\]\s*=\s*useState\(initialRequestId\s*\|\|\s*''\);?",
                     r"const [requestId, setRequestId] = useState(() => initialRequestId || `REQ-ERR-${Math.random().toString(36).substring(2, 10).toUpperCase()}`);", content)
                     
    content = re.sub(r"const\s+\[requestId,\s*setRequestId\]\s*=\s*useState\(''\);?",
                     r"const [requestId, setRequestId] = useState(() => `REQ-ERR-${Math.random().toString(36).substring(2, 10).toUpperCase()}`);", content)
                     
    content = re.sub(r"const\s+\[timestamp,\s*setTimestamp\]\s*=\s*useState\(''\);?",
                     r"const [timestamp, setTimestamp] = useState(() => new Date().toISOString().replace('T', ' ').substring(0, 19) + ' UTC');", content)
                     
    # Remove the whole useEffect that sets them
    content = re.sub(r"useEffect\(\(\)\s*=>\s*\{[^}]*setRequestId\([^}]*setTimestamp\([^}]*\},[^)]*\);?", "", content, flags=re.MULTILINE|re.DOTALL)
    
    with open(f, 'w', encoding='utf-8') as file:
        file.write(content)
