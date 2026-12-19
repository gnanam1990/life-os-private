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
  repairOrReplace: `mirrorOp = Opinion("repair", ["Fix cost beats replacement", "Parts still sold"], ["ev-1"])
advisorOp = Opinion("repair", ["Envelope stays intact"], ["ev-2"])
challengerOp = Opinion("wait", ["A better model is due"], [])
columns = OpinionColumns(mirrorOp, advisorOp, challengerOp)
envelope = BudgetEnvelope("case-1")
best = OfferCard("offer-1")
shop = RepairShopCard("shop-1")
bar = DecisionBar("case-1", ["opt-1", "opt-2"])
root = Screen("Repair or replace the washer", [columns, envelope, best, shop, bar])
`,
  buyOrWait: `mirrorOp = Opinion("repair", ["Fix cost beats replacement"], ["ev-1"])
advisorOp = Opinion("repair", ["Envelope intact while watching"], ["ev-2"])
challengerOp = Opinion("wait", ["Price still falling"], [])
columns = OpinionColumns(mirrorOp, advisorOp, challengerOp)
watch = WatchCard("watch-1")
bar = DecisionBar("case-1", ["opt-1", "opt-2"])
root = Screen("Buy now or wait", [columns, watch, bar])
`,
  questionsFirst: `mirrorOp = Opinion("repair", ["Repair once the model is confirmed"], ["ev-1"])
advisorOp = Opinion("repair", ["No comparable decisions"], [])
challengerOp = Opinion("wait", ["No deadline pressure"], [])
columns = OpinionColumns(mirrorOp, advisorOp, challengerOp)
q1 = OpenQuestion("Which exact model number is on the plate?", ["ev-1"])
events = Timeline("case-1")
root = Screen("Confirm the appliance first", [columns, q1, events])
`,
};
