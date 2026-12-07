// Serves the repository root and answers any extension-less path under /examples/spa/ with the page,
// the way a single-page app host does. Usage: node examples/spa/serve.mjs  (then open the printed URL)
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const types = { '.html': 'text/html', '.js': 'text/javascript' };

createServer(async (req, res) => {
  let path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  if (path.startsWith('/examples/spa/') && !extname(path)) path = '/examples/spa/index.html';
  const file = normalize(join(root, path));
  try {
    if (!file.startsWith(root)) throw new Error('outside root');
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream' });
    res.end(body);
  } catch {
    res.writeHead(404).end('Not found');
  }
}).listen(8000, () => console.log('http://localhost:8000/examples/spa/'));
