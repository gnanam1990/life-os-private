# Research evidence

Why Life OS is worth building, what already exists, and why it is not something OpenUI or Monid already ship.

- Sources: the research notes `similar_products_demand.md` and `existing_submissions.md`, and the validation report. All web pages were read on 18 December 2026.
- Figures are as reported by the linked source. Many are survey results. A row marked "snippet" was read only as a search result or in second-hand coverage, because the primary page was blocked.
- This file assesses the idea. It says nothing about build effort or dates.
- Plan section 01 sets the first market as the United States and the language as English. Evidence from India is kept here because the repair-cost evidence is strongest there. Each row names its region.

## 1. The problem in short

A household makes a few large, forced money decisions a year. The washing machine breaks nine days before a family trip. A replacement has just dropped in price. Three questions arrive together: is the repair quote fair, is the new price good, and what does either choice do to the money already set aside for the trip?

Today each question has its own tool. A price tracker knows the price. A budgeting app knows the budget. A repair rule of thumb knows neither. No tool found in this research joins them, and none follows the decision until the invoice proves what really happened.

## 2. Evidence for the problem

| What the evidence says | Region | Source | Caveat |
|---|---|---|---|
| About 62% of 1,000+ surveyed consumers regretted an impulse purchase; 34% said one caused financial stress | US | [Retail Brew, 4 May 2026](https://www.retailbrew.com/stories/2026/05/04/consumers-are-still-making-impulse-purchases-and-then-regretting-them-survey) | Survey by a marketing firm |
| 42% of Americans bought something on sale and later regretted it | US | [Ipsos](https://www.ipsos.com/en-us/node/1000811) | Self-report |
| A September 2026 survey put buyer's remorse after costly purchases at 60% | US | [AZFamily, 17 Sep 2026](https://www.azfamily.com/2026/09/17/buyers-remorse-hits-60-americans-after-costly-purchases-survey-says/?outputType=amp) | Headline figure only |
| 47% and 48% of household consumers find it not economical to repair devices and white goods | India | [LocalCircles](https://m-www.localcircles.com/a/press/page/right-to-repair-consumer-affairs) | Survey dates not confirmed |
| About one in two households could not repair white goods because of the cost | India | [Moneylife](https://moneylife.in/article/why-india-needs-right-to-repair-1-in-2-households-unable-to-repair-whitegoods-and-appliances-due-to-prohibitive-cost/67798.html) | Reports the same survey family |
| Most consumers in a lower income group chose repair over replacement for money reasons, most of all for large appliances; few technicians have formal training | India | [Toxics Link report, March 2026](https://toxicslink.org/wp-content/uploads/2026/03/Electronic%20Repair%20report.pdf) | 498 consumers in five cities |
| The practical test of repair access is whether a household can quickly learn the repair cost, part availability, turnaround and warranty on the work | India | [Digit](https://www.digit.in/features/home-appliances/indias-repair-gap-a-portal-but-how-easy-is-the-repair.html) | Commentary on the government's Right to Repair portal |
| Of people who hired a professional repair, 68% paid out of pocket; 27% of members who discarded a refrigerator cited an expensive repair | US | [Consumer Reports Innovation](https://innovation.consumerreports.org/cost-considerations-drive-consumer-repair-decisions/) | Snippet |
| The usual rule: do not spend more than half the price of a new product on repairing an old one. Writers stress it is only a guideline | US | [Consumer Reports, 2014](https://www.consumerreports.org/media-room/press-releases/2014/01/consumer-reports-offers-insights-on-when-to-repair-and-when-to-replace/); [NerdWallet](https://www.nerdwallet.com/article/finance/when-to-repair-or-replace-your-appliances); [Money Crashers](https://www.moneycrashers.com/appliance-repair-50-percent-rule/) | The rule ignores the rest of the household's money |
| 83% say their savings would last under a year without income | India | [Business Today, 27 Oct 2026](https://www.businesstoday.in/personal-finance/story/83-say-savings-wont-last-a-year-without-income-how-big-should-your-emergency-fund-be-563901-2026-10-27) | 528 respondents, young urban salaried |
| 40% of 4,000 people had turned to AI in the prior three months for help with money | US | [NPR, 12 Aug 2026](https://www.npr.org/2026/08/12/nx-s1-5924813/ai-chatbots-are-offering-financial-advice-should-you-trust-them) | |
| 26% of Americans have used a chatbot for personal finance answers | US | [NerdWallet, Sept 2026](https://www.nerdwallet.com/finance/studies/using-ai-for-personal-finances) | Snippet |
| About 29% of those who acted on chatbot money advice say it hurt their finances | US | [Cleveland 19, 28 Sep 2026](https://www.cleveland19.com/2026/09/28/ai-chatbots-hurt-some-users-finances-survey-finds/) | Snippet; second-hand coverage of the NerdWallet study |
| 23% of chatbot users were given wrong information about their money; 57% would act without checking | US | [Morningstar / GlobeNewswire](https://www.morningstar.com/news/globe-newswire/9828948/pensionbee-study-suggests-alarming-ai-personal-finance-trend) | 1,000 chatbot users |

What this adds up to: regret after a purchase is common, repair costs are hard to judge, and people already ask AI about money and are sometimes harmed by the answer. The washing-machine case is not an impulse purchase. It is a forced decision under time pressure, so the repair-cost and thin-buffer evidence matters more than the regret numbers.

## 3. What the evidence does not show

These limits are stated plainly so the entry text does not overclaim.

| Limit | Detail | Source |
|---|---|---|
| No direct demand test | No survey was found that asks whether people want a tool that checks a purchase against their other plans, or what they would pay for one | Research notes, section 8 |
| Regret surveys are loose | They are self-report, use different definitions and are often paid for by marketing firms | Research notes, section 8 |
| Finance apps are abandoned fast | About 4.5% of installs are still active at day 30 | [Business of Apps](https://businessofapps.com/?p=98027) |
| The first case is rare | A major appliance fails once every few years in a household | Research notes, inference |
| A model predicts one person weakly | Across 19 pre-registered studies, model "twins" correlated with their humans at an average r of 0.20, and rich personas did no better than plain demographics | [arXiv 2509.19088](https://arxiv.org/abs/2509.19088) |
| Evidence for several opinions is modest | Structured dissent beat a single expert view in older group and lab studies. No study tests one consumer making a household purchase | [Schwenk 1990](https://ideas.repec.org/a/eee/jobhdp/v47y1990i1p161-176.html); [Chiang et al. 2024](https://par.nsf.gov/servlets/purl/10524816) |
| Broad personal-AI products mostly ended | Humane (discontinued February 2025), Dot (shut down in 2025), Rewind / Limitless (acquired December 2025) | [MacRumors](https://www.macrumors.com/2025/02/18/humane-ai-pin-discontinued/); [TechCrunch: Dot](https://techcrunch.com/2025/09/05/personalized-ai-companion-app-dot-is-shutting-down); [TechCrunch: Limitless](https://www.techcrunch.com/2025/12/05/meta-acquires-ai-device-startup-limitless/) |
| Platforms hold the data already | Gemini Personal Intelligence, with mail and photo context, has been live in India since 14 April 2026 | [Google India blog](https://blog.google/intl/en-in/products/personal-intelligence-launches-in-the-gemini-app-in-india/) |
| Rules on personal financial guidance | Not researched for any country | Research notes, gaps |

How the product design answers the main ones is in section 7.

## 4. Similar products

### Price trackers and shopping assistants

| Product | What it does | What it does not do | Source |
|---|---|---|---|
| Keepa | Long-term Amazon price charts, target-price and back-in-stock alerts | No budget or goal check | [iTechGuides](https://www.itechguides.com/these-are-the-best-price-tracking-tools-in-2026/) |
| CamelCamelCamel | A simpler free Amazon tracker | No budget or goal check | [SlashGear](https://www.slashgear.com/2044120/camelcamelcamel-popular-amazon-price-tracker-how-compares-to-others) |
| Google price tracking | "Track price" in Search and Chrome. Google's help page says it is available in the US and India only | No budget or goal check. Google says it does not predict prices | [Google Search Help](https://support.google.com/websearch/answer/9232532) |
| Buyhatke | Price history, price-drop alerts, coupons across Indian stores. About 300,000 Chrome users. "Spend Lens" shows past spend per site | Past spend only. It does not gate a purchase | [Chrome Web Store](https://chrome.google.com/webstore/detail/buyhatke/ojplmecpdpgccookcobabopnaifgidhf?hl=en) |
| PriceHistory | Tracker for Amazon, Flipkart and others, with a watchlist and alerts | No budget or goal check | [AlternativeTo](https://alternativeto.net/software/pricehistory/about) |
| Amazon "Alexa for Shopping" | Price history, price alerts and "Auto Buy", which purchases when an item reaches the target price (launched 13 May 2026) | The opposite of a check: it removes the pause before buying | [TechCrunch, 13 May 2026](https://techcrunch.com/2026/05/13/amazon-launches-an-ai-shopping-assistant-for-the-search-bar-powered-by-alexa/); [Techlicious](https://www.techlicious.com/blog/alexa-for-shopping-price-tracking-auto-buy/) |
| Honey | Coupons and rewards. Lost millions of users after claims about its affiliate practice in December 2024 (the claims are unproven) | A warning: affiliate income pulls a tool toward spending | [9to5Google, Jan 2025](https://9to5google.com/2025/01/03/honey-paypal-chrome-extension-lost-users/) |

### Finance and budgeting apps

| Product | What it does | What it does not do | Source |
|---|---|---|---|
| Cleo | Chat answers drawn from the user's real income and spending | No live market price, no price watch | [Bankrate](https://www.bankrate.com/banking/savings/ai-apps-to-help-you-save-money/) |
| Monarch | Forecasting timeline and what-if scenarios on a fixed, hand-designed screen | No price lookup | [Monarch help](https://help.monarch.com/hc/en-us/articles/48344305092244-Forecasting-in-Monarch) |
| Origin | An AI adviser and a forecast tab | No price lookup | [Origin help](https://support.useorigin.com/hc/en-us/articles/39419419459085-What-is-the-AI-Advisor) |
| Copilot Money | An assistant that can chat and edit budgets (reported October 2026) | No price lookup | [The Penny Hoarder](https://www.thepennyhoarder.com/budgeting/budgeting-copilot-money-review/) |
| "Safe to spend" apps (SafeToSpend, PocketGuard, Luna Money) | Subtract bills and goal reserves and show one "can I afford this" number | No wishlist, no price alert | [SafeToSpend](https://apps.apple.com/us/app/-/id6758524287); [PocketGuard](https://apps.apple.com/app/949414211); [Luna Money](https://apps.apple.com/us/app/id6758221103) |

### Repair-or-replace tools

| Product | What it does | What it does not do | Source |
|---|---|---|---|
| Consumer Reports interactive tools | Take the appliance's age, type, original cost and repair estimate. The dryer tool draws on a survey of 86,609 owners | No link to the household's own budget. Member content | [Consumer Reports: dryer](https://www.consumerreports.org/appliances/clothes-dryers/should-you-repair-or-replace-your-broken-dryer-a1037372822/) (snippet) |
| Retailer and trade calculators | Apply a version of the 50% rule | No live price, no budget | [Yale Appliance](https://blog.yaleappliance.com/repair-or-replace); [ServiceWorks](https://blog.service.works/business-topics/repair-or-replace-appliance-calculator/) |
| Home inventory apps (Centriq, HomeZada, HomeBox) | Store model numbers, manuals, receipts and warranties | None was described as recommending repair or replace | [Centriq](https://apps.apple.com/us/app/centriq/id1122170439?l=en); [HomeZada](https://apps.apple.com/us/app/homezada-mobile/id473722482) |

### Several opinions, personal AI and local-first tools

| Product | What it does | What it does not do | Source |
|---|---|---|---|
| Council, Moot, Board | Several AI advisers answer one question, some with a dissenter | They argue from general knowledge, not from the owner's numbers and a live price. None has a voice built from the owner's own past choices | [Council](https://apps.apple.com/app/id6784797158); [Moot](https://apps.apple.com/us/app/-/id6756263281); [Board](https://www.indiehackers.com/product/board-2) |
| Delphi | A clone of a person for other people to talk to | It does not predict the owner's own choices | [Fast Company](https://www.fastcompany.com/91356476/delphi-ai-digital-mind) |
| Khoj, AnythingLLM, Open WebUI | Self-hosted assistants over the owner's documents | General chat tools. Multi-container setup. No per-agent data grants | [Khoj](https://github.com/khoj-ai/khoj); [AnythingLLM docs](https://docs.anythingllm.com/cloud/limitations); [Open WebUI docs](https://docs.openwebui.com/alternatives/anythingllm/) |
| Gemini Personal Intelligence | Answers with the user's mail and photo context, opt-in per connected app | A platform feature. No purchase check against protected budgets was found | [Google blog](https://blog.google/innovation-and-ai/products/gemini-app/personal-intelligence/) |

### Generated interfaces

Generated screens are now common. Google shows generated interactive views in Gemini and Search ([Google Research](https://research.google/blog/generative-ui-a-rich-custom-visual-interactive-user-experience-for-any-prompt/)). MCP Apps lets a third-party screen render inside several assistants ([WorkOS, Jan 2026](https://workos.com/blog/2026-01-27-mcp-apps)). Thesys open-sourced its stack as OpenUI ([Thesys](https://www.thesys.dev/openui-cloud)). The consumer uses shown are learning, event planning, shopping and fashion. No shipped consumer product was found that shows a budget or purchase-impact comparison as a generated screen.

## 5. What is new and what is not

| Element | New or common | Why |
|---|---|---|
| A live price and a saved price watch | Common | Google, Buyhatke, PriceHistory and Amazon give alerts for free |
| "Can I afford this" answered from the user's own money | Common | Cleo, Monarch, Origin, safe-to-spend apps |
| What-if scenarios on a timeline | Common | Monarch, Origin |
| An adviser plus a challenger | Common as a format | Council, Moot, Board |
| A generated screen instead of chat | Common as a technique | Google, MCP Apps, OpenUI |
| **A price alert tied to a protected budget**: a good price can still be unaffordable | Not found anywhere | Trackers have no budget. Budget apps have no price watch |
| **Unknowns shown as unknowns**: an unverified quote, an expired refund | Not found | Other tools fill the gap or ignore it |
| **Follow-through to a verified outcome**: the invoice replaces the estimate, the rest of the budget is released | Not found | Budget apps stop at the forecast. Trackers stop at the alert |
| **A Mirror built only from the owner's confirmed past decisions**, which abstains when it has too few | Not found | Consumer "twins" are clones for other people |
| **Data grants scoped per role and per agent** | Not found in a consumer product | Mainstream tools scope by connected app or by project |

The research notes add one caution: "not found" rests on searches. A small app or a bank app could do one of these without being described.

## 6. Why this is not something OpenUI or Monid already ship

| Sponsor | What it ships | What it does not ship |
|---|---|---|
| OpenUI (Thesys) | A language for generated screens (OpenUI Lang), a parser, a renderer, component libraries, a CLI, and hosted services (Gateway, Autofix, OpenUI Cloud). Its cookbook holds two sample recipes: a newspaper built from Reddit threads, and a trip planner | No decision engine. No budget model. No storage. No price lookup. No consumer product for household decisions. Its samples run on fictional text and saved programs |
| Monid | One key and one balance in front of thousands of data endpoints, with discover, inspect and run, cost controls and an MCP server. It returns raw public data. Its Amazon page links a how-to about reading product reviews | No decision logic. No personal budget. No screen. No memory of a household. Its terms forbid reselling the data as an API |
| Nebius | Model inference behind an OpenAI-compatible API | Nothing above the model |

Three reasons the idea sits outside what the sponsors offer:

1. **The join is the product.** Life OS joins the owner's protected budgets, a public price, a calculation in code, three opinions, a saved decision, a watch and a verified outcome. Each sponsor supplies one input to that chain.
2. **The private half cannot live with a sponsor.** The budgets, the trip plan and the invoice stay in encrypted vaults on the owner's device. Only allow-listed public fields go out, and every call is listed on the Receipt screen. A hosted sponsor service could not hold that half without breaking the design.
3. **Nobody in the event has built it.** Of the 255 entries listed on 18 December 2026, none joined a live market price to a ring-fenced budget, and none kept a price watch that persists. See `01-hackathon-brief.md` section 8.

How Life OS uses each sponsor for real work, not as a label:

| Sponsor | Real use | Module |
|---|---|---|
| OpenUI | Every case screen is an OpenUI Lang program, composed from the state of the case, validated with the OpenUI parser and drawn by the OpenUI renderer | M04, M06, M10, M22 |
| Monid | Every public price, listing, review and sold listing comes from a Monid run with a cost cap and a receipt row | M02, M07 |
| Nebius | One choice for the hosted model endpoint. Any OpenAI-compatible endpoint can replace it | M06 |

## 7. Design choices this evidence supports

| Evidence | Design choice | Where |
|---|---|---|
| People are harmed by wrong AI money advice | Code computes every amount. The model writes IDs and labels only | M03, M04; rule 2 in `README.md` |
| A model predicts one person weakly | The Mirror uses only the owner's confirmed past decisions, shows how many it used, and abstains below a threshold | M11, M31; tests T18, T30 |
| The repair quote is the hard input, and no source can supply it | A quote typed by the owner, with its source, is a complete path. An unverified input is shown as an open question | M07, M10; `OpenQuestion` in M04 |
| A price alert alone is common | A watch result is always shown against the budget. A good price and a shortfall appear together | M13, M10; test T07 |
| Stores are moving toward buying for the user | Life OS never buys and never asks to buy | Test T07; authority levels in M29 |
| Advice that is often "do not buy" conflicts with affiliate income | A design input for any later business model. Nothing in the pack depends on affiliate links | Not a module |
| Finance apps are abandoned, and the first case is rare | The product also covers cases that happen more often: Buy or wait, Renew or cancel, Recover money. Monitors bring the owner back when something changes | M15, M22, M23 |
| Evidence for dissent favours a narrow challenge over open argument | The Challenger names one condition that could reverse the recommendation | M11 |
| People blame bad outcomes on luck | The outcome is taken from facts first: the invoice and the actual cost | M12, M31 |
| Generated screens can be slow and sometimes wrong | Fixed, validated components. A fixed Standard view when a generated screen is not valid | M04, M06, M08 |

## 8. Limits of this research

- Every web source was read on 18 December 2026. Nothing was re-read for this file.
- Several primary pages (NerdWallet, Consumer Reports) could not be opened. Their figures come from search snippets or second-hand coverage and are marked.
- Many figures come from vendor or marketing surveys.
- No demand test was run: no survey, waitlist or price test.
- Rules on personalised financial guidance were not researched for any country.
- "Not found" means not found in these searches. It is not proof that nothing exists.
