// Run node extension/build.mjs chrome first. Only --screenshot writes to the checkout.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';
import { buildPrompt, decodeShare } from '../../src/overlay.js';
import { serve } from '../test/pages.mjs';

const out = fileURLToPath(new URL('../dist/chrome/', import.meta.url));
const site = await serve();
const profile = mkdtempSync(join(tmpdir(), 'humanfeedback-chrome-'));
const downloads = join(profile, 'downloads');
mkdirSync(downloads);
const files = () => readdirSync(downloads).sort();
const chrome = spawn(process.env.CHROME_BIN || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', [
  `--user-data-dir=${profile}`, '--headless=new', '--remote-debugging-pipe', '--enable-unsafe-extension-debugging',
  // Without --disable-background-networking, a new profile downloads the extensions installed for every user and leaves them in the temporary folder.
  // Exercise Share review's clipboard path without opening an OS share sheet.
  '--disable-blink-features=WebShare', '--no-first-run', '--disable-background-networking', '--no-default-browser-check', '--window-size=1280,800', 'about:blank',
], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });
const exited = once(chrome, 'close');

// CDP pipe messages are NUL-delimited. Attach before a new target gets to run any code.
let nextId = 0;
const waiting = new Map();
const sessions = new Map();
const requests = [];
// Keep even short-lived isolated worlds so a script that only reads the page is observable.
const extensionContexts = new Set();
const workers = new Map();
const internalPages = new Set();
const downloadsStarted = [];
let attachError;
function send(method, params = {}, sessionId) {
  return new Promise((resolve, reject) => {
    const id = ++nextId;
    const timeout = setTimeout(() => reject(Error(`Timed out: ${method}`)), 10000);
    waiting.set(id, { resolve, reject, method, timeout });
    chrome.stdio[3].write(JSON.stringify({ id, method, params, sessionId }) + '\0');
  });
}
async function attach({ targetInfo, sessionId }) {
  if (targetInfo.type === 'service_worker') workers.set(sessionId, targetInfo.url);
  await send('Network.enable', {}, sessionId);
  if (targetInfo.type === 'page') await send('Runtime.enable', {}, sessionId);
  await send('Runtime.runIfWaitingForDebugger', {}, sessionId);
  sessions.set(targetInfo.targetId, sessionId);
}
let buffer = '';
chrome.stdio[4].setEncoding('utf8').on('data', chunk => {
  buffer += chunk;
  let end;
  while ((end = buffer.indexOf('\0')) >= 0) {
    const { id, method, params, sessionId, error, result } = JSON.parse(buffer.slice(0, end));
    buffer = buffer.slice(end + 1);
    if (id) {
      const pending = waiting.get(id);
      waiting.delete(id);
      clearTimeout(pending.timeout);
      if (error) pending.reject(Error(`${pending.method}: ${error.message}`));
      else pending.resolve(result);
    } else if (method === 'Target.attachedToTarget') {
      attach(params).catch(error => { attachError = error; });
    } else if (method === 'Runtime.executionContextCreated') {
      if (params.context.origin === `chrome-extension://${extensionId}`) extensionContexts.add(sessionId);
    } else if (method === 'Network.webTransportCreated') {
      requests.push({ sessionId, type: 'WebTransport', url: params.url });
    } else if (method === 'Network.requestWillBeSent') {
      const { request, type, initiator } = params;
      requests.push({ sessionId, type, url: request.url, method: request.method, initiator: initiator.type });
    } else if (method === 'Network.webSocketCreated') {
      requests.push({ sessionId, type: 'WebSocket', url: params.url });
    } else if (method === 'Browser.downloadWillBegin') {
      downloadsStarted.push(params);
    }
  }
});

async function until(label, read) {
  const end = Date.now() + 10000;
  do {
    if (attachError) throw attachError;
    const value = await read();
    if (value) return value;
    await delay(30);
  } while (Date.now() < end);
  throw Error(`Timed out waiting for ${label}`);
}
async function evaluate(sessionId, expression) {
  const { result, exceptionDetails } = await send('Runtime.evaluate', {
    expression, returnByValue: true, awaitPromise: true,
  }, sessionId);
  if (exceptionDetails) throw Error(exceptionDetails.exception?.description || exceptionDetails.text);
  return result.value;
}
async function targets(type) {
  return (await send('Target.getTargets', { filter: [{ type }] })).targetInfos;
}
const sessionFor = id => until(`network recorder on ${id}`, () => sessions.get(id));
let extensionId, worker;
const background = expression => evaluate(worker, expression);
const expected = [];
function expectRequest(sessionId, type, url) {
  expected.push({ sessionId, type, url, method: 'GET' });
}

