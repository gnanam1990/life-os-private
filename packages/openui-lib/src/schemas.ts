import { z } from 'zod/v4';
import { OPINION_STANCES } from '@lifeos/contracts';

// Prop schemas for the OpenUI library. No React import in this file.
// Key order of each z.object is the positional argument order the model writes.
// Props carry IDs and labels only — never amounts, prices or names.

// The words code maps its computed stances onto (@lifeos/core displayStances).
export const STANCES = OPINION_STANCES;
export const EVIDENCE_KINDS = ['observed', 'owner_entered', 'estimated', 'missing', 'stale'] as const;

const id = z.string().min(1);
const label = z.string().min(1);

export const ScreenProps = z.object({
  title: label,
  blocks: z.array(z.unknown()).min(1),
});

export const OpinionProps = z.object({
  stance: z.enum(STANCES),
  reasons: z.array(label).max(3),
  evidenceIds: z.array(id),
});

export const OpinionColumnsProps = z.object({
  mirror: z.unknown(),
  advisor: z.unknown(),
  challenger: z.unknown(),
});

export const EvidenceChipProps = z.object({
  sourceId: id,
  label,
  kind: z.enum(EVIDENCE_KINDS),
});

export const DecisionBarProps = z.object({
  caseId: id,
  optionIds: z.array(id).min(1),
});

export const TimelineProps = z.object({
  caseId: id,
});

export const OpenQuestionProps = z.object({
  label,
  evidenceIds: z.array(id),
});

export const BudgetEnvelopeProps = z.object({
  caseId: id,
});

export const OfferCardProps = z.object({
  offerId: id,
});

export const RepairShopCardProps = z.object({
  shopId: id,
});

export const TripCostCardProps = z.object({
  caseId: id.describe('The case whose trip components are shown'),
});

export const TripMapProps = z.object({
  caseId: id.describe('The case whose route and shops are mapped'),
});

export const WatchCardProps = z.object({
  watchId: id,
});

export type Stance = (typeof STANCES)[number];
export type EvidenceKind = (typeof EVIDENCE_KINDS)[number];
