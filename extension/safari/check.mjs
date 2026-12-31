// The checks of ../README.md in WebKit's own web extension runtime, not in Safari: node extension/safari/check.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { serve } from '../test/pages.mjs';
import { drive } from './driver.mjs';

const site = await serve();
const { send, page, until, open, started, close } = await drive();
let failed = 0;
async function check(name, job) {
  try { await job(); console.log(`ok    ${name}`); } catch (error) { failed += 1; console.log(`FAIL  ${name}\n      ${error.message}`); }
}
const isOn = () => page("document.documentElement.classList.contains('review-on')");
const press = async (on) => { await send('press'); assert.equal(await until(async () => (await isOn()) === on), true, `the button did not turn the overlay ${on ? 'on' : 'off'}`); };
const click = (selector) => page(`ui.querySelector('${selector}').click()`);
const status = (words) => until(async () => (await page("ui.querySelector('[data-review-status]').textContent")).includes(words));
// A blob: address is the JSON file in the page's own memory, not a request to a host.
const urls = async () => (await send('requests')).urls.filter((url) => !url.startsWith('blob:'));
const downloads = async () => (await send('download')).finished.length;
// The reviewer and the changes in the next file after `before` files.
const downloaded = async (before) => {
  const download = await until(async () => (await send('download')).finished[before]);
  assert.ok(download?.path, download?.error ?? 'no download finished');
  const { reviewer, revisions } = JSON.parse(readFileSync(download.path, 'utf8'));
  return [reviewer, ...revisions.map((revision) => [revision.path, revision.selector, revision.original, revision.proposed, revision.comment]).sort()];
};
const editTitle = () => page(`($('#title').click(), $('#title').textContent = '${FIXED}', ui.querySelector('[data-review-save]').click())`);
const title = () => page("$('#title').textContent");
const TYPO = 'Fresh bread, baked evry morning';
const FIXED = 'Fresh bread, baked every morning';

