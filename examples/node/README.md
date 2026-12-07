Run the same handler on plain Node 18+: `npm run build`, then
`REVIEW_KEY=secret ALLOWED_ORIGINS=http://localhost:4321 WEBHOOK_URL=https://hooks.example/x node examples/node/server.mjs`.
Shares are kept in memory here; swap `REVIEWS` for any object with `get` and `put`.
