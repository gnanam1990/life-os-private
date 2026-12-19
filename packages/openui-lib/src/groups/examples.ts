// One parsed example per template group. Examples use IDs and labels only.

export const GROUP_EXAMPLE_PROGRAMS = {
  repair_or_replace: `asset = AssetCard("asset-1")
downtime = DowntimeCard("case-1")
fit = FitCheck("case-1")
envelope = BudgetEnvelope("case-1")
offer = OfferCard("offer-1")
shop = RepairShopCard("shop-1")
bar = DecisionBar("case-1", ["opt-1", "opt-2"])
root = Screen("Repair or replace", [asset, downtime, fit, envelope, offer, shop, bar])
`,
  buy_or_wait: `envelope = BudgetEnvelope("case-1")
offer = OfferCard("offer-1")
watch = WatchCard("watch-1")
bar = DecisionBar("case-1", ["opt-1", "opt-2"])
root = Screen("Buy or wait", [envelope, offer, watch, bar])
`,
  renew_or_cancel: `renewal = RenewalCard("case-1")
cost = CostTimeline("case-1")
official = OfficialLink("ev-1", "Official cancellation terms")
bar = DecisionBar("case-1", ["opt-1", "opt-2"])
root = Screen("Renew or cancel", [renewal, cost, official, bar])
`,
  recover_money: `match = LedgerMatch("obligation-1")
open = OpenAmount("obligation-1")
draft = FollowUpDraft("case-1")
bar = DecisionBar("case-1", ["opt-1", "opt-2"])
root = Screen("Recover money", [match, open, draft, bar])
`,
  book_or_hold: `trip = TripCostCard("case-1")
map = TripMap("case-1")
itinerary = ItineraryBoard("case-1")
terms = RefundTerms("component-1")
bar = DecisionBar("case-1", ["opt-1", "opt-2"])
root = Screen("Book or hold", [trip, map, itinerary, terms, bar])
`,
  resolve_conflict: `conflict = ConflictCard("case-1")
busy = BusyBlocks("case-1")
question = OpenQuestion("Which commitment can move?", ["ev-1"])
bar = DecisionBar("case-1", ["opt-1", "opt-2"])
root = Screen("Resolve a conflict", [conflict, busy, question, bar])
`,
  review_judgement: `diff = DiffSummary("case-1")
contradictions = Contradictions("case-1")
thesis = ThesisCard("case-1")
cash = CashScenario("case-1")
bar = DecisionBar("case-1", ["opt-1", "opt-2"])
root = Screen("Review a judgement", [diff, contradictions, thesis, cash, bar])
`,
} as const;

export type TemplateGroupName = keyof typeof GROUP_EXAMPLE_PROGRAMS;
