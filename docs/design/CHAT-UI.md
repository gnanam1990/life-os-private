# Life OS chat-thread UI (design, 19 Dec 2026)

Status: decided and contracted, not yet built. It replaces the screen-by-screen frame of `apps/web` with one chat thread, live cards inside replies and a right canvas, as the owner decided on 19 Dec 2026. The decisions are recorded in `docs/DECISIONS.md` (D-chat-thread, D-chat-nav, D-reply-prose, D-read-message, D-ui-tars-reuse, D-thread-contract, D-thread-routes). The shared contract (section 3.1 to 3.2) is in `packages/contracts` (`schemas/thread.ts`, `message.ts`, `thread-link.ts`, `thread-event.ts`, `thread-intent.ts`, the `/v1/threads` rows of `routes.ts`, and `Transport.subscribe` in `ports.ts`). Where this document and the contract differ, the contract wins.

The owner chose this layout knowing it goes against the event's "Burn the Chat" theme.

Sources read (read only):
- Life OS at `origin/main` f385cab and the wiring branch that became #45 (design kit #44 plus routing).
- `docs/design/DIRECTION.md`, `docs/CUSTOMISE.md`, `docs/build-pack/04-UIUX-SPEC.md` (sections 1, 4, 5, 6), `docs/build-pack/02-TDD.md` (sections 2, 5, 6, 8, 9, 10.5), `packages/openui-lib`, `packages/model`, `apps/service/src/screen-pipeline.ts`, `apps/web/src/{app.tsx,router.ts,transport.ts,views,features,components}`.
- UI-TARS Desktop, commit 3ac2cb8d (9 Oct 2026), Apache-2.0: `multimodal/tarko/agent-ui` (the Agent TARS web UI), `multimodal/tarko/ui`, `apps/ui-tars/src/renderer`. Read only; no scripts run, nothing installed.
- Mobbin references (section 1.10).

---

## 0. Decisions this design needs first (owner rules that it overrides)

The chat thread contradicts written rules. Each now has a `docs/DECISIONS.md` entry citing the owner's choice of 19 Dec 2026:

| # | Rule now | Change |
|---|---|---|
| D1 | Spec 1, principle 1 "No chat": no chat box, no thread, no prompt field. Spec 4.5: no floating chat button. DIRECTION 7: no `cmdk`, "spec principle 1 forbids any prompt field" | Replaced. One composer and one thread per conversation are the main surface. Still no floating button and no command palette |
| D2 | Spec 4.2 nav (Today, Cases, Plans, Watchlist, Decisions, Vaults) and the phone tab bar | The sidebar lists conversations grouped by workspace. The old screens move to a "Library" group (section 2) |
| D3 | TDD 9: "Every model call is listed here. There are no others." | Add one call, "Read a message" (section 3.4). It runs only on `text_with_preview` or `local` routes and only on masked text. `states_only` and `none` never receive the owner's text |
| D4 | DIRECTION 10 copy rule: no "AI", "assistant", "Ask", "prompt" | Kept. Composer placeholder: "Describe a decision, or add an invoice". The app never names itself an assistant. Keep "Ask about a document" only as it is today, for the voice question |
| D5 | Spec 1, principle 2 "Code owns numbers" | Kept and extended to the thread. Reply text is either a code line from the copy table or short model prose that carries no amount, price, date of money, name or account detail (D-reply-prose, section 3.3). Amounts appear only inside cards and code lines, through `Amount`/`Masked` |

Unchanged and binding: approvals stay sealed cards and typed text approves nothing; fixed views are never generated; arithmetic runs in the page from `@lifeos/core`; every value shows its label; nothing is sent or bought without an approval card; the screen is never blank (Standard view); no sample data; DIRECTION tokens, type, motion and anti-slop checklist.

---

## 1. Layout

### 1.1 Frame at three widths

Breakpoints stay as in the spec (below 768, 768 to 1439, 1440 and up). All values are tokens or steps of the 4px grid.

| | 1440 and up (wide) | 768 to 1439 (medium) | Below 768 (phone, designed at 375) |
|---|---|---|---|
| Sidebar | 240 wide, `bg-page`, right hairline. Collapsible to the 80 rail with a button in its header | 80 rail by default (icons: New conversation, Search, Library, Settings); a 280 overlay drawer opens the full list | Hidden. A 44×44 menu button in the top bar opens a left drawer (vaul, 85% width, max 320) |
| Top bar | 56, spans thread and canvas: thread title (16/500, masked when private) left; the four always-reachable controls right (role, Private display, Approvals with count, Lock) as icon + word | 56, same; controls as icon + word where they fit, icon only below 1024 | 56: menu, thread title (truncate), then the four controls as 44×44 icons (spec 4.3 holds) |
| Thread column | Canvas closed: content column max 720, centred in the remaining width. Canvas open: the thread takes what is left (1440 − 240 − 560 = 640), content padding 24 | Content column max 720, padding 24. Canvas opens as an overlay panel from the right (see canvas) | Full width, padding 16 |
| Canvas | Grid column on the right, default 560, drag handle on its left edge resizes 480 to 720 (stored per device). Opens beside the thread, never over it. Hairline left, `bg-page` | Right overlay panel, width min(560, 100% − 80), `shadow-float`, `animate-panel-in`. The thread stays visible under the rail | Full-screen sheet (vaul): top radius 19.5, 8 from the top, drag handle 36×4, header 48 with title and Close, safe-area padding. Opened by "Open board" on any card |
| Composer | Sticky at the bottom of the thread column, same width as the content column, 16 above the bottom edge | Same | Sticky above the safe area; no tab bar (D2) |
| Banner (locked, offline, not set up) | 40 strip under the top bar, across thread and canvas, one at a time, spec order | Same | Same |

At 1440 with the canvas open, if the window is narrower than 1440 + 160 the sidebar collapses to the rail by itself, so the thread never drops below 560 content. The sidebar state the owner sets by hand wins over this.

### 1.2 Sidebar

Top to bottom:

