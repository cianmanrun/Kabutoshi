"""Stage the read-only frontend only, preserving both original trees in Git."""
import json
import os
import re
from pathlib import Path
import shutil
import sys

base = Path(__file__).resolve().parents[1]
out = Path(sys.argv[1]).resolve()
out.mkdir(parents=True, exist_ok=False)
files = json.loads((base / 'public-files.json').read_bytes())
policy = ("default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; "
          "script-src 'self' 'wasm-unsafe-eval'; worker-src 'self' blob:; connect-src 'self' https://raw.githubusercontent.com/cianmanrun/Kabutoshi/main/contract.json https://solana.publicnode.com https://api.dexscreener.com https://mempool.space https://blockstream.info; "
          "form-action 'none'; object-src 'none'; base-uri 'none'")
# Stamp the full renderer import graph together. An old mesh and a new shader
# can use different material IDs even if both files load successfully.
revision = os.environ.get('GITHUB_SHA', 'crayon1')[:12]
module_path = re.compile(r"""((?:from\s+|src=|href=)["'](?:\.{1,2}/)*(?:(?:kit|js)/)?(?:ca|market|models|board|scheduler|dig|release|ui|home|launch|swarm|shell|world|flock|bug|stage|sketch)\.js)(?:\?v=[\w-]+)?(?=["'])""")


def stamp(text):
    return module_path.sub(lambda m: m[1] + '?v=' + revision, text)


for rel in [*files, 'local.js']:
    path = (base / rel).resolve()
    assert path.is_file() and path.is_relative_to(base)
    assert path.relative_to(base).parts[0] not in {'site', '.git', '.github'}
    dest = out / path.relative_to(base)
    dest.parent.mkdir(parents=True, exist_ok=True)
    if path.suffix == '.html':
        page = stamp(path.read_text(encoding='utf-8'))
        page = re.sub(r'(css/(?:home|notebook|board)\.css)(?:\?v=[\w-]+)?',lambda m: m[1]+'?v='+revision,page)
        assert 'local.js' in page
        meta = f'<meta http-equiv="Content-Security-Policy" content="{policy}"><meta name="referrer" content="no-referrer">'
        dest.write_text(page.replace('<head>', '<head>\n'+meta, 1), encoding='utf-8')
    elif rel.startswith(('kit/', 'js/')) and path.suffix == '.js':
        dest.write_text(stamp(path.read_text(encoding='utf-8')), encoding='utf-8')
    elif rel == 'local.js':
        js = path.read_text(encoding='utf-8')
        # The archive's Python server used extensionless endpoints. Pages serves files.
        js = js.replace("if(root.pathname === '/') return path", "")
        js = js.replace("if(root.pathname!=='/') for", "for")
        js = js.replace("if (file.startsWith('/api/'))", "if (file.startsWith('/i/') && !file.includes('.')) file+='.jpg'\n  if (file.startsWith('/api/'))")
        dest.write_text(js, encoding='utf-8')
    else:
        shutil.copyfile(path, dest)
        if rel.startswith('i/') and not path.suffix:
            assert path.with_suffix('.mime').read_text().strip() == 'image/jpeg'
            shutil.copyfile(path, dest.with_suffix('.jpg'))
print(f'Published {len(files)+1} frontend files')