try {
  console.log(`WebKit ${started.webkit}, permissions ${started.permissions}, errors: ${started.errors.join('; ') || 'none'}`);
  assert.equal(started.loaded, true);

  await check('9 the first start: no request to any host, and a request of the page or of the background page is seen', async () => {
    await open(`${site.origin}/plain`);
    // WebKit 26.5 can lose a press that comes right after it has loaded the extension. 17.4.1 makes the background page at the first press.
    assert.equal(await until(() => page("document.readyState === 'complete'", 'background').catch((error) => error.message.includes('no background page'))), true);
    await press(true);
    await page("(fetch('http://page.invalid/').catch(() => {}), 0)");
    await page("(fetch('http://background.invalid/').catch(() => {}), 0)", 'background');
    const seen = async (url) => (await urls()).includes(url);
    assert.equal(await until(async () => await seen('http://page.invalid/') && await seen('http://background.invalid/')), true);
    // Everything since the program started.
    assert.deepEqual((await urls()).sort(), ['http://background.invalid/', 'http://page.invalid/', `${site.origin}/pixel.svg`, `${site.origin}/plain`].sort());
  });
  await check('  no storage API, so the agreement page of Chrome cannot open', async () => {
    assert.equal(await page('typeof (globalThis.browser ?? globalThis.chrome).storage', 'background'), 'undefined');
  });

  for (const path of ['/plain', '/strict']) {
    await open(site.origin + path);
    let loaded = (await urls()).length; // what the page itself asked for
    const later = [];
    await check(`1 ${path}: styled overlay, text edit, image note, page note`, async () => {
      await press(true);
      assert.equal(await page("document.querySelectorAll('[data-review-host]').length"), 1);
      assert.equal(await page('typeof humanfeedbackToggle'), 'undefined'); // isolated world
      assert.equal(await page("getComputedStyle(ui.querySelector('[data-review-fab]')).backgroundColor"), 'rgb(179, 38, 30)');
      assert.equal(await page("getComputedStyle($('[data-review-host]')).height"), '0px');
      await page("((name) => { name.value = 'Ann Reviewer'; name.dispatchEvent(new Event('input', { bubbles: true })); })(ui.querySelector('[data-review-reviewer]'))");
      await editTitle();
      await page("($('#image').click(), ui.querySelector('[data-review-comment]').value = 'A brighter photo', ui.querySelector('[data-review-save]').click())");
      await click('[data-review-note]');
      await page("(ui.querySelector('[data-review-note-input]').value = 'Add the address', ui.querySelector('[data-review-note-save]').click())");
      assert.equal(await page("ui.querySelectorAll('[data-review-item]').length"), 3);
      assert.deepEqual(await page('Object.keys(localStorage)'), ['humanfeedback-extension']);
      assert.deepEqual(await page("$('#title').getAttributeNames().filter((name) => name.endsWith('-edited'))"), ['data-review-extension-edited']); // not the mark of the page's overlay
    });
    await check(`2 ${path}: prompt on the pasteboard`, async () => {
      await click('[data-review-copy-prompt]');
      assert.equal(await status('Prompt copied.'), true);
      const { text } = await send('pasteboard');
      for (const words of ['Ann Reviewer', TYPO, FIXED, 'A brighter photo', 'Add the address']) assert.ok(text.includes(words), words);
    });
    await check(`2 ${path}: clipboard refused, the prompt is shown and selected`, async () => {
      await page("(navigator.clipboard.writeText('something else'), 0)"); // or a second copy of the prompt would not show
      const other = async () => (await send('pasteboard')).text === 'something else';
      assert.equal(await until(other), true);
      await page("ui.querySelector('[data-review-copy-prompt]').click()", 'no gesture');
      assert.equal(await status('Copy the selected text.'), true);
      const { text, selected } = await page("(({ value, selectionStart, selectionEnd }) => ({ text: value, selected: value.slice(selectionStart, selectionEnd) }))(ui.querySelector('[data-review-copy-fallback]'))");
      assert.ok(text.includes(FIXED));
      assert.equal(selected, text);
      assert.equal(await other(), true);
    });
    await check(`3 ${path}: JSON file downloaded`, async () => {
      const before = await downloads();
      await click('[data-review-download]');
      assert.deepEqual(await downloaded(before), ['Ann Reviewer', [path, '#image', '', '', 'A brighter photo'], [path, '#title', TYPO, FIXED, ''], [path, null, '', '', 'Add the address']]);
    });
    await check(`5 ${path}: second click restores the page, third shows the changes`, async () => {
      await press(false);
      assert.equal(await page("document.querySelectorAll('[data-review-host]').length"), 0);
      assert.equal(await title(), TYPO);
      await press(true);
      assert.equal(await until(async () => (await title()) === FIXED), true);
    });
    await check(`4 ${path}: link copied, inert without the button, shows the changes with it`, async () => {
      await click('[data-review-share]');
      assert.equal(await status('To see the changes, the other person needs the humanfeedback extension.'), true);
      const { text } = await send('pasteboard');
      assert.match(text, /#review=z/); // compressed
      await page('localStorage.clear()'); // the link has to bring the changes
      later.push(...(await urls()).slice(loaded));
      await open(text);
      loaded = (await urls()).length;
      assert.equal(await title(), TYPO);
      await press(true);
      assert.equal(await until(async () => (await title()) === FIXED), true);
    });
    await check(`9 ${path}: no request to any host after the page has loaded`, async () => {
      later.push(...(await urls()).slice(loaded));
      assert.deepEqual(later, []);
    });
    await page('localStorage.clear()');
  }

  await check("6 /own: the page's own overlay, never a second one", async () => {
    await open(`${site.origin}/own`);
    assert.equal(await until(() => page("Boolean($('[data-review-host]'))")), true);
    for (const on of [true, false]) {
      await press(on);
      assert.equal(await page("document.querySelectorAll('[data-review-host]').length"), 1);
    }
  });
  const pageStarts = async () => {
    await page("(document.head.append(Object.assign(document.createElement('script'), { type: 'module', src: '/overlay.js' })), $('[data-review-host]').id = 'extension', 0)");
    assert.equal(await until(() => page("!$('#extension') && document.querySelectorAll('[data-review-host]').length === 1")), true);
    assert.equal(await isOn(), true);
    assert.equal(await page("ui.querySelector('[data-review-fab]').getAttribute('aria-expanded')"), 'true');
  };
  const startOnPlain = async () => {
    await open(`${site.origin}/plain`);
    await page('(localStorage.clear(), sessionStorage.clear())'); // the page's overlay remembers there that it was open
    await press(true);
  };
  const handedOver = async (before) => {
    assert.deepEqual((await downloaded(before)).slice(1), [['/plain', '#title', TYPO, FIXED, '']]);
    assert.equal(await downloads(), before + 1);
    assert.equal(await title(), TYPO);
  };
  await check("6 the page's own overlay starts after the extension's: only the page's stays, open", async () => {
    const before = await downloads();
    await startOnPlain();
    await pageStarts();
    assert.equal(await downloads(), before);
  });
  await check('6 the same with a saved change: it is downloaded first, in the only new file', async () => {
    const before = await downloads();
    await startOnPlain();
    await editTitle();
    await pageStarts();
    await handedOver(before);
  });
  await check("6 the same with the extension's review closed, and the page's overlay opens by itself", async () => {
    const before = await downloads();
    await startOnPlain();
    await editTitle();
    await click('[data-review-fab]');
    assert.equal(await isOn(), false);
    await page("sessionStorage.setItem('review-overlay:on', '1')");
    await pageStarts();
    await handedOver(before);
  });
  await check('6 the same, and the page removes the overlay of the extension at that moment', async () => {
    const before = await downloads();
    await startOnPlain();
    await editTitle();
    await click('[data-review-fab]');
    await page("sessionStorage.setItem('review-overlay:on', '1')");
    // As a classic script: with a module the page would be without any overlay for a moment.
    await page("(fetch('/overlay.js').then((file) => file.text()).then((code) => { $('[data-review-host]').remove(); (0, eval)(`(() => { ${code.replace(/^export /gm, '')} })()`); }), 0)");
    await handedOver(before);
    assert.equal(await page("document.querySelectorAll('[data-review-host]').length"), 1);
    assert.equal(await page("ui.querySelector('[data-review-fab]').getAttribute('aria-expanded')"), 'true');
  });
  await check('5 closed and opened with its own button: the text of the page as it is now', async () => {
    await startOnPlain();
    await page("$('#title').click()");
    assert.equal(await page("ui.querySelector('[data-review-orig]').textContent"), TYPO);
    await click('[data-review-fab]');
    await page("$('#title').textContent = 'Updated by the site'");
    await click('[data-review-fab]');
    await page("$('#title').click()");
    assert.equal(await page("ui.querySelector('[data-review-orig]').textContent"), 'Updated by the site');
  });
  await check('5 the page replaces its <body>: the extension stops and leaves clicks alone, the button starts it again', async () => {
    await startOnPlain();
    const clickPasses = () => page("$('#image').dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))");
    assert.equal(await clickPasses(), false);
    await page('(document.body.replaceWith(document.createElement(\'body\')), document.body.append(Object.assign(new Image(), { id: \'image\', alt: \'Bread\' })), 0)');
    assert.equal(await until(async () => !(await isOn())), true);
    assert.equal(await clickPasses(), true);
    await press(true);
    assert.equal(await page("document.querySelectorAll('[data-review-host]').length"), 1);
  });
  await check('5 the page moves the overlay to a new <body>, and drops it there later: the extension goes on, then stops', async () => {
    await startOnPlain();
    await page("((body) => { body.append(...document.body.childNodes); document.body.replaceWith(body); })(document.createElement('body'))");
    assert.equal(await isOn(), true);
    await page("$('[data-review-host]').remove()");
    assert.equal(await until(async () => !(await isOn())), true);
  });
  await check("6 the page's own overlay has a change to the same text: that one is shown, then the published text", async () => {
    const before = await downloads();
    await startOnPlain();
    await page(`(sessionStorage.setItem('review-overlay:on', '1'), localStorage.setItem('review-overlay', JSON.stringify({ revisions: [{ id: 'a', path: '/plain', selector: '#title', original: '${TYPO}', proposed: 'Title by the site', comment: '' }] })), 0)`);
    await editTitle();
    await pageStarts();
    assert.deepEqual((await downloaded(before)).slice(1), [['/plain', '#title', TYPO, FIXED, '']]);
    assert.equal(await until(async () => (await title()) === 'Title by the site'), true);
    await click('[data-review-fab]');
    assert.equal(await title(), TYPO);
  });
  await check('7 a review key in the address stays there, is not stored and is not in the link', async () => {
    for (const param of ['review_key', 'humanfeedback-extension-key']) {
      await open(`${site.origin}/plain?${param}=secret`);
      await page('localStorage.clear()');
      await press(true);
      await editTitle();
      assert.equal(await page('location.search'), `?${param}=secret`);
      assert.equal(await page("localStorage.getItem('humanfeedback-extension').includes('secret')"), false);
      await click('[data-review-share]');
      assert.equal(await status('Link copied'), true);
      assert.match((await send('pasteboard')).text, /\/plain#review=z/);
    }
  });
  await page('(localStorage.clear(), sessionStorage.clear())');
  await check('7 /blocked: starts, and obeys no setting of the page', async () => {
    await open(`${site.origin}/blocked`);
    await press(true);
    await editTitle();
    await new Promise((resolve) => { setTimeout(resolve, 500); });
    assert.deepEqual(site.requests.filter((path) => ['/telemetry', '/endpoint'].includes(path)), []);
  });
  await check('  no "!" on the button after the clicks above, no request for site access', async () => {
    assert.deepEqual(await send('button'), { badge: '', label: 'Review this page', prompts: [] });
  });
  await check('8 a page that takes no script: "!" and the reason', async () => {
    await open('about:blank'); // a press before it has loaded goes to the page before
    await send('press');
    const button = await until(async () => { const now = await send('button'); return now.badge && now; });
    assert.equal(button?.badge, '!');
    assert.equal(button.label, 'humanfeedback cannot run on this page');
  });
} catch (error) {
  failed += 1;
  console.log(`FAIL  ${error.message}`);
} finally {
  close();
  site.close();
}
process.exitCode = failed ? 1 : 0;