async function controls(targetId) {
  const id = await sessionFor(targetId);
  const cdp = (method, params) => send(method, params, id);
  const js = expression => evaluate(id, expression);
  const ui = code => js(`(() => {
    const hosts = document.querySelectorAll('[data-review-host]');
    const root = hosts[0]?.shadowRoot;
    const find = name => root?.querySelector('[data-review-' + name + ']');
    const on = document.documentElement.classList.contains('review-on');
    const title = document.querySelector('h1');
    return (${code});
  })()`);
  const wait = code => until(code, () => ui(code));
  async function focus() {
    await cdp('Page.bringToFront');
    await cdp('Emulation.setFocusEmulationEnabled', { enabled: true });
  }
  async function click(name) {
    const { x, y } = await wait(`(() => {
      const element = document.querySelector(${JSON.stringify(name)}) || find(${JSON.stringify(name)});
      if (!element || element.disabled) return;
      element.scrollIntoView({block: 'nearest'});
      const { x, y, width, height } = element.getBoundingClientRect();
      if (width && height) return { x: x + width / 2, y: y + height / 2 };
    })()`);
    await cdp('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
    for (const type of ['mousePressed', 'mouseReleased']) {
      await cdp('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
    }
  }
  return { id, js, ui, wait, focus, click, cdp, type: text => cdp('Input.insertText', { text }) };
}

async function page(url) {
  const previous = new Set((await targets('tab')).map(t => t.targetId));
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  const p = await controls(targetId);
  const tab = await until('new tab', async () => (await targets('tab')).find(t => !previous.has(t.targetId)));
  if (url.startsWith('chrome://')) internalPages.add(p.id);
  p.action = () => send('Extensions.triggerAction', { id: extensionId, targetId: tab.targetId });
  p.button = () => background(`(async () => {
    const [{id: tabId}] = await chrome.tabs.query({active: true, lastFocusedWindow: true});
    return [await chrome.action.getBadgeText({tabId}), await chrome.action.getTitle({tabId})];
  })()`);
  p.visit = async () => {
    expectRequest(p.id, 'Document', url.split('#')[0]);
    if (url.startsWith(site.origin + '/')) expectRequest(p.id, 'Image', site.origin + '/pixel.svg');
    // Network reports even the parser's CSP-blocked script attempt on /blocked.
    if (['/own', '/blocked'].includes(new URL(url).pathname)) expectRequest(p.id, 'Script', site.origin + '/overlay.js');
    const { loaderId, errorText } = await p.cdp('Page.navigate', { url });
    assert.ifError(errorText);
    await until(url, async () => (await p.cdp('Page.getFrameTree')).frameTree.frame.loaderId === loaderId
      && await p.js('document.readyState === "complete"'));
    assert.equal(await p.js('location.href'), url);
  };
  await p.focus();
  await p.visit();
  return p;
}

const open = `hosts.length === 1 && on && find('fab')?.getAttribute('aria-expanded') === 'true'`;
async function start(p) {
  await p.action();
  await p.wait(open);
  assert.equal((await p.button())[0], '');
}
const published = 'Fresh bread, baked evry morning';
const proposed = 'Fresh bread, baked every morning';
const imageNote = 'Show the whole loaf';
const pageNote = 'Add holiday opening hours';
const reviewer = 'Test reviewer';
const headline = ['#title', published, proposed, ''];
const changes = [headline, ['#image', '', '', imageNote], [null, '', '', pageNote]];
const clear = p => p.js('localStorage.clear(); sessionStorage.clear()');
const state = p => p.js("JSON.parse(localStorage.getItem('humanfeedback-extension'))");
const permissions = permissions => send('Browser.grantPermissions', { origin: site.origin, permissions });
const grant = () => permissions(['clipboardReadWrite', 'clipboardSanitizedWrite']);
const clipboard = p => p.js('navigator.clipboard.readText()');

async function edit(p) {
  assert.equal(await p.ui('title.textContent'), published);
  await p.click('h1');
  await p.wait('title.isContentEditable');
  await p.ui('getSelection().selectAllChildren(title)');
  await p.type(proposed);
  await p.click('save');
  await p.wait(`!title.isContentEditable && title.textContent === '${proposed}' && find('marker') != null`);
}
async function note(p) {
  await p.click('note');
  await p.wait("find('note-input') && root.activeElement === find('note-input')");
  await p.type(pageNote);
  await p.click('note-save');
  await p.wait(`find('list').textContent.includes('${pageNote}')`);
}

function compare(revisions, path, expectedChanges) {
  assert.deepEqual(revisions.map(r => [r.path, r.selector, r.original, r.proposed, r.comment]),
    expectedChanges.map(change => [path, ...change]));
}
async function download(before, path, expectedChanges, expectedName) {
  const file = await until('one new JSON download', () => {
    const added = files().filter(name => !before.includes(name));
    if (!added.length || added.some(name => name.endsWith('.crdownload'))) return;
    assert.equal(added.length, 1);
    const event = downloadsStarted[before.length];
    assert.equal(added[0], event.guid);
    assert.match(event.suggestedFilename, /^review-.*\.json$/);
    return added[0];
  });
  const payload = JSON.parse(readFileSync(join(downloads, file), 'utf8'));
  compare(payload.revisions, path, expectedChanges);
  if (expectedName) assert.equal(payload.reviewer, expectedName);
  assert.equal(downloadsStarted.length, before.length + 1);
}

const message = key => background(`chrome.i18n.getMessage(${JSON.stringify(key)})`);

async function untouched(p, agreed = false) {
  assert(await p.ui('!hosts.length && !on && !localStorage.length && !sessionStorage.length'), 'Page changed before review');
  assert(!extensionContexts.has(p.id), 'Extension ran on the page before review');
  for (const area of ['local', 'session', 'sync', 'managed']) {
    const expected = agreed && area === 'local' ? { agreed: true } : {};
    assert.deepEqual(await background(`chrome.storage.${area}.get(null)`), expected, `Unexpected chrome.storage.${area}`);
  }
}

async function agreement(p) {
  // A silent recorder must not be enough to pass check 9.
  for (const [id, source] of [[p.id, 'page'], [worker, 'worker']]) {
    const url = site.origin + '/probe-' + source;
    expectRequest(id, 'Fetch', url);
    await evaluate(id, `fetch('${url}', {mode:'no-cors'}).then(() => true)`);
    await until(source + ' network probe', () => requests.some(r => r.sessionId === id && r.url === url));
  }
  await untouched(p);
  await p.action();
  const url = `chrome-extension://${extensionId}/consent.html`;
  const agreementTab = () => until('agreement page', async () => (await targets('page')).find(t => t.url === url));
  const first = await agreementTab();
  await untouched(p);
  await send('Target.closeTarget', { targetId: first.targetId });
  await until('closing without agreeing', async () => !(await targets('page')).some(t => t.targetId === first.targetId));
  await p.focus();
  await untouched(p);
  await p.action();
  const c = await controls((await agreementTab()).targetId);
  await c.focus();
  await c.wait("document.readyState === 'complete' && document.querySelector('button')?.textContent");
  assert.equal(await c.js('document.documentElement.lang'), await message('lang'));
  for (const key of ['consentTitle', 'consentReads', 'consentSaves', 'consentShares', 'consentDecline', 'consentAgree']) {
    const selector = `document.querySelector('[data-text="${key}"]')`;
    assert(await c.js(`${selector}.checkVisibility({ opacityProperty: true, visibilityProperty: true })`), key + ' hidden');
    const expected = await message(key);
    assert(expected);
    assert.equal(await c.js(`${selector}.innerText.trim()`), expected, key);
  }
  assert(await c.js('!localStorage.length && !sessionStorage.length'));
  await untouched(p);
  await c.click('button');
  await c.wait(`document.querySelector('button').hidden && document.querySelector('[role=status]').textContent`);
  assert.equal(await c.js('document.activeElement.textContent'), await message('consentDone'));
  await untouched(p, true);
  await p.focus();
  console.log('OK first use: agreement before any review');
}

async function review(p, path) {
  await start(p);
  assert(extensionContexts.has(p.id), 'Recorder missed the extension context after agreement');
  assert(await p.ui(`root.adoptedStyleSheets.length && document.adoptedStyleSheets.length &&
    getComputedStyle(find('dock')).position === 'fixed'`));
  if (path === '/strict') {
    assert(await p.js(`(() => {
      try { document.createElement('p').innerHTML = 'untrusted'; return false; }
      catch (error) { return error.name === 'TypeError'; }
    })()`), 'Trusted Types must be enforced');
  }
  await p.click('reviewer');
  await p.type(reviewer);
  assert.equal((await state(p)).reviewer, reviewer);
  await edit(p);
  await p.click('#image');
  await p.wait("find('comment') && root.activeElement === find('comment')");
  await p.type(imageNote);
  await p.click('save');
  await p.wait(`find('list').textContent.includes('${imageNote}')`);
  await note(p);
  compare((await state(p)).revisions, path, changes);
  assert.equal((await p.button())[0], '');
  console.log('1 OK', path, 'styled overlay, text edit, image and page notes');

  // Include image metadata when computing the exact prompt the clipboard should contain.
  const { window } = new JSDOM(await p.js('document.getElementById("image").outerHTML'), { url: site.origin + path });
  const prompt = buildPrompt(await state(p), site.origin, window.document);
  window.close();
  assert(prompt.includes(reviewer));
  await p.click('copy-prompt');
  await p.wait("find('status').textContent === 'Prompt copied.'");
  assert.equal(await clipboard(p), prompt);
  const sentinel = 'Unrelated clipboard text';
  await p.js(`navigator.clipboard.writeText('${sentinel}')`);
  assert.equal(await clipboard(p), sentinel);
  await permissions([]);
  await p.click('copy-prompt');
  await p.wait("find('copy-fallback') && root.activeElement === find('copy-fallback')");
  assert.deepEqual(await p.ui(`['value','selectionStart','selectionEnd'].map(k => find('copy-fallback')[k])`),
    [prompt, 0, prompt.length]);
  await grant();
  assert.equal(await clipboard(p), sentinel);
  console.log('2 OK', path, 'whole prompt copied or selected when refused');

  const before = files();
  await p.click('download');
  await download(before, path, changes, reviewer);
  console.log('3 OK', path, 'one JSON file with all changes');

  await p.click('share');
  await p.wait("find('status').querySelector('a') != null");
  const link = await clipboard(p);
  assert(link.startsWith(site.origin + path + '#review=z'));
  assert.equal(await p.ui("find('status').querySelector('a').href"), link);
  assert.equal((await decodeShare(link.split('#review=')[1], globalThis)).reviewer, reviewer);
  await p.js(`navigator.clipboard.writeText('${sentinel}')`);
  assert.equal(await p.js('typeof navigator.share'), 'undefined');
  await p.click('send');
  await p.wait(`find('status').textContent.startsWith('Link copied. Paste it to your developer.')`);
  assert.equal(await clipboard(p), link);

  await p.action();
  await p.wait(`!hosts.length && !on && title.textContent === '${published}'`);
  assert.equal(await p.js("document.querySelector('[data-review-spacer]') !== null"), false, 'Spacer left behind');
  assert.equal(await p.js('document.adoptedStyleSheets.length + document.styleSheets.length'), 0, 'Page styles left behind');
  const restored = `title.textContent === '${proposed}' && root.querySelectorAll('[data-review-item]').length === 3`;
  await start(p);
  await p.wait(restored);
  await p.visit();
  assert(await p.ui(`!hosts.length && title.textContent === '${published}'`));
  await start(p);
  await p.wait(restored);
  console.log('5 OK', path, 'second click restores original, third and reload recover changes');

  await p.click('clear');
  await p.click('clear');
  await p.wait("!find('item')");
  assert.deepEqual((await state(p)).revisions, []);
  assert.equal((await state(p)).reviewer, reviewer);
  await clear(p);
  const recipient = await page(link);
  assert.equal(await recipient.js('location.pathname'), path);
  assert(await recipient.ui(`!hosts.length && !on && !localStorage.length && title.textContent === '${published}'`));
  await start(recipient);
  await recipient.wait(restored);
  compare((await state(recipient)).revisions, path, changes);
  await clear(recipient);
  console.log('4 OK', path, 'Copy link and Share review, opened on a clean site after click');
}

async function handover() {
  const own = await page(site.origin + '/own');
  await own.wait('hosts.length === 1 && !on');
  await own.ui("hosts[0].id = 'original'");
  for (const on of [true, false]) {
    await own.action();
    await own.wait(`hosts.length === 1 && hosts[0].id === 'original' && on === ${on}`);
  }
  for (const saved of [false, true]) {
    const p = await page(site.origin + '/plain');
    await clear(p);
    await start(p);
    if (saved) await edit(p);
    const before = files();
    const url = site.origin + '/overlay.js?' + (saved ? 'saved' : 'empty');
    expectRequest(p.id, 'Script', url);
    await p.ui("hosts[0].id = 'extension'");
    await p.js(`document.head.append(Object.assign(document.createElement('script'), {type:'module', src:'${url}'}))`);
    await p.wait(`${open} && !document.getElementById('extension') && !find('item') && title.textContent === '${published}'`);
    if (saved) await download(before, '/plain', [headline]);
    else {
      assert.deepEqual(files(), before);
      assert.equal(downloadsStarted.length, before.length);
    }
    await clear(p);
  }
  console.log('6 OK /own and late handover, one backup only with saved changes');
}

async function blocked() {
  const p = await page(site.origin + '/blocked');
  await start(p);
  await note(p);
  await p.click('share');
  await p.wait("find('status').querySelector('a') != null");
  assert(!site.requests.some(path => ['/telemetry', '/endpoint'].includes(path)));
  console.log('7 OK /blocked ignores telemetry and endpoint');

  const restricted = await page('chrome://version/');
  await restricted.action();
  await until('refused badge', async () => (await restricted.button())[0] === '!');
  assert.deepEqual(await restricted.button(), ['!', await message('cannotRun')]);
  console.log('8 OK restricted page badge and explanation');
}

function checkNetwork() {
  if (attachError) throw attachError;
  for (const request of requests) {
    const { url, type, sessionId, method, initiator } = request;
    // Chrome also starts its own component workers, e.g. text-to-speech.
    const source = workers.get(sessionId);
    if (source?.startsWith('chrome-extension://') && !source.startsWith(`chrome-extension://${extensionId}/`)) continue;
    if (internalPages.has(sessionId) && url.startsWith('chrome://') && type !== 'Document') continue;
    if (url.startsWith(`chrome-extension://${extensionId}/`) &&
        ['/consent.html', '/consent.js', '/icons/32.png', '/icons/48.png'].includes(new URL(url).pathname)) continue;
    if (url === site.origin + '/favicon.ico' && type === 'Other' && initiator === 'other') continue;
    const index = expected.findIndex(r => r.url === url && r.sessionId === sessionId && r.type === type && r.method === method);
    assert.notEqual(index, -1, `Unexplained request: ${JSON.stringify(request)}`);
    expected.splice(index, 1);
  }
  assert.deepEqual(expected, []);
  const allowed = ['/plain', '/strict', '/own', '/blocked', '/pixel.svg', '/overlay.js', '/favicon.ico',
    '/probe-page', '/probe-worker'];
  assert.deepEqual(site.requests.filter(path => !allowed.includes(path)), []);
  assert.equal(site.requests.filter(path => path === '/overlay.js').length, 3, 'Only /own and two late modules');
  assert.equal(files().length, 3);
  assert.equal(downloadsStarted.length, 3);
  console.log('9 OK network recorder verified on page and worker, no unexplained requests');
}

async function screenshot() {
  // Serve the example without its own overlay, so this is the extension's review.
  const html = readFileSync(new URL('../../examples/static-html/index.html', import.meta.url), 'utf8')
    .replace('<script type="module" src="../../src/overlay.js"></script>', '');
  const server = createServer((req, res) => res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(html));
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    const p = await page(`http://localhost:${server.address().port}/`);
    await p.cdp('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
    assert(await p.ui('!hosts.length'));
    await start(p);
    await edit(p);
    await note(p);
    await p.cdp('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 0, y: 0 });
    await p.wait("find('marker')?.getBoundingClientRect().width > 0");
    const { data } = await p.cdp('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
    writeFileSync(new URL('store/screenshot-1280x800.png', import.meta.url), Buffer.from(data, 'base64'));
  } finally { server.close(); }
}

try {
  console.log((await send('Browser.getVersion')).product);
  await send('Target.setAutoAttach', { autoAttach: true, flatten: true, waitForDebuggerOnStart: true,
    filter: [{ type: 'page' }, { type: 'service_worker' }] });
  ({ id: extensionId } = await send('Extensions.loadUnpacked', { path: out }));
  const sw = await until('service worker', async () => (await targets('service_worker'))
    .find(t => t.url === `chrome-extension://${extensionId}/background.js`));
  worker = await sessionFor(sw.targetId);
  // Chrome's "allow" overwrites earlier downloads with the same suggested name.
  await send('Browser.setDownloadBehavior', { behavior: 'allowAndName', downloadPath: downloads, eventsEnabled: true });
  await grant();
  const plain = await page(site.origin + '/plain');
  await agreement(plain);
  await review(plain, '/plain');
  await review(await page(site.origin + '/strict'), '/strict');
  await handover();
  await blocked();
  checkNetwork();
  if (process.argv.includes('--screenshot')) await screenshot();
} finally {
  if (chrome.pid && chrome.exitCode === null && !chrome.signalCode) chrome.kill();
  await exited.catch(() => {});
  site.close();
  rmSync(profile, { recursive: true, force: true, maxRetries: 3 });
}
