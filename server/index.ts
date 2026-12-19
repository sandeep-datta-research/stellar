import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { handleApiRequest } from './mochyApiPlugin';

const publicDir = resolve(process.cwd(), 'dist');
const contentTypes: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.json': 'application/json',
};

const server = createServer((req, res) => {
  void handleApiRequest(req, res, () => {
    void (async () => {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        res.writeHead(405).end();
        return;
      }
      const pathname = decodeURIComponent(new URL(req.url || '/', 'http://localhost').pathname);
      let file = resolve(publicDir, '.' + pathname);
      if (file !== publicDir && !file.startsWith(publicDir + sep)) {
        res.writeHead(404).end();
        return;
      }
      try {
        if (!(await stat(file)).isFile()) file = resolve(publicDir, 'index.html');
      } catch {
        if (extname(pathname)) {
          res.writeHead(404).end();
          return;
        }
        file = resolve(publicDir, 'index.html');
      }
      res.setHeader('Content-Type', contentTypes[extname(file)] || 'application/octet-stream');
      if (req.method === 'HEAD') {
        res.end();
        return;
      }
      createReadStream(file).on('error', () => res.destroy()).pipe(res);
    })().catch(() => {
      if (!res.headersSent) res.writeHead(400);
      res.end();
    });
  }).catch(() => {
    if (!res.headersSent) res.writeHead(500);
    res.end();
  });
});

const port = Number(process.env.PORT) || 3000;
server.listen(port, '0.0.0.0', () => console.log(`Stellar listening on port ${port}`));
