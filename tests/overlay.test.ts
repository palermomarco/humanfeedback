// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  MESSAGES,
  STORAGE_KEY,
  applyRevisions,
  buildPayload,
  captureKey,
  cssPath,
  initReview,
  pageNote,
  readStore,
  resolveLang,
  saveRevision,
  sectionOf,
  sendRevisions,
  writeStore,
} from '../src/overlay.js';

function state(overrides: Partial<{ reviewer: string; key: string; revisions: unknown[] }> = {}) {
  return { reviewer: '', key: '', revisions: [] as any[], ...overrides };
}

describe('review overlay', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
    localStorage.clear();
    document.documentElement.classList.remove('review-on');
    window.history.replaceState(null, '', '/');
  });

  it('cssPath round-trips through nested markup without ids', () => {
    document.body.innerHTML = `<main><section><p>uno</p><p>due</p></section></main>`;
    const el = document.querySelectorAll('p')[1];
    const path = cssPath(el);
    expect(document.querySelector(path)).toBe(el);
    expect(path).toContain('p:nth-of-type(2)');
  });

  it('cssPath stops at the nearest ancestor with an id', () => {
    document.body.innerHTML = `<div id="wrap"><section><h2>Titolo</h2><ul><li>a</li><li>b</li></ul></section></div>`;
    const el = document.querySelectorAll('li')[1];
    const path = cssPath(el);
    expect(path.startsWith('#wrap')).toBe(true);
    expect(document.querySelector(path)).toBe(el);
  });

  it('sectionOf picks the nearest preceding heading', () => {
    document.body.innerHTML = `<h1>Primo</h1><p>a</p><h2>Secondo</h2><div><p>target</p></div>`;
    const el = document.querySelector('div p')!;
    expect(sectionOf(el)).toBe('Secondo');
    const h2 = document.querySelector('h2')!;
    expect(sectionOf(h2)).toBe('Secondo');
  });

  it('saves original, proposed, selector and section for an edit', () => {
    document.body.innerHTML = `<h1>Studio</h1><p id="p1">Testo originale</p>`;
    const el = document.getElementById('p1')!;
    el.textContent = 'Testo nuovo';
    const s = state();
    const rev = saveRevision(document, s as any, el, {
      original: 'Testo originale', proposed: el.textContent, comment: 'nota',
    });
    expect(rev).not.toBeNull();
    expect(s.revisions).toHaveLength(1);
    expect(rev!.original).toBe('Testo originale');
    expect(rev!.proposed).toBe('Testo nuovo');
    expect(rev!.comment).toBe('nota');
    expect(document.querySelector(rev!.selector!)).toBe(el);
    expect(rev!.section).toBe('Studio');
    expect(rev!.path).toBe('/');
  });

  it('stores nothing when the text is unchanged and the comment is empty', () => {
    document.body.innerHTML = `<p id="p1">Stesso testo</p>`;
    const el = document.getElementById('p1')!;
    const s = state();
    const rev = saveRevision(document, s as any, el, { proposed: 'Stesso testo', comment: '' } as any);
    expect(rev).toBeNull();
    expect(s.revisions).toHaveLength(0);
  });

  it('re-applies a saved edit on load only when the original still matches', () => {
    document.body.innerHTML = `<p id="p1">Testo originale</p>`;
    const s = state({
      revisions: [{
        id: 'r1', path: '/', pageTitle: 't', selector: '#p1', section: '', tag: 'p',
        original: 'Testo originale', proposed: 'Testo nuovo', comment: '', ts: 1,
      }],
    });
    const applied = applyRevisions(document, s as any);
    expect(applied).toHaveLength(1);
    expect(document.getElementById('p1')!.textContent).toBe('Testo nuovo');
    expect(document.getElementById('p1')!.hasAttribute('data-review-edited')).toBe(true);

    document.getElementById('p1')!.textContent = 'Testo cambiato altrove';
    const el = document.getElementById('p1')!;
    el.removeAttribute('data-review-edited');
    const appliedAgain = applyRevisions(document, s as any);
    expect(appliedAgain).toHaveLength(0);
    expect(s.revisions).toHaveLength(1); // kept for review even when stale
  });

  it('stores ?review_key= and strips it from the URL', () => {
    window.history.replaceState(null, '', '/contact?review_key=secret&x=1');
    const s = state();
    const captured = captureKey(window, s as any);
    expect(captured).toBe(true);
    expect(s.key).toBe('secret');
    expect(window.location.search).toBe('?x=1');
  });

  it('captureKey honours a custom parameter name', () => {
    window.history.replaceState(null, '', '/?chiave=segreta');
    const s = state();
    expect(captureKey(window, s as any, 'chiave')).toBe(true);
    expect(s.key).toBe('segreta');
    expect(captureKey(window, state() as any)).toBe(false);
  });

  it('a page note records a revision with a null selector', () => {
    const s = state();
    const rev = pageNote(document, s as any, '  nota di pagina  ');
    expect(rev.selector).toBeNull();
    expect(rev.comment).toBe('nota di pagina');
    expect(s.revisions).toHaveLength(1);
  });

  it('send posts the payload with the review key and clears nothing itself', async () => {
    const s = state({ reviewer: 'Marco', key: 'segreta', revisions: [{ id: 'r1' }] });
    const fetchImpl = vi.fn(async () => ({
      status: 201,
      json: async () => ({ url: 'https://github.com/x/y/issues/1' }),
    }));
    const result = await sendRevisions('https://w.example', s as any, fetchImpl as any);
    expect(result.url).toContain('issues/1');
    const [endpoint, options] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(endpoint).toBe('https://w.example');
    expect((options.headers as Record<string, string>)['X-Review-Key']).toBe('segreta');
    expect(JSON.parse(options.body as string)).toEqual(buildPayload(s as any));
  });

  it('send throws on a non-201 response and keeps the revisions', async () => {
    const s = state({ reviewer: 'Marco', key: 'sbagliata', revisions: [{ id: 'r1' }] });
    const fetchImpl = vi.fn(async () => ({
      status: 401,
      json: async () => ({ code: 'invalid_key', error: 'Invalid review key' }),
    }));
    await expect(sendRevisions('https://w.example', s as any, fetchImpl as any))
      .rejects.toMatchObject({ message: 'Invalid review key', status: 401, code: 'invalid_key' });
    expect(s.revisions).toHaveLength(1);
  });

  it('store round-trips reviewer, key and revisions', () => {
    const s = state({ reviewer: 'Marco', key: 'k', revisions: [{ id: 'r1' }] });
    writeStore(localStorage, s as any);
    expect(readStore(localStorage)).toEqual({ reviewer: 'Marco', key: 'k', revisions: [{ id: 'r1' }] });
  });

  it('en and it define exactly the same keys', () => {
    expect(Object.keys(MESSAGES.it).sort()).toEqual(Object.keys(MESSAGES.en).sort());
  });

  it('resolveLang: explicit > html lang base > en', () => {
    expect(resolveLang('it', 'en')).toBe('it');
    expect(resolveLang('', 'it-IT')).toBe('it');
    expect(resolveLang('', 'de')).toBe('en');
    expect(resolveLang(undefined, '')).toBe('en');
  });
});

