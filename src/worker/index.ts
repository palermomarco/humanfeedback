// Fetch handler: receives review submissions from the preview overlay and opens
// a GitHub issue and/or posts to a webhook. Standard Web APIs only, so it runs
// on Workers and Node 20+ (Deno and Bun are untested). GITHUB_TOKEN, REVIEW_KEY and WEBHOOK_URL
// are secrets (a webhook URL often embeds its own token).

import {
  buildIssues,
  isAllowedOrigin,
  parseOrigins,
  safeEqual,
  validatePayload,
} from './issue.js';
import type { Issue, Payload } from './issue.js';
import { ISSUE_MESSAGES, type IssueLang } from './messages.js';

export interface Env {
  GITHUB_TOKEN?: string;
  REVIEW_KEY: string;
  GITHUB_REPO?: string;
  WEBHOOK_URL?: string;
  ALLOWED_ORIGINS?: string;
  SITE_URL?: string;
  ISSUE_LABEL?: string;
  ISSUE_LANG?: string;
  GITHUB_API?: string;
  REVIEWS?: ShareStore;
}

// Where shared reviews live: a Workers KV namespace fits, so does any object with these two methods.
export interface ShareStore {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, options: { expirationTtl: number }): Promise<void>;
}

const MAX_BODY = 1024 * 1024; // 1 MB
const SHARE_TTL = 90 * 24 * 60 * 60; // 90 days, in seconds
const SHARE_ID = /^[a-z2-7]{20}$/;
const WEBHOOK_TIMEOUT_MS = 10_000;
const SHARE_ALPHABET = 'abcdefghijklmnopqrstuvwxyz234567';
// A submission over one issue body is split into parts. MAX_BODY bounds them: rendered text is no longer
// than its JSON, so 1 MB makes at most ~17 parts, two subrequests each (GitHub, webhook), inside the
// free plan's 50. The revision cap bounds CPU time.
const MAX_SUBMIT_REVISIONS = 1000;
const SENT_TTL = 7 * 24 * 60 * 60; // how long a delivered part is remembered, in seconds

// The part's identity: the same reviewer and revisions (each with its id and ts) give the same key, so a
// retry of a part that was delivered but whose answer never arrived is recognized instead of duplicated.
async function sentKey(reviewer: string, issue: Issue): Promise<string> {
  const data = new TextEncoder().encode(JSON.stringify({ reviewer, revisions: issue.revisions }));
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', data));
  return `sent:${Array.from(digest, (byte) => byte.toString(16).padStart(2, '0')).join('')}`;
}

function isHttpsUrl(raw: string): boolean {
  try {
    return new URL(raw).protocol === 'https:';
  } catch {
    return false;
  }
}

// Never logs the URL or the error text: webhook URLs usually carry their own secret.
async function postWebhook(url: string, payload: unknown): Promise<boolean> {
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'User-Agent': 'humanfeedback' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(WEBHOOK_TIMEOUT_MS),
      redirect: 'error', // a redirect could leave https
    });
    if (!res.ok) console.error('Webhook error:', res.status);
    return res.ok;
  } catch {
    console.error('Webhook request failed');
    return false;
  }
}

// `text` is the Slack-compatible field and Slack reads <!channel>, <@user> and <url|label> as markup.
// Reviewer text is untrusted, so the whole string is escaped as Slack documents (& < >); the other
// fields stay raw because they are data, not mrkdwn.
function slackSafe(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function json(data: unknown, status: number, origin?: string | null): Response {
  const headers: Record<string, string> = { 'Content-Type': 'application/json', 'Vary': 'Origin' };
  if (origin) headers['Access-Control-Allow-Origin'] = origin;
  return new Response(JSON.stringify(data), { status, headers });
}

function fail(code: string, error: string, status: number, origin?: string | null): Response {
  return json({ code, error }, status, origin);
}

// Size limits, JSON parse and payload validation shared by POST / and POST /share.
async function readPayload(request: Request, origin: string, maxRevisions?: number): Promise<Payload | Response> {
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
  const validation = validatePayload(parsed, maxRevisions);
  if (!validation.ok) {
    return fail(validation.code, validation.error, validation.code === 'too_many_revisions' ? 413 : 400, origin);
  }
  return validation.value;
}

// 20 chars of base32: `byte & 31` maps 256 values onto 32 symbols evenly, so there is no modulo bias.
function newShareId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(20));
  return Array.from(bytes, (byte) => SHARE_ALPHABET[byte & 31]).join('');
}

