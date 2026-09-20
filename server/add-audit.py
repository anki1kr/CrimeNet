import os
import re

def guess_action_and_resource(filepath, method, path):
    filename = os.path.basename(filepath)
    resource = filename.replace('.routes.ts', '').replace('.ts', '')
    if resource == 'index': resource = 'system'
    
    if method == 'post':
        if 'archive' in path: action = 'CASE_DELETE'
        elif 'export' in path: action = 'EXPORT'
        elif 'search' in path or 'query' in path: action = 'SEARCH'
        elif 'auth' in path: action = 'SYSTEM_TASK'
        elif 'invited-user' in resource: action = 'INVITE_CREATE'
        elif 'warrant' in path: action = 'WARRANT_APPROVE'
        else: action = 'WRITE'
    elif method == 'patch':
        action = 'WRITE'
    elif method == 'delete':
        action = 'WRITE'
    elif method == 'get':
        action = 'READ'
    else:
        action = 'READ'
        
    if resource == 'case':
        if method == 'post' and 'archive' not in path: action = 'CASE_CREATE'
        if method == 'patch': action = 'CASE_UPDATE'
    elif resource == 'evidence':
        if method == 'post': action = 'EVIDENCE_UPLOAD'
        if method == 'delete': action = 'EVIDENCE_DELETE'
    elif resource == 'graph':
        if method == 'post': action = 'GRAPH_WRITE'
        if method == 'get': action = 'GRAPH_QUERY'
    elif resource == 'nl-query':
        if method == 'post': action = 'RAG_QUERY'
    elif resource == 'face-recognition':
        if method == 'post' and 'search' in path: action = 'FACE_SEARCH'
        if method == 'post' and 'confirm' in path: action = 'FACE_MATCH_CONFIRM'
        if method == 'post' and 'reject' in path: action = 'FACE_MATCH_REJECT'
    elif resource == 'entity-resolution':
        if method == 'post' and 'merge' in path: action = 'ER_MERGE'
        if method == 'post' and 'split' in path: action = 'ER_SPLIT'
    elif resource == 'ledger':
        action = 'READ'
    
    return action, resource

def process_file(filepath):
    try:
        with open(filepath, 'r', encoding='utf-8') as f:
            content = f.read()
    except:
        with open(filepath, 'r', encoding='windows-1252') as f:
            content = f.read()

    if 'Router(' not in content:
        return
        
    if 'withAudit' in content:
        return

    # Add import
    depth = filepath.replace('\\\\', '/').count('/') - 2
    prefix = '../' * depth if depth > 0 else './'
    content = f"import {{ withAudit }} from '{prefix}middleware/audit.middleware.js';\n" + content

    def replacer(match):
        router_var = match.group(1)
        method = match.group(2)
        path = match.group(3)
        rest = match.group(4)
        
        action, resource = guess_action_and_resource(filepath, method, path)
        
        if 'health' in filepath or 'auth' in filepath:
            return match.group(0)
            
        return f"{router_var}.{method}({path},\n  withAudit('{action}', '{resource}'),{rest}"

    content = re.sub(r'(\w+)\.(get|post|patch|put|delete)\(\s*(\'[^\']+\'|"[^"]+")\s*,\s*([\s\S]*?\)\s*;)', replacer, content)

    with open(filepath, 'w', encoding='utf-8') as f:
        f.write(content)

for root, dirs, files in os.walk('src/routes'):
    for file in files:
        if file.endswith('.ts'):
            process_file(os.path.join(root, file))