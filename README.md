# ra-site-data

Cloudflare Worker that serves data for the radiantlyalive.com homepage. Today: `GET /whats-on`, the cards for the homepage "What's on" slider.

Background and decisions: [docs/handover.md](docs/handover.md). Go-live record and steps: [docs/SETUP.md](docs/SETUP.md).

## Status (2 Dec 2026)

| Item | State |
|---|---|
| Worker `ra-site-data` | Live: `https://ra-site-data.muddy-recipe-77c7.workers.dev/whats-on` |
| Worker secrets | `MOMENCE_HOST_ID`, `MOMENCE_PLUGIN_TOKEN` set in Cloudflare |
| Deploy | GitHub Actions deploys on every merge to `main` |
| Homepage block | v22 is live on www.radiantlyalive.com (section 4), identical to `blocks/whats-on.html` |
| Momence token on the page | Removed. The page makes one request, to the Worker |
| Open | Rotate the Momence token (see Operations), Worker URL decision, section 4 theme (Rafa) |

## What it does

- Fetches Momence workshops and events (token and host ID from Worker secrets) and the short-trainings store JSON on the site.
- Merges in `config/trainings.json` and applies the v21 rules: next-week window (Monday to Sunday, Bali time), `Workshop` type only, short trainings first, then paid, then free, each by date, trainings within 180 days (max 3), the next run that has not ended, fixed IDR prices.
- Returns only what the cards render: `kind, status, date, title, meta, price, cta, url, external, img, sortAt, training`. Never ticket counts, capacity or stream details.
- CORS for `https://www.radiantlyalive.com` only.
- Edge cache 5 minutes (60 seconds when a source failed). If a source fails, its last good copy is used. If nothing was ever stored, it returns 502 and the page shows its "calendar is taking a moment" message.

## Layout

```
src/cards.ts             the v21 rules (pure functions)
src/index.ts             Worker: routing, CORS, edge cache, last good
src/settings.ts          non-secret v21 settings
config/trainings.json    the short-trainings list (edit by pull request)
blocks/whats-on.html     the Squarespace code block (fetches the Worker only)
test/                    vitest: filter, order, runs, price, privacy, CORS, errors
scripts/check-block.mjs  brand-law and secret check for the block
docs/handover.md         original handover (Momence token redacted)
docs/SETUP.md            go-live record and steps
.github/workflows/       ci.yml (checks), deploy.yml (wrangler deploy on main)
```

## Operations

**Change which trainings show.** Edit `config/trainings.json`, open a pull request, merge. The deploy updates the Worker within a minute. No Squarespace edit is needed, and visitors see it after their 10 minute browser cache.

Fields: `title`, `with`, `priceIDR`, `image`, `page`, and either `start` + `end` or `runs: [{start, end}]` (studio dates, inclusive). `product` is the store URL slug and is optional (leave it out for Momence-booked trainings). A product not listed here never shows.

**Change the block.** Edit `blocks/whats-on.html`, run `npm run check:block -- --ready`, then paste it into the Squarespace code block. Saving on the homepage and publishing are two separate yeses (Haidar, with Rafa for anything structural).

**Check it is healthy.**

```bash
curl -s -H "Origin: https://www.radiantlyalive.com" https://ra-site-data.muddy-recipe-77c7.workers.dev/whats-on | head -c 600
```

Expect `generatedAt` and a `cards` list with the short trainings first. `{"error":"unavailable"}` means both sources are down and nothing was ever stored: check the two Worker secrets in the Cloudflare dashboard (Workers & Pages, ra-site-data, Settings, Variables and Secrets).

**Rotate the Momence token.** First confirm that Momence's own widget on /classes uses the same token. Then rotate it in Momence and update the secret: Cloudflare dashboard (as above), or `npx wrangler secret put MOMENCE_PLUGIN_TOKEN`. No deploy is needed.

**Roll back the homepage block.** v21 is not in this repo because it contains the Momence token. Keep a private copy of it. To roll back, paste v21 into the section 4 code block and save.

**Rename the workers.dev subdomain or move to a custom domain.** Update `CONFIG.endpoint` in `blocks/whats-on.html` and paste the block again. For a custom domain (recommended, because the edge cache does not work on `workers.dev`), set `workers_dev = false` and the `routes` line in `wrangler.toml`.

## Secrets

Never in code, commits, Squarespace, docs or chat. Names only are in `.env.example`.

- Cloudflare Worker secrets: `MOMENCE_PLUGIN_TOKEN`, `MOMENCE_HOST_ID`.
- GitHub Actions secrets: `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`.
- Local dev: values in `.dev.vars` (git-ignored), then `npm run dev`.

## Development

```bash
npm ci
npm run typecheck
npm test
npm run check:block
```

## Known limits

- On `workers.dev` the Cache API does not work, so there is no shared edge cache or shared last-good copy. An in-memory fallback inside each Worker instance still applies.
- The Momence plugin endpoint is public and read-only. Momence's own widget on /classes exposes the same data. This Worker only stops it reaching the homepage.
- Dates and times use `Intl` (en-GB), so September shows as "Sept", as it did in v21.
