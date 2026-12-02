# RA Homepage "What's on": session handover v1

2 Dec 2026. Prepared for Haidar, to start a new Claude Code session and a new repo (Cloudflare Worker + GitHub). Nothing on the live site was changed while writing this.

## 1. Where things stand

- **The homepage is the old /home-2 page.** www.radiantlyalive.com/ and /home-2 serve the same page (canonical `https://www.radiantlyalive.com`). Saving it in Squarespace changes the live homepage straight away.
- **Live What's on block: v21.** Read from the public page on 2 Dec 2026, it matches `claude/claude_RA_Home_WhatsOn_CodeBlock_v21.html` exactly (31,791 characters).
- **Where it sits:** section 4, section id `6abc8c88e923b123d6562fff`, theme `bright-inverse` (BRIGHT 1, renders #FFFFDD, which is off palette). Code block `fe-block-yui_3_17_2_1_1793170999943_10103`, under a native eyebrow "Happening now" and heading "What's on in the next few weeks."

### Homepage sections (live, 2 Dec 2026)

| # | Theme | Content | Code block |
|---|---|---|---|
| 1 | bright | Hero, "It starts in the room. It doesn't end there." | no |
| 2 | light-bold | Ways in (rows + hover photo) | yes, `ra-ways` |
| 3 | white | The studio, stats | yes |
| 4 | bright-inverse | What's on slider | yes, `#ra-whats-on` v21 |
| 5 | bright | Depth line, film, Move Beyond Your Self | no |
| 6 | light-bold | Teacher training, the Academy | yes |
| 7 | white-bold | Testimonials | no |
| 8 | white | Newsletter (Squarespace newsletter block) | no |
| 9 | light-bold | Breath line, "Nothing here is in a hurry." | no |
| 10 | bright | Talk to us (form block) | no |
| 11 | black-bold | Footer, Klaviyo onsite script (company T7a2Fb) | no |

The Today/Tomorrow classes block (`claude/claude_RA_Classes_TodayTomorrow_CodeBlock_v2.html`) is built but not on any page. Its data file `classes.json` did not exist when last checked.

## 2. How the v21 block works

**Layout.** On desktop it shows 3 large cards with Crimson round arrows on the outer card edges at mid-card height. Tablets show 2 cards and phones 1, each with a peek of the next. Dots under the cards show one per slider position. Under the slider are two underlined text links: "See all workshops & events" (/studio-workshops-events-ubud) and "See all short trainings" (/short-trainings-overview).

**Cards.** Every card has a 16:9 photo, a label row (category left, status right), the date, the title, a "With …" line, then the CTA on the left and the price on the right.
- **Short training cards:** Deep Plum card, Cream label, Amber date, Cream title, CTA and price, Linen teacher line.
- **Workshop cards:** Cream card, Linen label, Crimson date and CTA, Plum price.

**Order:** short trainings first, then paid workshops and events, then free ones last. Each group runs by date.

**Data, two sources fetched in the browser:**
1. Workshops and events come from the Momence plugin API, `https://momence.com/_api/primary/api/v1/Events?hostId=5617&token=…`. The filter is `type === "Workshop"`, from next Monday for 1 week (`startFrom`, `weeks`). The "Workshop | Title" prefix becomes the label.
2. Short trainings come from `/short-trainings-shop?format=json` on this site, plus a hand-kept `CONFIG.trainings` list.
   - The list holds what the store doesn't: title, teachers, dates (or `runs`), page, image and fixed `priceIDR`.
   - `product` is optional. Simon has none because he books on Momence.
   - Products not in the list never show.
   - A training appears once it starts within 180 days (`trainingHorizonDays`). The limit is 3 trainings.

**Current trainings list (v21):**

| Training | Dates | Price shown | Store product |
|---|---|---|---|
| Himalayan Kriya Yoga Level 1, Samten & Nora | runs: 29 Jan to 5 Feb, 23 to 30 Mar, 29 Sep to 6 Oct 2027 (next run shown) | From IDR 16,700,000 (early bird) | `himalayan-kriya-yoga-level1-samten-nora` |
| Yoga Beyond Strength & Flexibility 50H, Simon Borg-Olivier | 19 to 25 Feb 2027 | From IDR 21,100,000 | none (Momence link) |
| Bali Mysore Season & Three Week Immersion, Kino & Tim | 16 Mar to 4 Apr 2027 | From IDR 6,800,000 | `ashtanga-immersive-training-kino-tim-early-bird-price-man5j` |

**Other settings:**
- `priceStyle: "full"` gives IDR 350,000; `timeFormat: "12h"` gives 5:00 PM; `freeLast: true`.
- Cache: 10 minutes in sessionStorage under `raWhatsOn:v21`. Bump the key whenever the trainings change.

**Brand:** palette colours only, no tints, no `font-family`, no `!important`. Crimson is the only interactive colour, and Amber is used only for the date on dark cards.

## 3. Secrets check (2 Dec 2026)

Scanned: the live homepage, /classes, /studio-workshops-events-ubud, /short-trainings-overview, every What's on version from this session, the classes and workshops blocks, and a project search.

| Found | Where | Risk |
|---|---|---|
| Momence plugin token (redacted) with host ID 5617 | What's on block (homepage, v3 onward) and Momence's own widget on /classes | Low. It's Momence's public plugin token, already published by Momence's own embed on /classes. It is read-only. |
| What the token's endpoint returns | Public event list: titles, descriptions, teachers, prices, `capacity`, `spotsRemaining`, `ticketsSold`, and `streamLink` / `streamPassword` fields | Medium if an online event is ever added. `streamPassword` was null on all events checked, but if one is set, anyone can read it from this endpoint (and from Momence's widget). `ticketsSold` shows sales numbers publicly. |
| Klaviyo company ID `T7a2Fb` | Footer onsite script | None. Public by design. |
| Momence client secret, Klaviyo private key (`pk_`), Stripe, GitHub or Cloudflare tokens, JWTs, Zapier hooks, passwords | Not found on the pages or in the session files. The project search found variable names only (anniversary booking README), no values. | None found. |

