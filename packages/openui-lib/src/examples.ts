// Canonical component names and the example programs embedded in the system
// prompt. Every example is parsed in tests and must parse with zero errors.

export const CANONICAL_COMPONENTS = [
  'Screen',
  'OpinionColumns',
  'Opinion',
  'EvidenceChip',
  'DecisionBar',
  'Timeline',
  'OpenQuestion',
  'BudgetEnvelope',
  'OfferCard',
  'RepairShopCard',
  'TripCostCard',
  'TripMap',
  'WatchCard',
] as const;

export const EXAMPLE_PROGRAMS: Record<'repairOrReplace' | 'buyOrWait' | 'questionsFirst', string> = {
  repairOrReplace: `mirrorOp = Opinion("repair", ["Past repairs of this kind held up"], ["ev-1"])
advisorOp = Opinion("repair", ["Envelope stays intact"], [])
challengerOp = Opinion("question", ["The quote may expire"], [])
columns = OpinionColumns(mirrorOp, advisorOp, challengerOp)
envelope = BudgetEnvelope("case-1")
best = OfferCard("offer-1")
shop = RepairShopCard("shop-1")
bar = DecisionBar("case-1", ["repair", "replace"])
root = Screen("Repair or replace the washer", [columns, envelope, best, shop, bar])
`,
  buyOrWait: `mirrorOp = Opinion("insufficient_history", ["No comparable decisions yet"], [])
advisorOp = Opinion("watch", ["Watching keeps every option open"], [])
challengerOp = Opinion("abstain", ["Nothing is missing"], [])
columns = OpinionColumns(mirrorOp, advisorOp, challengerOp)
watch = WatchCard("watch-1")
bar = DecisionBar("case-1", ["buy", "wait", "watch"])
root = Screen("Buy now or wait", [columns, watch, bar])
`,
  questionsFirst: `mirrorOp = Opinion("insufficient_history", ["No comparable decisions yet"], [])
advisorOp = Opinion("wait", ["No option can be compared yet"], [])
challengerOp = Opinion("question", ["A figure is still missing"], [])
columns = OpinionColumns(mirrorOp, advisorOp, challengerOp)
q1 = OpenQuestion("Which exact model number is on the plate?", ["ev-1"])
events = Timeline("case-1")
root = Screen("Confirm the appliance first", [columns, q1, events])
`,
};
