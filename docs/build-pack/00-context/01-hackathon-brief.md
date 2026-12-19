# Hackathon brief: Burn the Chat

This file holds the event facts the build depends on. Module M18 (Video and event entry) reads it. So does anyone who writes the entry text.

- First read: 18 December 2026. Re-check: 19 December 2026.
- Sources: the event site https://www.burnthechat.com/ and its live data feed https://www.burnthechat.com/api/campaign .
- Rules are written here in our own words. Open the source before the owner submits, because the site can change.
- The agents do not record, post, submit, vote or claim credits. Those are owner steps HUMAN-9 and HUMAN-10 in `WORK-SPLIT.md`.
- This file states the closing time as a fact. It does not plan against it. The build order is in `WORK-SPLIT.md` and `08-reference/day-plan.md`.

## 1. The event in short

| Item | Fact | Source |
|---|---|---|
| Name | Burn the Chat | burnthechat.com |
| Run by | OpenUI (Thesys) | burnthechat.com |
| Format | Online. Solo or team. Entrants are 18 or older | Site rules panel (`#panel-rules`), read 18 Dec |
| Opens | `opensAt` 2026-12-08T17:00:00Z | `/api/campaign`, 19 Dec |
| Submissions close | `submissionsCloseAt` 2026-12-21T07:59:00Z. That is 20 Dec 2026, 11:59 PM PT, and 21 Dec 2026, 1:29 PM IST | `/api/campaign` and the site text, 19 Dec |
| Late entries | Not accepted | Site FAQ (`#faq`), 19 Dec |
| Voting closes | `votingCloseAt` 2026-12-22T07:59:00Z. That is 22 Dec 2026, 1:29 PM IST | `/api/campaign`, 19 Dec |
| Winners announced | 2026-12-22T18:00:00Z | Site config (`/redesign-4/js/config.js`), read 18 Dec. Not in the 19 Dec feed |
| Phase on 19 Dec | `phase` "open", `canSubmit` true, `canVote` true | `/api/campaign`, server time 2026-12-19T05:03:53Z |
| Organizer handles | `@openuidev` on X. "OpenUI" on LinkedIn | `/api/campaign` `handles` |

## 2. Tracks

Life OS enters the **Application** track.

| Track id | Name on the site | What it asks for | Judged on | Track prize |
|---|---|---|---|---|
| `renderer` | Firestarter | Bring OpenUI Lang to a new stack | Spec coverage, streaming quality, code | Mac Studio M5 Max |
| `application` | Slow Burn | A useful product people would come back to | Usefulness, interface fit, UX polish | 14-inch MacBook Pro M5 Max |
| `wildcard` | Playing with Fire | Put OpenUI somewhere surprising | Originality, a live demo on the real thing, audience reaction | Apple Vision Pro M5 |

Source: `/api/campaign` `tracks`, 19 December 2026. The site also says judges may move a build to another track (read 18 Dec).

## 3. The rules, in our words

| # | Rule | Where it is stated |
|---|---|---|
| 1 | Submissions are open from 8 December until 20 December 2026, 11:59 PM PT. A late entry is not accepted | Site submit panel (`#panel-submit`) and FAQ, 19 Dec |
| 2 | An entry needs five things: a name, one line on what it does, a track, a repo or package link, and a demo video of about a minute on YouTube or Loom | Site submit panel and rules panel, 19 Dec |
| 3 | An Application entry may add a link where people can try the build. This is optional. The video is enough | Site FAQ, 19 Dec |
| 4 | The build must be posted on X or LinkedIn. The post tags `@openuidev` (X) or OpenUI (LinkedIn), carries a link to the build, and is public. The organizers check the post | Site submit panel, 19 Dec |
| 5 | OpenUI must be really used. In the site's words: "OpenUI has to do real work in your build." | burnthechat.com rules panel, 19 Dec |
| 6 | AI coding tools and open-source code are allowed | Site rules panel, 19 Dec |
| 7 | A maker may enter several distinct builds. One build can win one track prize | Site rules, read 18 Dec |
| 8 | Voting needs sign-in. One vote per person per build. Bought or fake votes lead to disqualification | Site FAQ and rules panel, 19 Dec |
| 9 | Links must be public `http` or `https` URLs. An IP address, `localhost` or a `t.co` link is refused. No email address may appear in a public field | Form code (`/redesign-4/js/enter.js`), read 18 Dec |

