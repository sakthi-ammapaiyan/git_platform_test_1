import json

transcript_path = r'C:\Users\SAKTHI\.gemini\antigravity\brain\242f23b6-b6fa-4a9b-86ef-33f402599be9\.system_generated\logs\transcript_full.jsonl'

with open(transcript_path, 'r', encoding='utf-8', errors='ignore') as f:
    for i, line in enumerate(f):
        if 'WorkerDashboard.tsx' in line:
            obj = json.loads(line)
            print(f"Line {i}: type={obj.get('type')}, keys={list(obj.keys())}")
            if 'tool_calls' in obj:
                print("  tool_calls:", [tc.get('name') or tc.get('function', {}).get('name') for tc in obj['tool_calls']])
            if 'call' in obj:
                print("  call:", obj['call'].get('name'))
