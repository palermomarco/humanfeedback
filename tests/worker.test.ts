import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ISSUE_MESSAGES, type IssueLang } from '../src/worker/messages';
import { buildIssue, buildIssues, isAllowedOrigin, parseOrigins, safeEqual, validatePayload } from '../src/worker/issue';
import worker from '../src/worker/index';

const PREVIEW = 'https://example-project--pr-12.web.app';
const ORIGINS = 'https://example-project--*.web.app,http://localhost:4321';
const IT = { lang: 'it', siteUrl: 'https://site.example' } as const;

function revision(overrides: Record<string, unknown> = {}) {
  return {
    id: 'r1', path: '/', pageTitle: 'Home', selector: '#main > p:nth-of-type(1)',
    section: 'Welcome', tag: 'p', original: 'Old text', proposed: 'New text',
    comment: '', ts: 1700000000000, ...overrides,
  };
}

function payload(overrides: Record<string, unknown> = {}) {
  return { reviewer: 'Marco', revisions: [revision()], ...overrides };
}

describe('isAllowedOrigin', () => {
  const patterns = parseOrigins(ORIGINS);

  it('accepts preview channels and local dev servers', () => {
    expect(isAllowedOrigin(PREVIEW, patterns)).toBe(true);
    expect(isAllowedOrigin('http://localhost:4321', patterns)).toBe(true);
  });

  it('rejects the live domain, plain http and look-alike hosts', () => {
    expect(isAllowedOrigin('https://example.com', patterns)).toBe(false);
    expect(isAllowedOrigin('http://example-project--pr-12.web.app', patterns)).toBe(false);
    expect(isAllowedOrigin('https://example-project--x.web.app.evil.com', patterns)).toBe(false);
    expect(isAllowedOrigin('https://other--chan.web.app', patterns)).toBe(false);
    expect(isAllowedOrigin(null, patterns)).toBe(false);
  });

  it('parseOrigins trims, drops trailing slashes and empties', () => {
    expect(parseOrigins(' https://a.example/ , ,http://localhost:4321 ')).toEqual(['https://a.example', 'http://localhost:4321']);
    expect(parseOrigins(undefined)).toEqual([]);
    expect(parseOrigins('')).toEqual([]);
  });

  it('wildcard matches one label fragment and nothing else', () => {
    const p = ['https://example-project--*.web.app'];
    expect(isAllowedOrigin('https://example-project--pr-12.web.app', p)).toBe(true);
    expect(isAllowedOrigin('https://example-project--pr-12.web.app.evil.com', p)).toBe(false);
    expect(isAllowedOrigin('https://evil-example-project--pr-12.web.app', p)).toBe(false);
    expect(isAllowedOrigin('https://example-project--pr-12Xweb.app', p)).toBe(false);
    expect(isAllowedOrigin('https://example-project--a.b.web.app', p)).toBe(false);
    expect(isAllowedOrigin(null, p)).toBe(false);
    expect(isAllowedOrigin('https://anything.example', [])).toBe(false);
  });
});

describe('validatePayload', () => {
  it('accepts a well-formed payload and trims strings', () => {
    const result = validatePayload(payload({ reviewer: '  Marco  ' }));
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.reviewer).toBe('Marco');
  });

  it('rejects missing reviewer, empty revisions and bad paths', () => {
    expect(validatePayload(payload({ reviewer: '' })).ok).toBe(false);
    expect(validatePayload(payload({ revisions: [] })).ok).toBe(false);
    expect(validatePayload(payload({ revisions: [revision({ path: 'https://x' })] })).ok).toBe(false);
    expect(validatePayload('nope')).toEqual({ ok: false, code: 'invalid_format', error: 'Invalid format' });
  });

  it('enforces field limits and rejects unknown keys', () => {
    expect(validatePayload(payload({ reviewer: 'x'.repeat(81) })).ok).toBe(false);
    expect(validatePayload(payload({ revisions: [revision({ original: 'x'.repeat(5001) })] })).ok).toBe(false);
    expect(validatePayload(payload({ revisions: [revision({ selector: 'x'.repeat(501) })] })).ok).toBe(false);
    expect(validatePayload(payload({ revisions: [revision({ evil: 1 })] })).ok).toBe(false);
    const tooMany = validatePayload(payload({ revisions: Array(301).fill(revision()) }));
    expect(tooMany.ok).toBe(false);
    if (!tooMany.ok) expect(tooMany.code).toBe('too_many_revisions');
  });
});

describe('validatePayload paths', () => {
  const bad = ['/\t/evil.example', '/\n/evil.example', '/\r/evil.example', '/\\evil.example', '/a\\b', '//evil.example', '///evil.example', '/\u007f', '/a\u0000b'];
  it.each(bad)('rejects path %j', (path) => {
    const result = validatePayload(payload({ revisions: [revision({ path })] }));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.code).toBe('invalid_payload');
  });

  it('accepts a normal path with query and hash', () => {
    expect(validatePayload(payload({ revisions: [revision({ path: '/guides/page?x=1#top' })] })).ok).toBe(true);
  });
});

describe('safeEqual', () => {
  it('compares strings constant-time style', () => {
    expect(safeEqual('abc', 'abc')).toBe(true);
    expect(safeEqual('abc', 'abd')).toBe(false);
    expect(safeEqual('abc', 'abcd')).toBe(false);
    expect(safeEqual('', '')).toBe(true);
  });
});