1. Header row 56: wordmark "Life OS" (16/600, flat 20px ink square mark), collapse button (`SidebarSimple`, 36).
2. "New conversation" as a full-width secondary button (44, `PlusCircle`), shortcut `Ctrl+N` shown as a keycap on hover only.
3. Search field (36 tall, radius 13, `MagnifyingGlass`): filters thread titles locally. Titles only; message text is not indexed in the first version (stays inside the vault and is not searched across workspaces the role cannot see).
4. Pinned (only if any): rows 36, 2 gap.
5. Conversations grouped by workspace, then by date inside each workspace: section label = workspace name (caption 12/500 ink-3, 24 above, 8 below) with a count; inside, date buckets "Today", "Yesterday", "This week", "Earlier" as quiet sub-labels. A workspace group is a Radix Collapsible; the current one is open. 10 rows per bucket, then "Show more" (pattern from UI-TARS `ChatSession.tsx`).
6. Row anatomy (36 tall, radius 10): 18 icon column (case state icon: `Folders` open, `HourglassMedium` waiting, `Binoculars` watching, `CheckCircle` done, `ChatCircle` for a thread with no case yet) + 10 gap + title (14/400, truncate, masked when private) + right slot: a 6px ink dot when the thread has an unread app message (scheduler alert, check-in due). Current row `bg-card` + 2px ink left bar + `aria-current="page"`. Hover reveals a 28 overflow button: Rename, Pin, Move to workspace, Archive. Delete is not in the row menu (archive only; permanent delete lives in Settings with the confirm dialog).
7. Library (collapsed group): Today, Cases, Watchlist, Decisions, Plans, Vaults, Workspaces, Receipt. Each opens its existing page in the thread column (section 2.3).
8. Footer pinned to the bottom: Settings, Recovery (row 36 each).

### 1.3 Thread column and message anatomy

Vertical rhythm: 24 between messages, 12 between parts inside one message, 32 above a date divider (caption ink-3, centred, "Friday 19 December").

**Owner message.** Right-aligned bubble, `bg-raised`, radius 16, padding 12/16, max 80% of the column and 72ch, text 16/24 ink, `white-space: pre-wrap`. Attachments above the text as 64×64 tiles (image thumb or `FilePdf` icon + page count), radius 10. Hover row under the bubble: time (caption ink-3, tooltip with the exact time), Copy, Edit (re-sends as a new message; the old reply stays, marked "Replaced by a newer message").

**App message.** No bubble (ChatGPT/Claude pattern). Left-aligned, full column width. A 20px flat ink square mark sits left of the first line only on medium and wide; none on phone. Parts in order:

1. Reply line(s): body 16/24 ink, short. Either short model prose that passed the leak checks or a code line from the copy table (section 3.3). At most two lines before the first card. A model line looks the same as a code line; it never holds a figure.
2. Step rows (outside calls and long work): one 40-tall row per step: state icon (16) + label ("Looking up prices") + quiet detail ("Sends: model number, market") + right: elapsed time (figures) or "Checking…" spinner. States: waiting `CircleDashed`, running `CircleNotch` spin, done `CheckCircle`, failed `Warning`, not set up `CircleDashed` + "Not set up". A finished step row is a button that opens its Receipt row in the canvas. Pattern from UI-TARS `ToolCalls.tsx` + `ActionBlock.tsx`, rebuilt on tokens.
3. Cards (section 1.5), in a fixed order per reply kind (section 1.6).
4. Footer: time, "Receipt" text link when the reply made an outside call, "Open board" when it produced a board. No thumbs, no regenerate button (regeneration of a screen is the existing `refresh_lookup` / re-open path, not a chat action).

**Choice part.** When the app cannot tell what the owner wants (section 3.4), the reply is one code line ("Which one do you mean?") and up to four secondary buttons (44, full labels like "Open a case from this invoice", "Add a quote to Dishwasher repair"). A click runs that intent; nothing else is guessed.

### 1.4 Composer

- Card surface, radius 16, `shadow-card`, 1px line; focus: line-strong + the focus ring. Min height 56, grows to 200, then scrolls (UI-TARS `ChatInput.tsx` autosize).
- Left of the field: `Paperclip` (44) opens a menu: "Take a photo" (phone, Capacitor camera), "Choose a file" (image, PDF), "Import a calendar file" (`.ics`), "Import a statement" (when the workspace has the source kind). Drag and drop and paste of images/PDF onto the thread also attach.
- Right: `Microphone` (44) starts the voice question flow (existing `features/voice`, one question, one answer card, spec screen 18); while recording, the field shows the live transcript and a Stop button. Then the Send button: 40 circle, primary ink, `ArrowUp`; disabled with reason text below the composer when empty, locked ("Locked"), or offline ("Offline. Saved data can still be read.").
- While a reply is running the Send button becomes Stop (`Stop`, ink square inside a 40 circle). Stop cancels pending model and lookup work that has not started; a lookup already sent still lands in the Receipt.
- Keys: Enter sends, Shift+Enter new line (IME composition respected: no send while `isComposing`). Escape stops a running reply when the composer is focused.
- Attachment chips sit above the field inside the composer (64 tiles with a remove button, upload state "Reading…", failed "Could not read this file. Try again").
- Under the composer, one caption line (ink-3): the current workspace and its model route, e.g. "Home assets · Text stays on this device" (`states_only`) or "Home assets · Text is shown before it is sent to the hosted model" (`text_with_preview`). This is where the owner sees what leaves.
- Workspace selector: a 36 chip on the composer's left above the field on a new conversation only ("Workspace: Home assets", dropdown). After the first message the thread is bound to its workspace.

### 1.5 Card templates (fixed slots)

Every card in the thread and the canvas is one of six templates. A template has fixed slots; a card type fills slots, never adds new chrome. All are `Card` from the kit (radius 16, 1px line, `shadow-card`, padding 24, phone 16), except T4 which is `SealedFrame`.

| Template | Slots (top to bottom) | Width in thread | Used for |
|---|---|---|---|
| T1 Summary | eyebrow (workspace or kind, small ink-2) · title (card-title) · figure (one `Amount` in `text-figure` + `ValueLabel` inline) · meta rows (max 3, small, each with its label) · footer: one primary or secondary action left, up to two 36 icon buttons right | Full column | Case opened, Envelope summary, Watch, Asset, Decision record, Outcome due, Today decision |
| T2 Item | header line (store · condition) · figure + label · meta row (rating, source time) · actions (Refresh price, overflow: Exclude, Different variant) | Half column (2-up grid) when the column is 560 or wider, else full | OfferCard, RepairShopCard, evidence |
| T3 Board | title + "Open board" · a compact body rendered by the real component in `density="thread"` (section 3.5) · footer counts written by code ("3 offers, 1 incomplete") | Full column | Compare set, Plan impact (envelope), Opinions, Timeline, Planner, generated screen |
| T4 Sealed | the fixed component's own layout inside `SealedFrame` (ring, inner radius 13) | Full column, max 6 of 12 columns on canvas | Decide confirmation, Approval card, recovery key, lock card (only these, per DIRECTION) |
| T5 Status | icon + one sentence (spec string) + one action | Full column, muted panel (no shadow) or card | Not set up, consent before a lookup ("Sends: … Does not send: … Cap: …"), error with "Try again", "Preparing this view…" skeleton |
| T6 Form | `text-section` group heading · fields (label above, ValueLabel right of label, helper below) · sticky primary at bottom on phone | Full column | Capture (confirm read fields), quote entry, envelope and trip entry, watch definition |

