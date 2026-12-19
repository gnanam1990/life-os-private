import { z } from 'zod/v4';

// Zod object key order is the positional argument order the model writes.
// Props carry IDs and labels only, never amounts, prices or names.

const id = z.string().min(1);
const label = z.string().min(1);

export const AssetCardProps = z.object({ assetId: id });
export const DowntimeCardProps = z.object({ caseId: id });
export const FitCheckProps = z.object({ caseId: id });
export const RenewalCardProps = z.object({ caseId: id });
export const CostTimelineProps = z.object({ caseId: id });
export const OfficialLinkProps = z.object({ evidenceId: id, label });
export const LedgerMatchProps = z.object({ obligationId: id });
export const OpenAmountProps = z.object({ obligationId: id });
export const FollowUpDraftProps = z.object({ caseId: id });
export const ItineraryBoardProps = z.object({ caseId: id });
export const RefundTermsProps = z.object({ componentId: id });
export const ConflictCardProps = z.object({ caseId: id });
export const BusyBlocksProps = z.object({ caseId: id });
export const DiffSummaryProps = z.object({ caseId: id });
export const ContradictionsProps = z.object({ caseId: id });
export const ThesisCardProps = z.object({ caseId: id });
export const CashScenarioProps = z.object({ caseId: id });

// Beyond the first case the stance vocabulary depends on the template. The
// exact stance is still checked against code in validateGroupProgram.
export const TemplateOpinionProps = z.object({
  stance: z.string().min(1).max(80),
  reasons: z.array(label).max(3),
  evidenceIds: z.array(id),
});

export const NEW_COMPONENT_PROPS = {
  AssetCard: AssetCardProps,
  DowntimeCard: DowntimeCardProps,
  FitCheck: FitCheckProps,
  RenewalCard: RenewalCardProps,
  CostTimeline: CostTimelineProps,
  OfficialLink: OfficialLinkProps,
  LedgerMatch: LedgerMatchProps,
  OpenAmount: OpenAmountProps,
  FollowUpDraft: FollowUpDraftProps,
  ItineraryBoard: ItineraryBoardProps,
  RefundTerms: RefundTermsProps,
  ConflictCard: ConflictCardProps,
  BusyBlocks: BusyBlocksProps,
  DiffSummary: DiffSummaryProps,
  Contradictions: ContradictionsProps,
  ThesisCard: ThesisCardProps,
  CashScenario: CashScenarioProps,
} as const;

export type NewComponentName = keyof typeof NEW_COMPONENT_PROPS;
