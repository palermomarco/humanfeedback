import { beforeEach, describe, expect, it, vi } from 'vitest';
import { buildIssue, isAllowedOrigin, parseOrigins, safeEqual, validatePayload } from '../src/worker/issue';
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
    const many = await worker.fetch(post(payload({ revisions: Array(301).fill(revision()) })), env);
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
      expect(headers['User-Agent']).toBe('fixthis');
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

  it('answers 413 when the issue body is too large for GitHub', async () => {
    const fetchSpy = stubGithub();
    try {
      const revisions = Array.from({ length: 8 }, (_, i) => revision({
        id: `r${i}`, original: 'x'.repeat(5000), proposed: 'y'.repeat(5000), comment: 'z'.repeat(2000),
      }));
      const res = await worker.fetch(post(payload({ revisions })), env);
      expect(res.status).toBe(413);
      expect((await res.json() as { code: string }).code).toBe('too_many_revisions');
      expect(fetchSpy).not.toHaveBeenCalled();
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

  it('unknown ISSUE_LANG falls back to en and default label applies', async () => {
    const fetchSpy = stubGithub();
    try {
      const { ISSUE_LABEL: _omit, ...noLabel } = env;
      await worker.fetch(post(payload()), { ...noLabel, ISSUE_LANG: 'de' });
      const [, options] = fetchSpy.mock.calls[0] as unknown as [string, RequestInit];
      const sent = JSON.parse(options.body as string);
      expect(sent.title.startsWith('Content review')).toBe(true);
      expect(sent.labels).toEqual(['content-review']);
    } finally {
      vi.unstubAllGlobals();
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
