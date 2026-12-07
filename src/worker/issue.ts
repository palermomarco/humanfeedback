// Payload validation, origin policy and GitHub-issue rendering for the review
// overlay. Pure TypeScript, no Workers types.

import { msg, type IssueLang } from './messages.js';

export interface Revision {
  id: string;
  path: string;
  pageTitle: string;
  selector: string | null;
  section: string;
  tag: string;
  original: string;
  proposed: string;
  comment: string;
  ts: number;
}

export interface Payload {
  reviewer: string;
  revisions: Revision[];
}

export type ValidationCode = 'invalid_format' | 'invalid_payload' | 'too_many_revisions';

export type Validation =
  | { ok: true; value: Payload }
  | { ok: false; code: ValidationCode; error: string };

const LIMITS = {
  reviewer: 80,
  revisions: 300,
  path: 200,
  selector: 500,
  section: 200,
  tag: 20,
  text: 5000,
  comment: 2000,
  pageTitle: 200,
  id: 60,
} as const;

function isString(value: unknown): value is string {
  return typeof value === 'string';
}

function cleanString(value: unknown, max: number, name: string, allowEmpty = true): string | { error: string } {
  if (!isString(value)) return { error: `Field "${name}" is missing or invalid` };
  const trimmed = value.trim();
  if (!allowEmpty && !trimmed) return { error: `Field "${name}" is missing or invalid` };
  if (trimmed.length > max) return { error: `Field "${name}" is too long (max ${max})` };
  return trimmed;
}

const REVISION_KEYS = new Set([
  'id', 'path', 'pageTitle', 'selector', 'section', 'tag', 'original', 'proposed', 'comment', 'ts',
]);

export function validatePayload(body: unknown): Validation {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    return { ok: false, code: 'invalid_format', error: 'Invalid format' };
  }
  const input = body as Record<string, unknown>;
  const reviewer = cleanString(input.reviewer, LIMITS.reviewer, 'reviewer', false);
  if (typeof reviewer !== 'string') return { ok: false, code: 'invalid_payload', error: reviewer.error };
  if (!Array.isArray(input.revisions) || input.revisions.length < 1) {
    return { ok: false, code: 'invalid_payload', error: 'No changes submitted' };
  }
  if (input.revisions.length > LIMITS.revisions) {
    return { ok: false, code: 'too_many_revisions', error: `Too many changes in one submission (max ${LIMITS.revisions})` };
  }
  const revisions: Revision[] = [];
  for (const item of input.revisions) {
    if (typeof item !== 'object' || item === null || Array.isArray(item)) {
      return { ok: false, code: 'invalid_payload', error: 'Invalid change' };
    }
    const rev = item as Record<string, unknown>;
    for (const key of Object.keys(rev)) {
      if (!REVISION_KEYS.has(key)) return { ok: false, code: 'invalid_payload', error: `Unexpected field "${key}"` };
    }
    const id = cleanString(rev.id, LIMITS.id, 'id', false);
    if (typeof id !== 'string') return { ok: false, code: 'invalid_payload', error: id.error };
    const path = cleanString(rev.path, LIMITS.path, 'path', false);
    if (typeof path !== 'string') return { ok: false, code: 'invalid_payload', error: path.error };
    // One leading slash, no control characters or backslashes: browsers strip tab/CR/LF and read `\` as `/`.
    if (!/^\/(?!\/)/.test(path) || /[\u0000-\u001f\u007f\\]/.test(path)) return { ok: false, code: 'invalid_payload', error: 'Field "path" is invalid' };
    let selector: string | null = null;
    if (rev.selector !== null && rev.selector !== undefined) {
      const cleaned = cleanString(rev.selector, LIMITS.selector, 'selector', false);
      if (typeof cleaned !== 'string') return { ok: false, code: 'invalid_payload', error: cleaned.error };
      selector = cleaned;
    }
    const section = cleanString(rev.section ?? '', LIMITS.section, 'section');
    if (typeof section !== 'string') return { ok: false, code: 'invalid_payload', error: section.error };
    const tag = cleanString(rev.tag ?? '', LIMITS.tag, 'tag');
    if (typeof tag !== 'string') return { ok: false, code: 'invalid_payload', error: tag.error };
    const pageTitle = cleanString(rev.pageTitle ?? '', LIMITS.pageTitle, 'pageTitle');
    if (typeof pageTitle !== 'string') return { ok: false, code: 'invalid_payload', error: pageTitle.error };
    const original = cleanString(rev.original ?? '', LIMITS.text, 'original');
    if (typeof original !== 'string') return { ok: false, code: 'invalid_payload', error: original.error };
    const proposed = cleanString(rev.proposed ?? '', LIMITS.text, 'proposed');
    if (typeof proposed !== 'string') return { ok: false, code: 'invalid_payload', error: proposed.error };
    const comment = cleanString(rev.comment ?? '', LIMITS.comment, 'comment');
    if (typeof comment !== 'string') return { ok: false, code: 'invalid_payload', error: comment.error };
    if (typeof rev.ts !== 'number' || !Number.isFinite(rev.ts)) {
      return { ok: false, code: 'invalid_payload', error: 'Field "ts" is missing or invalid' };
    }
    revisions.push({
      id, path, pageTitle, selector, section, tag, original, proposed, comment,
      ts: rev.ts,
    });
  }
  return { ok: true, value: { reviewer, revisions } };
}

export function parseOrigins(raw: string | undefined): string[] {
  return (raw ?? '')
    .split(',')
    .map((entry) => entry.trim().replace(/\/+$/, ''))
    .filter(Boolean);
}

