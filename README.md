# fixthis

![CI](https://github.com/palermomarco/fixthis/actions/workflows/ci.yml/badge.svg) ![License: MIT](https://img.shields.io/badge/license-MIT-blue) ![Zero dependencies](https://img.shields.io/badge/dependencies-zero-brightgreen)

**Your client clicks the text and fixes it.**  
**You get a GitHub issue your coding agent can turn into a PR.**

No screenshots with red arrows. No "third paragraph, second line". No forty-message thread.

![fixthis demo](docs/demo.gif)

The recording predates the numbered markers and the share-link and agent-prompt buttons.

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

No GitHub issue wanted? The panel's **Copy prompt for agent** button puts the whole review on the clipboard as one prompt for a coding agent: the rules, then every change with its page, selector, original text, proposed text and comment. It needs no backend, so it also works when no endpoint is configured.

## Before / after

| Without fixthis | With fixthis |
|---|---|
| Client sends a screenshot with a circle on it | Client edits the sentence where it is |
| "Third paragraph, second line" in an email | The issue names the page and the CSS selector |
| You retype the client's wording into the source | The proposed text is already in the issue |
| A forty-message thread to settle one round of changes | One issue per submission, with the client's comment beside each edit |

## Quick start

The package is not on npm yet; it installs from GitHub (`github:palermomarco/fixthis`).

1. **Deploy the Worker** from `examples/worker`. Edit `GITHUB_REPO`, `ALLOWED_ORIGINS` and `SITE_URL` in `wrangler.jsonc` first. The file also carries a `kv_namespaces` entry with a placeholder id for share links: create the namespace (see `examples/worker/README.md`) or delete that block before deploying.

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

To try the overlay with no backend, serve the repo root with any static server and open the demo page in `examples/static-html`. Send and Copy share link show a message instead of sending, Download file saves the edits as JSON, and Copy prompt for agent still works.

```bash
python3 -m http.server 8000   # then open http://localhost:8000/examples/static-html/
```

## What the reviewer sees

- **One button.** The floating button at the bottom left opens and closes review mode. It reads `Review` when closed and `Close review` when open, with the number of pending changes after a dot. Closing removes the panel, the edit box and the markers. Review mode stays on when the reviewer moves to another page of the site in the same tab.
- **Edit in place.** In review mode any text block can be clicked, rewritten on the page and saved with an optional comment. The panel's list and the button count update at once. A successful Send puts the page back to the deployed text, so what it shows is again what is live. Leaving an edit without saving it (clicking elsewhere, a badge, a row, or the floating button) discards the unsaved typing.
- **Markers.** Every saved change on the current page gets a small round numbered badge on the top-right corner of its element. The number is the change's position among all changes of that page, page notes included, which is the numbering the GitHub issue uses for that page. Badges are separate elements positioned over the page, so they never touch the site's own markup or styles.
- **Reopen a change.** Click a badge or a row in the panel's list to reopen that change: the page scrolls to the element and the edit box opens with the comment filled in, ready to edit or delete. A row for another page takes the reviewer to that page and opens the change there. A page note reopens in the note box and saving replaces its text. A row marked "not found on this page" points at an element that no longer exists; clicking it only says so.
- **Several tabs.** Drafts are shared by every page of the site through the browser's local storage. A change made in one tab appears in the panel of the others.
- **Copy prompt for agent.** See "Then hand it to your agent" above. If the browser refuses clipboard access, the text appears in a box ready to copy by hand.
- **Copy share link.** Stores the review on the Worker and copies a link to the current page with `?review=<id>` added. Whoever opens that link, on a page the Worker allows, lands in review mode with the changes loaded, applied to the page and marked. The link carries no review key, and the changes sit in the recipient's own browser until they press Send. It needs the `REVIEWS` binding (below), and the review is kept for 90 days. The 20-character id in the link is the only thing protecting a shared review: anyone who holds it can read that review, so share it like the preview link itself. The origin check stops browsers on other sites from reading it, not scripts or tools that send their own `Origin` header. Cloudflare KV can take up to about a minute to show a new link in every region.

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
| `REVIEWS` | KV binding | none | Workers KV namespace for share links. Without it `POST /share` and `GET /r/<id>` answer 501 and everything else works |

Routes: `POST /` opens the issue, `POST /share` stores a review (same origin check, review key, size limits and validation) and answers `{ "id": "..." }`, and `GET /r/<id>` returns a stored review to an allowed origin with no key, because the 20-character id is the capability. Share entries expire after 90 days.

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
- A share link is a capability: anyone holding it can read that review until it expires after 90 days, and reading needs no key. The id is 20 random characters, the Worker still checks the request origin, and it never lists or searches shares.
- Text from a shared review is applied to the page as text, never as markup, and entries that are malformed or point outside the site are dropped.

## FAQ

### Does my client need a GitHub account?

No. The client only opens the preview link. The Worker creates the issue with your token.

### Does this ship to production?

No, as long as you load it on preview builds only. Emit the script tag from a build flag or environment variable that production builds do not set, and check the production HTML for `data-review-endpoint` before you release.

### Which hosts and frameworks does it work with?

Any page that can load a module script. The backend is one Cloudflare Worker, plus an optional KV namespace if you want share links.

### Can clients change layout or images?

No. Clients can edit text and add page-level notes. They cannot move, add or remove elements, and they cannot change images.

## Using it from a private repo

The overlay is one self-contained file with no imports, so a site can vendor a copy of `src/overlay.js` into its static assets and load it from there, instead of installing the package in CI. Record the fixthis commit the copy came from, for example in a comment next to it, so you know when to refresh it.

The Worker is deployed from a developer machine with `wrangler deploy`, so its folder can depend on the Git URL (`github:palermomarco/fixthis`) and `npm install` there uses that machine's own Git credentials.

## Hosted version

Self-hosting means deploying a Worker and creating a GitHub token. If a hosted version would be useful to you, add a thumbs-up to [the interest issue](https://github.com/palermomarco/fixthis/issues/1) and say how many sites or clients you handle.

## License

MIT
