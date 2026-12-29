"""Run from repo root. Feed a recursive GitHub tree for sparse checkouts."""
import argparse
import json
import subprocess

p = argparse.ArgumentParser()
p.add_argument('--tree', help='JSON from gh api repos/OWNER/REPO/git/trees/SHA?recursive=1')
args = p.parse_args()
if args.tree:
    with open(args.tree, encoding='utf-8') as f:
        tree = json.load(f)
    if tree['truncated'] or tree['sha'] != subprocess.check_output(['git','rev-parse','HEAD'],text=True).strip():
        raise SystemExit('incomplete or stale tree')
    files = {e['path']: e['size'] for e in tree['tree'] if e['type']=='blob'}
else:
    files = {}
    for line in subprocess.check_output(['git','ls-tree','-rlz','HEAD']).split(b'\0'):
        if line:
            header, name = line.split(b'\t',1)
            if header.split()[1] == b'blob':
                files[name.decode()] = int(header.split()[3])
videos = [v for k,v in files.items() if k.startswith('video/') and k.endswith('.mp4')]
total = sum(files.values())
print(f'HEAD bytes {total:,}, video {len(videos)} files {sum(videos):,} bytes')
print(f'900 MB planning headroom {900_000_000-total:,} B, 1 GB headroom {1_000_000_000-total:,} B')
if not videos or max(videos)>1_000_000 or total>=900_000_000:
    raise SystemExit('check delivery size before adding files')