What rule 5 means in practice: on 18 December two leaderboard entries said they had changed their build after organizer feedback, so that it emits valid OpenUI Lang and renders it with the official `Renderer` from `@openuidev/react-lang`. A hand-built screen that only looks like OpenUI is at risk. Life OS meets the rule through modules M04, M06 and M10.

## 4. Judging map (Application track)

The three criteria are usefulness, interface fit and UX polish. On 18 December the site described them as: it solves a real problem; the right screen for each answer; it feels finished. Each was scored 1 to 5 with equal weight. Judges are not named anywhere public.

The tests named below are defined in plan section 18 and listed in `08-reference/module-index.md`.

| Criterion | What a judge sees | Module that delivers it | Proof |
|---|---|---|---|
| Usefulness | A real household case: the machine is broken, repair or replace, and the trip budget stays protected. Every figure comes from code | M03, M10, M16 | T01, T02, T04, T05, T06 |
| Usefulness | A good price and a shortfall on the same screen: the watched price crosses the target, and replacing still breaks the budget. No purchase is suggested | M13, M10 | T07 |
| Usefulness | Real listings and prices through Monid, each with its source and time. Two sources that disagree are both shown | M07, M10 | T13 to T17, checks S1 to S3 |
| Usefulness | Three opinions side by side: Mirror, Advisor, Challenger. With no history the Mirror abstains | M11, M04 | T18, T30 |
| Usefulness | The decision is saved. The case, the choice and the watch come back after a restart | M05, M09, M13 | T20, T21 |
| Usefulness | The invoice closes the case. An unclear digit must be confirmed before anything uses it | M12, M10 | T09, check S8 |
| Interface fit | No chat window. Each screen is an OpenUI Lang program composed from the state of the case | M04, M06, M10 | T10, T11, T12, check S4 |
| Interface fit | The budget slider and the upgrade toggle recalculate at once, with no model call | M10 | T03 |
| Interface fit | Components fit the case: `BudgetEnvelope`, `OfferCard`, `RepairShopCard`, `TripCostCard`, `TripMap`, `WatchCard`, `OpinionColumns`, `Timeline` | M04 (other cases in M22) | Component list in `08-reference/module-index.md` |
| Interface fit | When a generated screen is invalid, the fixed Standard view shows the same data. The screen is never blank | M06, M08 | T10, T11, T12, T23 |
| UX polish | App shell, design tokens and fixed views that hold at 375, 768 and 1440 px and by keyboard alone | M08 | T27 |
| UX polish | Private display hides amounts and names on every screen | M08 | T26 |
| UX polish | A Receipt screen with one row per outside call. No amount or name appears in any "sent" list | M07, M08, M16 | T24, T25 |
| UX polish | Honest states: "not set up", "no result", a stale value with its time, lookups unavailable when offline | M07, M08 | T14, T15, T22, T23 |
| UX polish | An installed desktop app. A notification arrives when the watched price crosses the target while the window is closed | M14 | T29, check S7 |
| UX polish | No sample or hardcoded case data anywhere in the shipped build | M16 | T31 |
| UX polish | A video recorded from the real app | M18, owner step HUMAN-9 | `07-demo-and-submission/demo-script.md` |

Two more conditions sit beside the criteria.

| Condition | What shows it | Module |
|---|---|---|
| OpenUI does real work (rule 5) | Screens are OpenUI Lang programs. They are validated with `createParser` and rendered with `Renderer` from `@openuidev/react-lang`. `docs/PROVEN.md` records the API names as read from the installed packages | M04, M06, M10 |
| Best Use of Monid | A real Monid call is visible in the video. The Receipt screen shows the endpoint and the cost of each call. Every run carries `maxCost`. The cost shown is read from Monid's response, not from the model | M07, M08, M10, M18, owner step HUMAN-10 |

## 5. Submission fields

The owner signs in (Google, or a 6-digit code sent by email) and fills the form. Module M18 prepares the text. The agent enters nothing.

