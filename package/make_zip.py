# Makes dist/RiyadhDrift-Windows.zip: the game, Node.js and the installer, nothing else to download. Run: python -X utf8 package/make_zip.py
import os, shutil, sys, zipfile
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); out = os.path.join(root, 'dist', 'RiyadhDrift-Windows.zip'); top = 'Riyadh Drift/'
node = os.path.join(root, 'runtime', 'node.exe')
if not os.path.exists(node): node = shutil.which('node')
if not node or not node.lower().endswith('.exe'): sys.exit('node.exe not found')
lib = 'node_modules/three/'; need = {lib + p for p in ('package.json', 'LICENSE', 'build/three.module.js', 'build/three.core.js', 'examples/jsm/loaders/GLTFLoader.js', 'examples/jsm/utils/BufferGeometryUtils.js', 'examples/jsm/utils/SkeletonUtils.js')}
def wanted(p):
    if p.startswith('node_modules/'): return p in need or p.startswith((lib + 'src/extras/lib/', 'node_modules/@dimforge/'))
    if p.startswith('tools/'): return p == 'tools/serve.mjs'
    if p.startswith(('tests/', 'data/')) or p in ('PROGRESS.md', 'KING_FAHD_BRIEF.md', 'SPEC.md', 'TOWERS_NEW.md', 'viewer.html', 'package-lock.json'): return False
    return not p.endswith(('.log', '.pyc'))
os.makedirs(os.path.dirname(out), exist_ok=True); n = 0; tmp = out + '.part'
with zipfile.ZipFile(tmp, 'w', zipfile.ZIP_DEFLATED, compresslevel=6) as z:
    for f in ('Install.cmd', 'Play.cmd', 'Uninstall.cmd', 'README.md', 'LICENSES.md', 'package/install.ps1', 'package/uninstall.ps1'): z.write(os.path.join(root, f), top + f)
    z.write(node, top + 'runtime/node.exe'); game = os.path.join(root, 'game')
    for d, dirs, files in os.walk(game):
        for f in files:
            p = os.path.relpath(os.path.join(d, f), game).replace(os.sep, '/')
            if wanted(p): z.write(os.path.join(d, f), top + 'game/' + p, zipfile.ZIP_STORED if f.endswith(('.jpg', '.png', '.ogg')) else None); n += 1
os.replace(tmp, out); print(n, 'game files,', round(os.path.getsize(out) / 1e6, 1), 'MB:', out)