**Not verified:**
- The `radiantlyalive/ra-momence-sync` repo: whether it's private, and where its Momence credentials live. This session has no GitHub access to it, and github.io is blocked from here. No live page uses that feed now.
- Project docs were searched, not read one by one (186 docs).

**What the Worker approach fixes:** the token moves into a Worker secret, the page fetches one trimmed JSON, and `ticketsSold`, `capacity`, `streamLink` and `streamPassword` never reach the browser. The Momence plugin token can then be rotated in Momence. That doesn't stop Momence's own widget on /classes from exposing the same data.

## 4. Proposed next step: Cloudflare Worker + GitHub

**Repo** (company GitHub account, private), e.g. `radiantlyalive/ra-site-data`:

```
worker/
  src/index.ts          GET /whats-on  (later /classes, /workshops)
  wrangler.toml         route or workers.dev subdomain, cron trigger
config/
  trainings.json        the CONFIG.trainings list, edited by pull request
blocks/
  whats-on.html         the Squarespace code block (fetches the Worker only)
docs/
  handover.md           this file
.github/workflows/
  deploy.yml            wrangler deploy on merge to main
```

**What the Worker does:**
- Fetches the Momence events with the token from a Worker secret (`MOMENCE_PLUGIN_TOKEN`, `MOMENCE_HOST_ID`).
- Fetches `/short-trainings-shop?format=json` and merges in `config/trainings.json`.
- Applies the same filters, order and date rules as v21.
- Returns only the fields the cards use: kind, status, date, title, meta, price, cta, url, image, sortAt, training.
- Caches at the edge for 5 to 10 minutes, or prebuilds the response on a cron.
- Sends CORS for `https://www.radiantlyalive.com` only.
- On error, returns the last good response.

**Code block:** keeps v21's HTML and CSS. The script fetches one URL and renders, so all the CONFIG logic moves into the Worker. Keep `trainings` editable in the repo, not in Squarespace.

**Secrets:** stored in Cloudflare (`wrangler secret put`) and in GitHub Actions secrets (`CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`). They never go in code, commits, Squarespace, project docs or chat. Commit a `.env.example` with names only.

