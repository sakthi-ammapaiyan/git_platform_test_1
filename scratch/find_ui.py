import os

patterns = ['Work completed successfully', 'PAYMENT REQUIRED', 'Payment status:', 'Technician: Assigning']
for root, dirs, files in os.walk('.'):
    if any(p in root for p in ['.git', 'node_modules', 'backup_phase1', '.gemini']):
        continue
    for file in files:
        if file.endswith(('.html', '.js', '.tsx', '.ts', '.py')):
            fp = os.path.join(root, file)
            try:
                with open(fp, 'r', encoding='utf-8') as f:
                    content = f.read()
                    for p in patterns:
                        if p in content:
                            print(f'Found "{p}" in {fp}')
            except Exception:
                pass
