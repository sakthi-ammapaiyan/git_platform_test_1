import sys

def check_file(path):
    with open(path, 'r', encoding='utf-8') as f:
        lines = f.readlines()
    stack = []
    for idx, line in enumerate(lines, 1):
        for ch in line:
            if ch == '{': stack.append(idx)
            elif ch == '}':
                if not stack:
                    print(f"{path}: Unmatched closing brace at line {idx}")
                    return False
                else: stack.pop()
    if stack:
        print(f"{path}: Remaining open braces at lines {stack}")
        return False
    print(f"{path}: ALL BRACES MATCH!")
    return True

check_file('frontend/src/pages/CustomerDashboard.tsx')
check_file('frontend/src/pages/WorkerDashboard.tsx')
check_file('frontend/src/pages/HelplineDashboard.tsx')
check_file('frontend/src/pages/RegisterPage.tsx')
