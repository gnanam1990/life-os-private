import { createParser, type ElementNode, type ParseResult } from '@openuidev/lang-core';
import type { GroupSpec } from './specs.js';

export interface GroupValidationOk {
  ok: true;
  program: string;
  root: ElementNode;
}

export interface GroupValidationFail {
  ok: false;
  errors: string;
}

export type GroupValidationResult = GroupValidationOk | GroupValidationFail;
export type ColumnStances = { mirror?: string; advisor?: string; challenger?: string };

const AMOUNT_PATTERN = /[$€£₹¥]\s?\d|\b\d+\.\d{2}\b|\b\d[\d,]*\s?(USD|EUR|GBP|INR|JPY|CAD|AUD|CHF|SGD|AED)\b|\b(USD|EUR|GBP|INR|JPY|CAD|AUD|CHF|SGD|AED)\s?\d[\d,]*\b/i;

const ID_PROPS: Record<string, string[]> = {
  EvidenceChip: ['sourceId'],
  DecisionBar: ['caseId', 'optionIds'],
  Timeline: ['caseId'],
  OpenQuestion: ['evidenceIds'],
  BudgetEnvelope: ['caseId'],
  OfferCard: ['offerId'],
  RepairShopCard: ['shopId'],
  TripCostCard: ['caseId'],
  TripMap: ['caseId'],
  WatchCard: ['watchId'],
  Opinion: ['evidenceIds'],
  AssetCard: ['assetId'],
  DowntimeCard: ['caseId'],
  FitCheck: ['caseId'],
  RenewalCard: ['caseId'],
  CostTimeline: ['caseId'],
  OfficialLink: ['evidenceId'],
  LedgerMatch: ['obligationId'],
  OpenAmount: ['obligationId'],
  FollowUpDraft: ['caseId'],
  ItineraryBoard: ['caseId'],
  RefundTerms: ['componentId'],
  ConflictCard: ['caseId'],
  BusyBlocks: ['caseId'],
  DiffSummary: ['caseId'],
  Contradictions: ['caseId'],
  ThesisCard: ['caseId'],
  CashScenario: ['caseId'],
};

function* walkStrings(value: unknown): Generator<string> {
  if (typeof value === 'string') yield value;
  else if (Array.isArray(value)) for (const item of value) yield* walkStrings(item);
  else if (value !== null && typeof value === 'object' && (value as { type?: unknown }).type !== 'element') {
    for (const item of Object.values(value)) yield* walkStrings(item);
  }
}

function collectElements(node: ElementNode, out: ElementNode[]): void {
  out.push(node);
  const walk = (value: unknown): void => {
    if (value !== null && typeof value === 'object') {
      const candidate = value as { type?: unknown };
      if (candidate.type === 'element') collectElements(value as ElementNode, out);
      else if (Array.isArray(value)) for (const item of value) walk(item);
    }
  };
  for (const value of Object.values(node.props)) walk(value);
  const children = (node as { children?: unknown }).children;
  if (children !== undefined) walk(children);
}

function formatErrors(result: ParseResult): string {
  return result.meta.errors.map((e) => `${e.code} at ${e.component}${e.path}: ${e.message}`).join('\n');
}

function checkIdsAndAmounts(elements: ElementNode[], allowedIds: Set<string>): string[] {
  const problems: string[] = [];
  for (const element of elements) {
    for (const key of ID_PROPS[element.typeName] ?? []) {
      const raw = element.props[key];
      for (const value of Array.isArray(raw) ? raw : [raw]) {
        if (typeof value === 'string' && !allowedIds.has(value)) {
          problems.push(`unknown ID "${value}" in ${element.typeName}.${key}`);
        }
      }
    }
    for (const [key, value] of Object.entries(element.props)) {
      for (const text of walkStrings(value)) {
        if (AMOUNT_PATTERN.test(text)) {
          problems.push(`amount-like argument in ${element.typeName}.${key}`);
          break;
        }
      }
    }
  }
  return problems;
}

function opinionsIn(value: unknown): ElementNode[] {
  const values = Array.isArray(value) ? value : [value];
  return values.filter(
    (item): item is ElementNode =>
      item !== null &&
      typeof item === 'object' &&
      (item as { type?: unknown }).type === 'element' &&
      (item as { typeName?: unknown }).typeName === 'Opinion',
  );
}

function checkStances(elements: ElementNode[], expected: ColumnStances): string[] {
  const problems: string[] = [];
  const columnOpinions = new Set<ElementNode>();
  for (const columns of elements.filter((el) => el.typeName === 'OpinionColumns')) {
    for (const column of ['mirror', 'advisor', 'challenger'] as const) {
      for (const opinion of opinionsIn(columns.props[column])) {
        columnOpinions.add(opinion);
        const want = expected[column];
        if (want !== undefined && opinion.props['stance'] !== want) {
          problems.push(`stance mismatch in ${column} opinion`);
        }
      }
    }
  }
  for (const opinion of elements.filter((el) => el.typeName === 'Opinion')) {
    if (!columnOpinions.has(opinion)) problems.push('standalone opinion cannot be checked against a computed column stance');
  }
  return problems;
}

export function validateGroupProgram(
  text: string,
  group: GroupSpec,
  allowedIds: Set<string>,
  expectedStances: ColumnStances,
): GroupValidationResult {
  const parser = createParser(group.schema as never, 'Screen');
  const result = parser.parse(text);
  const failures: string[] = [];

  if (result.meta.statementCount === 0) failures.push('no statements');
  if (result.meta.incomplete) failures.push('truncated program');
  if (result.root === null) failures.push('no root');
  else if (result.root.typeName !== 'Screen') failures.push(`root is ${result.root.typeName}, not Screen`);
  if (result.meta.errors.length > 0) failures.push(formatErrors(result));
  if (result.meta.unresolved.length > 0) failures.push(`unresolved: ${result.meta.unresolved.join(', ')}`);

  if (result.root !== null) {
    const elements: ElementNode[] = [];
    collectElements(result.root, elements);
    failures.push(...checkIdsAndAmounts(elements, allowedIds));
    failures.push(...checkStances(elements, expectedStances));
    const blocks = result.root.props['blocks'];
    if (Array.isArray(blocks) && blocks.length === 0) failures.push('Screen has empty blocks');
  }

  if (failures.length > 0) return { ok: false, errors: failures.filter((failure) => failure !== '').join('\n') };
  return { ok: true, program: text, root: result.root as ElementNode };
}
