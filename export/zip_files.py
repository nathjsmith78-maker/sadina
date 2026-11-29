# V0.12: builds the speech training set: each recording plus what was said, for people who agreed.
# Usage: python3 zip_files.py payload.json out.zip   payload = {"files": [{"src": "/path", "name": "in-zip name"}], "texts": {"name": "content"}}
import json
import os
import sys
import zipfile


def main(src, out):
    with open(src, encoding='utf-8') as f:
        p = json.load(f)
    with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as z:
        for item in p.get('files', []):
            if os.path.isfile(item['src']):
                z.write(item['src'], item['name'])
        for name, text in p.get('texts', {}).items():
            z.writestr(name, text)


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
