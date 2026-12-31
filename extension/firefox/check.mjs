// Run from the repository root with Node and a desktop Firefox executable.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync, readdirSync, unlinkSync } from 'node:fs';
import { createConnection } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { build, manifest } from '../build.mjs';
import { serve } from '../test/pages.mjs';

async function until(description, check) {
  const end = Date.now() + 45000;
  do {
    const value = await check();
    if (value) return value;
    await sleep(60);
  } while (Date.now() < end);
  throw new Error('Timed out waiting for ' + description);
}

// Marionette frames are JSON prefixed by the UTF-8 byte length and a colon.
// Only one command is in flight at a time.
async function connect(port) {
  const socket = createConnection({ port, host: '127.0.0.1' });
  const chunks = socket[Symbol.asyncIterator]();
  let buffer = Buffer.alloc(0);
  async function receive() {
    for (;;) {
      const start = buffer.indexOf(':') + 1;
      const end = start + Number(buffer.subarray(0, start - 1));
      if (start && buffer.length >= end) {
        const message = JSON.parse(buffer.subarray(start, end));
        buffer = buffer.subarray(end);
        return message;
      }
      const chunk = await chunks.next();
      if (chunk.done) throw new Error('Firefox closed the connection');
      buffer = Buffer.concat([buffer, chunk.value]);
    }
  }
  socket.setTimeout(30000, () => socket.destroy(new Error('Firefox stopped responding')));
  assert.equal((await receive()).marionetteProtocol, 3);
  let id = 0;
  return async (command, params = {}) => {
    const data = JSON.stringify([0, ++id, command, params]);
    socket.write(Buffer.byteLength(data) + ':' + data);
    const [, reply, error, result] = await receive();
    assert.equal(reply, id);
    if (error) throw new Error(command + ': ' + JSON.stringify(error));
    return result;
  };
}