**Decisions before building:**
1. A Cloudflare account and who owns it.
2. Worker URL: a workers.dev subdomain, or a route such as `data.radiantlyalive.com` (needs the domain's DNS on Cloudflare).
3. Whether the Worker replaces `ra-momence-sync` (GitHub Pages) for /classes and the Workshops page too.
4. Whether to rotate the Momence plugin token once the Worker is live. Momence's own widget on /classes uses the same token, so check that first.

## 5. Working method that worked (keep it)

- **Snapshot first.** Before each change, read the live block from the public page and save it as the snapshot.
- **Writing the code block:**
  - Open the block's editor panel, then get the CodeMirror view from `.cm-editor .cm-content` through `cmTile`.
  - Check that the editor text's SHA-1 matches the live file.
  - Build the new text from line hunks and check its SHA-1 against the new file before dispatching.
  - After dispatch, read back the length and SHA-1.
  - Squarespace drops the file's final newline.
- **Stale sessions.** If an editor tab was open while someone saved elsewhere, Exit without saving, reload the frame, then edit again.
- **Saving.** Never save or publish without an explicit yes. Saving the homepage makes it live.
- **Testing.** Use Playwright with routed fetches (real store JSON plus sample Momence events dated next week) at 1300, 800 and 390px, light and dark.

## 6. Open items for Rafa

1. Section 4 theme: still BRIGHT 1 (#FFFFDD, off palette).
2. The Simon 50H page lists the early bird (25,357,000 IDR) above the regular price (21,100,000 IDR). The card shows From IDR 21,100,000.
3. Himalayan Kriya "From IDR 16,700,000" is the early bird, valid until 5 Jan for the first run.
4. Personal payment products are public in the store at their product URLs: "Remaining Payment for Karin", "Full weeks for Stefano", "Special Full Weeks Price for Micon". They never show on the homepage.
5. "See details" on Deep Plum cards is Cream, not Crimson, because of contrast. Brand law and the colour skill differ on link colour for dark surfaces.
6. Classes Today/Tomorrow block: which page, and the footer link target (Momence or /classes).

## 7. Files (project)

- Live block: `claude/claude_RA_Home_WhatsOn_CodeBlock_v21.html`. Earlier versions: v1 to v12, v20. The `v13` project file is another session's v19.
- Snapshots: `claude/claude_RA_Home_WhatsOn_Live_v19_Snapshot_2026-11-25.html`, `claude/claude_RA_Home2_S4_Snapshot_2026-10-28.md`, `claude/claude_RA_Home2_S4_Snapshot_2026-10-28_b.md`
- Workshops page (old Momence block): `claude/claude_RA_Workshops_S2_Snapshot_2026-10-28.md` and `_MomenceBlock_Snapshot_2026-10-28.html`. Brand-fixed block (not installed): `claude/claude_RA_Workshops_Events_CodeBlock_v1.html`
- Classes block (not installed): `claude/claude_RA_Classes_TodayTomorrow_CodeBlock_v2.html`

## 8. Starting prompt for the new Claude Code session

```
Repo: radiantlyalive/ra-site-data (new, private). Read docs/handover.md first.
Goal: a Cloudflare Worker that serves GET /whats-on for the radiantlyalive.com
homepage, replacing the two browser fetches in the v21 code block
(blocks/whats-on.html, copied from claude_RA_Home_WhatsOn_CodeBlock_v21.html).
Keep v21's output, order and date rules exactly; move CONFIG.trainings to
config/trainings.json; return only the fields the cards render; never return
ticketsSold, capacity, streamLink or streamPassword. Momence token and host ID
come from Worker secrets; commit .env.example with names only. CORS for
https://www.radiantlyalive.com only. Edge cache 5 to 10 minutes, last good
response on error. Tests for the filter, order, runs and price rules.
GitHub Action deploys with wrangler on merge to main.
Do not touch the live Squarespace site. When the Worker is ready, produce the
updated code block for review; saving it on the homepage needs Haidar's yes.
Brand law for any HTML or CSS: eight-colour palette only, Crimson the only
interactive colour, no em dashes, no font-family, no !important.
```
