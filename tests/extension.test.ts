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

  it('leaves alone other elements that use the same attributes', () => {
    page.doc.body.insertAdjacentHTML('beforeend', '<div data-review-host></div><a data-review-fab href="/away">Away</a>');
    const pressed = vi.fn();
    page.doc.querySelector('a')!.addEventListener('click', pressed);
    page.click();
    expect(page.isOn()).toBe(true);
    page.click();
    expect(page.isOn()).toBe(false);
    expect(pressed).not.toHaveBeenCalled();
  });

  it('finds its own overlay when the page has an element after the body', () => {
    page.doc.documentElement.insertAdjacentHTML('beforeend', '<div data-review-host></div>');
    page.click();
    expect(page.isOn()).toBe(true);
  });

  it.each([
    ['the overlay', () => page.hosts()[0].remove()],
    ['its whole body', () => page.doc.body.replaceWith(page.doc.createElement('body'))],
  ])('stops when the page drops %s', async (_name, drop) => {
    page.click();
    drop();
    await vi.waitFor(() => expect(page.isOn()).toBe(false));
  });

  it('gives way at once when the overlay of the page starts later', async () => {
    page.click();
    page.window.eval(`(() => { ${overlay.replace(/^export /gm, '')} })()`); // as the script tag does
    await vi.waitFor(() => expect(page.hosts()).toHaveLength(1));
    expect(page.isOn()).toBe(true);
    page.click();
    expect(page.hosts()).toHaveLength(1);
    expect(page.isOn()).toBe(false);
  });

  it.each([[true], [false]])('hands its changes over as a file when it gives way, review open: %s', async (open) => {
    const saved: string[] = [];
    Object.assign(page.window.URL, { createObjectURL: () => 'blob:review', revokeObjectURL: () => {} });
    page.window.HTMLAnchorElement.prototype.click = function click() { saved.push(this.download); };
    page.click();
    const title = page.doc.getElementById('title')!;
    title.click();
    title.textContent = 'New title';
    page.ui('[data-review-save]')!.click();
    if (!open) page.ui('[data-review-fab]')!.click();
    page.window.eval(`(() => { ${overlay.replace(/^export /gm, '')} })()`);
    await vi.waitFor(() => expect(page.hosts()).toHaveLength(1));
    expect(saved).toEqual([expect.stringMatching(/^review-.*\.json$/)]);
    expect(page.isOn()).toBe(open);
    expect(title.textContent).toBe('Old title');
  });

  it.each([[false], [true]])("hands over once when the page's own overlay opens by itself, ours removed: %s", async (drop) => {
    const saved: string[] = [];
    Object.assign(page.window.URL, { createObjectURL: () => 'blob:review', revokeObjectURL: () => {} });
    page.window.HTMLAnchorElement.prototype.click = function click() { saved.push(this.download); };
    page.window.sessionStorage.setItem('review-overlay:on', '1');
    page.click();
    const title = page.doc.getElementById('title')!;
    title.click();
    title.textContent = 'New title';
    page.ui('[data-review-save]')!.click();
    page.ui('[data-review-fab]')!.click(); // closed by the user
    const ours = page.hosts()[0];
    if (drop) ours.remove();
    page.window.eval(`(() => { ${overlay.replace(/^export /gm, '')} })()`);
    await vi.waitFor(() => expect(saved).toHaveLength(1));
    expect(page.hosts()).toHaveLength(1);
    expect(page.hosts()[0]).not.toBe(ours);
    expect(page.isOn()).toBe(true);
    expect(page.ui('[data-review-fab]')!.getAttribute('aria-expanded')).toBe('true');
    expect(title.textContent).toBe('Old title');
  });

  it.each([['saved'], ['open again in the editor']])('leaves no text of ours when the page has its own change to the same element, ours %s', async (state) => {
    Object.assign(page.window.URL, { createObjectURL: () => 'blob:review', revokeObjectURL: () => {} });
    page.window.HTMLAnchorElement.prototype.click = () => {};
    page.window.sessionStorage.setItem('review-overlay:on', '1');
    const theirs = { id: 'a', path: '/page', selector: '#title', original: 'Old title', proposed: 'Title by the site', comment: '' };
    page.window.localStorage.setItem('review-overlay', JSON.stringify({ revisions: [theirs] }));
    page.click();
    const title = page.doc.getElementById('title')!;
    title.click();
    title.textContent = 'New title';
    page.ui('[data-review-save]')!.click();
    if (state !== 'saved') title.click();
    page.window.eval(`(() => { ${overlay.replace(/^export /gm, '')} })()`);
    await vi.waitFor(() => expect(page.hosts()).toHaveLength(1));
    expect(title.textContent).toBe('Title by the site');
    page.ui('[data-review-fab]')!.click();
    expect(title.textContent).toBe('Old title');
  });

  it.each([
    ['another id', (title: HTMLElement) => { title.id = 'renamed'; }],
    ['another address', () => page.window.history.pushState(null, '', '/other')],
    ['an empty storage', () => page.window.localStorage.removeItem('humanfeedback-extension')],
  ])('leaves no text of ours when the page has its own change and %s', async (_name, change) => {
    Object.assign(page.window.URL, { createObjectURL: () => 'blob:review', revokeObjectURL: () => {} });
    page.window.HTMLAnchorElement.prototype.click = () => {};
    page.window.sessionStorage.setItem('review-overlay:on', '1');
    const theirs = { path: '/page', original: 'Old title', proposed: 'Title by the site', comment: '' };
    const revisions = [{ ...theirs, id: 'a', selector: '#title' }, { ...theirs, id: 'b', selector: '#renamed' }, { ...theirs, id: 'c', selector: '#title', path: '/other' }];
    page.window.localStorage.setItem('review-overlay', JSON.stringify({ revisions }));
    page.click();
    const title = page.doc.getElementById('title')!;
    title.click();
    title.textContent = 'New title';
    page.ui('[data-review-save]')!.click();
    change(title);
    page.window.eval(`(() => { ${overlay.replace(/^export /gm, '')} })()`);
    await vi.waitFor(() => expect(page.hosts()).toHaveLength(1));
    expect(title.textContent).toBe('Title by the site');
  });

  it('leaves alone what the page puts in another element when it closes', () => {
    page = open('<h1>Old title</h1><h1>Other</h1>');
    page.click();
    const [first, second] = page.doc.querySelectorAll('h1');
    second.click();
    page.ui('[data-review-cancel]')!.click();
    first.click();
    first.textContent = 'New title';
    page.ui('[data-review-save]')!.click();
    first.remove();
    second.innerHTML = '<a href="/news">New title</a>';
    page.click();
    expect(second.innerHTML).toBe('<a href="/news">New title</a>');
  });

  it('still stops when the page moves the overlay to a new body and drops it there', async () => {
    page.click();
    const body = page.doc.createElement('body');
    body.append(...page.doc.body.childNodes);
    page.doc.body.replaceWith(body);
    await new Promise((resolve) => { setTimeout(resolve, 0); });
    expect(page.isOn()).toBe(true);
    page.hosts()[0].remove();
    await vi.waitFor(() => expect(page.isOn()).toBe(false));
  });

  it.each([
    ['toolbar button', () => page.click()],
    ["overlay's own button", () => page.ui('[data-review-fab]')!.click()],
  ])('takes the text of the page as it is at each start (%s)', (_name, press) => {
    page.click();
    const title = page.doc.getElementById('title')!;
    title.click();
    press();
    title.textContent = 'Updated by the site';
    press();
    title.click();
    expect(page.ui('[data-review-orig]')!.textContent).toBe('Updated by the site');
    press();
    expect(title.textContent).toBe('Updated by the site');
  });

  it('keeps its changes away from the overlay of the page, which could send them', () => {
    page.window.localStorage.setItem('review-overlay', '{"reviewer":"Anna","revisions":[]}');
    page.click();
    const title = page.doc.getElementById('title')!;
    title.click();
    title.textContent = 'New title';
    page.ui('[data-review-save]')!.click();
    expect(page.window.localStorage.getItem('review-overlay')).toBe('{"reviewer":"Anna","revisions":[]}');
    expect(page.window.localStorage.getItem('humanfeedback-extension')).toContain('New title');
  });

  it.each([['review_key'], ['humanfeedback-extension-key']])('leaves a key in the address alone and does not store or share it (%s)', async (param) => {
    page = open(undefined, { url: `https://site.example/page?${param}=secret` });
    page.click();
    expect(page.window.location.search).toBe(`?${param}=secret`);
    expect(JSON.stringify({ ...page.window.localStorage })).not.toContain('secret');
    const writeText = vi.fn(async (_text: string) => {});
    Object.defineProperty(page.window.navigator, 'clipboard', { value: { writeText } });
    Object.assign(page.window, { TextEncoder });
    const title = page.doc.getElementById('title')!;
    title.click();
    title.textContent = 'New title';
    page.ui('[data-review-save]')!.click();
    page.ui('[data-review-send]')!.click();
    await vi.waitFor(() => expect(writeText).toHaveBeenCalled());
    expect(writeText.mock.calls[0][0]).toContain('#review=');
    expect(writeText.mock.calls[0][0]).not.toContain('secret');
  });

  it('warns when the site cannot store anything', () => {
    Object.defineProperty(page.window, 'localStorage', { get() { throw new Error('blocked'); } });
    page.click();
    expect(page.isOn()).toBe(true);
    expect(page.ui('[data-review-status]')!.textContent).toContain('or they are lost');
  });

  it('does not say that the changes stay saved there after sharing them', async () => {
    Object.defineProperty(page.window, 'localStorage', { get() { throw new Error('blocked'); } });
    Object.assign(page.window.navigator, { share: async () => {} });
    Object.assign(page.window, { TextEncoder });
    page.click();
    const title = page.doc.getElementById('title')!;
    title.click();
    title.textContent = 'New title';
    page.ui('[data-review-save]')!.click();
    page.ui('[data-review-send]')!.click();
    await vi.waitFor(() => expect(page.ui('[data-review-status]')!.textContent).toContain('needs the humanfeedback extension'));
    expect(page.ui('[data-review-status]')!.textContent).toContain('or they are lost');
    expect(page.ui('[data-review-status]')!.textContent).not.toContain('stay saved');
  });

  it('keeps that warning when a shared link is loaded', async () => {
    const review = { reviewer: 'Anna', revisions: [{ id: 'a', path: '/page', selector: '#title', original: 'Old title', proposed: 'New title', comment: '', createdAt: '2026-01-01T00:00:00.000Z' }] };
    page = open(undefined, { url: `https://site.example/page#review=p${btoa(JSON.stringify(review)).replace(/=+$/, '')}` });
    Object.defineProperty(page.window, 'localStorage', { get() { throw new Error('blocked'); } });
    Object.assign(page.window, { TextDecoder });
    page.click();
    await vi.waitFor(() => expect(page.doc.getElementById('title')!.textContent).toBe('New title'));
    expect(page.ui('[data-review-status]')!.textContent).toContain('or they are lost');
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

describe('agreement before the first use (Chrome)', () => {
  const background = readFileSync(new URL('../extension/src/background.js', import.meta.url), 'utf8');
  it.each([[{}, 0, 1], [{ agreed: true }, 1, 0]])('with %j in storage', async (stored, runs, pages) => {
    let clicked: (tab: { id: number }) => Promise<void>;
    const executeScript = vi.fn(async () => [{ frameId: 0 }]);
    const create = vi.fn(async () => {});
    new Function('browser', background.replace('globalThis.browser', 'browser'))({
      action: { onClicked: { addListener: (listener: typeof clicked) => { clicked = listener; } } },
      scripting: { executeScript }, storage: { local: { get: async () => stored } }, tabs: { create }, runtime: { getURL: (path: string) => path },
    });
    await clicked!({ id: 7 });
    expect(executeScript).toHaveBeenCalledTimes(runs);
    expect(create).toHaveBeenCalledTimes(pages);
  });
});

describe('extension build', () => {
  it('packages the whole overlay and nothing that loads code', () => {
    expect(code).toContain(overlay.match(/VERSION = '[^']+'/)![0]);
    expect(code).not.toMatch(/\bimport\s*\(|\beval\s*\(|new Function/);
  });

  it.each([
    ['an import', "import x from './x.js';\n"],
    ['an indented export', '  export const x = 1;\n'],
    ['a dynamic import', "const x = () => import('./x.js');\n"],
    ['a second start', 'initReview(document, window);\n'],
    ['a second start with a space', 'initReview (document, window);\n'],
    ['a dynamic import with a comment', "const x = () => import /* x */ ('./x.js');\n"],
  ])('stops at %s in the overlay', (_name, line) => {
    expect(() => contentScript(line + overlay)).toThrow();
  });

  it.each(BROWSERS as string[])('%s: asks for no more than it needs', (browser) => {
    const json = manifest(browser);
    expect(json.manifest_version).toBe(3);
    expect(json.permissions).toEqual(['activeTab', 'scripting', ...(browser === 'chrome' ? ['storage'] : [])]);
    for (const key of ['host_permissions', 'optional_permissions', 'optional_host_permissions', 'content_scripts', 'web_accessible_resources']) expect(json).not.toHaveProperty(key);
  });

  it('has the same strings in every language, within the store limits', () => {
    const strings = (lang: string) => JSON.parse(readFileSync(new URL(`../extension/src/_locales/${lang}/messages.json`, import.meta.url), 'utf8'));
    for (const lang of ['en', 'it', 'es', 'fr', 'de', 'pt_BR']) {
      expect(Object.keys(strings(lang))).toEqual(Object.keys(strings('en')));
      expect(strings(lang).description.message.length, lang).toBeLessThanOrEqual(132);
    }
  });
});
