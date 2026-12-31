import { beforeEach, describe, expect, it, vi } from 'vitest';
// @ts-expect-error jsdom comes without types.
import { JSDOM } from 'jsdom';
// @ts-expect-error This project intentionally omits @types/node; Vitest runs this in Node.
import { readFileSync } from 'node:fs';
import { BROWSERS, contentScript, manifest } from '../extension/build.mjs';
import { MESSAGES } from '../src/overlay.js';

const code: string = contentScript();
const overlay = readFileSync(new URL('../src/overlay.js', import.meta.url), 'utf8');

// `outside-only`: eval works, page scripts do not run. Like a content script, the code shares only the DOM.
function open(body = '<h1 id="title">Old title</h1>', { url = 'https://site.example/page', lang = 'en', head = '' } = {}) {
  const { window } = new JSDOM(`<!doctype html><html lang="${lang}"><head>${head}</head><body>${body}</body></html>`, { url, runScripts: 'outside-only' });
  const fetch = vi.fn();
  Object.assign(window, { fetch });
  const doc = window.document;
  const hosts = () => [...doc.querySelectorAll('[data-review-host]')] as HTMLElement[];
  return {
    window, doc, fetch, hosts,
    click: () => window.eval(code), // what the toolbar button does
    ui: (selector: string) => hosts()[0]?.shadowRoot?.querySelector(selector) as HTMLElement | null,
    isOn: () => doc.documentElement.classList.contains('review-on'),
  };
}

describe('extension content script', () => {
  let page: ReturnType<typeof open>;
  beforeEach(() => { page = open(); });

  it('starts in review mode, stops on the second click, starts again on the third', () => {
    page.click();
    expect(page.hosts()).toHaveLength(1);
    expect(page.isOn()).toBe(true);
    page.click();
    expect(page.hosts()).toHaveLength(0);
    expect(page.isOn()).toBe(false);
    page.click();
    expect(page.hosts()).toHaveLength(1);
    expect(page.isOn()).toBe(true);
  });

  it('keeps the saved changes across a stop and a start, and restores the page when stopped', () => {
    page.click();
    const title = page.doc.getElementById('title')!;
    title.click();
    title.textContent = 'New title';
    page.ui('[data-review-save]')!.click();
    expect(title.textContent).toBe('New title');
    page.click();
    expect(title.textContent).toBe('Old title');
    page.click();
    expect(title.textContent).toBe('New title');
  });

  it('starts again when the page has replaced its body', () => {
    page.click();
    page.doc.body.innerHTML = '<p>Other</p>';
    page.click();
    expect(page.hosts()).toHaveLength(1);
    expect(page.isOn()).toBe(true);
  });

  it('opens and closes the overlay of the page instead of adding a second one', () => {
    page.doc.body.insertAdjacentHTML('beforeend', '<div data-review-host></div>');
    const root = page.hosts()[0].attachShadow({ mode: 'open' });
    root.innerHTML = '<button data-review-fab></button>';
    const pressed = vi.fn();
    root.querySelector('button')!.addEventListener('click', pressed);
    page.click();
    page.click();
    expect(pressed).toHaveBeenCalledTimes(2);
    expect(page.hosts()).toHaveLength(1);
  });

  it('knows the button of an overlay without a shadow root', () => {
    page.doc.body.insertAdjacentHTML('beforeend', '<button data-review-fab></button>');
    const pressed = vi.fn();
    page.doc.querySelector('[data-review-fab]')!.addEventListener('click', pressed);
    page.click();
    expect(pressed).toHaveBeenCalledOnce();
    expect(page.hosts()).toHaveLength(0);
  });

  it('gives way when the overlay of the page appears later', () => {
    page.click();
    page.doc.body.insertAdjacentHTML('beforeend', '<div data-review-host id="own"></div>');
    page.doc.getElementById('own')!.attachShadow({ mode: 'open' }).innerHTML = '<button data-review-fab></button>';
    page.click();
    expect(page.hosts().map((el) => el.id)).toEqual(['own']);
  });

  it('ignores the script tag settings of the page and makes no request', async () => {
    page = open(undefined, { head: '<script data-review-telemetry="on" data-review-endpoint="https://w.example" data-review-activate="secret"></script>' });
    page.click();
    expect(page.isOn()).toBe(true);
    const title = page.doc.getElementById('title')!;
    title.click();
    title.textContent = 'New title';
    page.ui('[data-review-save]')!.click();
    page.ui('[data-review-send]')!.click();
    await new Promise((resolve) => { setTimeout(resolve, 50); });
    expect(page.fetch).not.toHaveBeenCalled();
  });

  it('says that the other person needs the extension, in the language of the page', async () => {
    for (const lang of Object.keys(MESSAGES)) {
      const needs = code.match(new RegExp(`^  ${lang}: \\{\\n    needs: (['"])(.*)\\1,$`, 'm'))![2];
      page = open(undefined, { lang });
      Object.defineProperty(page.window.navigator, 'clipboard', { value: { writeText: async () => {} } });
      Object.assign(page.window, { TextEncoder });
      page.click();
      const title = page.doc.getElementById('title')!;
      title.click();
      title.textContent = 'New title';
      page.ui('[data-review-save]')!.click();
      for (const button of ['[data-review-send]', '[data-review-share]']) {
        page.ui(button)!.click();
        await vi.waitFor(() => expect(page.ui('[data-review-status]')!.textContent).toContain(needs));
      }
    }
  });
});

