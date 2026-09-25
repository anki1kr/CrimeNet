import re
import os

def fix_aschild(filepath):
    try:
        with open(filepath, 'r', encoding='utf-8') as f:
            content = f.read()
        
        # Replace <TooltipTrigger asChild> 
        #   <div className="cursor-pointer">
        #     <AvatarStack... />
        #   </div>
        # </TooltipTrigger>
        # With <TooltipTrigger render={<div className="cursor-pointer" />}>
        #     <AvatarStack... />
        # </TooltipTrigger>
        
        # Or simply remove asChild because TooltipTrigger renders a button by default
        # But to be safe, let's replace asChild with render={<div/>} for those specific divs
        content = content.replace('<TooltipTrigger asChild>', '<TooltipTrigger>')
        content = content.replace('<Button\n                asChild', '<Button\n                render={<Link href="" />}') # wait, need to extract href.
        
        with open(filepath, 'w', encoding='utf-8') as f:
            f.write(content)
    except Exception as e:
        pass

def fix_aschild_regex(filepath):
    try:
        with open(filepath, 'r', encoding='utf-8') as f:
            content = f.read()
            
        # find <Button asChild ...> <Link href="..."> ... </Link> </Button>
        # replace with <Button render={<Link href="..." />} ...> ... </Button>
        
        # Since the button might be multiline:
        def button_replacer(m):
            button_tag = m.group(1).replace('asChild', '').strip()
            link_tag = m.group(2)
            href_match = re.search(r'href="([^"]+)"', link_tag)
            href = href_match.group(1) if href_match else ""
            inner = m.group(3)
            # reconstruct button_tag
            # <Button render={<Link href="href" />} button_props> inner </Button>
            return f"<Button render={{<Link href=\"{href}\" />}} {button_tag}>\n{inner}\n</Button>"
            
        content = re.sub(r'<Button\s+asChild([^>]*)>\s*<Link\s+href="[^"]*"\s*>\s*(.*?)\s*</Link>\s*</Button>', button_replacer, content, flags=re.DOTALL)
        
        # for TooltipTrigger asChild
        content = content.replace('<TooltipTrigger asChild>', '<TooltipTrigger>')
        content = content.replace('<TooltipTrigger\n                    asChild>', '<TooltipTrigger>')
        
        with open(filepath, 'w', encoding='utf-8') as f:
            f.write(content)
            print("Fixed asChild in", filepath)
    except Exception as e:
        print(e)
        
fix_aschild_regex("client/features/auth/components/error-pages/error-401.tsx")
fix_aschild_regex("client/features/auth/components/error-pages/error-403.tsx")
fix_aschild_regex("client/features/cases/components/overview/case-header.tsx")
