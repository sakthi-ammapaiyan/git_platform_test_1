with open('frontend/src/pages/CustomerDashboard.tsx', 'r', encoding='utf-8') as f:
    lines = f.readlines()

stack = []
for idx, line in enumerate(lines, 1):
    for ch in line:
        if ch == '{':
            stack.append(idx)
        elif ch == '}':
            if not stack:
                print(f"Unmatched closing brace at line {idx}")
            else:
                stack.pop()

print("Remaining unmatched open braces at lines:", stack)
