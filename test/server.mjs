// Piccolo server per le prove. Serve l'app sotto /melascanner/, come GitHub Pages.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, normalize, join, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const radice = fileURLToPath(new URL('../', import.meta.url));
const tipi = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.webmanifest': 'application/manifest+json',
};

export function avviaServer(porta = 0, riscritture = new Map()) {
  const server = createServer(async (req, res) => {
    let percorso = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (!percorso.startsWith('/melascanner/')) return res.writeHead(404).end();
    percorso = percorso.slice('/melascanner/'.length) || 'index.html';
    if (percorso.endsWith('/')) percorso += 'index.html';
    const file = normalize(join(radice, percorso));
    if (!file.startsWith(radice.endsWith(sep) ? radice : radice + sep)) return res.writeHead(403).end();
    try {
      let corpo = await readFile(file);
      const cambia = riscritture.get(percorso);
      if (cambia) corpo = cambia(corpo.toString('utf8'));
      res.writeHead(200, { 'content-type': tipi[extname(file)] ?? 'application/octet-stream' }).end(corpo);
    } catch {
      res.writeHead(404).end();
    }
  });
  return new Promise((ok) => server.listen(porta, '127.0.0.1', () =>
    ok({ server, url: `http://localhost:${server.address().port}/melascanner/` })));
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { url } = await avviaServer(8123);
  console.log(`Melascanner in locale: ${url}`);
}