describe('review overlay UI', () => {
  function seed(revisions: unknown[] = []) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ reviewer: 'Marco', key: 'segreta', revisions }));
  }

  function enterReview() {
    document.querySelector<HTMLButtonElement>('[data-review-fab]')!.click();
  }

  beforeEach(() => {
    document.body.innerHTML = '';
    document.head.querySelectorAll('script[data-review-endpoint]').forEach((n) => n.remove());
    localStorage.clear();
    document.documentElement.classList.remove('review-on');
    document.documentElement.removeAttribute('lang');
    window.history.replaceState(null, '', '/');
  });

  it('a click inside the block being edited does not corrupt the stored original', () => {
    document.body.innerHTML = `<main><p id="p1">Testo originale con un po' di testo</p></main>`;
    seed();
    initReview(document, window);
    enterReview();
    const el = document.getElementById('p1')!;
    el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(document.querySelector('[data-review-edit-panel]')).toBeTruthy();
    expect(el.getAttribute('contenteditable')).toBe('plaintext-only');
    el.textContent = 'Testo modificato dal revisore';
    // Clicking inside the edited block (e.g. to move the caret) must not reopen the panel.
    el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(document.querySelectorAll('[data-review-edit-panel]')).toHaveLength(1);
    document.querySelector<HTMLButtonElement>('[data-review-save]')!.click();
    const stored = readStore(localStorage);
    expect(stored.revisions).toHaveLength(1);
    expect(stored.revisions[0].original).toBe("Testo originale con un po' di testo");
    expect(stored.revisions[0].proposed).toBe('Testo modificato dal revisore');
  });

  it('cancel restores inline markup instead of plain text', () => {
    document.body.innerHTML = `<main><p id="p1">Vedi <a href="/contatti">i contatti</a> per orari.</p></main>`;
    seed();
    initReview(document, window);
    enterReview();
    const el = document.getElementById('p1')!;
    el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    el.innerHTML = 'Testo riscritto senza link';
    document.querySelector<HTMLButtonElement>('[data-review-cancel]')!.click();
    expect(el.querySelector('a')).not.toBeNull();
    expect(el.innerHTML).toBe(`Vedi <a href="/contatti">i contatti</a> per orari.`);
  });

  it('deleting an applied revision restores the original markup', () => {
    document.body.innerHTML = `<main><p id="p1">Vedi <a href="/contatti">i contatti</a> per orari.</p></main>`;
    seed([{
      id: 'r1', path: '/', pageTitle: 't', selector: '#p1', section: '', tag: 'p',
      original: 'Vedi i contatti per orari.', proposed: 'Testo già modificato', comment: '', ts: 1,
    }]);
    initReview(document, window);
    const el = document.getElementById('p1')!;
    expect(el.textContent).toBe('Testo già modificato');
    expect(el.querySelector('a')).toBeNull(); // applied text flattens markup
    enterReview();
    document.querySelector<HTMLButtonElement>('[data-review-del]')!.click();
    expect(el.innerHTML).toBe(`Vedi <a href="/contatti">i contatti</a> per orari.`);
    expect(el.hasAttribute('data-review-edited')).toBe(false);
    expect(readStore(localStorage).revisions).toHaveLength(0);
  });

  it('a 401 clears the stored key so the key field comes back', async () => {
    document.body.innerHTML = `<main><p id="p1">Testo</p></main>
      <script type="module" src="/js/overlay.js" data-review-endpoint="https://w.example"></script>`;
    seed([{
      id: 'r1', path: '/', pageTitle: 't', selector: '#p1', section: '', tag: 'p',
      original: 'Testo', proposed: 'Nuovo', comment: '', ts: 1,
    }]);
    initReview(document, window);
    enterReview();
    vi.stubGlobal('fetch', vi.fn(async () => ({
      status: 401,
      json: async () => ({ code: 'invalid_key', error: 'Invalid review key' }),
    })));
    try {
      document.querySelector<HTMLButtonElement>('[data-review-send]')!.click();
      await vi.waitFor(() => {
        expect(document.querySelector('[data-review-main-panel] [data-review-key]')).toBeTruthy();
      });
      const status = document.querySelector('[data-review-main-panel] [data-review-status]')!;
      expect(status.textContent).toBe(MESSAGES.en['error.invalid_key']);
      expect(readStore(localStorage).key).toBe('');
      expect(readStore(localStorage).revisions).toHaveLength(1); // kept
    } finally {
      vi.unstubAllGlobals();
    }
  });
  const oneRevision = () => seed([{
    id: 'r1', path: '/', pageTitle: 't', selector: '#p1', section: '', tag: 'p',
    original: 'Text', proposed: 'New', comment: '', ts: 1,
  }]);

  function clickSend() {
    document.querySelector<HTMLButtonElement>('[data-review-send]')!.click();
  }

  it('renders italian when <html lang="it-IT">', () => {
    document.documentElement.lang = 'it-IT';
    document.body.innerHTML = `<main><p id="p1">Testo</p></main>`;
    initReview(document, window);
    enterReview();
    expect(document.querySelector('[data-review-main-panel]')!.textContent).toContain(MESSAGES.it['panel.title']);
    expect(document.querySelector('[data-review-fab]')!.textContent).toBe(MESSAGES.it['fab.label']);
  });

  it('renders english by default and never a raw key', () => {
    document.documentElement.lang = 'de';
    initReview(document, window);
    expect(document.querySelector('[data-review-fab]')!.textContent).toBe(MESSAGES.en['fab.label']);
    enterReview();
    const text = document.querySelector('[data-review-main-panel]')!.textContent!;
    expect(text).toContain(MESSAGES.en['panel.title']);
    expect(text).not.toMatch(/\b[a-z_]+\.[a-z_]+\b/);
  });

  it('renders stored section and tag as text, never as markup', () => {
    document.body.innerHTML = `<main><p id="p1">Text</p></main>`;
    seed([{
      id: 'r1', path: '/', pageTitle: '', selector: '#p1', section: '<img src=x onerror="window.__x=1">',
      tag: 'p', original: 'Text', proposed: 'New', comment: '', ts: 1,
    }, {
      id: 'r2', path: '/', pageTitle: '', selector: '#p1', section: '', tag: '<b id="tagx">t</b>',
      original: 'Text', proposed: 'New', comment: '', ts: 2,
    }]);
    initReview(document, window);
    enterReview();
    const panel = document.querySelector('[data-review-main-panel]')!;
    expect(panel.querySelector('img')).toBeNull();
    expect(panel.querySelector('#tagx')).toBeNull();
    expect(panel.textContent).toContain('<img src=x onerror="window.__x=1">');
    expect((window as any).__x).toBeUndefined();
  });

  it('options.messages overrides a single string', () => {
    initReview(document, window, { messages: { 'fab.label': 'Proof' } });
    expect(document.querySelector('[data-review-fab]')!.textContent).toBe('Proof');
    enterReview();
    expect(document.querySelector('[data-review-main-panel]')!.textContent).toContain(MESSAGES.en['panel.title']);
  });

  it('storageKey option isolates drafts', () => {
    document.body.innerHTML = `<main><p id="p1">Text</p></main>`;
    localStorage.setItem('custom', JSON.stringify({ reviewer: 'M', key: 'k', revisions: [] }));
    initReview(document, window, { storageKey: 'custom' });
    enterReview();
    document.getElementById('p1')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    document.getElementById('p1')!.textContent = 'Changed';
    document.querySelector<HTMLButtonElement>('[data-review-save]')!.click();
    expect(readStore(localStorage).revisions).toHaveLength(0);
    expect(readStore(localStorage, 'custom').revisions).toHaveLength(1);
  });

  it('script data attributes configure lang, key param and storage key', () => {
    window.history.replaceState(null, '', '/?chiave=abc');
    document.body.innerHTML = `<main><p id="p1">Testo</p></main>
      <script data-review-endpoint="" data-review-lang="it" data-review-key-param="chiave" data-review-storage-key="k"></script>`;
    initReview(document, window);
    expect(document.querySelector('[data-review-fab]')!.textContent).toBe(MESSAGES.it['fab.label']);
    expect(window.location.search).toBe('');
    expect(readStore(localStorage, 'k').key).toBe('abc');
    expect(readStore(localStorage).key).toBe('');
  });

  it('every css variable has a fallback', () => {
    initReview(document, window);
    const css = document.querySelector('style[data-review-ui]')!.textContent!;
    expect(css).toContain('var(--review-');
    expect(css).not.toMatch(/var\(--[a-z-]+\)/);
  });

  it('unknown error code or non-JSON response shows the generic message and keeps drafts', async () => {
    document.body.innerHTML = `<main><p id="p1">Text</p></main>
      <script data-review-endpoint="https://w.example"></script>`;
    oneRevision();
    initReview(document, window);
    enterReview();
    const generic = MESSAGES.en['error.send_failed'];
    try {
      vi.stubGlobal('fetch', vi.fn(async () => new Response('<html>error</html>', { status: 502 })));
      clickSend();
      await vi.waitFor(() => {
        expect(document.querySelector('[data-review-status]')!.textContent).toBe(generic);
      });
      expect(readStore(localStorage).revisions).toHaveLength(1);
      expect(document.querySelector<HTMLButtonElement>('[data-review-send]')!.disabled).toBe(false);

      vi.stubGlobal('fetch', vi.fn(async () => new Response(
        JSON.stringify({ code: 'brand_new_code', error: 'server text' }), { status: 400 },
      )));
      document.querySelector('[data-review-status]')!.textContent = '';
      clickSend();
      await vi.waitFor(() => {
        expect(document.querySelector('[data-review-status]')!.textContent).toBe(generic);
      });
      expect(readStore(localStorage).revisions).toHaveLength(1);
      expect(document.querySelector<HTMLButtonElement>('[data-review-send]')!.disabled).toBe(false);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('known error code is localized', async () => {
    document.body.innerHTML = `<main><p id="p1">Text</p></main>
      <script data-review-endpoint="https://w.example"></script>`;
    oneRevision();
    initReview(document, window, { lang: 'it' });
    enterReview();
    try {
      vi.stubGlobal('fetch', vi.fn(async () => new Response(
        JSON.stringify({ code: 'too_large', error: 'Submission too large' }), { status: 413 },
      )));
      clickSend();
      await vi.waitFor(() => {
        expect(document.querySelector('[data-review-status]')!.textContent).toBe(MESSAGES.it['error.too_large']);
      });
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('a successful send reports the issue link', async () => {
    document.body.innerHTML = `<main><p id="p1">Text</p></main>
      <script data-review-endpoint="https://w.example"></script>`;
    oneRevision();
    initReview(document, window);
    enterReview();
    try {
      vi.stubGlobal('fetch', vi.fn(async () => new Response(
        JSON.stringify({ url: 'https://github.com/owner/site/issues/1', number: 1 }), { status: 201 },
      )));
      clickSend();
      await vi.waitFor(() => {
        expect(document.querySelector('[data-review-status] a')?.getAttribute('href')).toBe('https://github.com/owner/site/issues/1');
      });
      expect(readStore(localStorage).revisions).toHaveLength(0);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
