// Starts check.m with the built extension in it. WEBKIT=<folder with WebKit.framework> uses that build instead of the system's.
import { execFileSync, spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { build } from '../build.mjs';

export async function drive() {
  const folder = mkdtempSync(join(tmpdir(), 'humanfeedback-check-'));
  const program = join(folder, 'check');
  execFileSync('clang', ['-fobjc-arc', '-framework', 'WebKit', '-framework', 'AppKit', fileURLToPath(new URL('check.m', import.meta.url)), '-o', program]);
  const { WEBKIT } = process.env;
  const child = spawn(program, [folder], { stdio: ['pipe', 'pipe', 'ignore'], env: { ...process.env, ...(WEBKIT && { DYLD_FRAMEWORK_PATH: WEBKIT, DYLD_LIBRARY_PATH: WEBKIT }) } });
  const waiting = [];
  createInterface({ input: child.stdout }).on('line', (line) => waiting.shift().resolve(JSON.parse(line)));
  child.on('exit', () => { while (waiting.length) waiting.shift().reject(new Error('check.m stopped')); });
  child.stdin.on('error', () => {}); // reported by the exit above
  const send = (name, value, as) => new Promise((resolve, reject) => {
    if (child.exitCode !== null || child.signalCode) { reject(new Error('check.m stopped')); return; }
    waiting.push({ resolve, reject });
    child.stdin.write(`${JSON.stringify({ do: name, value, as })}\n`);
  });
  // Runs in the page's own world, like a script of the page. `ui` is the shadow root of the overlay.
  // `as`: 'no gesture' (not a click of the user) or 'background' (the extension's background page).
  const page = async (code, as) => {
    const { value, error } = await send('eval', `(() => { const $ = (s) => document.querySelector(s); const ui = $('[data-review-host]')?.shadowRoot; return JSON.stringify({ value: (${code}) }); })()`, as);
    if (error) throw new Error(`${code}: ${error}`);
    return JSON.parse(value).value;
  };
  const until = async (read, seconds = 5) => {
    for (const end = Date.now() + seconds * 1000; ;) {
      const value = await read();
      if (value || Date.now() > end) return value;
      await new Promise((resolve) => { setTimeout(resolve, 50); });
    }
  };
  const open = async (url) => {
    await send('open', url);
    if (!await until(() => page(`location.href === ${JSON.stringify(url)} && document.readyState === 'complete'`))) throw new Error(`${url} did not load`);
  };
  const started = await send('start', build('safari').out);
  return { send, page, until, open, started, close: () => { child.kill(); rmSync(folder, { recursive: true, force: true }); } };
}