const binary = process.argv[2];
assert(binary && existsSync(binary), 'Pass the path to the Firefox executable');
const { out } = build('firefox');
const addon = manifest('firefox').browser_specific_settings.gecko.id;
const profile = mkdtempSync(join(tmpdir(), 'humanfeedback-'));
const site = await serve();
let firefox;
try {
  const prefs = {
    'marionette.port': 0,
    'browser.download.folderList': 2,
    'browser.download.dir': profile,
    'browser.download.alwaysOpenPanel': false,
    'browser.shell.checkDefaultBrowser': false,
    'browser.startup.homepage_override.mstone': 'ignore',
    'datareporting.policy.dataSubmissionEnabled': false,
  };
  writeFileSync(join(profile, 'user.js'), Object.entries(prefs)
    .map(([key, value]) => `user_pref("${key}", ${JSON.stringify(value)});`).join('\n'));
  firefox = spawn(binary, ['-no-remote', '-profile', profile, '-headless', '-marionette',
    '-remote-allow-system-access', 'about:blank'], { stdio: 'inherit', env: { ...process.env, MOZ_REMOTE_ALLOW_SYSTEM_ACCESS: '1' } });
  await once(firefox, 'spawn');
  const portFile = join(profile, 'MarionetteActivePort');
  const port = await until('Marionette', () => {
    assert.equal(firefox.exitCode, null, 'Firefox exited before starting Marionette');
    return existsSync(portFile) && Number(readFileSync(portFile));
  });
  const call = await connect(port);
  const session = await call('WebDriver:NewSession', { capabilities: { alwaysMatch: {} } });
  console.log('Firefox', session.capabilities.browserVersion);
  assert.equal((await call('Addon:Install', { path: out, temporary: true })).value, addon);
  const js = async (script, ...args) => (await call('WebDriver:ExecuteScript', { script, args, sandbox: 'default', newSandbox: true })).value;
  const visit = url => call('WebDriver:Navigate', { url });
  const chrome = async (script, ...args) => {
    await call('Marionette:SetContext', { value: 'chrome' });
    try { return await js(script, ...args); }
    finally { await call('Marionette:SetContext', { value: 'content' }); }
  };
  await call('WebDriver:SetWindowRect', { width: 1280, height: 900 });
  const button = addon.replace(/[^a-z0-9_-]/gi, '_') + '-browser-action';
  await chrome(`
    window.CustomizableUI.addWidgetToArea(arguments[0], window.CustomizableUI.AREA_NAVBAR);
    window.reviewRequests = [];
    const id = arguments[1], origin = arguments[2];
    Services.obs.addObserver(subject => {
      const channel = subject.QueryInterface(Ci.nsIHttpChannel);
      const { triggeringPrincipal, loadingPrincipal } = channel.loadInfo;
      const principals = [triggeringPrincipal, loadingPrincipal];
      const byAddon = principals.some(p => p?.addonId === id);
      if (byAddon || principals.some(p => p?.origin === origin) || channel.URI.prePath === origin) {
        window.reviewRequests.push({ byAddon, url: channel.URI.specIgnoringRef });
      }
    }, 'http-on-modify-request');
  `, button, addon, site.origin);
  const action = code => chrome(`
    const b = document.getElementById(arguments[0]).querySelector('.webextension-browser-action');
    ${code}
  `, button);
  const toggle = () => action('b.click()');
  const ui = (code, ...args) => js(`
    const root = document.querySelector('[data-review-host]')?.shadowRoot;
    const find = name => root?.querySelector('[data-review-' + name + ']');
    const on = document.documentElement.classList.contains('review-on');
    const title = document.querySelector('#title');
    ${code}
  `, ...args);
  const waitFor = condition => until(condition, () => ui('return ' + condition));
  async function click(name) {
    const [x, y] = await ui(`
      const el = arguments[0].startsWith('#') ? document.querySelector(arguments[0]) : find(arguments[0]);
      el.scrollIntoView({ block: 'nearest' });
      const { x, y, width, height } = el.getBoundingClientRect();
      return [Math.floor(x + Math.min(width / 2, 80)), Math.floor(y + height / 2)];
    `, name);
    await call('WebDriver:PerformActions', { actions: [{ type: 'pointer', id: 'mouse', parameters: { pointerType: 'mouse' }, actions: [
      { type: 'pointerMove', x, y, duration: 20 }, { type: 'pointerDown', button: 0 }, { type: 'pointerUp', button: 0 },
    ] }] });
  }
  async function type(text) {
    const actions = Array.from(text).flatMap(value => [{ type: 'keyDown', value }, { type: 'keyUp', value }]);
    await call('WebDriver:PerformActions', { actions: [{ type: 'key', id: 'keyboard', actions }] });
  }
  const clipboard = () => chrome(`
    const t = Cc["@mozilla.org/widget/transferable;1"].createInstance(Ci.nsITransferable);
    t.init(null);
    t.addDataFlavor("text/plain");
    Services.clipboard.getData(t, Ci.nsIClipboard.kGlobalClipboard);
    const data = {};
    t.getTransferData("text/plain", data);
    return data.value.QueryInterface(Ci.nsISupportsString).data;
  `);

  const needs = 'To see the changes, the other person needs the humanfeedback extension.';
  const waitForCopy = () => until('Copy share link status', () =>
    ui('return find("status").textContent.startsWith(arguments[0])', needs + ' Link copied: '));
  const published = 'Fresh bread, baked evry morning';
  const proposed = 'Fresh bread, baked every morning';
  const imageNote = 'Show the whole loaf';
  const pageNote = 'Add opening hours';
  const waitForText = text => until(text, () => ui('return title.textContent === arguments[0]', text));
  const assertReview = ({ revisions }, path) => {
    assert.equal(revisions.length, 3);
    assert(revisions.every(item => item.path === path));
    assert.deepEqual(revisions.map(item => [item.selector, item.proposed, item.comment]), [
      ['#title', proposed, ''], ['#image', '', imageNote], [null, '', pageNote],
    ]);
  };

  for (const path of ['/plain', '/strict']) {
    await visit(site.origin + path);
    await js('localStorage.clear(); sessionStorage.clear()');
    await toggle();
    await waitFor('on && find("dock") && getComputedStyle(find("dock")).position === "fixed"');
    assert.equal(await action('return b.hasAttribute("badge")'), false);
    assert.deepEqual(await ui('return [document.adoptedStyleSheets.length, root.adoptedStyleSheets.length]'), [1, 1]);
    if (path === '/strict') {
      assert(await js(`try { document.createElement('p').innerHTML = 'x'; return false; }
        catch (error) { return error.name === 'TypeError'; }`), 'Trusted Types must be enforced');
    }
    await click('#title');
    await waitFor('title.isContentEditable');
    await js('getSelection().selectAllChildren(document.getElementById("title"))');
    await type('Fresh bread, baked ');
    await chrome(`Cc['@mozilla.org/widget/clipboardhelper;1'].getService(Ci.nsIClipboardHelper)
      .copyString('every morning')`);
    const modifier = process.platform === 'darwin' ? '\uE03D' : '\uE009';
    await call('WebDriver:PerformActions', { actions: [{ type: 'key', id: 'keyboard', actions: [
      { type: 'keyDown', value: modifier }, { type: 'keyDown', value: 'v' },
      { type: 'keyUp', value: 'v' }, { type: 'keyUp', value: modifier },
    ] }] });
    await waitForText(proposed);
    await click('save');
    await waitFor('!title.isContentEditable && getComputedStyle(title).outlineStyle === "solid"');
    await waitForText(proposed);
    await click('#image');
    await waitFor('find("comment") && root.activeElement === find("comment")');
    await type(imageNote);
    await click('save');
    await click('note');
    await waitFor('find("note-input") && root.activeElement === find("note-input")');
    await type(pageNote);
    await click('note-save');
    await waitFor('find("list").textContent.includes("Add opening hours")');
    console.log('1 OK', path);

    await click('copy-prompt');
    await waitFor('find("status").textContent.includes("Prompt copied")');
    const prompt = await clipboard();
    for (const item of [published, proposed, imageNote, pageNote, path]) assert(prompt.includes(item), item);
    console.log('2 OK', path);

    await click('download');
    const file = await until('JSON download', () => {
      const files = readdirSync(profile);
      return !files.some(name => name.endsWith('.part')) && files.find(name => /^review-.*\.json$/.test(name));
    });
    assertReview(JSON.parse(readFileSync(join(profile, file))), path);
    unlinkSync(join(profile, file));
    console.log('3 OK', path);

    await click('share');
    await waitForCopy();
    const link = await clipboard();
    assert(link.startsWith(site.origin + path + '#review=z'), 'Expected compressed link');
    assert.equal(await ui('return find("status").querySelector("a").href'), link);
    if (await js('return typeof navigator.share === "undefined"')) {
      await click('send');
      await until('Share review status', () =>
        ui('return find("status").textContent === arguments[0]', 'Link copied. Paste it to your developer. ' + needs));
      assert.equal(await clipboard(), link);
    }

    await toggle();
    await waitFor('!root && !on && !document.adoptedStyleSheets.length');
    await waitForText(published);
    await toggle();
    await waitFor('root && on');
    await waitForText(proposed);
    console.log('5 OK', path);

    // A cached revision would hide a failure in the isolated world's DecompressionStream.
    await js('localStorage.clear(); sessionStorage.clear()');
    const { handle } = await call('WebDriver:NewWindow', { type: 'tab' });
    await call('WebDriver:SwitchToWindow', { handle });
    await visit(link);
    assert(await ui('return !root && !on && !localStorage.length'));
    await waitForText(published);
    await toggle();
    await waitFor('root?.querySelectorAll("[data-review-item]").length === 3');
    await waitForText(proposed);
    await js('document.getElementById("title").textContent = arguments[0]', published);
    await waitForText(proposed); // MutationObserver
    await js('history.pushState(null, "", "/another")');
    await waitFor('!find("marker")');
    await js('history.back()');
    await waitFor('find("marker") != null');
    console.log('4 OK', path, 'including route and DOM changes');
    await js('localStorage.clear(); sessionStorage.clear()');
  }

  await visit(site.origin + '/own');
  await waitFor('root && !on');
  await js('document.querySelector("[data-review-host]").id = "original-host"');
  for (const expected of [true, false]) {
    await toggle();
    await waitFor('on === ' + expected);
    assert(await js(`return document.querySelectorAll('[data-review-host]').length === 1 &&
      document.querySelector('[data-review-host]').id === "original-host"`));
  }
  console.log('6 OK');

  await visit(site.origin + '/blocked');
  await toggle();
  await waitFor('root && on');
  await click('note');
  await type(pageNote);
  await click('note-save');
  await click('share');
  await waitForCopy();
  assert(!site.requests.some(path => ['/telemetry', '/endpoint'].includes(path)));
  console.log('7 OK');

  for (const page of ['about:config', 'about:support', 'about:preferences', 'about:addons']) {
    await visit(page);
    await toggle();
    await until('refusal on ' + page, () => action(`return b.getAttribute('badge') === '!' &&
      /humanfeedback (cannot run|non può funzionare)/.test(b.getAttribute('tooltiptext'))`));
    console.log('8 OK', page);
  }
  const requests = await chrome('return window.reviewRequests');
  assert(requests.some(r => r.url === site.origin + '/plain'), 'Network observer missed test navigation');
  const allowed = ['/plain', '/strict', '/own', '/blocked', '/pixel.svg', '/overlay.js', '/favicon.ico'];
  assert.deepEqual(requests.filter(r => r.byAddon || !allowed.some(path => site.origin + path === r.url)), []);
  assert.deepEqual(site.requests.filter(path => !allowed.includes(path)), []);
  for (const [page, count] of Object.entries({ '/plain': 2, '/strict': 2, '/own': 1, '/blocked': 1, '/overlay.js': 1 })) {
    assert.equal(site.requests.filter(path => path === page).length, count, page);
  }
  console.log('9 OK');
  await call('Marionette:Quit', { flags: ['eForceQuit'] });
} finally {
  site.close();
  if (firefox?.pid && firefox.exitCode === null && !firefox.signalCode) {
    const exited = once(firefox, 'exit');
    const timer = setTimeout(() => firefox.kill('SIGKILL'), 2500);
    await exited;
    clearTimeout(timer);
  }
  rmSync(profile, { recursive: true, force: true });
}
