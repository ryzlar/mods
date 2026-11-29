// Shows dist/ on your own computer, at the same path as on GitHub: npm run serve
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

const DIST = path.join(import.meta.dirname, 'dist');
const PORT = Number(process.env.PORT ?? 4173);
const BASE = new URL(JSON.parse(await readFile(path.join(import.meta.dirname, 'site.json'), 'utf8')).url).pathname;
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.webp': 'image/webp',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8'
};

createServer(async (request, response) => {
  const send = (status, file, body) => {
    response.writeHead(status, { 'Content-Type': TYPES[path.extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' });
    response.end(body);
  };
  try {
    const asked = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    if (asked === '/') {
      response.writeHead(302, { Location: BASE });
      return response.end();
    }
    const file = path.join(DIST, asked.startsWith(BASE) ? asked.slice(BASE.length) : 'missing', asked.endsWith('/') ? 'index.html' : '');
    if (!file.startsWith(DIST + path.sep)) throw new Error('outside dist');
    send(200, file, await readFile(file));
  } catch {
    send(404, '404.html', await readFile(path.join(DIST, '404.html')).catch(() => 'Run "npm run build" first.'));
  }
}).listen(PORT, '127.0.0.1', () => console.log(`http://localhost:${PORT}${BASE}`));
