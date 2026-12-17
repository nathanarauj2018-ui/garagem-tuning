# Lists every app file with size and sha256 so the installed app knows what changed in an update.
import hashlib, json, os, sys
root = sys.argv[1]; version = sys.argv[2]; notes = sys.argv[3] if len(sys.argv) > 3 else ''
files = []
for d, _, fs in os.walk(root):
    for f in sorted(fs):
        p = os.path.join(d, f); rel = os.path.relpath(p, root).replace(os.sep, '/')
        if rel == 'manifest.json' or rel.endswith('LEIA-ME.txt'): continue
        h = hashlib.sha256(open(p, 'rb').read()).hexdigest()
        files.append({'path': rel, 'size': os.path.getsize(p), 'sha256': h})
files.sort(key=lambda x: x['path'])
json.dump({'version': version, 'shell': '1.3.0', 'notes': notes, 'files': files}, open(os.path.join(root, 'manifest.json'), 'w'), ensure_ascii=False, indent=0)
print(version, len(files), 'arquivos', round(sum(f['size'] for f in files) / 1048576, 1), 'MB')
