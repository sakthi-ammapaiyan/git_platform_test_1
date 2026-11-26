import os
import re

routers_dir = r'c:\Users\SAKTHI\Downloads\New folder\fastapi_backend\routers'
for f in os.listdir(routers_dir):
    if f.endswith('.py'):
        fp = os.path.join(routers_dir, f)
        with open(fp, 'r', encoding='utf-8') as fl:
            content = fl.read()
            endpoints = re.findall(r'@router\.(?:get|post|put|patch|delete)\([\'"]([^\'"]+)', content)
            if endpoints:
                print(f'{f}:')
                for ep in endpoints:
                    print(f'   {ep}')
