import { createServer } from 'node:http';
import worker from '../../dist/worker/index.js';

// In-memory share store: fine for a demo, lost on restart.
const shares = new Map();
const REVIEWS = {
  get: async (key) => shares.get(key) ?? null,
  put: async (key, value) => void shares.set(key, value),
};
const env = { ...process.env, REVIEWS };

createServer(async (req, res) => {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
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