| Field | Rule | Prepared by | Entered by |
|---|---|---|---|
| Name and email | The owner's own. Never stored in this pack or in the repo | Nobody | Owner |
| Title | 80 characters at most | M18 | Owner |
| One line | 30 to 400 characters | M18 | Owner |
| Track | Application | M18 | Owner |
| Repo or package link | A public `http(s)` URL. See rule 9 | M18. A private repo is made public only after the owner confirms what stays in it | Owner |
| Demo video link | YouTube or Loom. About a minute | Owner records it (HUMAN-9) | Owner |
| Link to try the build | Optional for Application entries. ⚠ to confirm in the M18 dry run: on 18 Dec the form code had no separate field for it | M18 | Owner |
| Extra prizes: Leaderboard | Ticked by default. Keep it ticked to compete for Hottest Build | M18 | Owner |
| Extra prizes: Best Use of Monid | Unticked by default. Tick it only if a real Monid call is visible in the video (HUMAN-10) | M18 | Owner |
| Public post | On X or LinkedIn. See rule 4 | M18 drafts it (`07-demo-and-submission/x-thread-draft.md`) | Owner posts it (HUMAN-9) |

Notes on the form:

- Post check. The form code names four reasons a post fails: the mention is missing, the post is private, the link is wrong, or the post is a duplicate. On 19 December the feed showed `socialChecks` false and `manualProof` true, so posts were being checked by hand at that time.
- Video length. The rules say about a minute. On 18 December a label in the form said "2 min". ⚠ To confirm in the M18 dry run. Of 38 entry videos sampled on 18 December, the median was about 65 seconds.
- The form dry run is plan check 10 and belongs to M18.

## 6. Prizes and credits

| Award | Prize | Notes |
|---|---|---|
| Best Renderer | Mac Studio M5 Max (listed at 3,799 US dollars) | Track prize |
| Best Application | 14-inch MacBook Pro M5 Max (listed at 3,599 US dollars) | Track prize. The one Life OS is entered for |
| Best Wildcard | Apple Vision Pro M5 (listed at 3,699 US dollars) | Track prize |
| Hottest Build | PS5 Pro bundle | Most valid upvotes across all tracks when voting closes. Needs the Leaderboard box |
| Best Use of Monid | 1,500 US dollars in cash | Open to all tracks. Can be won together with a track prize. Needs the box ticked and Monid shown in the video |

Sources: `/api/campaign` on 19 December for the track prizes and Hottest Build; the site's Monid panel (`#panel-monid`) and prizes panel (`#panel-prizes`) for the rest; list prices from the 18 December read.

Credits for builders:

| Credit | Amount | State on 19 Dec | Owner step |
|---|---|---|---|
| Monid | 10 US dollars for new accounts, through the event's claim form. First read: offered through 10 January 2027, and the credit expires after 30 days. A new Monid account also starts with 1 US dollar and needs no card | Offered | HUMAN-3 |
| Nebius Token Factory | 50 US dollars for every participant, and up to 50 more through its builder programme | Offered | HUMAN-5 |
| OpenUI Cloud | A pool of 15,000 US dollars: 100 each for the first 150 makers with an accepted build | Full. See section 7 | None. The design does not depend on it |

## 7. What changed between 18 and 19 December 2026

| Item | First read, 18 Dec | Re-check, 19 Dec | Effect on the pack |
|---|---|---|---|
| Voting | An earlier note said guest voting was on | Sign-in is needed. One vote per person per build. Feed: `guestVoting` false | None for the build. The owner's post should say that voters sign in |
| OpenUI Cloud credit pool | Open: 100 US dollars each for the first 150 makers | Full. Feed: `poolCents` equals `capCents` (1,500,000), `nextContributionCents` 0, `eligibleMakerCount` 153 against 150 `spots` | That credit is no longer available. Nothing in the design used it |
| Participants | 923 | 967 | None |
| Valid submissions | 236 | 242 | None |
| Entries listed | 255 | 292 (`listedCount`) | The entry review in section 8 covers the 255 seen on 18 Dec only |
| Closing time | 2026-12-21T07:59:00Z | Same | None |
| Required items, post rule, "real work" rule | As in section 3 | Same | None |

