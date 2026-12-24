# CLAUDE.md: ra-site-data

Cloudflare Worker that serves the homepage "What's on" cards. Read `README.md` and `docs/handover.md` first.

## Rules

- This repo is public. No tokens, account ids, internal notes or personal data.
- A merge to `main` deploys the Worker. Work on a branch and ask before merging.
- Trainings are edited in `config/trainings.json` only.
- The Worker returns only what the cards show. Never add ticket counts, capacity or stream details.
- The Squarespace block in `blocks/` is pasted by hand. Saving it and publishing it are separate yeses.
- Prices and dates come from Rafa. Do not change them to match another source without asking.
- No em dashes, no emojis.

## Checks

```
npm run typecheck
npm test
npm run check:block
```