describe('extension toolbar button', () => {
  const background = readFileSync(new URL('../extension/src/background.js', import.meta.url), 'utf8');
  const press = async (executeScript: () => Promise<unknown[]>) => {
    let clicked: (tab: { id: number }) => Promise<void>;
    const action = {
      onClicked: { addListener: (listener: typeof clicked) => { clicked = listener; } },
      setBadgeText: vi.fn(async () => {}),
      setTitle: vi.fn(async () => {}),
    };
    new Function('browser', 'console', background.replace('globalThis.browser', 'browser'))(
      { action, scripting: { executeScript }, i18n: { getMessage: (key: string) => key } }, { warn: () => {} });
    await clicked!({ id: 7 });
    return action;
  };

  it.each([
    ['the browser refuses', async () => { throw new Error('refused'); }],
    ['no frame takes the script (Firefox)', async () => []],
    ['the script fails (Firefox)', async () => [{ frameId: 0, error: new Error('failed') }]],
  ])('says so when %s', async (_name, executeScript) => {
    const action = await press(executeScript);
    expect(action.setBadgeText).toHaveBeenCalledWith({ tabId: 7, text: '!' });
    expect(action.setTitle).toHaveBeenCalledWith({ tabId: 7, title: 'cannotRun' });
  });

  it('says nothing when the script ran', async () => {
    const action = await press(async () => [{ frameId: 0, result: null }]);
    expect(action.setBadgeText).not.toHaveBeenCalled();
  });
});

describe('extension build', () => {
  it('packages the whole overlay and nothing that loads code', () => {
    expect(code).toContain(overlay.match(/VERSION = '[^']+'/)![0]);
    expect(code).not.toMatch(/\bimport\s*\(|\beval\s*\(|new Function/);
  });

  it.each(BROWSERS as string[])('%s: asks only for activeTab and scripting', (browser) => {
    const json = manifest(browser);
    expect(json.manifest_version).toBe(3);
    expect(json.permissions).toEqual(['activeTab', 'scripting']);
    for (const key of ['host_permissions', 'optional_host_permissions', 'content_scripts', 'web_accessible_resources']) expect(json).not.toHaveProperty(key);
  });

  it('has the same strings in every language, within the store limits', () => {
    const strings = (lang: string) => JSON.parse(readFileSync(new URL(`../extension/src/_locales/${lang}/messages.json`, import.meta.url), 'utf8'));
    for (const lang of ['en', 'it', 'es', 'fr', 'de', 'pt_BR']) {
      expect(Object.keys(strings(lang))).toEqual(Object.keys(strings('en')));
      expect(strings(lang).description.message.length, lang).toBeLessThanOrEqual(132);
    }
  });
});