async function readShare(url: URL, origin: string | null, allowed: boolean, env: Env): Promise<Response> {
  if (!allowed) return fail('origin_not_allowed', 'Origin not allowed', 403);
  const id = url.pathname.slice(3);
  if (!SHARE_ID.test(id)) return fail('share_not_found', 'Shared review not found', 404, origin);
  if (!env.REVIEWS) return fail('share_unavailable', 'Sharing is not enabled', 501, origin);
  const stored = await env.REVIEWS.get(`share:${id}`);
  if (stored === null) return fail('share_not_found', 'Shared review not found', 404, origin);
  return new Response(stored, {
    status: 200,
    headers: { 'Content-Type': 'application/json', 'Vary': 'Origin', 'Access-Control-Allow-Origin': origin! },
  });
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
          'Access-Control-Allow-Methods': 'GET, POST',
          'Access-Control-Allow-Headers': 'Content-Type, X-Review-Key',
          'Vary': 'Origin',
        },
      });
    }

    const url = new URL(request.url);

    if (request.method === 'GET' && url.pathname.startsWith('/r/')) {
      const res = await readShare(url, origin, allowed, env);
      res.headers.set('Cache-Control', 'no-store');
      return res;
    }

    const isShare = url.pathname === '/share';
    if ((url.pathname !== '/' && !isShare) || request.method !== 'POST') {
      return fail('not_found', 'Not found', request.method === 'POST' ? 404 : 405, allowed ? origin : null);
    }
    if (!allowed) return notAllowed();

    const key = request.headers.get('X-Review-Key') ?? '';
    if (!env.REVIEW_KEY || !safeEqual(key, env.REVIEW_KEY)) {
      return fail('invalid_key', 'Invalid review key', 401, origin);
    }
    if (isShare) {
      if (!env.REVIEWS) return fail('share_unavailable', 'Sharing is not enabled', 501, origin);
    } else {
      const hasRepo = Boolean(env.GITHUB_REPO);
      const hasToken = Boolean(env.GITHUB_TOKEN);
      // A half-set GitHub pair is a typo, not a choice: refuse instead of silently dropping GitHub.
      if (hasRepo !== hasToken || (!hasRepo && !env.WEBHOOK_URL) || (env.WEBHOOK_URL && !isHttpsUrl(env.WEBHOOK_URL))) {
        console.error('Destination is not configured: set GITHUB_REPO + GITHUB_TOKEN and/or an https WEBHOOK_URL');
        return fail('misconfigured', 'Worker is not configured', 500, origin);
      }
    }

    const body = await readPayload(request, origin!, isShare ? undefined : MAX_SUBMIT_REVISIONS);
    if (body instanceof Response) return body;

    if (isShare) {
      const id = newShareId();
      await env.REVIEWS!.put(`share:${id}`, JSON.stringify(body), { expirationTtl: SHARE_TTL });
      return json({ id }, 201, origin);
    }

    const lang = (Object.hasOwn(ISSUE_MESSAGES, env.ISSUE_LANG ?? '') ? env.ISSUE_LANG : 'en') as IssueLang;
    const issues = buildIssues(body, new Date(), { lang, siteUrl: env.SITE_URL || origin! });

    // Parts go one at a time. A failure stops there: earlier parts are delivered (and, with the REVIEWS
    // store, remembered so the retry skips them), the reviewer keeps everything and sends again.
    const urls: string[] = [];
    const result: { url?: string; number?: number; urls?: string[]; webhook?: boolean } = {};
    for (const issue of issues) {
      const key = env.REVIEWS ? await sentKey(body.reviewer, issue) : '';
      const remembered = key ? await env.REVIEWS!.get(key) : null;
      let part: { url?: string; number?: number; webhook?: boolean };
      if (remembered !== null) {
        part = JSON.parse(remembered);
      } else {
        const delivered = await deliver(issue, body, env, origin!);
        if (delivered instanceof Response) return delivered;
        part = delivered;
        if (key) await env.REVIEWS!.put(key, JSON.stringify(part), { expirationTtl: SENT_TTL });
      }
      if (part.url !== undefined) {
        urls.push(part.url);
        if (result.url === undefined) { result.url = part.url; result.number = part.number; }
      }
      if (part.webhook !== undefined) result.webhook = (result.webhook ?? true) && part.webhook;
    }
    if (urls.length > 1) result.urls = urls;
    return json(result, 201, origin);
  },
};

// One issue to GitHub and/or the webhook: its result, or the error Response to answer with.
async function deliver(issue: Issue, body: Payload, env: Env, origin: string): Promise<{ url?: string; number?: number; webhook?: boolean } | Response> {
  const result: { url?: string; number?: number; webhook?: boolean } = {};

  if (env.GITHUB_REPO && env.GITHUB_TOKEN) {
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
          'User-Agent': 'humanfeedback',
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
    result.url = created.html_url ?? '';
    result.number = created.number ?? 0;
  }

  if (env.WEBHOOK_URL) {
    const delivered = await postWebhook(env.WEBHOOK_URL, {
      title: issue.title,
      text: slackSafe(`${issue.title}\n\n${issue.body}`),
      body: issue.body,
      reviewer: body.reviewer,
      siteUrl: env.SITE_URL || origin,
      revisions: issue.revisions,
    });
    if (!delivered) {
      // GitHub goes first. If its issue exists, a failing webhook must not turn the answer into an
      // error: the reviewer would resend and the issue would be duplicated. Report `webhook: false`.
      if (result.url === undefined) return fail('webhook_failed', 'Submission failed, try again later', 502, origin);
      result.webhook = false;
    } else {
      result.webhook = true;
    }
  }
  return result;
}
