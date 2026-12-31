# humanfeedback Worker (example)

A Cloudflare Worker that receives reviews from the humanfeedback overlay and
passes them on as a GitHub issue, a webhook call, or both. It can also store
reviews for short share links.
`src/index.ts` re-exports the handler from `humanfeedback/worker`; all
site-specific values live in `wrangler.jsonc`.

## Settings

- `REVIEW_KEY` (secret, required): shared secret the reviewer's link carries as
  `?review_key=`. The overlay sends it in the `X-Review-Key` header.
- `ALLOWED_ORIGINS` (var, required): comma-separated origins that may call the Worker.
- A destination, at least one of:
  - `GITHUB_REPO` (var) and `GITHUB_TOKEN` (secret), always as a pair. The token is a
    fine-grained personal access token limited to that repo with **Issues: Read and write**.
  - `WEBHOOK_URL` (secret): an `https` URL that receives the review as JSON.
- Optional: `SITE_URL`, `ISSUE_LABEL`, `ISSUE_LANG` (`en`, `it`, `es`, `fr`, `de`, `pt`, `ja`, `ko` or `ar`) and the `REVIEWS` KV binding.

## Deploy

```bash
npm install
npx wrangler deploy
npx wrangler secret put REVIEW_KEY
npx wrangler secret put GITHUB_TOKEN   # skip for a webhook-only setup
npx wrangler secret put WEBHOOK_URL    # skip for a GitHub-only setup
```

Edit `vars` in `wrangler.jsonc` first. For a webhook-only setup, delete `GITHUB_REPO`:
a repo without a token is refused as misconfigured.

### Optional: short share links

Without this step the overlay still shares self-contained links. To get short
`?review=<id>` links, create a Workers KV namespace:

```bash
npx wrangler kv namespace create REVIEWS
```

Paste the id it prints into the `kv_namespaces` entry in `wrangler.jsonc`, then
deploy again. Shares expire after 90 days. If you do not want short links, delete
the `kv_namespaces` block before the first deploy: it ships with a placeholder id
that `wrangler deploy` rejects. Without the binding the share routes answer 501.

Pin the wrangler version your team has vetted (`npx wrangler@<version> ...`).
Then point the overlay at the deployed URL with
`data-review-endpoint="https://<worker>.<account>.workers.dev"`.

## Local development

```bash
npx wrangler dev --port 8787 --var REVIEW_KEY:test --var GITHUB_TOKEN:dummy --var GITHUB_REPO:owner/site --var ALLOWED_ORIGINS:http://localhost:4321
```

Pass `--var GITHUB_API:http://127.0.0.1:9999` to send the issue creation to a
stub server instead of GitHub.
