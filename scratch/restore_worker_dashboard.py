import json

transcript_path = r'C:\Users\SAKTHI\.gemini\antigravity\brain\242f23b6-b6fa-4a9b-86ef-33f402599be9\.system_generated\logs\transcript_full.jsonl'

with open(transcript_path, 'r', encoding='utf-8', errors='ignore') as f:
    for i, line in enumerate(f):
        if i == 2972:
            obj = json.loads(line)
            for tc in obj.get('tool_calls', []):
                args = tc.get('args') or tc.get('function', {}).get('arguments')
                if isinstance(args, str):
                    args = json.loads(args)
                path = args.get('Path')
                content = args.get('Content')
                print(f"Restoring {path}, length={len(content)}")
                with open(path, 'w', encoding='utf-8') as out:
                    out.write(content)
                print("Restored successfully!")
            break
