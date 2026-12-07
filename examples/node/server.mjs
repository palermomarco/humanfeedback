import { createServer } from 'node:http';
import worker from '../../dist/worker/index.js';

// In-memory share store: fine for a demo, lost on restart.
const shares = new Map();
const REVIEWS = {
  get: async (key) => shares.get(key) ?? null,
  put: async (key, value) => void shares.set(key, value),
};
const env = { ...process.env, REVIEWS };

const MAX_BODY = 1024 * 1024; // the Worker's own limit: never buffer more than it would accept

createServer(async (req, res) => {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY) {
      res.writeHead(413, { 'Content-Type': 'application/json', Connection: 'close' });
      res.end(JSON.stringify({ code: 'too_large', error: 'Submission too large' }));
      return;
    }
    chunks.push(chunk);
  }
  const hasBody = req.method !== 'GET' && req.method !== 'HEAD';
  const request = new Request(`http://${req.headers.host}${req.url}`, {
    method: req.method,
    headers: req.headers,
    body: hasBody ? Buffer.concat(chunks) : undefined,
  });
  const response = await worker.fetch(request, env);
  res.writeHead(response.status, Object.fromEntries(response.headers));
  res.end(Buffer.from(await response.arrayBuffer()));
}).listen(Number(process.env.PORT ?? 8787));
