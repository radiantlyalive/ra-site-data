# ra-site-data

Cloudflare Worker that serves data for the radiantlyalive.com homepage. Today: `GET /whats-on`, the cards for the homepage "What's on" slider.

Background and decisions: [docs/handover.md](docs/handover.md). Go-live steps: [docs/SETUP.md](docs/SETUP.md).

## What it does

- Fetches Momence workshops and events (token and host ID from Worker secrets) and the short-trainings store JSON on the site.
- Merges in `config/trainings.json` and applies the v21 rules: next-week window, `Workshop` type only, short trainings first, then paid, then free, each by date, trainings within 180 days (max 3), the next run that has not ended, fixed IDR prices.
- Returns only what the cards render: `kind, status, date, title, meta, price, cta, url, external, img, sortAt, training`. Never ticket counts, capacity or stream details.
- CORS for `https://www.radiantlyalive.com` only. Edge cache 5 minutes (60 seconds when a source failed). If a source fails, the last good copy of it is used; if nothing was ever stored, 502.

## Layout

```
src/cards.ts          the v21 rules (pure functions)
src/index.ts          Worker: routing, CORS, edge cache, last good
src/settings.ts       non-secret v21 settings
config/trainings.json the short-trainings list (edit by pull request)
blocks/whats-on.html  the Squarespace code block (fetches the Worker only)
test/                 vitest: filter, order, runs, price, privacy, CORS, errors
scripts/check-block.mjs  brand-law and secret check for the block
```

## Editing trainings

Edit `config/trainings.json` and open a pull request. Fields: `title`, `with`, `priceIDR`, `image`, `page`, and either `start` + `end` or `runs: [{start, end}]` (studio dates, inclusive). `product` is the store URL slug and is optional (leave it out for Momence-booked trainings). A product not listed here never shows. Merge to `main` deploys.

## Setup (once)

```bash
npm ci
npx wrangler login
npx wrangler secret put MOMENCE_PLUGIN_TOKEN
npx wrangler secret put MOMENCE_HOST_ID
```

GitHub Actions secrets: `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`. See `.env.example` for names. For local dev, put values in `.dev.vars` (git-ignored) and run `npm run dev`.

## Checks

```bash
npm run typecheck
npm test
npm run check:block
```

## Squarespace block

`blocks/whats-on.html` is v21's HTML and CSS unchanged with a render-only script. Set `CONFIG.endpoint` to the deployed Worker URL before pasting. Saving it on the homepage needs Haidar's explicit yes, and publishing is a separate yes.
