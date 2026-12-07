// @vitest-environment node
// @ts-nocheck: this repo has no @types/node, and this is the only test that needs node's own modules.
import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync } from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';

const SERVER = new URL('../examples/node/server.mjs', import.meta.url).pathname;
const BUILT = new URL('../dist/worker/index.js', import.meta.url).pathname;

const freePort = () => new Promise<number>((resolve) => {
  const probe = net.createServer().listen(0, () => {
    const { port } = probe.address() as net.AddressInfo;
    probe.close(() => resolve(port));
  });
});

const waitForPort = async (port: number) => {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const open = await new Promise<boolean>((resolve) => {
      const socket = net.connect(port, '127.0.0.1', () => { socket.destroy(); resolve(true); });
      socket.on('error', () => resolve(false));
    });
    if (open) return;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error('server did not start');
};

describe.skipIf(!existsSync(BUILT))('examples/node/server.mjs', () => {
  let child: ChildProcess | undefined;
  afterEach(() => { child?.kill(); child = undefined; });

  it('answers 413 as soon as the request body passes 1 MB, without waiting for the end of it', async () => {
    const port = await freePort();
    child = spawn(process.execPath, [SERVER], { env: { ...process.env, PORT: String(port), REVIEW_KEY: 'k' }, stdio: 'ignore' });
    await waitForPort(port);
    const status = await new Promise<number>((resolve, reject) => {
      const request = http.request({ port, host: '127.0.0.1', method: 'POST', path: '/', headers: { 'Transfer-Encoding': 'chunked' } }, (response) => {
        resolve(response.statusCode ?? 0);
        request.destroy();
      });
      request.on('error', () => {}); // the server closes the connection after answering
      const timer = setTimeout(() => { request.destroy(); reject(new Error('no answer: the body is still being buffered')); }, 4000);
      request.on('close', () => clearTimeout(timer));
      // Never ends the request: an unbounded buffer would wait forever.
      const chunk = Buffer.alloc(256 * 1024, 'a');
      for (let i = 0; i < 8; i += 1) request.write(chunk);
    });
    expect(status).toBe(413);
  });
});
