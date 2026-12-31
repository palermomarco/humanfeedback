// Test pages for the browser checks: `node extension/test/pages.mjs [port]`, or import `serve`.
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const overlay = readFileSync(new URL('../../src/overlay.js', import.meta.url));
const body = (head = '') => `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Test page</title>${head}</head><body>
<h1 id="title">Fresh bread, baked evry morning</h1>
<p id="text">We open at <strong>seven</strong> every day.</p>
<img id="image" src="/pixel.svg" alt="A loaf" width="120" height="80">
</body></html>`;

// The strictest policy a page can reasonably send: no script, no inline style, no connection, Trusted Types on.
const STRICT = "default-src 'none'; img-src 'self'; base-uri 'none'; form-action 'none'; require-trusted-types-for 'script'; trusted-types 'none'";
const own = '<script type="module" src="/overlay.js"></script>';
const PAGES = {
  '/plain': [body()],
  '/strict': [body(), STRICT],
  '/own': [body(own)],
  // Telemetry and endpoint set by the page, script blocked by the page's policy: the extension must not obey them.
  '/blocked': [body('<script type="module" src="/overlay.js" data-review-telemetry="/telemetry" data-review-endpoint="/endpoint" data-review-activate="secret"></script>'), "script-src 'none'"],
};

// `requests` lists every path asked for, so a test can prove that the extension asks for nothing.
export async function serve(port = 0) {
  const requests = [];
  const server = createServer((request, response) => {
    const { pathname } = new URL(request.url, 'http://localhost');
    requests.push(pathname);
    const page = PAGES[pathname];
    if (page) {
      response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', ...(page[1] && { 'Content-Security-Policy': page[1] }) });
      response.end(page[0]);
    } else if (pathname === '/overlay.js') response.writeHead(200, { 'Content-Type': 'text/javascript' }).end(overlay);
    else if (pathname === '/pixel.svg') response.writeHead(200, { 'Content-Type': 'image/svg+xml' }).end('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 3 2"><path fill="#c96" d="M0 0h3v2H0z"/></svg>');
    else response.writeHead(404).end();
  });
  await new Promise((resolve) => { server.listen(port, '127.0.0.1', resolve); });
  return { origin: `http://localhost:${server.address().port}`, requests, close: () => server.close() };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { origin } = await serve(Number(process.argv[2] ?? 8123));
  for (const path of Object.keys(PAGES)) console.log(origin + path);
}
