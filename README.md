# redline-preview

Let a client edit the copy of a preview build in place and get the result as a GitHub issue. The reviewer clicks a text block, rewrites it, optionally adds a comment, and presses Send. You receive one issue per submission: for every change the CSS selector, the original text and the proposed text, grouped by page and structured enough for a coding agent to apply. The package is two files with no build step and no runtime dependencies: a browser overlay and a Cloudflare Worker.

## Quick start

1. **Deploy the Worker.** The package is not on npm yet; it is installed from GitHub (`github:palermomarco/redline-preview`), which `examples/worker/package.json` already declares. Copy `examples/worker`, run `npm install` in it, set the `vars` in `wrangler.jsonc`, then `npx wrangler deploy` and `npx wrangler secret put GITHUB_TOKEN` / `REVIEW_KEY` (see `examples/worker/README.md`).
2. **Add the script to preview builds only.**
   ```html
   <script type="module" src="/path/to/overlay.js" data-review-endpoint="https://your-worker.example.workers.dev"></script>
   ```
   `overlay.js` is `src/overlay.js` from this package: one dependency-free ES module, usable from a CDN or copied as a single asset.
3. **Send the reviewer a link** to the preview with `?review_key=<REVIEW_KEY>`. The key is stored in the browser and removed from the URL.

## Overlay options

Each option comes from the `data-review-*` attribute on the `<script data-review-endpoint>` tag, or from the third argument of `initReview(document, window, options)`. The module runs `initReview(document, window)` on import.

| Option | Script attribute | Default |
|---|---|---|
| `endpoint` | `data-review-endpoint` | `''` (sending disabled, "Download file" still works) |
| `lang` | `data-review-lang` | `<html lang>` base language, then `en` |
| `keyParam` | `data-review-key-param` | `review_key` |
| `storageKey` | `data-review-storage-key` | `review-overlay` |
| `messages` | none | `{}`, merged over the built-in strings |

Built-in languages: `en` and `it`.

## Worker configuration

| Var | Kind | Default | Meaning |
|---|---|---|---|
| `GITHUB_TOKEN` | secret | none | Fine-grained token, Issues: read/write on one repo |
| `REVIEW_KEY` | secret | none | Shared key the reviewer's link carries |
| `GITHUB_REPO` | var | none | `owner/name`; missing returns 500 `misconfigured` |
| `ALLOWED_ORIGINS` | var | empty (deny all) | Comma-separated origins; `*` matches `[a-z0-9-]+` |
| `SITE_URL` | var | request `Origin` | Base for the per-page link in the issue |
| `ISSUE_LABEL` | var | `content-review` | Label put on the issue |
| `ISSUE_LANG` | var | `en` | `en` or `it` |
| `GITHUB_API` | var | `https://api.github.com` | Test stub hook |

## Theming

The overlay reads CSS custom properties from the host page and falls back to built-in values.

| Token | Fallback |
|---|---|
| `--review-accent` | `#b3261e` |
| `--review-accent-ink` | `#ffffff` |
| `--review-ink` | `#1a1a1a` |
| `--review-line` | `#d0d0d0` |
| `--review-bg` | `#ffffff` |
| `--review-surface` | `#ffffff` |
| `--review-radius` | `4px` |
| `--review-font` | `system-ui, sans-serif` |

## Adding a language

Pass a flat `messages` object. Keys are listed in `MESSAGES.en` (exported from `src/overlay.js`); missing keys fall back to English.

```js
import { initReview } from './overlay.js';
initReview(document, window, { lang: 'fr', messages: { 'fab.label': 'Relecture', 'panel.title': 'Relecture des textes' } });
```

Issue text is rendered by the Worker in `en` or `it` (`ISSUE_LANG`).

## Security notes

- The shared review key is a convenience gate, not user authentication. Rotate it by changing the secret.
- `ALLOWED_ORIGINS` is an allow-list; unset or empty denies every origin. Patterns are anchored, so look-alike hosts do not match.
- The Worker fails closed: unset `REVIEW_KEY`, `GITHUB_REPO` or `ALLOWED_ORIGINS` refuses the request.
- Never load the overlay on production builds. Guard it in your build or CI.
- The overlay never shows server error text, only localized messages for known error codes.

## What the issue looks like

````markdown
Content review submitted by **Marco** from the preview overlay.

## /pricing — Pricing
Page: https://site.example/pricing

### 1. Plans

- Node: `main > p:nth-of-type(2)` (p)

**Original**

```text
Our plans start at 9 euro.
```

**Proposed**

```text
Plans start at 9 euro per month.
```
````

The title reads `Content review — Marco — 2026-12-01 (1 change)`, and the issue ends with the raw JSON in a collapsed block.
