with open('frontend/src/pages/CustomerDashboard.tsx', 'r', encoding='utf-8') as f:
    lines = f.readlines()

depth = 0
for i in range(35, 410):
    line = lines[i]
    delta = 0
    for ch in line:
        if ch == '{': delta += 1
        elif ch == '}': delta -= 1
    depth += delta
    if delta != 0:
        print(f"L{i+1} (depth={depth}, delta={delta}): {line.strip()[:60]}")
