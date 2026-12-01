# fixthis

![CI](https://github.com/palermomarco/fixthis/actions/workflows/ci.yml/badge.svg) ![License: MIT](https://img.shields.io/badge/license-MIT-blue) ![Zero dependencies](https://img.shields.io/badge/dependencies-zero-brightgreen)

**Your client clicks the text and fixes it.**  
**You get a GitHub issue your coding agent can turn into a PR.**

No screenshots with red arrows. No "third paragraph, second line". No forty-message thread.

![fixthis demo](docs/demo.gif)

## What lands in your repo

This is the issue the demo above produced, with the collapsed raw-JSON block left out.

> **Content review — Anna — 2026-12-01 (2 changes)**
>
> Content review submitted by **Anna** from the preview overlay.
>
> ##### / — Pane & Co. — neighbourhood bakery
> Page: https://paneandco.example/
>
> ###### 1. Fresh bread, baked every morning
>
> - Node: `#top > div:nth-of-type(1) > div:nth-of-type(1) > h1:nth-of-type(1)` (h1)
>
> **Original**
>
> ```text
> Fresh bread, baked evry morning
> ```
>
> **Proposed**
>
> ```text
> Fresh bread, baked every morning
> ```
>
> ###### 2. Opening hours
>
> - Node: `#hours > div:nth-of-type(1) > div:nth-of-type(1) > ul:nth-of-type(1) > li:nth-of-type(3)` (li)
>
> **Original**
>
> ```text
> Sunday 8–13
> ```
>
> **Proposed**
>
> ```text
> Sunday closed
> ```
>
> **Comment**
>
> ```text
> We are closed on Sundays since March.
> ```

Every edit carries the page, the selector, the original text and the proposed text, so nothing needs interpreting.

## Then hand it to your agent

```text
Apply the edits in issue #12 and open a PR.
Fix the typos listed in issue #12, one commit per page.
Read issue #12 and update the text at each selector. Do not touch anything else.
```

fixthis does not call any AI itself: it produces an ordinary GitHub issue, so any agent or human that can read an issue can act on it.

## Before / after

| Without fixthis | With fixthis |
|---|---|
| Client sends a screenshot with a circle on it | Client edits the sentence where it is |
| "Third paragraph, second line" in an email | The issue names the page and the CSS selector |
| You retype the client's wording into the source | The proposed text is already in the issue |
| A forty-message thread to settle one round of changes | One issue per submission, with the client's comment beside each edit |

## Quick start

The package is not on npm yet; it installs from GitHub (`github:palermomarco/fixthis`).

1. **Deploy the Worker** from `examples/worker`. Edit `GITHUB_REPO`, `ALLOWED_ORIGINS` and `SITE_URL` in `wrangler.jsonc` first.

   ```bash
   cd examples/worker
   npm install
   npx wrangler deploy
   npx wrangler secret put GITHUB_TOKEN   # fine-grained token, Issues: read/write on your site repo
   npx wrangler secret put REVIEW_KEY     # a long random string you choose
   ```

2. **Add the script tag to preview builds only.** Copy `src/overlay.js` into your site and point `data-review-endpoint` at the Worker.

   ```html
   <script type="module" src="/overlay.js" data-review-endpoint="https://your-worker.example.workers.dev"></script>
   ```

3. **Send the client a link** to the preview with the key in the query string. The overlay stores the key in the browser and removes it from the URL.

   ```text
   https://your-preview.example.com/?review_key=YOUR_REVIEW_KEY
   ```

To try the overlay with no backend, serve the repo root with any static server and open the demo page in `examples/static-html`. Send shows a message instead of sending, and Download file saves the edits as JSON.

```bash
python3 -m http.server 8000   # then open http://localhost:8000/examples/static-html/
```

## Overlay options

Each option comes from a `data-review-*` attribute on the `<script data-review-endpoint>` tag, or from the third argument of `initReview(document, window, options)`. The module runs `initReview(document, window)` when it is imported.

| Option | Script attribute | Default |
|---|---|---|
| `endpoint` | `data-review-endpoint` | `''` (sending is refused, Download file still works) |
| `lang` | `data-review-lang` | base language of `<html lang>`, then `en` |
| `keyParam` | `data-review-key-param` | `review_key` |
| `storageKey` | `data-review-storage-key` | `review-overlay` |
| `messages` | none | `{}`, merged over the built-in strings |

## Worker configuration

| Var | Kind | Default | Meaning |
|---|---|---|---|
| `GITHUB_TOKEN` | secret | none | Fine-grained token, Issues: read/write on one repo |
| `REVIEW_KEY` | secret | none | Shared key the client's link carries |
| `GITHUB_REPO` | var | none | `owner/name` of the repo that receives the issues |
| `ALLOWED_ORIGINS` | var | empty (deny all) | Comma-separated origins; `*` matches `[a-z0-9-]+` |
| `SITE_URL` | var | request `Origin` | Base for the per-page link in the issue |
| `ISSUE_LABEL` | var | `content-review` | Label put on the issue |
| `ISSUE_LANG` | var | `en` | `en` or `it` |
| `GITHUB_API` | var | `https://api.github.com` | Point it at a stub in tests |

## Theming

The overlay reads CSS custom properties from the host page and falls back to built-in values. The demo page maps them to its own palette.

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

## Languages

The overlay ships `en` and `it`. It picks `lang`, then the base language of `<html lang>`, then `en`. For another language, pass a flat `messages` object. The keys are listed in `MESSAGES.en`, exported from `src/overlay.js`, and missing keys fall back to English.

```js
import { initReview } from './overlay.js';
initReview(document, window, { lang: 'fr', messages: { 'fab.label': 'Relecture', 'panel.title': 'Relecture des textes' } });
```

The Worker writes the issue in `en` or `it`, set by `ISSUE_LANG`.

## Security notes

- The shared review key is a convenience gate, not user authentication. Rotate it by changing the secret.
- `ALLOWED_ORIGINS` is an allow-list; unset or empty denies every origin. Patterns are anchored, so look-alike hosts do not match.
- The Worker fails closed: an unset `REVIEW_KEY`, `GITHUB_REPO`, `GITHUB_TOKEN` or `ALLOWED_ORIGINS` refuses the request.
- Never load the overlay on production builds. Guard the script tag in your build or CI.
- The overlay never shows server error text, only localized messages for known error codes.

## FAQ

### Does my client need a GitHub account?

No. The client only opens the preview link. The Worker creates the issue with your token.

### Does this ship to production?

No, as long as you load it on preview builds only. Emit the script tag from a build flag or environment variable that production builds do not set, and check the production HTML for `data-review-endpoint` before you release.

### Which hosts and frameworks does it work with?

Any page that can load a module script. The backend is one Cloudflare Worker.

### Can clients change layout or images?

No. Clients can edit text and add page-level notes. They cannot move, add or remove elements, and they cannot change images.

## Hosted version

Self-hosting means deploying a Worker and creating a GitHub token. If a hosted version would be useful to you, add a thumbs-up to [the interest issue](https://github.com/palermomarco/fixthis/issues/1) and say how many sites or clients you handle.

## License

MIT