Card rules:
- One clear next action per card (spec principle 5). No cards inside cards: grouped content uses hairlines or a muted panel.
- Cards in history are live: they load by ID through the existing `DataClient` or views, so figures are current. Each card stores `revisionAtPost`; if the record has moved on, the card shows the caption "Updated since this message" with `Clock` (ink-3). A card whose record was archived or revoked shows the reason line and no figures.
- Loading: skeleton in the card's own shape (`animate-skeleton`), hidden text "Loading". Load failed: "Could not load this card." + "Try again"; the rest of the message stays.
- Private display masks every amount and name in every card and thread title (existing `Masked`).

### 1.6 Placement rules (what goes where, in what order)

In a reply, parts appear in this order, always: code line → steps → T5 consent/status → T6 form (if input is needed) → T2 items (max 3, then "Show all 7 in the board") → T1 summaries → T3 board → T4 sealed. One reply never holds two T3 boards; a second board becomes the canvas tab and the reply shows a T1 pointer.

Canvas (desktop panel, phone sheet) shows the **case board** of the thread's case:
- Header 56: case title (card-title, masked), state chip with word, links "Receipt" and "Progress" (`ArrowSquareOut`), Close (`X`), and a pin toggle (keep the canvas open for this thread).
- Segmented tabs (existing kit `Tabs`): Compare, Plan impact, Opinions, Decide, Receipt, plus Planner or the template's own tab when the template has one. Tab bodies are the existing tab components from `views/case/*` and `features/first-case/*`, unchanged in behaviour.
- "Pinned" strip above the tabs when the owner pinned cards from the thread (pin is in each card's overflow): up to 4 T1/T2 cards in a 2-column grid (canvas 560+), 1 column below.
- Grid inside a tab: 2 columns at canvas width 560 and up, 16 gutter; normal cards span 1, wide blocks (BudgetEnvelope, OpinionColumns, TripMap, Timeline, DecisionBar, ItineraryBoard) span 2. Below 560: 1 column, program order.
- Opening rules: the canvas opens itself only once per thread, when the first T3 board arrives on wide screens. After the owner closes it, it opens only when they click "Open board". It never opens itself on phone or medium.
- A thread with no case yet has no canvas; "Open board" does not appear.

### 1.7 Empty state (new conversation)

No greeting (DIRECTION 10). Centred column max 720, vertically at 30% from the top:
- `h1` "Today" + date in ink-3 (the existing two-tone header), then the Today content as fixed cards: at most three Decision cards (T1, from `views/today.tsx` data) and one compact card with the Waiting / Watching / Done counts as buttons that open their threads. With nothing open: "No open decisions. Add one." (spec string) and no other card.
- The composer sits under the Today block, not at the bottom, until the first message is sent; then it docks to the bottom.
- Suggestions: up to three quiet text buttons under the composer, only real starting actions that **fill the box** when clicked and send nothing: "Open a case from an invoice" (also opens the file picker), "Compare prices for a model number", "Check a renewal". No sample conversation, no fake data. When Connections are not set up, the first suggestion is replaced by the muted panel "Nothing is connected. No sample case is added." with "Open Connections".

### 1.8 Streaming, skeletons, stop, error, retry

- Streaming unit is the **part**, not the token. Code lines appear whole. A step row appears as "running", then updates in place. A card appears first as its skeleton (shape-exact), then fills when its data loads. A generated screen shows a T5 skeleton with "Preparing this view…" until the program validates or falls back. Nothing tweens; amounts change in one frame.
- Typing indicator: while the reply has no part yet, one line "Working…" with the slow `CircleNotch` (reduced motion: the word alone). No pulsing dots.
- Scroll: auto-scroll only when the owner sends; when new parts arrive and the owner has scrolled up more than 50px, a 36 "Jump to latest" button appears above the composer (UI-TARS `useScrollToBottom` + `ScrollToBottomButton`). On thread switch, scroll to the last owner message.
- Stop: the reply is kept with what finished, and a caption "Stopped" (ink-3). Steps that never started show "Not started".
- Error inside a reply: the failed part becomes T5 with `Warning` (danger ink), the spec sentence and "Try again" (retries only that part, same `requestId` semantics: a repeated request id writes nothing twice). Codes follow TDD 6.3: `NOT_SET_UP` → muted panel, "Enter a figure by hand" and "Open Connections" (never styled as an error); `COST_CAP_EXCEEDED` → cap and estimate as figures; `RATE_LIMITED` → retry time; `LOCKED` → "Locked" and no retry; `CONFLICT_STALE_REVISION` → card reloads and says what changed.
- Whole message failed (core unreachable): the owner bubble keeps a caption "Not delivered" + "Try again". Offline: the banner, composer disabled with its reason, history readable (UI-TARS `OfflineBanner` pattern, restyled).
- Reconnect: the client resumes the event stream from its last cursor (section 3.2); duplicates are suppressed; the final message is reloaded from storage.

### 1.9 Approvals in the thread

- Anything that would leave the device as a commitment (a draft hand-off, a booking request, a cancellation message) is prepared by `POST /v1/actions/prepare` and shown as a T4 sealed Approval card in the reply: recipient (masked), validity ("Expires 18:40"), item, quantity, amount, the exact message in a muted block, permissions, then Reject / Edit (secondary) and Approve (primary). States Changed / Expired / Used follow the spec strings. The same card is listed in the Approvals inbox (top bar). Approving in either place updates both.
- After Approve, the only next step is the hand-off button ("Copy message", "Open in mail app", "Export .eml"); the card then reads "Handed off on {date}. Not confirmed as sent." Never "sent".
- Lookups that spend money (Monid) need their own click on the T5 consent card ("Look up prices", with Sends / Does not send / cap). Typing "look up prices" produces the consent card; it does not run the lookup.
- Saving a decision is the sealed Decide card's "Save decision"; the reply after it is the code line "Decision saved. Nothing was sent or bought." (existing toast string, here as a line) plus the Receipt summary.
- Text typed in the composer is never treated as approval ("yes", "go ahead" do not approve anything). Only the card buttons do.

### 1.10 References (Mobbin)

- [Retool app builder chat + preview](https://mobbin.com/screens/b93eb401-9e49-4924-bba6-07cf7ffe702c?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) and [Figma Make chat + canvas](https://mobbin.com/screens/2a9c0455-3619-4e6e-86c8-f7ce5fff1103?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp): narrow chat left, large preview right; we invert the proportion (thread is primary, canvas 560) because Life OS is read in the thread.
- [Slack side panel](https://mobbin.com/screens/94efa719-5349-4ed8-a5f8-819b2463762e?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp): right panel as a grid column with its own header and close, not an overlay.
- [FLORA thread](https://mobbin.com/screens/ec579810-d4f4-4061-8e00-472ea1d1489a?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp): unbubbled app replies, a quiet step line above a result, sidebar search over chats.
- [Dovetail chat](https://mobbin.com/screens/8f409598-67d0-4d03-99b3-b55ca3cc5594?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp): date-grouped sidebar, attachment tiles in the owner bubble, context chip in the composer.
- [Gemini artifact chip, iOS](https://mobbin.com/screens/efe255ba-27d8-4cde-8326-bb0c54e37115?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp): on phone a board is a card with "Open", which opens a full sheet. This is our T3 on phone.
- Counter-examples: [Muse](https://mobbin.com/screens/48d0dcce-7712-46ad-bf35-277959788e89?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) and [Amazon Alexa shopping](https://mobbin.com/screens/dbac3881-949e-4d1c-ac25-3913df8fb812?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) put model-written prices and a verdict in prose and offer "buy" in chat. Life OS forbids both (D5, section 1.9).

---

## 2. Mapping existing screens to cards, canvas views and pages

Paths are under `apps/web/src/` in the `feat/wire-web` worktree.

### 2.1 First-case journey in one thread

| Step | Today (screen and files) | In the chat UI |
|---|---|---|
| Start | Today `views/today.tsx` | New-conversation empty state shows Today cards (1.7). `#/today` routes there |
| Capture | Open a case `views/open-case.tsx`, `views/case/capture-tab.tsx`, `features/first-case/capture.tsx` | Owner attaches the invoice (photo/PDF) and sends. Step "Reading the invoice" (`POST /v1/imports`, local worker). Then T6 Capture form with the read fields, each ValueLabel "Observed" with region; "Show the document" opens the canvas Document view (regions as 1px rectangles). "Confirm the model number to continue." gates the form. "Open the case" (`POST /v1/cases`) → T1 "Case opened" and the thread is bound to the case and renamed by code to the case title |
| Quote / envelope / trip | `views/case/case-inputs.tsx`, `offer-form.tsx` | Typed values ("repair quote 240, valid to 2 Jan") are parsed in code into a T6 form prefilled with owner-entered values; nothing is saved until the owner presses "Save" on the card |
| Compare | `features/first-case/compare.tsx`, `views/case/compare-tab.tsx` | T5 consent card → owner clicks "Look up prices" → steps per lookup with receipt → up to 3 T2 OfferCards (+ RepairShopCards) → T3 Compare board (generated, or Standard view with its tag and reason). Canvas tab Compare |
| Plan impact | `features/first-case/plan-impact.tsx`, `components/ui/budget-envelope.tsx` | T3 board with BudgetEnvelope in thread density: bars + remaining + state word, one control (Replacement price slider). All controls (slider, "Keep the upgrade", "Lock trip dates", Undo) in the canvas tab. Arithmetic in the page from `@lifeos/core`, no model call, no new message per slider move |
| Opinions | `features/first-case/opinions.tsx`, `views/case/judgement-tabs.tsx` | T3 board: Mirror, Advisor, Challenger stacked (stance chip + first reason each); full three columns in the canvas. "Not useful" stays on each column |
| Decide | `features/first-case/decide.tsx`, `views/case/decide-tab.tsx` | T4 sealed Decide card inline (and the same component in the canvas Decide tab). `DecisionBar` options open it preselected. Never inside a generated layout |
| Receipt | `views/receipt.tsx`, `views/case/receipt-tab.tsx` | After any outside call, a T1 "2 calls left this device" with "Receipt"; full panel in the canvas Receipt tab; still a page at `#/receipt` |
| Outcome | `views/case/outcome-tab.tsx` | On the check-in date the scheduler posts an app message into the case thread (unread dot): T1 "Check-in due" with the segmented Verified / Owner-reported / Unknown and Save |
| Watch | `features/first-case/watchlist.tsx`, `views/case/watch-form.tsx` | "Watch this model" → T5 consent ("Sends: model number, market." + estimated cost, cap) → T6 watch form → T1 Watch card (WatchCard). A crossing posts an app message into the thread ("Target met, 150 short" built in code) |

### 2.2 Whole product

| Feature (files) | Becomes |
|---|---|
| Cases list `features/cases/*`, `views/nav-views.tsx` | Sidebar conversations (one case = one thread). Library > Cases keeps the table page |
| Watchlist | Library > Watchlist page (table + plot). Each watch also lives as a card in its case thread |
| Decisions, Memory, Scorecard `views/decisions-view.tsx`, `features/memory`, `features/evaluation` | Library pages, unchanged. Decision record also as T1 in its thread |
| Plans / Planner `features/planner` | Canvas tab "Planner" (ItineraryBoard) for travel/events cases; Library > Plans page for the week view |
| Approvals `features/approvals/approval-inbox.tsx` | T4 cards in the thread that prepared them + the top-bar inbox page (fixed, unchanged) |
| Drafts `features/drafts/*` | T1 Draft card → the existing text preview Dialog (spec 4.5 allows a dialog here) → T4 Approval card → hand-off |
| Agent progress `features/progress` | Step rows inline + canvas "Progress" link |
| Voice question `features/voice` | Composer microphone; answer card (T1 with the document region) |
| Asset view `features/assets` | T1 Asset card + canvas Document view |
| Workspaces (16 folders under `features/workspaces/*`), `views/workspace-screens.tsx` | Each workspace is a sidebar group. Its fixed overview opens in the canvas as "Workspace overview" when the thread has no case. Generated groups (renewal, recover, book, conflict, judgement) render in T3 boards via OpenUI like Compare |
| Vaults, Workspace set-up `views/vault-views.tsx`, `features/workspace-setup` | Library pages ("New workspace" stays there) |
| Standard view `views/standard.tsx` | Rendered inside any T3 board and canvas tab when generation is unavailable, with its tag and reason line |

### 2.3 Stays a normal page (rendered in the thread column, composer hidden)

Settings and Connections (`views/settings.tsx`), Recovery and the lock screen (`features/recovery/*`, sealed lock card), Private display (top-bar control and its confirm sheet/dialog, unchanged), Vault review, Evaluation mode, Receipt (full log), the dev gallery (`gallery/`, development only). Library pages render in the thread column with the normal `PageHeader`; a "Back to conversation" link returns to the last thread.

Routes: keep hash routing (`router.ts`). Add `#/t/{threadId}` and `#/t/{threadId}/board/{tab}`; keep `#/cases/{id}/{tab}` as a redirect to the case's thread with the canvas open on that tab, so existing links and e2e keep working.

---

## 3. Data and API

### 3.1 Records (zod in `@lifeos/contracts`, stored in the vault of the workspace)

Exact schemas: `packages/contracts/src/schemas/{thread,message,thread-link,thread-event,thread-intent}.ts`; JSON Schemas and examples under `docs/build-pack/08-reference/schemas/`. Summary:

```ts
Thread {
  id: 'thr_<ULID>', vaultId, workspaceId,
  caseId: string | null,            // bound when a case opens; one case, one thread
  title: string (1..120), titleSource: 'code' | 'owner',
  pinned: boolean, archivedAt: string | null,
  lastMessageAt: string | null, unreadAppMessages: number,
  revision, createdAt, updatedAt
}

Message {
  id: 'msg_<ULID>', threadId, seq: number,      // seq is the order key
  role: 'owner' | 'app',
  status: 'pending' | 'running' | 'complete' | 'stopped' | 'failed',
  origin: 'owner' | 'reply' | 'scheduler',       // role owner <-> origin owner; scheduler = watch alert, check-in due
  replyTo: string | null,                        // required for origin 'reply'
  requestId,                                     // from RequestContext
  parts: Part[], createdAt, updatedAt
}

// Every part has id: 'part_<ULID>' (used by part.updated events and the retry route).
type Part =
  | { kind: 'owner_text'; text: string }                                   // owner messages only; vault only
  | { kind: 'attachment'; sourceId: 'src_…'; mime: string; pages?: number } // owner messages only
  | { kind: 'line'; origin: 'code'; key: CopyKey; refs: Record<string, RecordId> }       // code-written
  | { kind: 'line'; origin: 'model'; text: ModelLineText; fallbackKey: CopyKey }         // D-reply-prose
  | { kind: 'step'; label: StepKey; state: 'waiting'|'running'|'done'|'failed'|'not_set_up'|'not_started'; callId?: 'call_…'; ms?: number }
  | { kind: 'card'; template: 'summary'|'item'|'board'|'sealed'|'status'|'form'; cardType: CopyKey; ref: { kind: CardRefKind; id: RecordId }; revisionAtPost?: number }
  | { kind: 'openui'; caseId: string; group: string; program?: string; fallback?: FallbackReason } // exactly one of program / fallback
  | { kind: 'choices'; options: { intent: ThreadIntent | 'open_library'; refs: Record<string, RecordId>; label: CopyKey }[] } // 1..5
  | { kind: 'error'; code: ErrorCode; partRef?: 'part_…'; retryable: boolean }

ThreadLink { threadId, messageId, objectType: 'case'|'watch'|'action'|'decision'|'source'|'draft', objectId, createdAt }
```

`RecordId` is `prefix_<ULID>`; a ref never carries a value. `CardRefKind` is the closed list in `message.ts` (case, offer, repair_shop, evidence, quote, envelope, trip_component, scenario, opinion, decision, watch, observation, outbound_call, action, draft, asset, source, document_reading, workspace, episode, alert). The `sealed` template is accepted only with `cardType` `decide`, `approval`, `recovery_key` or `lock`.

`ModelLineText` is 1 to 280 characters with no digit, no currency sign (`$ € £ ₹ ¥`), no `@` and no URL. The contract refuses anything else, so a stored model line cannot hold an amount, a price, a date of money, an account number or an address.

Rules:
- No part carries an amount or a name. `owner_text` is the owner's own words and is masked in private display as a whole block (a typed amount is the owner's data). Every figure shown in an app part is loaded by ID and rendered through `Amount`/`Masked`.
- `ThreadLink` gives reverse navigation: a Case, Watch, Action or Decision page shows "Open conversation". Watch alerts and check-ins find their thread through it.
- Revoking a grant or erasing an episode marks linked cards with the reason; message history is not rewritten.
- Backup/restore and vault moves carry threads like any vault record. Panic lock: threads readable, composer disabled.

### 3.2 Routes (in `ROUTES`, `packages/contracts/src/routes.ts`; D-thread-routes)

`requestId` comes from `RequestContext` as for every other write; a repeated `requestId` replays the first result. Writes to an existing thread carry `expectedRevision`. `GET /v1/threads/unread` is matched before `GET /v1/threads/{id}` (thread ids always start with `thr_`). Query parameters are listed in `THREAD_QUERY`.

| Method and path | Request | Result (`data`) |
|---|---|---|
| `GET /v1/threads?workspace=&archived=&cursor=` | none | `{ threads: Thread[], cursor: string \| null }`; grouping is computed in the UI |
| `POST /v1/threads` | `{ workspaceId }` | `Thread` |
| `GET /v1/threads/unread` | none | `{ counts: Record<threadId, number> }` |
| `GET /v1/threads/{id}` | none | `{ thread, messages (last 50, THREAD_PAGE_SIZE), hasMore }` |
| `PATCH /v1/threads/{id}` | `{ title?, pinned?, archived?, workspaceId? }`, at least one; `workspaceId` refused once a case binds | `Thread` |
| `GET /v1/threads/{id}/messages?before=&limit=` | none | `{ messages, hasMore }` |
| `POST /v1/threads/{id}/messages` | `{ text?, sourceIds? }`, at least one; text up to 8000; up to 10 sources already imported through `POST /v1/imports` | `{ messageId, replyId }` at once; the reply runs in the core |
| `GET /v1/threads/{id}/events?cursor=` | none | `{ frames: ThreadStreamFrame[], cursor }` (the polling form of the stream) |
| `POST /v1/threads/{id}/messages/{mid}/stop` | `{}` | the `Message`, status `stopped` |
| `POST /v1/threads/{id}/messages/{mid}/parts/{pid}/retry` | `{}` | `{ part }` |
| `POST /v1/threads/{id}/choices` | `{ messageId, index }` (0..4) | `{ messageId, replyId }` |
| `GET /v1/thread-links?objectType=&objectId=` | none | `ThreadLink[]` (for "Open conversation") |

Stream: `ThreadEvent { cursor, threadId, messageId, kind: 'message.created'|'part.added'|'part.updated'|'message.status', at, payload }` with `payload` `{ message }`, `{ part }` or `{ status }` matching the kind. On the wire each item is a `ThreadStreamFrame`: `{ type: 'event', event }`, `{ type: 'heartbeat', cursor }` (every `THREAD_HEARTBEAT_MS`) or `{ type: 'reset', reason: 'cursor_expired', cursor }` (reload the thread, continue from the cursor). Over SSE: `id: <cursor>`, `event: thread`, `data: <frame JSON>`. The client drops any event whose cursor it has applied.

Everything else is the existing routes, called by the reply orchestrator inside the core (`core.handle`) or directly by the cards (`DataClient`, `use-write.ts`): imports, cases, offers, lookups, preview, screen, decision, outcome, watches, receipts, actions, drafts, voice.

Transport (`ports.ts`):

```ts
type StreamEvent = CaseEvent | ThreadStreamFrame;
interface Transport {
  send(req: ApiRequest): Promise<ApiEnvelope>;
  subscribe?(path: string, cursor: string | null, onEvent: (e: StreamEvent) => void,
             onError?: (code: 'LOCKED' | 'SCOPE_DENIED' | 'NOT_FOUND' | 'SOURCE_UNAVAILABLE') => void): () => void;
}
```

HTTP host: Server-Sent Events from the Hono service (parse with the frame splitter from UI-TARS `apiService.sendStreamingQuery`, section 4). Desktop: an IPC event channel on the context bridge. Mobile: an in-process callback. A host without `subscribe` polls `/events?cursor=` every `THREAD_EVENT_POLL_MS` (1 s) while a reply runs. The session token, vault and actor headers are as today.

### 3.3 How a message becomes a reply (orchestrator in `@lifeos/app-core`, new `routes/threads.ts`)

```
POST /messages
 1. Store the owner message (status complete). Emit message.created.
 2. Create the reply message (status running). Emit.
 3. Attachments: for each sourceId already imported, or file just uploaded via POST /v1/imports,
    add a step "Reading the invoice" → T6 Capture form card.
 4. Read the text in code (@lifeos/core `readMessage`, pure, tested):
      - extract amounts (with currency of the case/settings), dates, model numbers, URLs;
      - match the intent table (section 3.4).
 5. If the intent is clear → run its handler. If not → "Read a message" model call when the
    workspace route allows it (3.4); else a choices part.
 6. A handler only calls existing routes and appends parts:
      line → steps (with receipt rows written by the broker) → cards by ref
      → openui part via runScreenPipeline (POST /v1/cases/{id}/screen).
 7. Status complete (or failed/stopped). Emit message.status.
```

Reply text (owner ruling of 19 Dec 2026, D-reply-prose). To read like a chat, a reply may open with short model prose; everything with a figure stays in code:

- A code line is a `line` part with `origin: 'code'`: a key into a copy table in `apps/web/src/chat/copy.ts` (owner-editable like `labels.ts`) with ID refs. The UI renders it and fills any figure from the referenced record through `Amount`. Examples: `case_opened` → "Case opened: {case.title}.", `lookup_done` → "{n} offers found. {m} incomplete.", `decision_saved` → "Decision saved. Nothing was sent or bought.", `fallback` → "Showing the standard view. {reason}".
- A model line is a `line` part with `origin: 'model'`. Only the "Read a message" call writes one (its optional `replyText`), and only when the workspace's model route allows text (`text_with_preview` or `local`). Before it is stored, the core checks it: the contract rules (no digit, currency sign, `@` or URL), `deepScanForLeaks` on the whole output, the OpenUI `AMOUNT_PATTERN`, and a name and value check (no word or value that the slot masker took out of the owner's text, no record title or name the reply refers to). If any check fails, or the route is `states_only` or `none`, or the call is not set up, the line is stored as the code line `fallbackKey` instead. The UI also shows the code line wherever model text may not be shown (route changed later, evaluation mode).
- A model line never states an amount, a price, a date of money, a name or an account detail, never claims that anything was sent, bought, booked or approved, and never stands in for a card. Numbers appear only inside cards, through code.
- The four existing model calls (TDD 9) keep their own outputs: Opinion reasons inside the Opinion card, Mirror note inside the Mirror column, drafts inside the draft editor.

### 3.4 Intents and the "Read a message" call

Closed intent set (first version, `ThreadIntentSchema`): `open_case_from_attachment`, `open_case`, `add_quote`, `set_envelope`, `add_trip_component`, `lookup_prices` (always ends at the consent card), `lookup_repair_shops`, `show_compare`, `show_plan_impact`, `show_opinions`, `decide`, `record_outcome`, `watch`, `show_receipt`, `show_today`, `show_approvals`, `draft_message`, `question_about_document` (routes to the voice-question answer path, typed), `help`. A choice button may also carry `open_library` ("Something else"). There is no approve, send, buy or book intent: typed text never approves anything.

Resolution order:
1. Attachments present → `open_case_from_attachment` (or `add_quote` if the thread has a case and the import reads as a quote).
2. Code rules (keywords + extracted slots + thread state: e.g. thread has a case and text contains a money amount and "quote" → `add_quote`). Deterministic, unit-tested with a table.
3. If still ambiguous and the workspace route is `text_with_preview` or `local`: the new model call **Read a message** (D-read-message). Input: the owner text after two maskers: the existing `maskPrivateText` in `packages/model/src/drafts/masking.ts` (identity numbers, secrets) and a new slot masker in core that replaces every value step 4 extracted (amounts, dates, model numbers, URLs, emails, long numbers) with placeholders `[slot_1]`, `[slot_2]`…, plus the intent list. Names cannot be found reliably by pattern (see D-draft-preview-content), so on `text_with_preview` the first time in a thread the composer shows the preview line "This text goes to {endpoint}: …" with Send / Keep on device; `local` stays on the owner's endpoint. Output: JSON `{ intent, slotRefs, replyText? }` validated by `ReadMessageOutputSchema` (closed enum, `slotRefs` values must be placeholders, `replyText` follows the model-line rules); any other output is dropped. Receipt row written (fields sent: `masked_text`). Placeholders map back to the values code extracted in step 4, so the model never sees or returns an amount.
4. Otherwise (route `states_only`, `none`, not set up, invalid reply) → choices part with the 2 to 4 most likely intents from the rule scores, plus "Something else" (`open_library`). Never a guess, never a blank reply.

### 3.5 Generated blocks in the thread

- `openui` parts come only from the existing pipeline: `runScreenPipeline` → `ModelClient.generate` → `filterStatements` → `validateProgram` (IDs allow-listed, stances equal code, no amount pattern) → one retry → `{ fallback: true, reason }`. No change to validation.
- Rendering: `<Renderer response={program} library={library} isStreaming={false} onAction={handle} onError={toStandardView} />` inside a T3 board, wrapped in a new `BoardDensityContext` (`'thread' | 'board'`). In `thread` density the board renders the first three blocks in program order, single column, and wide components use their compact form (BudgetEnvelope: bars + one slider; OpinionColumns: stacked; Timeline: last three events). In the canvas the same program renders in `board` density on the 2-column grid. Components read the context; their props and the validator do not change.
- `onAction` keeps exactly five names. `decide` opens the sealed Decide card (inline in the thread and in the canvas tab). `refresh_lookup` re-runs a lookup only through the consent card when it costs money.
- Fallback: the T3 board shows the Standard view with its "Standard view" tag and the reason line from the spec mapping. The screen is never blank.
- When generation runs: as in TDD 8.4 (case opened, lookup returned or failed, owner opens Plan impact or Opinions, stale quote). A slider or toggle never triggers generation or a new message.

### 3.6 Fixed views stay fixed

Decide confirmation, Approval card, Receipt, Today lists, Standard view, Connections, Private display mask, panic lock: ordinary React views referenced by `card` parts (`ref` = record ID). They are never in the OpenUI library and never in a model output. The validator's existing rule already rejects them as component names.

---

## 4. Port list from UI-TARS Desktop

### 4.1 What is portable at all

Stack gap: Agent TARS web UI (`multimodal/tarko/agent-ui`) is React 18, Tailwind **v3** with `@apply` and palette colours (`bg-gray-800`, gradients), `framer-motion`, `react-icons`, `jotai`, `classnames`, rsbuild, and a 600-line `ChatInput` tied to its agent options, contextual `@file` selector, model selector and replay mode. The UI-TARS desktop renderer (`apps/ui-tars/src/renderer`) is closer (Tailwind 4, shadcn/Radix, `lucide-react`, `zustand`, Electron) but its chat is a VLM run log (screenshots, thought chain), and its `components/ui/*` are stock shadcn/ui (MIT upstream) with a Bytedance header added.

Life OS forbids, and the anti-slop test refuses: palette classes, hex, gradients, blur, `transition-all`, `hover:scale`, `animate-pulse`, JS animation libraries, non-Phosphor icons. So almost nothing is copied verbatim. The value is in the **logic and structure**. Not portable: `framer-motion` animations (use CSS tokens and `vaul`), `react-icons` (Phosphor), `jotai` atoms and their event-processor registry (Life OS state is the core plus per-view `use-load`; keep a small React context per thread), i18n (none needed; Agent TARS has none, UI-TARS desktop has none in the renderer either), replay/share/event-stream modal, Monaco editor, markdown/KaTeX renderer (app text is code lines, owner text is plain; no markdown needed), `@tarko/*` interfaces.

### 4.2 Per file

Paths relative to the UI-TARS repo root. "Port" = copy and modify (Apache-2.0 obligations apply). "Re-implement" = write new code following the pattern (no copied expression; no obligation, credit given anyway in the PR body).

| UI-TARS file | Life OS target | Action | Notes |
|---|---|---|---|
| `multimodal/tarko/agent-ui/src/standalone/chat/hooks/useScrollToBottom.ts` | `apps/web/src/chat/use-stick-to-bottom.ts` | **Port**, trimmed | Keep threshold logic, session-change reset, "auto-scroll only on the owner's own new message". Drop replay branches and the jotai import |
| `multimodal/tarko/agent-ui/src/standalone/chat/components/ScrollToBottomButton.tsx` | `apps/web/src/chat/jump-to-latest.tsx` | Re-implement | Replace framer-motion with `animate-fade-in`; Phosphor `ArrowDown`; IconButton from the kit |
| `multimodal/tarko/agent-ui/src/common/services/apiService.ts` (`sendStreamingQuery` frame splitter, `\r\n\r\n|\n\n|\r\r` and `data:` handling) | `apps/web/src/transport.ts` (`HttpTransport.subscribe`) | **Port** that function only | Wrap in the Transport port; add cursor resume and abort; keep the redacted-error behaviour of `envelopeError` |
| `multimodal/tarko/agent-ui/src/standalone/sidebar/ChatSession.tsx` (date buckets Today / Yesterday / This week / Earlier, per-bucket "show more", search filter) | `apps/web/src/chat/sidebar/group-threads.ts` (pure function) + `thread-list.tsx` | **Port** the grouping function; re-implement the JSX | Add the workspace level above dates; use the owner's timezone from settings, not the browser clock |
| `multimodal/tarko/agent-ui/src/standalone/sidebar/SessionItem.tsx`, `SessionSearch.tsx`, `HighlightText.tsx` | `chat/sidebar/thread-row.tsx`, `thread-search.tsx` | Re-implement | Row anatomy from 1.2; kit `DropdownMenu`; masked titles |
| `multimodal/tarko/agent-ui/src/standalone/chat/MessageInput/ChatInput.tsx` (autosize to 200, paste images via `common/utils/clipboard.ts`, Stop button swap, disabled reasons) | `apps/web/src/chat/composer/composer.tsx` | Re-implement, with the autosize and paste helpers **ported** into `composer/autosize.ts` and `composer/paste-files.ts` | Drop agent options, `@` selector, model selector, gradient border. Enter to send (theirs is Ctrl+Enter), IME guard |
| `multimodal/tarko/agent-ui/src/standalone/chat/MessageInput/MessageAttachments.tsx`, `ImagePreviewInline.tsx` | `chat/composer/attachment-tiles.tsx` | Re-implement | Add PDF tiles and the "Reading…" state from `POST /v1/imports` |
| `multimodal/tarko/agent-ui/src/standalone/chat/Message/components/MessageGroup.tsx` (owner message, then each app message rendered independently for streaming; split image and text parts) | `chat/thread/message-group.tsx` | Re-implement | Pattern only; our parts are typed (3.1) |
| `multimodal/tarko/agent-ui/src/standalone/chat/Message/components/ToolCalls.tsx` (status derivation pending / success / error from results; click opens the side panel, on phone opens the bottom sheet first) + `multimodal/tarko/ui/src/components/ai/ActionBlock.tsx` | `chat/parts/step-row.tsx` | Re-implement | Status icons in Phosphor; elapsed time in `figures`, no coloured timing badges; click opens the Receipt row in the canvas |
| `multimodal/tarko/agent-ui/src/standalone/app/Layout/index.tsx` (chat + workspace split, `layoutMode` default / narrow-chat, mobile bottom sheet) | `chat/chat-shell.tsx` | Re-implement | Our proportions: canvas 560 resizable, thread primary (1.1) |
| `multimodal/tarko/agent-ui/src/standalone/app/Layout/MobileBottomSheet.tsx` | `chat/canvas/canvas-sheet.tsx` | Re-implement on the kit `Sheet` (vaul) | Full screen, handle, title, Close; no framer-motion |
| `multimodal/tarko/agent-ui/src/standalone/workspace/WorkspacePanel.tsx` + `common/state/atoms/ui.ts` (`WorkspaceDisplayState` modes `idle` / `tool-content` / `embed-frame`, stored per session) | `chat/canvas/canvas-state.ts` | Re-implement | Modes `closed` / `board{tab}` / `document{sourceId}` / `receipt{callId}` / `workspace-overview`, stored per thread |
| `multimodal/tarko/agent-ui/src/standalone/chat/components/OfflineBanner.tsx` | Existing `Banner` kind `offline` in `components/app-shell/page-parts.tsx` | Re-implement (already exists) | Only the "history readable, sending disabled" behaviour is taken |
| `multimodal/tarko/agent-ui/src/standalone/chat/components/EmptyState.tsx`, `home/WelcomeCards.tsx` | Not used | Reject | Welcome cards run canned prompts; Life OS suggestions only fill the box (1.7) |
| `apps/ui-tars/src/renderer/src/components/SideBar/app-sidebar.tsx`, `nav-history.tsx` (collapsible icon sidebar, "confirm before leaving a running session") | `chat/sidebar/*` | Re-implement | Take the "a reply is running, leave anyway?" confirm only if a reply cannot continue in the background; in Life OS it continues in the core, so no confirm |
| `apps/ui-tars/src/renderer/src/components/ui/sidebar.tsx` and other `components/ui/*` | Not used | Reject | Stock shadcn/ui (MIT). Life OS already owns its kit; if a sidebar primitive is wanted, generate it from shadcn upstream, not from this copy |
| `apps/ui-tars/src/renderer/src/components/RunMessages/Messages.tsx` (`ErrorMessage` collapsible stack) | Not used | Reject | Life OS errors show the spec sentence, never a stack |
| Everything else (replay, share, event stream modal, Monaco, markdown, GUI-agent screenshots, VNC) | Not used | Reject | Out of scope |

Expected copied volume: about 250 lines across four files (`use-stick-to-bottom.ts`, the SSE splitter in `transport.ts`, `group-threads.ts`, `autosize.ts` + `paste-files.ts`). Everything else is new code on the Life OS kit.

### 4.3 Licence handling (Apache-2.0, section 4)

UI-TARS has a root `LICENSE` (Apache-2.0) and **no NOTICE file** at commit 3ac2cb8d, so there is no upstream NOTICE text to carry. Only some UI-TARS files carry the header "Copyright (c) 2025 Bytedance, Inc. and its affiliates. SPDX-License-Identifier: Apache-2.0" (all of `apps/ui-tars`, 8 files in `agent-ui`); the `agent-ui` files we port have none, so the copyright line below is the attribution to retain.

Obligations when porting (copy and modify):
1. Ship a copy of the Apache-2.0 licence: add `third_party/ui-tars-desktop/LICENSE` (verbatim from the repo root).
2. Each ported file starts with:

```ts
/**
 * Portions copyright (c) 2025 Bytedance, Inc. and its affiliates.
 * From UI-TARS Desktop (https://github.com/bytedance/UI-TARS-desktop),
 * <original path>, commit 3ac2cb8d. Licensed under the Apache License 2.0;
 * see third_party/ui-tars-desktop/LICENSE.
 * Modified by Life OS contributors, 2026: <one line on what changed>.
 * SPDX-License-Identifier: Apache-2.0
 */
```

3. Add a root `NOTICE` (Life OS has none today) or append to it:

```
Life OS
This product includes software from UI-TARS Desktop
(https://github.com/bytedance/UI-TARS-desktop),
Copyright (c) 2025 Bytedance, Inc. and its affiliates,
licensed under the Apache License, Version 2.0.
Modified files are listed in third_party/ui-tars-desktop/MODIFIED.md.
```

4. `third_party/ui-tars-desktop/MODIFIED.md`: one row per ported file (Life OS path, upstream path, commit, change summary).
5. Do not use Bytedance or UI-TARS names or logos in the product UI (Apache-2.0 section 6 grants no trademark rights).
6. Re-implemented files need nothing legally; credit "pattern after UI-TARS Desktop <path>" in the PR body only.
7. Check that Life OS's own licence allows Apache-2.0 files inside it (MIT and Apache-2.0 both do). The desktop release (Devin's M35) must include `NOTICE` and `third_party/` in the installer's licence screen and the app's About.

---

## 5. Build order (4 PR-sized chunks)

PR 0 (done): `docs/DECISIONS.md` entries, spec, DIRECTION and CUSTOMISE notes that link to them, and the shared contract of sections 3.1 to 3.2 in `@lifeos/contracts`. The owner approved the reversal of principle 1 on 19 Dec 2026.

| PR | Scope | Depends on | Done when |
|---|---|---|---|
| 1. Thread core | Store tables in the vault; `app-core/routes/threads.ts` (list, create, read, patch, messages, events with cursor, stop, retry, choices, unread); orchestrator skeleton with only the code-rule intents `open_case_from_attachment`, `open_case`, `show_today`, `show_receipt`, `help` plus the choice fallback; Transport `subscribe` for HTTP (SSE, ported splitter), IPC and in-process; licence files (section 4.3) | PR 0 | Route tests for every endpoint (revision, replay by `requestId`, scope, lock); event resume and duplicate suppression tested; no amount in any stored app part (test scans parts) |
| 2. Chat shell | `apps/web/src/chat/`: `chat-shell.tsx` (sidebar, top bar, thread column, canvas column/overlay/sheet at three widths), sidebar list + search + workspace groups (ported grouping), thread view with message group, code lines from `copy.ts`, step rows, stick-to-bottom (ported), jump-to-latest, composer (autosize and paste ported, attachments, voice hook-up to `features/voice`, Stop, disabled reasons, route caption), empty state with Today cards and fill-only suggestions; routes `#/t/...` and redirects from `#/cases/...`; Library pages mounted in the thread column | PR 1 | Component tests (keyboard: Enter, Shift+Enter, IME, Escape; axe), layout checked at 375 / 768 / 1440 light and dark, reduced motion, anti-slop test passes on `chat/` (add it to the test's folder list) |
| 3. Cards and canvas | Six templates in `components/ui/card-templates.tsx`; card registry `chat/cards/registry.ts` mapping `ref.type` to existing views (OfferCard, BudgetEnvelope, Opinions, Decide, Approval, Receipt, Watch, Asset, Draft, Outcome, Today); `revisionAtPost` caption; canvas board with header, tabs from `views/case/*`, pinned strip, 2-column grid, Document view; `BoardDensityContext` in `packages/openui-lib` with compact forms for the wide components; T3 board rendering of `openui` parts with Standard-view fallback | PR 1 (can run beside PR 2; mount in PR 2's shell at the end) | Every card has loading, empty, failed, stale and masked states tested; sealed frame used only by Decide, Approval, recovery key, lock (test); Renderer never wraps a fixed view (existing test extended) |
| 4. First case through chat | Full intent table and `readMessage` in `@lifeos/core` (pure, table-tested); handlers for the journey in 2.1 (capture form, quote/envelope/trip forms, consent then lookup, compare, plan impact, opinions, decide, receipt, outcome, watch, draft → approval → hand-off); the "Read a message" model call with masking, preview on `text_with_preview`, zod-validated output, receipt row; scheduler and watch alerts posting into threads with unread dots; e2e: invoice to decision to receipt in one thread on the browser host, and on desktop by the owner | PRs 1 to 3 | e2e passes on the real path (owner's own invoice stays local; record accuracy only in `PROVEN.md`); `TDD 9` updated with the new call; a slider move makes no request and no message (test); typed "yes" approves nothing (test) |

Lane note (CLAUDE.md): screens and integration are the Claude lane; contracts and pure core logic (`readMessage`, thread store) may fall to Devin's odd modules per `WORK-SPLIT.md`. Decide the split in PR 0.

Risks to record: OpenUI issue #1978 workaround stays untested until generation runs in the thread; SSE through the Electron context bridge needs an IPC event channel (not present today); Capacitor camera and file pickers for the composer need the mobile shell's plugins (M20); the "Read a message" call adds model cost and a new receipt kind.
