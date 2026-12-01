# Review Worker (example)

Cloudflare Worker that receives text-review submissions from the preview-site
overlay (loaded on preview/dev builds only) and opens a GitHub issue.
`src/index.ts` re-exports the Worker from `fixthis/worker`; all
site-specific values live in `wrangler.jsonc`.

## Prerequisites

- `GITHUB_TOKEN`: fine-grained personal access token limited to the target repo,
  permission **Issues: Read and write**.
- `REVIEW_KEY`: shared secret the reviewer passes via `?review_key=` on the
  preview URL (sent as the `X-Review-Key` header).

## Deploy

The `fixthis` package is not on npm yet; `package.json` installs it from GitHub.
Run `npm install` in this folder, edit the `vars` in `wrangler.jsonc`, then:

```bash
npm install
npx wrangler deploy
npx wrangler secret put GITHUB_TOKEN
npx wrangler secret put REVIEW_KEY
```

### Optional: share links

The overlay's "Copy share link" button stores the review in a Workers KV
namespace. Skip this step if you only want GitHub issues, and delete the
`kv_namespaces` block from `wrangler.jsonc` first: it ships with a placeholder
id that `wrangler deploy` would reject. Without the binding the share routes
answer 501.

```bash
npx wrangler kv namespace create REVIEWS
```

Paste the id it prints into the `kv_namespaces` entry in `wrangler.jsonc`
(the file ships with a placeholder id), then deploy again. Shares expire after
90 days.

Pin the wrangler version your team has vetted (`npx wrangler@<version> ...`).
Then point the overlay at the deployed URL with
`data-review-endpoint="https://<worker>.<account>.workers.dev"`.

## Local development

```bash
npx wrangler dev --port 8787 --var REVIEW_KEY:test --var GITHUB_TOKEN:dummy --var GITHUB_REPO:owner/site --var ALLOWED_ORIGINS:http://localhost:4321
```

Pass `--var GITHUB_API:http://127.0.0.1:9999` to send the issue creation to a
stub server instead of GitHub.