## 8. Existing entries (as seen on 18 December 2026)

Source: `existing_submissions.md` in the research notes. It is a review of all 255 leaderboard descriptions and about 25 READMEs. The 37 entries listed after that review were not read.

**By track:** Application 142, Renderer 78, Wildcard 35, from 160 makers.

**Themes inside the Application track** (one tag per entry, tagged by hand):

| Theme | Entries |
|---|---|
| Developer tools and coding-agent oversight | 34 |
| Education | 14 |
| Creative tools | 14 |
| Small-business desks | 13 |
| Personal productivity | 12 |
| Decision support and purchase decisions | 9 |
| Sports and events | 9 |
| Personal finance | 7 |
| Legal, paperwork, civic | 7 |
| Travel | 5 |
| Household, food, shopping | 4 |
| Health and care | 3 |

Finance and decision entries together are 16 of 142. On 18 December each of them had 5 votes or fewer.

**The closest entries:**

| Entry (rank on 18 Dec) | What it does | What it does not have |
|---|---|---|
| Afteryear (213) | A cost workbench for electronics before purchase. Uses Monid for eBay sold listings and Amazon search, with a cost per call and a cap. Has a repair-mode control. Ships recorded runs; live mode needs the user's own key | A personal budget, a saved decision, a price watch, opinions |
| buy-or-skip (not listed on 18 Dec; public repo) | A Buy, Wait or Skip verdict with Monid Amazon and shopping search. Saved runs play by default | A budget, saved decisions, alerts |
| Headroom (117) | "Can I afford this before payday". Code owns every number. Data in browser storage | Protected goals, a price lookup, a saved decision or follow-up |
| Sumwise (61) | Money questions answered with working screens, including an affordability check. Screens can be pinned | Live prices, Monid, protected goals |
| DECISION D (66) | A tunable decision screen. The user seals a pick and is brought back later (as described by its maker) | Live prices, a budget |
| Forma (171) | Decision workspaces that persist in the browser | Live prices, opinions |
| Decision Desk (222) | A weighted comparison with a local-model option | Persistence, live prices |

**What nobody showed on 18 December:**

| Element of Life OS | Who showed it |
|---|---|
| A protected goal or ring-fenced budget, where a good price can still be unaffordable | None found |
| A price watch that persists | None found |
| Repair or replace that starts from a broken appliance | None found. Afteryear has a repair mode inside a pre-purchase model |
| Several opinions side by side | One Wildcard entry (a mock court). No finance or decision entry |
| Per-agent data permissions in a consumer app | None found |
| A live price through Monid in a purchase decision | Afteryear, buy-or-skip |
| Reading an invoice or receipt | Three or four entries, none tied to a price lookup |

**How entries use Monid.** At least 18 listed builds and 4 public repos used Monid on 18 December. Most used it for news, Reddit, X, YouTube or general search. Two used it for retail prices. A common pattern has formed: a receipt for each call with the endpoint, cost and latency; a hard `maxCost` on every run; the cost read from Monid's response. Life OS follows that pattern through M07 and the Receipt screen.

**One pattern Life OS does not follow.** Many entries play recorded runs when no key is present, with a label. Life OS has no recorded mode. With no key, a lookup shows "not set up" and the owner types the quote with its source (test T23, and rule 1 in `README.md`).

**The quality bar.** The entries at the top are small and finished. They have a hosted or installable build, a video of about one minute, controls that respond without a model call, numbers computed in code, and visible test counts. At least 13 descriptions say that figures come from code and never from the model, so that is expected of any money entry.

**Organizer signals.** On 16 December the organizer account named 23 builds in a highlight thread. None was a finance or decision build. The named builds share a screen that is plainly not a chat at first sight. The organizers also check real OpenUI use (section 3, rule 5).

**Names.** "Decision Desk", "Forma" and "Today" were each used by two entries. The title should not collide with them.

**Limits of this review.** Absence claims rest on a keyword search of 255 short descriptions and on about 25 READMEs. Videos were not watched. A feature can exist in an entry without being described. Entries added after 18 December were not reviewed.
