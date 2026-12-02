# Setup and go-live plan

> **Status, 2 Dec 2026: steps 1 to 6 are done and the block (step 8) is live.** The Worker is deployed in the Marketing Cloudflare account at `https://ra-site-data.muddy-recipe-77c7.workers.dev`, the GitHub secrets and Worker secrets are set, and the homepage serves v22. Still open: step 9 (rotate the Momence token) and step 4 option B (custom domain). The rest of this file is kept as the record of how it was done.

Owner of each step is in brackets. Steps 1 to 6 get the Worker live. Steps 7 to 9 change the homepage and need explicit yeses.

## Order matters

Merging to `main` triggers the deploy workflow. Do steps 1 to 3 before merging, or the first deploy fails (harmless, re-run it).

## 1. Cloudflare account [Haidar, with Rafa if ownership is unclear]

1. Use the company Cloudflare account (or create one with a company email, not a personal one).
2. Copy the Account ID: Cloudflare dashboard, Workers & Pages, right-hand panel "Account ID".

## 2. Cloudflare API token [Haidar]

1. My Profile, API Tokens, Create Token, template "Edit Cloudflare Workers".
2. Account Resources: the RA account only. Zone Resources: all zones is fine, or radiantlyalive.com if the domain is on Cloudflare.
3. Copy the token once. It is shown only once.

## 3. GitHub secrets [Haidar]

Repo radiantlyalive/ra-site-data, Settings, Secrets and variables, Actions, New repository secret:

| Name | Value |
|---|---|
| `CLOUDFLARE_API_TOKEN` | the token from step 2 |
| `CLOUDFLARE_ACCOUNT_ID` | the Account ID from step 1 |

## 4. Decide the Worker URL [Rafa approves]

- **A. workers.dev** (start here): URL like `https://ra-site-data.<subdomain>.workers.dev`. No DNS work. The edge cache does not work on workers.dev, so every visitor view after the 60 second browser cache may call Momence. Fine for testing, weak for production.
- **B. data.radiantlyalive.com** (recommended for production): needs the radiantlyalive.com DNS to be managed by Cloudflare. In `wrangler.toml` set `workers_dev = false` and uncomment the `routes` line. If DNS lives elsewhere, ask me for the alternative.

## 5. First deploy and secrets [Haidar]

1. Merge `claude/eager-bohr-2s7bej` into `main` (pull request, then merge). The Deploy Worker action runs.
2. Check the Actions tab is green. Note the Worker URL in the log.
3. On your computer:

```bash
git clone https://github.com/radiantlyalive/ra-site-data.git
cd ra-site-data
npm ci
npx wrangler login
npx wrangler secret put MOMENCE_HOST_ID
npx wrangler secret put MOMENCE_PLUGIN_TOKEN
```

4. Browser route (no terminal): Cloudflare dashboard, Workers & Pages, ra-site-data, Settings, Variables and Secrets, Add, type Secret.
5. Host ID is `5617`. The plugin token is the one in Momence (Settings, Plugins), or in the current homepage What's on block (`token:`). Paste it at the prompt only. Never put it in chat, a file, a commit or Squarespace.

## 6. Test the Worker [Haidar, then tell me the URL]

```bash
curl -s -H "Origin: https://www.radiantlyalive.com" https://YOUR-WORKER-URL/whats-on | head -c 1500
```

Expect JSON with `cards`, 3 short trainings first (done, 8 cards on 2 Dec 2026). Then check the privacy rule:

```bash
curl -s https://YOUR-WORKER-URL/whats-on | grep -E "ticketsSold|capacity|streamLink|streamPassword|token" || echo "clean"
```

Expect `clean`. If it shows 502, the secrets are missing or wrong. Re-run the two `secret put` commands.

## 7. Build the review block [Claude, on your word]

Done: `CONFIG.endpoint` is set to the Worker URL and `npm run check:block -- --ready` passes.

## 8. Homepage swap [Haidar, needs two separate yeses from Rafa or you]

1. Snapshot the live block first (the current v21 is the snapshot, keep it).
2. Squarespace: homepage, section 4, open the code block, paste the new file, Save. Ask Rafa for the yes to **save**.
3. Check the page on phone and desktop with `www.` in the URL.
4. Only then publish, with a separate explicit yes to **publish**.
5. Rollback: paste the v21 block back (kept privately, it is not in this repo because it contains the Momence token).

## 9. After it works [Haidar]

1. Check Momence's own widget on /classes uses the same plugin token.
2. If it does not, or after agreeing a plan, rotate the plugin token in Momence, then run `npx wrangler secret put MOMENCE_PLUGIN_TOKEN` with the new value.
3. Optional later: move /classes and the Workshops page to the Worker too (decision 3 in the handover).

## Changing trainings later

Edit `config/trainings.json`, open a pull request, merge. The deploy updates the Worker. No Squarespace edit needed.
