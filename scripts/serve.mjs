// Zero-dependency local dev server for the PWA.
// Serves ./app on http://127.0.0.1:<PORT> (default 5173). Localhost only — not reachable from other devices.
// Usage: npm start        (or: node scripts/serve.mjs)
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('../app', import.meta.url)));
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8',
};

export function createAppServer(root = ROOT) {
  return createServer(async (req, res) => {
    try {
      const urlPath = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
      const target = normalize(join(root, urlPath.endsWith('/') ? `${urlPath}index.html` : urlPath));
      if (target !== root && !target.startsWith(root + sep)) { res.writeHead(403).end('Forbidden'); return; }
      const info = await stat(target).catch(() => null);
      if (!info?.isFile()) { res.writeHead(404, { 'Content-Type': 'text/plain' }).end('Not found'); return; }
      res.writeHead(200, {
        'Content-Type': TYPES[extname(target).toLowerCase()] || 'application/octet-stream',
        'Cache-Control': 'no-cache',
        'X-Content-Type-Options': 'nosniff',
        'Referrer-Policy': 'no-referrer',
      });
      res.end(req.method === 'HEAD' ? undefined : await readFile(target));
    } catch {
      res.writeHead(400).end('Bad request');
    }
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT) || 5173;
  createAppServer().listen(port, '127.0.0.1', () => {
    console.log(`Assistant dev server running: http://localhost:${port}/  (press Ctrl+C to stop)`);
  });
}
