// Smoke test in installed Chrome: temporary profile, extension loaded and its button pressed over CDP.
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
const repo = fileURLToPath(new URL('../../', import.meta.url));
const { build } = await import(join(repo, 'extension/build.mjs'));
const { serve } = await import(join(repo, 'extension/test/pages.mjs'));
const { out } = build('chrome');
const site = await serve();
const profile = mkdtempSync(join(tmpdir(), 'hf-chrome-'));
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', [
  `--user-data-dir=${profile}`, '--headless=new', '--remote-debugging-pipe', '--enable-unsafe-extension-debugging', '--no-first-run', '--no-default-browser-check', 'about:blank',
], { stdio: ['ignore', 'ignore', 'pipe', 'pipe', 'pipe'] });
let id = 0; const waiting = new Map(); let buf = '';
chrome.stdio[4].on('data', (d) => { buf += d; let i; while ((i = buf.indexOf('\0')) >= 0) { const m = JSON.parse(buf.slice(0, i)); buf = buf.slice(i + 1); if (m.id) { const w = waiting.get(m.id); waiting.delete(m.id); m.error ? w.reject(new Error(w.method + ': ' + JSON.stringify(m.error))) : w.resolve(m.result); } else if (m.method === 'Runtime.exceptionThrown' || m.method === 'Log.entryAdded') console.log('  !', m.method, JSON.stringify(m.params).slice(0, 400)); } });
const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => { id += 1; waiting.set(id, { resolve, reject, method }); chrome.stdio[3].write(JSON.stringify({ id, method, params, sessionId }) + '\0'); });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
try {
  console.log((await send('Browser.getVersion')).product);
  const { id: ext } = await send('Extensions.loadUnpacked', { path: out });
  console.log('loaded', ext);
  for (const path of ['/plain', '/strict', '/own', '/blocked']) {
    const { targetId } = await send('Target.createTarget', { url: site.origin + path });
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
    const ev = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }, sessionId)).result.value;
    await send('Runtime.enable', {}, sessionId); await send('Log.enable', {}, sessionId);
    await sleep(800);
    // The action belongs to the tab target that contains the page target.
    const { targetInfos } = await send('Target.getTargets', { filter: [{ type: 'tab' }] });
    const tab = targetInfos.find((t) => t.url === site.origin + path).targetId;
    const before = site.requests.length;
    const state = `(() => { const h = [...document.querySelectorAll('[data-review-host]')]; const r = h[0]?.shadowRoot; const f = r?.querySelector('[data-review-fab]'); return JSON.stringify({ hosts: h.length, on: document.documentElement.classList.contains('review-on'), fab: f?.textContent, bg: f && getComputedStyle(f).backgroundColor, sheets: r?.adoptedStyleSheets.length, docSheets: document.adoptedStyleSheets.length, status: r?.querySelector('[data-review-status]')?.textContent, title: document.querySelector('#title').textContent }) })()`;
    const press = async () => { await send('Extensions.triggerAction', { id: ext, targetId: tab }); await sleep(700); };
    await press(); console.log(path, 'click 1', await ev(state));
    if (path === '/strict') {
      await ev(`document.querySelector('#title').click(); document.querySelector('#title').textContent='Fresh bread, baked every morning'; document.querySelector('[data-review-host]').shadowRoot.querySelector('[data-review-save]').click()`);
      await sleep(300); console.log('  saved', await ev(state));
      await ev(`document.querySelector('[data-review-host]').shadowRoot.querySelector('[data-review-share]').click()`);
      await sleep(500); console.log('  share', await ev(state));
    }
    await press(); console.log(path, 'click 2', await ev(state));
    console.log('  requests since click', site.requests.slice(before));
  }
} catch (e) { console.log('FAILED', e.message); } finally { chrome.kill(); await sleep(800); rmSync(profile, { recursive: true, force: true }); site.close(); }
