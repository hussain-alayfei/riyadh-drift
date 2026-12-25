// The game's own small web server. It answers this computer only.
//   node tools/serve.mjs [port]   just serves (for working on the game)
//   node tools/serve.mjs --play   opens the game window too, and stops by itself after the window is closed
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { spawn } from 'node:child_process'; import { fileURLToPath } from 'node:url'
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), play = process.argv.includes('--play'), first = +(process.argv.slice(2).find(a => /^\d+$/.test(a)) || process.env.PORT || 8777)
const T = { html: 'text/html; charset=utf-8', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', json: 'application/json', png: 'image/png', jpg: 'image/jpeg', glb: 'model/gltf-binary', wasm: 'application/wasm', ttf: 'font/ttf', svg: 'image/svg+xml', ico: 'image/x-icon' }
let timer = null; const stopIn = s => { if (!play) return; clearTimeout(timer); timer = setTimeout(() => process.exit(0), s * 1000) }
const srv = http.createServer((q, s) => {
  let p; try { p = decodeURIComponent(new URL(q.url, 'http://x').pathname) } catch { s.writeHead(400); return s.end() }
  if (p === '/__hi') { stopIn(150); s.writeHead(200, { 'content-type': 'text/plain' }); return s.end('riyadh-drift') } // the open window says it is still there
  if (p === '/__bye') { stopIn(6); s.writeHead(204); return s.end() }
  if (p.endsWith('/')) p += 'index.html'
  const f = path.join(root, p); if (!f.startsWith(root + path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { s.writeHead(404, { 'content-type': 'text/plain' }); return s.end('not found') }
  s.writeHead(200, { 'content-type': T[path.extname(f).slice(1)] || 'application/octet-stream', 'cache-control': 'no-cache' }); fs.createReadStream(f).pipe(s)
})
const open = port => { const url = `http://localhost:${port}/?app`, dirs = [process.env.ProgramFiles, process.env['ProgramFiles(x86)'], process.env.LOCALAPPDATA].filter(Boolean); if (process.env.NO_OPEN) return console.log(url); for (const e of ['Google/Chrome/Application/chrome.exe', 'Microsoft/Edge/Application/msedge.exe']) for (const d of dirs) { const x = path.join(d, e); if (fs.existsSync(x)) return spawn(x, [`--app=${url}`, '--window-size=1600,900'], { detached: true, stdio: 'ignore' }).unref() } spawn('cmd', ['/c', 'start', '', url], { detached: true, stdio: 'ignore' }).unref() }
const listen = port => { srv.once('error', async e => { if (e.code !== 'EADDRINUSE' || port > first + 12) { console.error(e.message); process.exit(1) } const mine = await fetch(`http://127.0.0.1:${port}/__hi`).then(r => r.text()).catch(() => ''); if (play && mine === 'riyadh-drift') { open(port); setTimeout(() => process.exit(0), 800) } else listen(port + 1) }); srv.listen(port, '127.0.0.1', () => { srv.removeAllListeners('error'); console.log(`Riyadh drift: http://127.0.0.1:${port}/`); if (play) { open(port); stopIn(150) } }) }
listen(first)
