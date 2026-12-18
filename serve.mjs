// Development web server.
//   node serve.mjs [port]
// It sends the headers that make the page "cross-origin isolated" (needed for
// SharedArrayBuffer) and rebuilds rootfs.json from rootfs/ on every page load,
// so edits to rootfs/ show up after a reload. var/index.txt (the list of the
// files mounted at /var) is served as it is; only when it does not exist, a
// list of the files of var/ is served instead (the file is not written).
import { createServer } from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, extname, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildImage } from './tools/build.mjs';
import { varIndex } from './tools/var-index.mjs';

const ROOT = dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.argv[2] || process.env.PORT || 8080);
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.wasm': 'application/wasm', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8',
};

createServer(async (req, res) => {
  const headers = {
    'Cross-Origin-Opener-Policy': 'same-origin',
    'Cross-Origin-Embedder-Policy': 'require-corp',
    'Cache-Control': 'no-cache',
  };
  try {
    let path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (path.endsWith('/')) path += 'index.html';
    if (path === '/rootfs.json') {
      const json = JSON.stringify(await buildImage());
      await writeFile(join(ROOT, 'rootfs.json'), json);
      res.writeHead(200, { ...headers, 'Content-Type': TYPES['.json'] });
      res.end(json);
      return;
    }
    if (path === '/var/index.txt' && !existsSync(join(ROOT, 'var', 'index.txt'))) {
      // no list written by hand: list the files of var/ (without writing the file)
      res.writeHead(200, { ...headers, 'Content-Type': TYPES['.txt'] });
      res.end(await varIndex());
      return;
    }
    const file = normalize(join(ROOT, path));
    if (!file.startsWith(ROOT) || /[\\/](node_modules|\.git)[\\/]/.test(file)) throw Object.assign(new Error(), { code: 'ENOENT' });
    const body = await readFile(file);
    res.writeHead(200, { ...headers, 'Content-Type': TYPES[extname(file)] || 'application/octet-stream' });
    res.end(body);
  } catch (e) {
    res.writeHead(e.code === 'ENOENT' || e.code === 'EISDIR' ? 404 : 500, { ...headers, 'Content-Type': 'text/plain' });
    res.end(e.code === 'ENOENT' || e.code === 'EISDIR' ? 'Not found' : String(e.message));
    if (!(e.code === 'ENOENT' || e.code === 'EISDIR')) console.error(e);
  }
}).listen(PORT, () => console.log(`WebTerm running at http://localhost:${PORT}/`));