describe('buildIssue', () => {
  const now = new Date('2026-11-27T10:00:00Z');

  it('groups revisions by page and renders node references (it)', () => {
    const { title, body } = buildIssue(payload({
      revisions: [
        revision({ path: '/contatti', pageTitle: 'Contatti' }),
        revision({ id: 'r2', path: '/', proposed: 'Altro' }),
        revision({ id: 'r3', path: '/contatti', selector: null, section: '', tag: '', original: '', proposed: '', comment: 'Nota di pagina' }),
      ],
    }) as never, now, IT);
    expect(title).toBe('Revisione testi — Marco — 27/11/2026 (3 modifiche)');
    expect(body).toContain('## /contatti — Contatti');
    expect(body).toContain('Pagina: https://site.example/contatti');
    expect(body.indexOf('## /contatti')).toBeLessThan(body.indexOf('## / '));
    expect(body).toContain('- Nodo: `#main > p:nth-of-type(1)` (p)');
    expect(body).toContain('### 2. Nota sulla pagina');
    expect(body).toContain('<details><summary>Dati grezzi (JSON)</summary>');
    expect(body).toContain('**Originale**');
    expect(body).toContain('**Proposta**');
    expect(body).toContain('**Commento**');
  });

  it('uses the singular form for a single revision (it)', () => {
    const { title } = buildIssue(payload() as never, now, IT);
    expect(title).toContain('(1 modifica)');
    expect(title).not.toContain('modifiche');
  });

  it('fences content with a run longer than any backticks inside', () => {
    const { body } = buildIssue(payload({
      revisions: [revision({ proposed: 'code ```js\nx``` end' })],
    }) as never, now, IT);
    expect(body).toContain('````text');
  });

  it('keeps the raw JSON block when the body is small enough', () => {
    const { body } = buildIssue(payload({
      revisions: [revision({ original: 'x'.repeat(4000), proposed: 'y'.repeat(4000), comment: 'z'.repeat(2000) })],
    }) as never, now, IT);
    expect(body).toContain('<details>');
  });

  it('drops the raw JSON block above 60000 chars and keeps the readable body', () => {
    const revisions = Array.from({ length: 4 }, (_, i) => revision({
      id: `r${i}`, original: 'x'.repeat(5000), proposed: 'y'.repeat(5000), comment: 'z'.repeat(2000),
    }));
    const { body } = buildIssue(payload({ revisions }) as never, now, IT);
    expect(body.length).toBeLessThanOrEqual(60000);
    expect(body).not.toContain('<details>');
    expect(body).toContain('### 4.');
  });

  it('throws when even the readable body exceeds 65000 chars', () => {
    const revisions = Array.from({ length: 8 }, (_, i) => revision({
      id: `r${i}`, original: 'x'.repeat(5000), proposed: 'y'.repeat(5000), comment: 'z'.repeat(2000),
    }));
    expect(() => buildIssue(payload({ revisions }) as never, now, IT)).toThrow();
  });

  it('buildIssues splits by body size, repeats the page heading and keeps numbering across parts', () => {
    const revisions = Array.from({ length: 8 }, (_, i) => revision({
      id: `r${i}`, original: 'x'.repeat(5000), proposed: 'y'.repeat(5000), comment: 'z'.repeat(2000),
    }));
    const issues = buildIssues(payload({ revisions }) as never, now, IT);
    expect(issues.length).toBe(2);
    expect(issues.flatMap((issue) => issue.revisions.map((rev) => rev.id))).toEqual(revisions.map((rev) => rev.id));
    for (const issue of issues) {
      expect(issue.body.length).toBeLessThanOrEqual(65000);
      expect(issue.body).toContain('## / — Home');
      expect(issue.title).toContain(`(${issue.revisions.length} modifiche)`);
    }
    expect(issues[1].body).toContain(`### ${issues[0].revisions.length + 1}. Welcome`);
    const single = buildIssues(payload() as never, now, IT);
    expect(single).toHaveLength(1);
    expect(single[0].title).not.toContain('parte');
    expect(single[0].body).toBe(buildIssue(payload() as never, now, IT).body);
  });

  it('keeps multi-line section text out of heading position', () => {
    const { body } = buildIssue(payload({
      revisions: [revision({ section: 'Intro\n## Injected' })],
    }) as never, now, IT);
    expect(body.split('\n').some((line) => line.startsWith('## Injected'))).toBe(false);
    expect(body).toContain('### 1. Intro ## Injected');
  });

  it('neutralises @mentions in the title and intro', () => {
    const { title, body } = buildIssue(payload({ reviewer: '@octocat' }) as never, now, IT);
    expect(title).toContain('@\u200Boctocat');
    expect(title).not.toContain('@octocat');
    expect(body).toContain('**@\u200Boctocat**');
  });

  it('keeps a selector with backticks inside one code span', () => {
    const { body } = buildIssue(payload({
      revisions: [revision({ selector: 'a`b' })],
    }) as never, now, IT);
    expect(body).toContain('- Nodo: ``a`b`` (p)');
    const edge = buildIssue(payload({
      revisions: [revision({ selector: '`x`' })],
    }) as never, now, IT).body;
    expect(edge).toContain('- Nodo: `` `x` `` (p)');
  });

  it('keeps the submitted values in the raw JSON block', () => {
    const { body } = buildIssue(payload({
      reviewer: '@octocat', revisions: [revision({ section: 'Intro\n## Injected' })],
    }) as never, now, IT);
    expect(body).toContain('"reviewer": "@octocat"');
    expect(body).toContain('"section": "Intro\\n## Injected"');
  });

  it('english issue uses ISO date and english headings', () => {
    const { title, body } = buildIssue(payload() as never, new Date('2026-12-01T10:00:00Z'), { lang: 'en', siteUrl: 'https://site.example' });
    expect(title).toBe('Content review — Marco — 2026-12-01 (1 change)');
    expect(body).toContain('Page: https://site.example/');
    expect(body).toContain('**Original**');
    expect(body).toContain('**Proposed**');
  });
  describe('element notes', () => {
    const note = (o: Record<string, unknown> = {}) => revision({
      selector: 'main > img:nth-of-type(1)', tag: 'img', section: 'Hero', original: '', proposed: '', comment: 'Wrong photo', ...o,
    });

    it('renders a comment-only revision on an element as a note (en)', () => {
      const { body } = buildIssue(payload({ revisions: [note()] }) as never, now, { lang: 'en', siteUrl: 'https://site.example' });
      expect(body).toContain('### 1. Hero');
      expect(body).toContain('- Note on element: `main > img:nth-of-type(1)` (img)');
      expect(body).toContain('**Comment**');
      expect(body).toContain('Wrong photo');
      expect(body).not.toContain('**Original**');
      expect(body).not.toContain('**Proposed**');
    });

    it('renders it in Italian and falls back to an element heading without a section', () => {
      const { body } = buildIssue(payload({ revisions: [note({ section: '' })] }) as never, now, IT);
      expect(body).toContain("### 1. Nota sull'elemento");
      expect(body).toContain("- Nota sull'elemento: `main > img:nth-of-type(1)` (img)");
      expect(body).not.toContain('**Originale**');
    });

    it('keeps page-level notes and real text diffs unchanged', () => {
      const { body } = buildIssue(payload({
        revisions: [note({ selector: null, tag: '', section: '' }), revision()],
      }) as never, now, { lang: 'en', siteUrl: 'https://site.example' });
      expect(body).toContain('### 1. Page note');
      expect(body).not.toContain('Note on element');
      expect(body).toContain('**Original**');
    });

    it('neutralises markdown and mentions in the comment, selector, tag and section', () => {
      const { body } = buildIssue(payload({
        revisions: [note({
          selector: 'img[alt="`x`"]\n# injected', tag: '@evil', section: '@team\n## fake', comment: '```\n@admin ## closed\n```\n<script>',
        })],
      }) as never, now, { lang: 'en', siteUrl: 'https://site.example' });
      expect(body).toContain('- Note on element: ``img[alt="`x`"] # injected`` (@\u200Bevil)');
      expect(body).toContain('### 1. @\u200Bteam ## fake');
      expect(body).not.toMatch(/^## fake/m);
      expect(body).not.toMatch(/^# injected/m);
      // the comment sits inside a fence longer than any backtick run it contains
      expect(body).toContain('````text\n```\n@admin ## closed\n```\n<script>\n````');
    });
  });
});

describe('worker fetch handler', () => {
  const env = {
    GITHUB_TOKEN: 'tok', REVIEW_KEY: 'secret', GITHUB_REPO: 'owner/site',
    ALLOWED_ORIGINS: ORIGINS, SITE_URL: 'https://site.example', ISSUE_LANG: 'it', ISSUE_LABEL: 'revisione-testi',
  };

  function post(body: unknown, headers: Record<string, string> = {}) {
    return new Request('https://worker.example/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Origin': PREVIEW, 'X-Review-Key': 'secret', ...headers },
      body: JSON.stringify(body),
    });
  }

  function stubGithub() {
    const spy = vi.fn(async () => new Response(JSON.stringify({
      html_url: 'https://github.com/owner/site/issues/7', number: 7,
    }), { status: 201 }));
    vi.stubGlobal('fetch', spy);
    return spy;
  }

  it('answers CORS preflight for allowed origins only', async () => {
    const ok = await worker.fetch(new Request('https://worker.example/', {
      method: 'OPTIONS', headers: { Origin: PREVIEW },
    }), env);
    expect(ok.status).toBe(204);
    expect(ok.headers.get('Access-Control-Allow-Origin')).toBe(PREVIEW);
    const bad = await worker.fetch(new Request('https://worker.example/', {
      method: 'OPTIONS', headers: { Origin: 'https://evil.com' },
    }), env);
    expect(bad.status).toBe(403);
  });

  it('rejects disallowed origins and wrong keys', async () => {
    const bad = await worker.fetch(post(payload(), { Origin: 'https://evil.com' }), env);
    expect(bad.status).toBe(403);
    expect((await bad.json() as { code: string }).code).toBe('origin_not_allowed');
    const wrongKey = await worker.fetch(post(payload(), { 'X-Review-Key': 'nope' }), env);
    expect(wrongKey.status).toBe(401);
    expect((await wrongKey.json() as { code: string }).code).toBe('invalid_key');
  });

  it('rejects invalid payloads with a code and an english message', async () => {
    const res = await worker.fetch(post({ reviewer: '', revisions: [] }), env);
    expect(res.status).toBe(400);
    const data = await res.json() as { code: string; error: string };
    expect(data.code).toBe('invalid_payload');
    expect(data.error).toBeTruthy();
  });

  it('rejects malformed JSON and too many revisions with their codes', async () => {
    const bad = await worker.fetch(new Request('https://worker.example/', {
      method: 'POST', headers: { Origin: PREVIEW, 'X-Review-Key': 'secret' }, body: '{nope',
    }), env);
    expect(bad.status).toBe(400);
    expect((await bad.json() as { code: string }).code).toBe('invalid_format');
    const many = await worker.fetch(post(payload({ revisions: Array(1001).fill(revision()) })), env);
    expect(many.status).toBe(413);
    expect((await many.json() as { code: string }).code).toBe('too_many_revisions');
  });

  it('creates the GitHub issue and returns its url on success', async () => {
    const fetchSpy = stubGithub();
    try {
      const res = await worker.fetch(post(payload()), env);
      expect(res.status).toBe(201);
      expect(await res.json()).toEqual({ url: 'https://github.com/owner/site/issues/7', number: 7 });
      const [url, options] = fetchSpy.mock.calls[0] as unknown as [string, RequestInit];
      expect(url).toBe('https://api.github.com/repos/owner/site/issues');
      const headers = options.headers as Record<string, string>;
      expect(headers['Authorization']).toBe('Bearer tok');
      expect(headers['X-GitHub-Api-Version']).toBe('2022-11-28');
      expect(headers['User-Agent']).toBe('humanfeedback');
      const sent = JSON.parse(options.body as string);
      expect(sent.labels).toEqual(['revisione-testi']);
      expect(sent.title).toContain('Revisione testi — Marco');
      expect(sent.body).toContain('Pagina: https://site.example/');
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('maps a GitHub failure to 502 without leaking the token', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('bad', { status: 422 })));
    try {
      const res = await worker.fetch(post(payload()), env);
      expect(res.status).toBe(502);
      const text = JSON.stringify(await res.json());
      expect(text).toContain('upstream_failed');
      expect(text).not.toContain('tok');
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('refuses to call GitHub when GITHUB_REPO is unset', async () => {
    const fetchSpy = stubGithub();
    try {
      const res = await worker.fetch(post(payload()), { ...env, GITHUB_REPO: '' });
      expect(res.status).toBe(500);
      expect((await res.json() as { code: string }).code).toBe('misconfigured');
      expect(fetchSpy).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('refuses to call GitHub when GITHUB_TOKEN is unset', async () => {
    const fetchSpy = stubGithub();
    try {
      const res = await worker.fetch(post(payload()), { ...env, GITHUB_TOKEN: '' });
      expect(res.status).toBe(500);
      expect((await res.json() as { code: string }).code).toBe('misconfigured');
      expect(fetchSpy).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('sends Vary: Origin on success and on error responses', async () => {
    const fetchSpy = stubGithub();
    try {
      const ok = await worker.fetch(post(payload()), env);
      expect(ok.status).toBe(201);
      expect(ok.headers.get('Vary')).toBe('Origin');
      const denied = await worker.fetch(post(payload(), { 'X-Review-Key': 'nope' }), env);
      expect(denied.status).toBe(401);
      expect(denied.headers.get('Vary')).toBe('Origin');
    } finally {
      vi.unstubAllGlobals();
      void fetchSpy;
    }
  });

  const big = (n: number, from = 0) => Array.from({ length: n }, (_, i) => revision({
    id: `r${i + from}`, original: 'x'.repeat(5000), proposed: 'y'.repeat(5000), comment: 'z'.repeat(2000),
  }));

  function stubGithubCounting() {
    let n = 0;
    const spy = vi.fn(async () => {
      n += 1;
      return new Response(JSON.stringify({ html_url: `https://github.com/owner/site/issues/${n}`, number: n }), { status: 201 });
    });
    vi.stubGlobal('fetch', spy);
    return spy;
  }

  it('splits a submission too large for one issue into parts and returns every url', async () => {
    const fetchSpy = stubGithubCounting();
    try {
      const res = await worker.fetch(post(payload({ revisions: big(8) })), env);
      expect(res.status).toBe(201);
      expect(await res.json()).toEqual({
        url: 'https://github.com/owner/site/issues/1', number: 1,
        urls: ['https://github.com/owner/site/issues/1', 'https://github.com/owner/site/issues/2'],
      });
      expect(fetchSpy).toHaveBeenCalledTimes(2);
      const titles = fetchSpy.mock.calls.map((call) => JSON.parse((call as unknown as [string, RequestInit])[1].body as string).title);
      expect(titles[0]).toContain('parte 1 di 2');
      expect(titles[1]).toContain('parte 2 di 2');
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('accepts more than 300 revisions on POST /, and the largest 1 MB submission stays within 20 parts', async () => {
    stubGithubCounting();
    try {
      const many = Array.from({ length: 400 }, (_, i) => revision({ id: `r${i}` }));
      expect((await worker.fetch(post(payload({ revisions: many })), env)).status).toBe(201);
      const huge = payload({ revisions: big(84) });
      expect(JSON.stringify(huge).length).toBeLessThan(1024 * 1024);
      expect(buildIssues(huge as never, new Date(), IT).length).toBeLessThanOrEqual(20);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('with REVIEWS, a retry after a failed part skips the parts already delivered', async () => {
    const kv = new Map<string, string>();
    const REVIEWS = {
      get: vi.fn(async (k: string) => kv.get(k) ?? null),
      put: vi.fn(async (k: string, v: string) => { kv.set(k, v); }),
    };
    let calls = 0;
    const fetchSpy = vi.fn(async () => {
      calls += 1;
      if (calls === 2) return new Response('down', { status: 502 });
      return new Response(JSON.stringify({ html_url: `https://github.com/owner/site/issues/${calls}`, number: calls }), { status: 201 });
    });
    vi.stubGlobal('fetch', fetchSpy);
    try {
      const first = await worker.fetch(post(payload({ revisions: big(8) })), { ...env, REVIEWS });
      expect(first.status).toBe(502);
      expect(fetchSpy).toHaveBeenCalledTimes(2);
      const retry = await worker.fetch(post(payload({ revisions: big(8) })), { ...env, REVIEWS });
      expect(retry.status).toBe(201);
      expect(fetchSpy).toHaveBeenCalledTimes(3); // part 1 remembered, only part 2 created again
      expect((await retry.json() as { urls: string[] }).urls).toEqual([
        'https://github.com/owner/site/issues/1', 'https://github.com/owner/site/issues/3',
      ]);
      // A changed revision is a new part: it is not mistaken for the remembered one.
      const edited = big(8);
      edited[0].ts = 1;
      await worker.fetch(post(payload({ revisions: edited })), { ...env, REVIEWS });
      expect(fetchSpy).toHaveBeenCalledTimes(4);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('rejects a declared Content-Length over 1 MB', async () => {
    const res = await worker.fetch(post(payload(), { 'Content-Length': String(1024 * 1024 + 1) }), env);
    expect(res.status).toBe(413);
    expect((await res.json() as { code: string }).code).toBe('too_large');
  });

  it('rejects a body over 1 MB with no or a lying Content-Length', async () => {
    const big = JSON.stringify({ reviewer: 'x'.repeat(1024 * 1024 + 10) });
    const bare = new Request('https://worker.example/', {
      method: 'POST', headers: { Origin: PREVIEW, 'X-Review-Key': 'secret' }, body: big,
    });
    const first = await worker.fetch(bare, env);
    expect(first.status).toBe(413);
    expect((await first.json() as { code: string }).code).toBe('too_large');
    const lying = new Request('https://worker.example/', {
      method: 'POST', headers: { Origin: PREVIEW, 'X-Review-Key': 'secret', 'Content-Length': '10' }, body: big,
    });
    const second = await worker.fetch(lying, env);
    expect(second.status).toBe(413);
    expect((await second.json() as { code: string }).code).toBe('too_large');
  });

  it('answers 401 when REVIEW_KEY is unset, even for an empty key', async () => {
    const fetchSpy = stubGithub();
    try {
      const res = await worker.fetch(post(payload(), { 'X-Review-Key': '' }), { ...env, REVIEW_KEY: '' });
      expect(res.status).toBe(401);
      expect((await res.json() as { code: string }).code).toBe('invalid_key');
      expect(fetchSpy).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('answers 405 for GET / and 404 for POST on another path', async () => {
    const get = await worker.fetch(new Request('https://worker.example/', { headers: { Origin: PREVIEW } }), env);
    expect(get.status).toBe(405);
    const other = await worker.fetch(new Request('https://worker.example/other', {
      method: 'POST', headers: { Origin: PREVIEW, 'X-Review-Key': 'secret' }, body: '{}',
    }), env);
    expect(other.status).toBe(404);
  });

  it('denies every origin when ALLOWED_ORIGINS is unset', async () => {
    const { ALLOWED_ORIGINS: _omit, ...open } = env;
    const res = await worker.fetch(post(payload()), open);
    expect(res.status).toBe(403);
    expect((await res.json() as { code: string }).code).toBe('origin_not_allowed');
  });

  it('falls back to the request origin when SITE_URL is unset', async () => {
    const fetchSpy = stubGithub();
    try {
      const { SITE_URL: _omit, ...noSite } = env;
      await worker.fetch(post(payload()), noSite);
      const [, options] = fetchSpy.mock.calls[0] as unknown as [string, RequestInit];
      expect(JSON.parse(options.body as string).body).toContain(`Pagina: ${PREVIEW}/`);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('every issue language has the same keys and placeholders, and its own date format', () => {
    const placeholders = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort();
    for (const [lang, messages] of Object.entries(ISSUE_MESSAGES)) {
      expect(Object.keys(messages), lang).toEqual(Object.keys(ISSUE_MESSAGES.en));
      for (const [key, text] of Object.entries(ISSUE_MESSAGES.en)) expect(placeholders(messages[key]), `${lang} ${key}`).toEqual(placeholders(text));
    }
    const title = (lang: IssueLang) => buildIssue(payload() as never, new Date('2026-07-04T10:00:00Z'), { lang, siteUrl: 'https://site.example' }).title;
    expect(title('de')).toContain('— 04.07.2026 (');
    expect(title('fr')).toContain('— 04/07/2026 (');
    expect(title('en')).toContain('— 2026-07-04 (');
    expect(title('ja')).toContain('— 2026/07/04 (');
    expect(title('ar')).toContain('— 04/07/2026 (');
  });

  it('ISSUE_LANG selects any built-in language', async () => {
    const fetchSpy = stubGithub();
    try {
      await worker.fetch(post(payload()), { ...env, ISSUE_LANG: 'de' });
      const [, options] = fetchSpy.mock.calls[0] as unknown as [string, RequestInit];
      expect(JSON.parse(options.body as string).title.startsWith('Textprüfung')).toBe(true);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('unknown ISSUE_LANG falls back to en and default label applies', async () => {
    const fetchSpy = stubGithub();
    try {
      const { ISSUE_LABEL: _omit, ...noLabel } = env;
      await worker.fetch(post(payload()), { ...noLabel, ISSUE_LANG: 'nl' });
      const [, options] = fetchSpy.mock.calls[0] as unknown as [string, RequestInit];
      const sent = JSON.parse(options.body as string);
      expect(sent.title.startsWith('Content review')).toBe(true);
      expect(sent.labels).toEqual(['content-review']);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe('worker webhook destination', () => {
  const HOOK = 'https://hooks.example/services/T000/B000/SECRETPART';
  const base = { REVIEW_KEY: 'secret', ALLOWED_ORIGINS: ORIGINS, SITE_URL: 'https://site.example' };
  const both = { ...base, GITHUB_TOKEN: 'ghtok', GITHUB_REPO: 'owner/site', WEBHOOK_URL: HOOK };

  function post(body: unknown = payload()) {
    return new Request('https://worker.example/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Origin': PREVIEW, 'X-Review-Key': 'secret' },
      body: JSON.stringify(body),
    });
  }

  // Routes by URL: GitHub issues vs the webhook. Each can be told to answer 2xx, non-2xx or throw.
  function stub(opts: { github?: 'ok' | 'fail'; webhook?: 'ok' | 'fail' | 'throw' } = {}) {
    const spy = vi.fn(async (url: string) => {
      if (url === HOOK) {
        if (opts.webhook === 'throw') throw new Error(`boom ${HOOK}`);
        return new Response('x', { status: opts.webhook === 'fail' ? 500 : 200 });
      }
      if (opts.github === 'fail') return new Response('bad', { status: 422 });
      return new Response(JSON.stringify({ html_url: 'https://github.com/owner/site/issues/7', number: 7 }), { status: 201 });
    });
    vi.stubGlobal('fetch', spy);
    vi.spyOn(console, 'error').mockImplementation(() => {});
    return spy;
  }

  const hookCalls = (spy: ReturnType<typeof stub>) => spy.mock.calls.filter((c) => c[0] === HOOK);

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('webhook text is escaped for Slack as a whole; title, body and the structured fields stay raw', async () => {
    const spy = stub();
    const evil = payload();
    evil.reviewer = '<!channel> & co';
    evil.revisions[0].comment = 'ping <!here> and <https://evil.example|your bank> &amp;';
    const res = await worker.fetch(post(evil), { ...base, WEBHOOK_URL: HOOK });
    expect(res.status).toBe(201);
    const sent = JSON.parse((hookCalls(spy)[0] as unknown as [string, RequestInit])[1].body as string);
    expect(sent.text).not.toMatch(/[<>]/);
    expect(sent.text).toContain('&lt;!channel&gt; &amp; co');
    expect(sent.text).toContain('&lt;https://evil.example|your bank&gt; &amp;amp;');
    expect(sent.title).toContain('<!channel> & co');
    expect(sent.body).toContain('<!here>');
    expect(sent.reviewer).toBe('<!channel> & co');
    expect(sent.revisions[0].comment).toContain('<!here>');
  });

  it('webhook only: posts title, text, body, reviewer, siteUrl and revisions', async () => {
    const spy = stub();
    const res = await worker.fetch(post(), { ...base, WEBHOOK_URL: HOOK });
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ webhook: true });
    expect(spy).toHaveBeenCalledTimes(1);
    const [, init] = hookCalls(spy)[0] as unknown as [string, RequestInit];
    expect(init.method).toBe('POST');
    expect((init.headers as Record<string, string>)['Content-Type']).toBe('application/json');
    expect(init.signal).toBeInstanceOf(AbortSignal);
    const sent = JSON.parse(init.body as string);
    expect(Object.keys(sent).sort()).toEqual(['body', 'reviewer', 'revisions', 'siteUrl', 'text', 'title']);
    expect(sent.text).toBe(`${sent.title}\n\n${sent.body}`.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'));
    expect(sent.title).toContain('Content review — Marco');
    expect(sent.reviewer).toBe('Marco');
    expect(sent.siteUrl).toBe('https://site.example');
    expect(sent.revisions).toHaveLength(1);
    expect(sent.revisions[0].original).toBe('Old text');
  });

  it('never puts the review key or the GitHub token in the webhook body', async () => {
    const spy = stub();
    await worker.fetch(post(), both);
    const [, init] = hookCalls(spy)[0] as unknown as [string, RequestInit];
    expect(init.body as string).not.toContain('secret');
    expect(init.body as string).not.toContain('ghtok');
    expect(JSON.stringify(init.headers)).not.toContain('ghtok');
  });

  it('webhook only: a non-2xx answer is 502 webhook_failed without leaking the URL', async () => {
    stub({ webhook: 'fail' });
    const res = await worker.fetch(post(), { ...base, WEBHOOK_URL: HOOK });
    expect(res.status).toBe(502);
    const text = JSON.stringify(await res.json());
    expect(text).toContain('webhook_failed');
    expect(text).not.toContain('SECRETPART');
  });

  it('webhook only: a thrown call (timeout, network) is 502 webhook_failed and logs no URL', async () => {
    stub({ webhook: 'throw' });
    const res = await worker.fetch(post(), { ...base, WEBHOOK_URL: HOOK });
    expect(res.status).toBe(502);
    expect((await res.json() as { code: string }).code).toBe('webhook_failed');
    expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain('SECRETPART');
  });

  it('both: GitHub goes first and the answer carries webhook: true', async () => {
    const spy = stub();
    const res = await worker.fetch(post(), both);
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ url: 'https://github.com/owner/site/issues/7', number: 7, webhook: true });
    expect(spy.mock.calls.map((c) => c[0])).toEqual(['https://api.github.com/repos/owner/site/issues', HOOK]);
  });

  it('both: a failing webhook after the issue was created stays a success with webhook: false', async () => {
    for (const webhook of ['fail', 'throw'] as const) {
      stub({ webhook });
      const res = await worker.fetch(post(), both);
      expect(res.status).toBe(201);
      expect(await res.json()).toEqual({ url: 'https://github.com/owner/site/issues/7', number: 7, webhook: false });
      vi.unstubAllGlobals();
      vi.restoreAllMocks();
    }
  });

  it('both: a GitHub failure is 502 upstream_failed and the webhook is not called', async () => {
    const spy = stub({ github: 'fail' });
    const res = await worker.fetch(post(), both);
    expect(res.status).toBe(502);
    expect((await res.json() as { code: string }).code).toBe('upstream_failed');
    expect(hookCalls(spy)).toHaveLength(0);
  });

  it('GitHub only keeps the original response shape', async () => {
    stub();
    const res = await worker.fetch(post(), { ...base, GITHUB_TOKEN: 'ghtok', GITHUB_REPO: 'owner/site' });
    expect(await res.json()).toEqual({ url: 'https://github.com/owner/site/issues/7', number: 7 });
  });

  it('is misconfigured with no destination, a half-set GitHub pair, or a non-https/malformed webhook', async () => {
    const cases: Record<string, string>[] = [
      {},
      { GITHUB_REPO: 'owner/site' },
      { GITHUB_TOKEN: 'ghtok' },
      { GITHUB_REPO: 'owner/site', WEBHOOK_URL: HOOK },
      { WEBHOOK_URL: 'http://hooks.example/x' },
      { WEBHOOK_URL: 'ftp://hooks.example/x' },
      { WEBHOOK_URL: 'not a url' },
      { GITHUB_REPO: 'owner/site', GITHUB_TOKEN: 'ghtok', WEBHOOK_URL: 'http://hooks.example/x' },
    ];
    for (const extra of cases) {
      const spy = stub();
      const res = await worker.fetch(post(), { ...base, ...extra });
      expect(res.status, JSON.stringify(extra)).toBe(500);
      expect((await res.json() as { code: string }).code).toBe('misconfigured');
      expect(spy).not.toHaveBeenCalled();
      vi.unstubAllGlobals();
      vi.restoreAllMocks();
    }
  });
});

describe('worker share links', () => {
  const kvStore = new Map<string, { value: string; ttl?: number }>();
  const REVIEWS = {
    get: vi.fn(async (key: string) => kvStore.get(key)?.value ?? null),
    put: vi.fn(async (key: string, value: string, options?: { expirationTtl?: number }) => {
      kvStore.set(key, { value, ttl: options?.expirationTtl });
    }),
  };
  const env = {
    GITHUB_TOKEN: 'tok', REVIEW_KEY: 'secret', GITHUB_REPO: 'owner/site',
    ALLOWED_ORIGINS: ORIGINS, REVIEWS,
  };

  beforeEach(() => {
    kvStore.clear();
    REVIEWS.get.mockClear();
    REVIEWS.put.mockClear();
  });

  function share(body: unknown, headers: Record<string, string> = {}, raw?: string) {
    return new Request('https://worker.example/share', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Origin': PREVIEW, 'X-Review-Key': 'secret', ...headers },
      body: raw ?? JSON.stringify(body),
    });
  }

  function read(id: string, origin: string | null = PREVIEW) {
    return new Request(`https://worker.example/r/${id}`, { headers: origin ? { Origin: origin } : {} });
  }

  async function code(res: Response) {
    return (await res.json() as { code: string }).code;
  }

  it('POST /share stores the validated payload for 90 days and returns a 20-char id', async () => {
    const githubSpy = vi.fn();
    vi.stubGlobal('fetch', githubSpy);
    try {
      const res = await worker.fetch(share(payload({ reviewer: '  Marco  ' })), env);
      expect(res.status).toBe(201);
      expect(res.headers.get('Access-Control-Allow-Origin')).toBe(PREVIEW);
      const { id } = await res.json() as { id: string };
      expect(id).toMatch(/^[a-z2-7]{20}$/);
      const [key, value, options] = REVIEWS.put.mock.calls[0] as unknown as [string, string, { expirationTtl: number }];
      expect(key).toBe(`share:${id}`);
      expect(options.expirationTtl).toBe(90 * 24 * 60 * 60);
      expect(JSON.parse(value).reviewer).toBe('Marco');
      expect(githubSpy).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('POST /share needs no GitHub configuration', async () => {
    const res = await worker.fetch(share(payload()), { ...env, GITHUB_REPO: '', GITHUB_TOKEN: '' });
    expect(res.status).toBe(201);
  });

  it('POST /share enforces origin, key, size and validation like POST /', async () => {
    expect((await worker.fetch(share(payload(), { Origin: 'https://evil.com' }), env)).status).toBe(403);
    const wrongKey = await worker.fetch(share(payload(), { 'X-Review-Key': 'nope' }), env);
    expect(wrongKey.status).toBe(401);
    expect(await code(wrongKey)).toBe('invalid_key');
    expect((await worker.fetch(share(payload(), { 'X-Review-Key': '' }), { ...env, REVIEW_KEY: '' })).status).toBe(401);
    const declared = await worker.fetch(share(payload(), { 'Content-Length': String(1024 * 1024 + 1) }), env);
    expect(declared.status).toBe(413);
    expect(await code(declared)).toBe('too_large');
    const big = await worker.fetch(share(null, {}, JSON.stringify({ reviewer: 'x'.repeat(1024 * 1024 + 10) })), env);
    expect(big.status).toBe(413);
    const malformed = await worker.fetch(share(null, {}, '{nope'), env);
    expect(malformed.status).toBe(400);
    expect(await code(malformed)).toBe('invalid_format');
    const invalid = await worker.fetch(share({ reviewer: '', revisions: [] }), env);
    expect(invalid.status).toBe(400);
    expect(await code(invalid)).toBe('invalid_payload');
    const many = await worker.fetch(share(payload({ revisions: Array(301).fill(revision()) })), env);
    expect(many.status).toBe(413);
    expect(await code(many)).toBe('too_many_revisions');
    expect(REVIEWS.put).not.toHaveBeenCalled();
  });

  it('POST /share answers 501 without the REVIEWS binding', async () => {
    const { REVIEWS: _omit, ...noKv } = env;
    const res = await worker.fetch(share(payload()), noKv);
    expect(res.status).toBe(501);
    expect(await code(res)).toBe('share_unavailable');
  });

  it('GET /r/<id> returns the stored payload with CORS headers', async () => {
    const created = await worker.fetch(share(payload()), env);
    const { id } = await created.json() as { id: string };
    const res = await worker.fetch(read(id), env);
    expect(res.status).toBe(200);
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe(PREVIEW);
    expect(res.headers.get('Vary')).toBe('Origin');
    expect(await res.json()).toEqual(payload());
  });

  it('GET /r/<id> needs no key but rejects disallowed or missing origins', async () => {
    const created = await worker.fetch(share(payload()), env);
    const { id } = await created.json() as { id: string };
    expect((await worker.fetch(read(id, 'https://evil.com'), env)).status).toBe(403);
    const none = await worker.fetch(read(id, null), env);
    expect(none.status).toBe(403);
    expect(await code(none)).toBe('origin_not_allowed');
  });

  it('GET /r/<id> answers 404 for malformed ids without touching KV, and for missing ones', async () => {
    for (const bad of ['short', 'A'.repeat(20), 'a'.repeat(21), '1'.repeat(20), `${'a'.repeat(19)}.`]) {
      const res = await worker.fetch(read(bad), env);
      expect(res.status).toBe(404);
      expect(await code(res)).toBe('share_not_found');
    }
    expect(REVIEWS.get).not.toHaveBeenCalled();
    const missing = await worker.fetch(read('a'.repeat(20)), env);
    expect(missing.status).toBe(404);
    expect(await code(missing)).toBe('share_not_found');
    expect(REVIEWS.get).toHaveBeenCalledWith(`share:${'a'.repeat(20)}`);
  });

  it('GET /r/<id> answers 501 without the binding', async () => {
    const { REVIEWS: _omit, ...noKv } = env;
    const res = await worker.fetch(read('a'.repeat(20)), noKv);
    expect(res.status).toBe(501);
    expect(await code(res)).toBe('share_unavailable');
  });

  it('GET /r/<id> answers every status with Cache-Control: no-store', async () => {
    const created = await worker.fetch(share(payload()), env);
    const { id } = await created.json() as { id: string };
    const { REVIEWS: _omit, ...noKv } = env;
    const responses = [
      await worker.fetch(read(id), env),
      await worker.fetch(read('a'.repeat(20)), env),
      await worker.fetch(read('bad'), env),
      await worker.fetch(read(id, 'https://evil.com'), env),
      await worker.fetch(read(id), noKv),
    ];
    expect(responses.map((res) => res.status)).toEqual([200, 404, 404, 403, 501]);
    for (const res of responses) expect(res.headers.get('Cache-Control')).toBe('no-store');
  });

  it('preflight advertises GET and POST', async () => {
    const res = await worker.fetch(new Request('https://worker.example/share', {
      method: 'OPTIONS', headers: { Origin: PREVIEW },
    }), env);
    expect(res.headers.get('Access-Control-Allow-Methods')).toBe('GET, POST');
  });
});
