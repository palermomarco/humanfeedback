// Cloudflare Worker: receives review submissions from the preview overlay and
// opens a GitHub issue. GITHUB_TOKEN and REVIEW_KEY are `wrangler secret` values.

import {
  buildIssue,
  isAllowedOrigin,
  parseOrigins,
  safeEqual,
  validatePayload,
} from './issue';
import type { IssueLang } from './messages';

export interface Env {
  GITHUB_TOKEN: string;
  REVIEW_KEY: string;
  GITHUB_REPO: string;
  ALLOWED_ORIGINS?: string;
  SITE_URL?: string;
  ISSUE_LABEL?: string;
  ISSUE_LANG?: string;
  GITHUB_API?: string;
}

const MAX_BODY = 1024 * 1024; // 1 MB

function json(data: unknown, status: number, origin?: string | null): Response {
  const headers: Record<string, string> = { 'Content-Type': 'application/json', 'Vary': 'Origin' };
  if (origin) headers['Access-Control-Allow-Origin'] = origin;
  return new Response(JSON.stringify(data), { status, headers });
}

function fail(code: string, error: string, status: number, origin?: string | null): Response {
  return json({ code, error }, status, origin);
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const origin = request.headers.get('Origin');
    const allowed = isAllowedOrigin(origin, parseOrigins(env.ALLOWED_ORIGINS));
    const notAllowed = () => fail('origin_not_allowed', 'Origin not allowed', 403);

    if (request.method === 'OPTIONS') {
      if (!allowed) return notAllowed();
      return new Response(null, {
        status: 204,
        headers: {
          'Access-Control-Allow-Origin': origin!,
          'Access-Control-Allow-Methods': 'POST',
          'Access-Control-Allow-Headers': 'Content-Type, X-Review-Key',
          'Vary': 'Origin',
        },
      });
    }

    const url = new URL(request.url);
    if (url.pathname !== '/' || request.method !== 'POST') {
      return fail('not_found', 'Not found', request.method === 'POST' ? 404 : 405, allowed ? origin : null);
    }
    if (!allowed) return notAllowed();

    const key = request.headers.get('X-Review-Key') ?? '';
    if (!env.REVIEW_KEY || !safeEqual(key, env.REVIEW_KEY)) {
      return fail('invalid_key', 'Invalid review key', 401, origin);
    }
    if (!env.GITHUB_REPO || !env.GITHUB_TOKEN) {
      console.error('GITHUB_REPO or GITHUB_TOKEN is not configured');
      return fail('misconfigured', 'Worker is not configured', 500, origin);
    }

    const contentLength = Number(request.headers.get('Content-Length') ?? '0');
    if (contentLength > MAX_BODY) {
      return fail('too_large', 'Submission too large', 413, origin);
    }

    let parsed: unknown;
    try {
      const text = await request.text();
      if (text.length > MAX_BODY) return fail('too_large', 'Submission too large', 413, origin);
      parsed = JSON.parse(text);
    } catch {
      return fail('invalid_format', 'Invalid format', 400, origin);
    }

    const validation = validatePayload(parsed);
    if (!validation.ok) {
      return fail(validation.code, validation.error, validation.code === 'too_many_revisions' ? 413 : 400, origin);
    }

    const lang: IssueLang = env.ISSUE_LANG === 'it' ? 'it' : 'en';
    let issue: { title: string; body: string };
    try {
      issue = buildIssue(validation.value, new Date(), { lang, siteUrl: env.SITE_URL || origin! });
    } catch {
      return fail('too_many_revisions', 'Too many changes in one submission', 413, origin);
    }

    const api = env.GITHUB_API ?? 'https://api.github.com';
    let gh: Response;
    try {
      gh = await fetch(`${api}/repos/${env.GITHUB_REPO}/issues`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${env.GITHUB_TOKEN}`,
          'Accept': 'application/vnd.github+json',
          'Content-Type': 'application/json',
          'X-GitHub-Api-Version': '2022-11-28',
          'User-Agent': 'redline-preview',
        },
        body: JSON.stringify({
          title: issue.title,
          body: issue.body,
          labels: [env.ISSUE_LABEL || 'content-review'],
        }),
      });
    } catch (error) {
      console.error('GitHub request failed:', error instanceof Error ? error.message : 'network');
      return fail('upstream_failed', 'Submission failed, try again later', 502, origin);
    }
    if (!gh.ok) {
      console.error('GitHub API error:', gh.status);
      return fail('upstream_failed', 'Submission failed, try again later', 502, origin);
    }
    const created = await gh.json() as { html_url?: string; number?: number };
    return json({ url: created.html_url ?? '', number: created.number ?? 0 }, 201, origin);
  },
};