// `*` matches one or more of [a-z0-9-]; the pattern is anchored and everything else is literal.
function originRegex(pattern: string): RegExp {
  const escaped = pattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[a-z0-9-]+');
  return new RegExp(`^${escaped}$`);
}

export function isAllowedOrigin(origin: string | null, patterns: string[]): boolean {
  if (!origin) return false;
  return patterns.some((pattern) => originRegex(pattern).test(origin));
}

// Constant-time comparison for the shared review key.
export function safeEqual(a: string, b: string): boolean {
  const len = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;
  for (let i = 0; i < len; i += 1) {
    diff |= (a.charCodeAt(i % Math.max(a.length, 1)) || 0) ^ (b.charCodeAt(i % Math.max(b.length, 1)) || 0);
  }
  return diff === 0;
}

function fenceFor(content: string): string {
  const runs = content.match(/`+/g) ?? [];
  const longest = runs.reduce((max, run) => Math.max(max, run.length), 0);
  return '`'.repeat(Math.max(3, longest + 1));
}

function fenced(lang: string, content: string): string {
  const fence = fenceFor(content);
  return `${fence}${lang}\n${content}\n${fence}`;
}

// Render-time helpers: the submitted values stay untouched in validation and the raw JSON block.
function inline(text: string): string {
  return text.replace(/\s+/g, ' ').replace(/@/g, '@\u200B');
}

function inlineCode(text: string): string {
  const flat = text.replace(/\s+/g, ' ');
  const longest = (flat.match(/`+/g) ?? []).reduce((max, run) => Math.max(max, run.length), 0);
  const tick = '`'.repeat(longest + 1);
  const pad = flat.startsWith('`') || flat.endsWith('`') ? ' ' : '';
  return `${tick}${pad}${flat}${pad}${tick}`;
}

const RAW_JSON_LIMIT = 60000;
const BODY_LIMIT = 65000;

function formatDate(now: Date, lang: IssueLang): string {
  const dd = String(now.getUTCDate()).padStart(2, '0');
  const mm = String(now.getUTCMonth() + 1).padStart(2, '0');
  const yyyy = now.getUTCFullYear();
  return lang === 'it' ? `${dd}/${mm}/${yyyy}` : `${yyyy}-${mm}-${dd}`;
}

export function buildIssue(
  payload: Payload,
  now: Date,
  opts: { lang: IssueLang; siteUrl: string },
): { title: string; body: string } {
  const { lang } = opts;
  const siteUrl = opts.siteUrl.replace(/\/+$/, '');
  const count = payload.revisions.length;
  const title = msg(lang, 'issue.title', {
    reviewer: inline(payload.reviewer),
    date: formatDate(now, lang),
    count: msg(lang, count === 1 ? 'issue.count.one' : 'issue.count.other', { n: count }),
  });

  const pages = new Map<string, { pageTitle: string; revisions: Revision[] }>();
  for (const rev of payload.revisions) {
    if (!pages.has(rev.path)) pages.set(rev.path, { pageTitle: rev.pageTitle, revisions: [] });
    const page = pages.get(rev.path)!;
    if (!page.pageTitle && rev.pageTitle) page.pageTitle = rev.pageTitle;
    page.revisions.push(rev);
  }

  const parts: string[] = [msg(lang, 'issue.intro', { reviewer: inline(payload.reviewer) }), ''];
  for (const [path, page] of pages) {
    parts.push(`## ${inline(path)}${page.pageTitle ? ` — ${inline(page.pageTitle)}` : ''}`);
    parts.push(msg(lang, 'issue.page', { url: `${siteUrl}${inline(path)}` }));
    parts.push('');
    page.revisions.forEach((rev, index) => {
      // A comment-only revision on an element (typically an image) is a note, not an empty text diff.
      const elementNote = Boolean(rev.selector) && !rev.original && !rev.proposed && Boolean(rev.comment);
      const fallback = msg(lang, elementNote ? 'issue.element_note' : 'issue.page_note');
      parts.push(`### ${index + 1}. ${rev.section ? inline(rev.section) : fallback}`);
      parts.push('');
      if (elementNote) {
        parts.push(msg(lang, 'issue.note_node', { selector: inlineCode(rev.selector!), tag: rev.tag ? inline(rev.tag) : msg(lang, 'issue.tag_none') }));
        parts.push('');
      } else if (rev.selector) {
        parts.push(msg(lang, 'issue.node', { selector: inlineCode(rev.selector), tag: rev.tag ? inline(rev.tag) : msg(lang, 'issue.tag_none') }));
        parts.push('');
        parts.push(msg(lang, 'issue.original'));
        parts.push('');
        parts.push(fenced('text', rev.original));
        parts.push('');
        parts.push(msg(lang, 'issue.proposed'));
        parts.push('');
        parts.push(fenced('text', rev.proposed));
        parts.push('');
      }
      if (rev.comment) {
        parts.push(msg(lang, 'issue.comment'));
        parts.push('');
        parts.push(fenced('text', rev.comment));
        parts.push('');
      }
    });
  }

  const raw = JSON.stringify(payload, null, 2);
  const details = `<details><summary>${msg(lang, 'issue.raw')}</summary>\n\n${fenced('json', raw)}\n\n</details>`;
  let body = `${parts.join('\n').trim()}\n\n${details}\n`;
  if (body.length > RAW_JSON_LIMIT) {
    body = `${parts.join('\n').trim()}\n`;
  }
  if (body.length > BODY_LIMIT) {
    throw new Error('Too many changes in one submission');
  }
  return { title, body };
}
