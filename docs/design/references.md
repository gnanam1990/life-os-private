# Life OS UI references

What to take from each reference, and what to leave. Mobbin links open the exact screen. All references were looked at as images, not judged from titles.

## Brand source

| Reference | Take | Leave |
|---|---|---|
| [openui.com](https://www.openui.com) (live, 19 Dec 2026, computed styles read with JS) | Page `oklch(0.97 0 89.876)` = `#f5f5f5`; ink `oklch(0.097 0 0)`; body Inter 16/24; h1 "Inter Display" 60/60, 600, −1px; h2 30.7px, −0.61px. Primary pill: `rgb(10,10,10)`, 1px `rgba(255,255,255,.12)`, radius 9999, 48 tall, padding 0 20, 16/500. Secondary pill: `rgba(10,10,10,.02)`, 1px `rgba(0,0,0,.08)`. Card: `#fff`, 1px ink/6%, radius 16, shadow `0 4px 4px -2px oklch(0 0 0/.05), 0 4px 8px -2px oklch(0 0 0/.04)`. Chip: ink/8%, radius 10, 32 tall, padding 0 8. Framed preview: radius 19.5 with `0 0 0 6.5px #fff` ring + hairline + `0 16px 40px -7.5px rgba(0,0,0,.12)` (becomes the Life OS sealed frame). Two-tone hero heading, line 2 in grey (becomes the page header pattern) | The 60px marketing sizes inside the app; the event banner ("Burn the chat" red/yellow look is for the video and README only, spec 2.7) |

## Today (personal finance / decision dashboard)

| Reference | Take | Leave |
|---|---|---|
| [Monarch dashboard (web)](https://mobbin.com/screens/fdd0e97a-39d3-4261-aed6-7f5b7f99c793?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | Warm-grey page with white cards and a calm 240 sidebar with 36px rows; card header pattern "Title + grey context" ("Budget March 2025"); empty card copy kept inside the card's own frame | "Welcome back, Sam!", a chart in every card, uppercase "VACATION" labels, the orange upsell in the sidebar |
| [Copilot Money dashboard](https://mobbin.com/screens/9a0533f9-be57-4f38-af9a-1dbd5239048d?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | Section titles with a quiet "View all" right; a single large figure with a small line under it ("$0 left / $0 budgeted"); "Next two weeks" as a plain list | The particle/AI empty state ("30 transactions to unlock intelligence"), percent pills in green/red, coloured dots per account |
| [Origin home](https://mobbin.com/screens/5b5753ac-de50-4505-a5e9-b7a9a65d6bab?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | Two-column 8/4 rhythm: main work left, narrow list column right (Today's Decisions vs Waiting/Watching/Done) | Uppercase tracked card labels, gradient recap card, "Ask anything" chat button (Life OS has no chat) |
| [Rocket Money dashboard](https://mobbin.com/screens/b4ffd218-2e1b-4ff4-aba8-569e1cf35226?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | "41 minutes ago · Sync now" freshness line next to a section: the model for "Last checked … · Refresh" | Greeting headline, coloured category icons |
| [Quicken dashboard](https://mobbin.com/screens/c619f130-9193-472a-b1e2-1533aa227fd7?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | Right-aligned tabular amounts in an indented list | Waving-hand greeting, floating sparkle assistant, badge notifications ("You earned a badge") |

## Compare offers

| Reference | Take | Leave |
|---|---|---|
| [v0 Compare Plans](https://mobbin.com/screens/04afb769-5747-44bd-8831-873cd07b4850?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | The calmest compare grammar: hairline rows, label column left, values in columns, "–" for missing, one row of equal secondary actions at the bottom. Use it for the Standard view's options table and for disagreeing sources side by side | Nothing to reject; keep it this quiet |
| [Attio compare features](https://mobbin.com/screens/b833e2b5-82d5-4339-8dae-456ed5b5f4ad?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | Grouped rows with small section headings inside one table ("Workspace", "Automations") — use for Compare when offers carry many attributes | The blue outline that marks one column as preferred (Life OS never marks a preferred source), coloured plan icons |
| [Mailchimp pricing plans](https://mobbin.com/screens/deb43a09-d958-4d4d-b1d3-1d7f06790f25?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | "Your current plan" shown as a word with a tick inside the column, not a colour flood: the model for showing the owner's saved choice on Decide | "Best value" badge, filled "Buy Now" button (Life OS has no buy control) |
| [Synthesia compare plans](https://mobbin.com/screens/28175899-b402-4c29-970f-18234411d48c?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | Alternate-row tint for long attribute lists (use `bg-raised` at most) | Red/green circle icons as the only signal, highlighted column |

## Approval inbox

| Reference | Take | Leave |
|---|---|---|
| [Workable inbox](https://mobbin.com/screens/206a61d4-bf58-4bca-b9b6-8226d88ffc66?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | The expanded request: a nested block with exact labelled fields (Employee, Type, Period, Amount) and Approve/Reject at the top right of the block. This is the Approval card's inside, with the exact message in a muted block | Teal link colour for actions; red "Reject" text |
| [7shifts pending requests](https://mobbin.com/screens/cc7d3fa8-66ee-45cb-9332-e7e557975c70?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | Paired equal-size secondary buttons per request with a relative time ("28 minutes ago") beside the type | The upsell card and the illustration empty state |
| [Deel action required](https://mobbin.com/screens/ebede796-0ca0-408a-bf05-630420732e1f?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | Title as the job ("Action required") with a count in the side nav; inline toast "Items exported with success" style for confirmations | "Approve all your pending (71)" bulk action — the spec forbids any "Accept all"; circle icons as the only labels |
| [Melio approvals tab](https://mobbin.com/screens/bf5a95bf-1d81-4017-ac17-0e35ad2c2885?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | A plain table with status as a word chip and the amount right-aligned: the Cases table pattern | Purple primary, trial banner |

## Receipt (audit log)

| Reference | Take | Leave |
|---|---|---|
| [Stripe Workbench logs](https://mobbin.com/screens/19e7f5ce-a94b-43a4-addc-dd88fb128182?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | Mono endpoints, a status icon + code at the row start, mono time right, rows grouped by day ("Today", "Yesterday"), a detail panel on the right with a definition list. Receipt on desktop: table left, selected row detail right | The JSON body viewer (Receipt shows field names, never values); filter pills overload |
| [ElevenLabs request log](https://mobbin.com/screens/bec1c401-9143-444b-a26e-f1cd7dca2fac?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | Column set and density close to Receipt (code, request, latency, timestamp); latency right-aligned; very quiet chrome | The black "200" pill per row — use the word and an icon instead |
| [Profound logs](https://mobbin.com/screens/c4731d46-e08b-47c7-82f2-5c38188bd348?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | Mono timestamps with the time part in 500 and the date in regular | Green status digits as the only signal |
| [AWS Amplify access logs](https://mobbin.com/screens/991d09c3-c3ba-4124-a4f5-64198c591242?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | A one-line explanation under the title of what the log is | Heavy console chrome |

## Settings and connections

| Reference | Take | Leave |
|---|---|---|
| [Sana connected integrations](https://mobbin.com/screens/43ad922f-1e98-42ae-ba6d-1462bfb7144f?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | Title + one grey line ("Manage your connected data sources"), a table with "Connection status" as a plain word: the Connections card rhythm | The "Available integrations" card grid and the upgrade box |
| [Relevance AI integrations and API keys](https://mobbin.com/screens/99db96f3-baea-424f-ae98-d48588e87d13?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | Separating "API keys" from "Integrations" as two headed groups; status as a small dot + "1 connected" text right-aligned | Coloured brand tiles per key type |
| [Kraken connections and API](https://mobbin.com/screens/beca699c-5290-4ff0-99f6-8ed61182937d?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | In-page settings index on the left, sections as white cards on a grey page; empty "No apps connected" inside the card | Marketing footer inside the app |
| [StackAI connectors](https://mobbin.com/screens/d778cca9-354c-493c-ac11-f095d09a0fef?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | Grouped settings nav with small section labels in sentence case | Card grid of logos |

## Onboarding and empty states

| Reference | Take | Leave |
|---|---|---|
| [Squarespace finance empty states (flow)](https://mobbin.com/flows/cfa3145c-7233-4d18-b8bd-6376c3621889?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | "No orders yet" + one sentence + one action, no illustration: the exact Life OS empty-state shape (but left-aligned inside the card, not floating centred on a blank page) | Uppercase buttons, centred empty page |
| [Origin complete onboarding (flow)](https://mobbin.com/flows/42d35802-321b-472f-880f-81943b82235e?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | Nothing visual; it is the counter-example | Progress-bar onboarding modal and "33% complete" gamification; Life OS first run is Settings with one muted panel |
| [Monarch get started checklist (flow)](https://mobbin.com/flows/16655b03-299f-474b-9b21-8a98f3cde341?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | The in-card empty state "You don't have a budget yet" + one secondary action | Emoji per checklist item, "NEW" badges |

## Phone tab bar

| Reference | Take | Leave |
|---|---|---|
| [Monarch iOS dashboard](https://mobbin.com/screens/eb1eb354-7583-4a0b-92e3-f4f5609f719a?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | Solid white tab bar with a top hairline, icon over a short label, active item in filled icon + ink, inactive grey: the Life OS tab bar (with exactly four items and a 2px top bar on the active item) | Five items, the floating green success circle |
| [Revolut Business iOS home](https://mobbin.com/screens/849e631a-68c6-4c5d-abea-0956a349ee01?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | Active tab as a filled glyph with a soft surface behind it | Blurred glass floating pill bar, blue wash background |
| [Monzo iOS home](https://mobbin.com/screens/b7fae813-bc81-440e-abe3-2af2fe5f9374?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | Amounts with smaller decimals are tempting; do not copy — Life OS shows one money format from `formatMoney` | Coral gradient page, glass tab bar, emoji in rows |
| [bunq iOS home](https://mobbin.com/screens/44be00d7-cd84-4285-a095-66c44089f0da?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | Counter-example only | Rainbow account tiles, coloured action circles |

## Chat, canvas and motion polish (19 Dec 2026)

The polish pass after the chat redesign (D-chat-thread) took these as its bar. Precise and alive, not neon: the anti-slop scan still applies.

| Reference | Take | Leave |
|---|---|---|
| [ChatGPT, conversation with sidebar](https://mobbin.com/screens/fa707eb9-8ecd-48e1-b94d-647c03a08bc6?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | Replies have no avatar box, so the square ink tile is gone. Owner text sits in a soft bubble with a tight corner on the sender's side. The composer is one raised, rounded surface that carries its actions inside. | Upsell pill in the header |
| [ChatGPT, new conversation](https://mobbin.com/screens/fa37370a-0355-451d-a3a4-c3d6ba9a90a5?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | The empty conversation is centred: one calm line, the composer, and starting points as quiet tiles. | Image-style carousel |
| [Linear, issue detail](https://mobbin.com/screens/f00cc4fb-4083-43fc-a0fb-703a6c4ef771?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | Content sits on one raised panel over a slightly darker page. Secondary facts sit in small bordered groups with caption headings, and spacing does the grouping. | Coloured label dots |
| [Linear, grouped list](https://mobbin.com/screens/ef923b0e-9a40-4fdd-80f2-f3aafb4f36ce?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | 36 px rows. The selected row is a filled tint with no detached side bar, which is now the sidebar's active row. | Dense issue ids |
| [Perplexity, question card](https://mobbin.com/screens/fcdd9e2e-8b53-4f64-9597-cbefe3473b93?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | A choice is a full-width row inside one card, with the label beside its control and the chosen row tinted. One primary action sits at the foot. Used for the Decide board. | Serif reply text |
| [Perplexity, answer with side panel](https://mobbin.com/screens/fa28b1b4-e249-46f0-a225-087a1c36e00b?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | The canvas is a calm column with its own header and close button and compact cards, and the thread keeps its reading width. | Image tiles |
| [Tines, settings](https://mobbin.com/screens/8aa45368-2fdf-428d-991e-0c39d33fbb54?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | Settings are grouped into cards with a section title and a caption under each group. Fields never run full width on a wide screen. | "Book a demo" pill |
| [Bonsai, field groups](https://mobbin.com/screens/75890184-e06a-49f8-ad77-fbb7976247bc?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | Forms use a two-column grid of short fields from 560 px, so the canvas offer form stays short. | Drag handles |
| [Craft, empty state](https://mobbin.com/screens/c4da6e89-256c-46b6-af45-80fdce71e2fd?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) | An empty state is a muted panel with one line icon and one sentence, plus the next step when there is one. | Floating glass tab bar |

## Owner's skills used

- `C:\Users\Gnanam\.codex\skills\unslop\` — direction lines, nine passes, tokens, signs, checklist (CC BY 4.0, Damir Sokolovsky).
- `C:\Users\Gnanam\.codex\skills\ui-motion-library\` — one focal motion per surface; avoid interpolating prices (rules out Number Flow); primitives only from the catalog.
- `C:\Users\Gnanam\.codex\skills\frontend-studio\` — visual-system and motion contracts; operations screen starts with the decisions awaiting action.
- `C:\Users\Gnanam\.codex\skills\landing-page-focus\` — one primary action per group, shared reading edge; applied to the page header and cards (Life OS has no landing page).
- `C:\Users\Gnanam\.codex\skills\ui-ux-pro-max\` — 44px targets, visible labels, no emoji icons; its icon data is Phosphor, which also provides the Fill weight the spec needs.
- `C:\Users\Gnanam\.claude\skills\palette-60-30-10\`, `frontend-design-direction\`, `make-interfaces-feel-better\` — 60/30/10 split, no cards in cards, concentric radius, tabular numbers, no `transition: all`, hit areas.

## Lovable

Read-only listing of the owner's Lovable workspace on 19 Dec 2026: no design systems and no template projects are saved there, so nothing was taken from it. The component kit chosen (Tailwind + Radix via shadcn/ui-style owned components) is the same stack Lovable generates, so a screen prototyped there later ports without a rewrite. No Lovable message, project or credit was used.
