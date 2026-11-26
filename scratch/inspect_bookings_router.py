import re

with open(r'c:\Users\SAKTHI\Downloads\New folder\fastapi_backend\routers\bookings.py', 'r', encoding='utf-8') as f:
    text = f.read()

endpoints = re.findall(r'@router\.(get|post|put|patch|delete)\((.*?)\)\ndef\s+(\w+)', text)
for method, path, func in endpoints:
    print(f'{method.upper():6} {path:35} -> {func}')
