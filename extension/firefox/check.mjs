// Run from the repository root with Node and a desktop Firefox executable.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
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
const locales = join(out, '_locales');
const refusals = readdirSync(locales).map(locale =>
  JSON.parse(readFileSync(join(locales, locale, 'messages.json'), 'utf8')).cannotRun.message);
const profile = mkdtempSync(join(tmpdir(), 'humanfeedback-'));
const site = await serve();
let firefox;
try {
  const downloads = join(profile, 'downloads');
  mkdirSync(downloads);
  const files = () => readdirSync(downloads).sort();
  const prefs = {
    'marionette.port': 0,
    'browser.download.folderList': 2,
    'browser.download.dir': downloads,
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
    window.reviewRequests = [];
    const id = arguments[0], origin = arguments[1];
    Services.obs.addObserver(subject => {
      const channel = subject.QueryInterface(Ci.nsIHttpChannel);
      const { triggeringPrincipal, loadingPrincipal } = channel.loadInfo;
      const principals = [triggeringPrincipal, loadingPrincipal];
      // Content scripts use an expanded principal whose addonId can be empty.
      const byAddon = principals.some(p => p?.addonId === id || p?.contentScriptAddonPolicy?.id === id);
      if (byAddon || principals.some(p => p?.origin === origin) || channel.URI.prePath === origin) {
        window.reviewRequests.push({ byAddon, url: channel.URI.specIgnoringRef });
      }
    }, 'http-on-modify-request');
  `, addon, site.origin);
  // Start observing before installation, including the first background script execution.
  assert.equal((await call('Addon:Install', { path: out, temporary: true })).value, addon);
  await chrome('window.CustomizableUI.addWidgetToArea(arguments[0], window.CustomizableUI.AREA_NAVBAR)', button);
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
  const setClipboard = text => chrome(`
    Cc['@mozilla.org/widget/clipboardhelper;1'].getService(Ci.nsIClipboardHelper).copyString(arguments[0]);
  `, text);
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
  async function editTitle() {
    await click('#title');
    await waitFor('title.isContentEditable');
    await js('getSelection().selectAllChildren(document.getElementById("title"))');
    await type('Fresh bread, baked ');
    await setClipboard('every morning');
    const modifier = process.platform === 'darwin' ? '\uE03D' : '\uE009';
    await call('WebDriver:PerformActions', { actions: [{ type: 'key', id: 'keyboard', actions: [
      { type: 'keyDown', value: modifier }, { type: 'keyDown', value: 'v' },
      { type: 'keyUp', value: 'v' }, { type: 'keyUp', value: modifier },
    ] }] });
    await waitForText(proposed);
    await click('save');
    await waitFor('!title.isContentEditable && getComputedStyle(title).outlineStyle === "solid"');
    assert(await ui('return title.hasAttribute("data-review-extension-edited") && !title.hasAttribute("data-review-edited")'));
    await waitForText(proposed);
  }

  const titleChange = ['#title', published, proposed, ''];
  async function checkDownload(before, path, expected) {
    const file = await until('one new completed review JSON file', () => {
      const added = files().filter(name => !before.includes(name));
      if (!added.length || added.some(name => name.endsWith('.part'))) return false;
      assert.equal(added.length, 1, JSON.stringify(added));
      assert.match(added[0], /^review-.*\.json$/);
      return readFileSync(join(downloads, added[0]), 'utf8');
    });
    const { revisions } = JSON.parse(file);
    assert.deepEqual(revisions.map(r => [r.path, r.selector, r.original, r.proposed, r.comment]),
      expected.map(change => [path, ...change]));
  }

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
    await editTitle();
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
    // No gesture for this click. Do not let the previous copy mask a failed assertion.
    const sentinel = 'Unrelated clipboard text';
    await setClipboard(sentinel);
    assert.equal(await clipboard(), sentinel);
    await waitFor('!navigator.userActivation.isActive');
    await ui('find("copy-prompt").click()');
    await waitFor('find("copy-fallback") != null');
    assert.deepEqual(await ui(`
      const area = find('copy-fallback');
      return [area.value, area.selectionStart, area.selectionEnd, root.activeElement === area];
    `), [prompt, 0, prompt.length, true]);
    assert.equal(await clipboard(), sentinel);
    console.log('2 OK', path);

    const before = files();
    await click('download');
    await checkDownload(before, path, [titleChange, ['#image', '', '', imageNote], [null, '', '', pageNote]]);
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
    await waitFor('on && root?.querySelectorAll("[data-review-item]").length === 3');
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
    await waitFor('root && !find("marker")');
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
  // Distinct module URLs keep the HTTP counts independent of the browser cache.
  const lateModules = [];
  const siteTitle = 'Bread from the site';
  for (const scenario of ['empty', 'saved', 'closed', 'conflict']) {
    const saved = scenario !== 'empty';
    const moduleUrl = '/overlay.js?' + scenario;
    lateModules.push(moduleUrl);
    await js('localStorage.clear(); sessionStorage.clear()');
    await visit(site.origin + '/plain');
    assert(await ui('return !root && !on'));
    await toggle();
    await waitFor('on && find("fab")?.getAttribute("aria-expanded") === "true"');
    if (saved) await editTitle();
    assert.equal(await ui('return root.querySelectorAll("[data-review-item]").length'), saved ? 1 : 0);
    if (scenario === 'closed') {
      await click('fab');
      await waitFor('!on && find("fab")?.getAttribute("aria-expanded") === "false"');
      await waitForText(published);
    }
    if (scenario === 'conflict') {
      const theirs = { id: 'a', path: '/plain', selector: '#title', original: published, proposed: siteTitle, comment: '' };
      await js('localStorage.setItem("review-overlay", arguments[0])', JSON.stringify({ revisions: [theirs] }));
    }
    if (scenario === 'closed' || scenario === 'conflict') {
      await js('sessionStorage.setItem("review-overlay:on", "1")');
    }
    const before = files();
    await js(`
      document.querySelector('[data-review-host]').id = 'extension-host';
      const script = document.createElement('script');
      script.type = 'module';
      script.src = arguments[0];
      document.head.append(script);
    `, moduleUrl);
    await waitFor(`!document.getElementById('extension-host') &&
      document.querySelectorAll('[data-review-host]').length === 1 &&
      on && find('fab')?.getAttribute('aria-expanded') === 'true'`);
    await waitForText(scenario === 'conflict' ? siteTitle : published);
    if (saved) await checkDownload(before, '/plain', [titleChange]);
    else assert.deepEqual(files(), before);
    assert(await ui('return on && find("fab")?.getAttribute("aria-expanded") === "true"'));
    assert.equal(await ui('return root.querySelectorAll("[data-review-item]").length'), scenario === 'conflict' ? 1 : 0);
    if (scenario === 'conflict') {
      assert(await ui('return title.hasAttribute("data-review-edited") && !title.hasAttribute("data-review-extension-edited")'));
      await click('fab');
      await waitFor('!on');
      await waitForText(published);
    }
  }
  await js('localStorage.clear(); sessionStorage.clear()');
  console.log('6 OK');

  await visit(site.origin + '/blocked');
  await js('history.replaceState(null, "", "?humanfeedback-extension-key=fixture")');
  await toggle();
  await waitFor('root && on');
  assert.equal(await js('return location.search'), '?humanfeedback-extension-key=fixture');
  await click('note');
  await type(pageNote);
  await click('note-save');
  await click('share');
  await waitForCopy();
  assert((await clipboard()).startsWith(site.origin + '/blocked#review=z'));
  assert(!site.requests.some(path => ['/telemetry', '/endpoint'].includes(path)));
  // Keep the host alive across a body replacement, then drop it from the new body.
  await js(`
    const body = document.createElement('body');
    body.append(document.querySelector('[data-review-host]'));
    document.body.replaceWith(body);
  `);
  assert(await ui('return on && !!root'));
  await js('document.querySelector("[data-review-host]").remove()');
  await waitFor('!on && !root && !document.adoptedStyleSheets.length');
  console.log('7 OK');

  for (const page of ['about:config', 'about:support', 'about:preferences', 'about:addons']) {
    await visit(page);
    await until('badge cleared on ' + page, () => action("return !b.getAttribute('badge')"));
    await toggle();
    await until('refusal on ' + page, async () =>
      refusals.includes(await action("return b.getAttribute('badge') === '!' && b.getAttribute('tooltiptext')")));
    console.log('8 OK', page);
  }
  // Check in an extension document, since ordinary pages never expose this API.
  // Do this last so opening another copy of the event page cannot affect toolbar tests.
  const background = await chrome(`
    return WebExtensionPolicy.getByID(arguments[0]).getURL('_generated_background_page.html');
  `, addon);
  await visit(background);
  assert.deepEqual(await js(`
    const page = window.wrappedJSObject ?? window;
    const api = page.browser ?? page.chrome;
    return [api?.runtime?.id, typeof api?.storage];
  `), [addon, 'undefined'], 'Firefox should have no storage API for the Chrome consent flow');
  // Also catch a delayed or duplicate hand-over download, including a partial file.
  assert.equal(files().length, 5, 'Expected two explicit downloads and three automatic backups');
  const requests = await chrome('return window.reviewRequests');
  assert(requests.some(r => r.url === site.origin + '/plain'), 'Network observer missed test navigation');
  const allowed = ['/plain', '/strict', '/own', '/blocked', '/pixel.svg', '/overlay.js', '/favicon.ico', ...lateModules];
  assert.deepEqual(requests.filter(r => r.byAddon || !allowed.some(path => site.origin + path === r.url)), []);
  assert.deepEqual(site.requests.filter(path => !allowed.includes(path)), []);
  const pages = { '/plain': 6, '/strict': 2, '/own': 1, '/blocked': 1 };
  const hits = path => site.requests.filter(request => request === path).length;
  for (const [page, count] of Object.entries({ ...pages, '/overlay.js': 5 })) {
    assert.equal(hits(page), count, page);
  }
  // Each document has one image. Firefox may reuse it or skip the implicit favicon.
  const documents = Object.values(pages).reduce((total, count) => total + count, 0);
  const pixels = hits('/pixel.svg'), icons = hits('/favicon.ico');
  assert(pixels >= 1 && pixels <= documents, 'Unexpected /pixel.svg count: ' + pixels);
  assert(icons <= documents, 'Unexpected /favicon.ico count: ' + icons);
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
