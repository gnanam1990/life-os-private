// React-free server entry: spec, system prompt, filterStatements, validateProgram.
// This file must pass pnpm check:isomorphic.

import { createParser, generateSystemPrompt, type ElementNode, type ParseResult } from '@openuidev/lang-core';
import specJson from './generated/spec.json' with { type: 'json' };

export const spec = specJson;

export const PROMPT_RULES = [
  'Reply with the program only. No prose before or after it.',
  'Use only IDs that appear in the input. Never invent an ID.',
  'Never write an amount, a price or a currency symbol. Views load figures by ID.',
  'Every Opinion stance must equal the stance given in the input.',
] as const;

export function systemPrompt(options: { examples: string[] }): string {
  return generateSystemPrompt({
    ...(specJson as object),
    toolCalls: false,
    bindings: false,
    additionalRules: [...PROMPT_RULES],
    examples: options.examples,
  } as never);
}

const STATEMENT_START = /^\$?[A-Za-z_]\w*\s*=/;

// Workaround for OpenUI issue #1978: prose before the program empties the
// reply. Keep statement lines and their continuation lines; drop everything else.
export function filterStatements(text: string): string {
  const lines = text.split('\n');
  const kept: string[] = [];
  let depth = 0;
  let inside = false;
  for (const line of lines) {
    if (!inside && STATEMENT_START.test(line)) {
      inside = true;
      depth = 0;
    }
    if (!inside) continue;
    kept.push(line);
    for (const ch of line) {
      if (ch === '(' || ch === '[') depth += 1;
      else if (ch === ')' || ch === ']') depth -= 1;
    }
    if (depth <= 0) inside = false;
  }
  return kept.length > 0 ? `${kept.join('\n')}\n` : '';
}

export interface ValidationOk {
  ok: true;
  program: string;
  root: ElementNode;
}

export interface ValidationFail {
  ok: false;
  errors: string;
}

export type ValidationResult = ValidationOk | ValidationFail;

export type ColumnStances = { mirror?: string; advisor?: string; challenger?: string };

const AMOUNT_PATTERN = /[$€£₹¥]\s?\d|\b\d+\.\d{2}\b|\b\d[\d,]*\s?(USD|EUR|GBP|INR|JPY|CAD|AUD|CHF|SGD|AED)\b/i;

function* walkStrings(value: unknown): Generator<string> {
  if (typeof value === 'string') yield value;
  else if (Array.isArray(value)) for (const item of value) yield* walkStrings(item);
  else if (value !== null && typeof value === 'object' && (value as { type?: unknown }).type !== 'element') {
    for (const item of Object.values(value)) yield* walkStrings(item);
  }
}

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
};

function formatErrors(result: ParseResult): string {
  return result.meta.errors
    .map((e) => `${e.code} at ${e.component}${e.path}: ${e.message}`)
    .join('\n');
}

function collectElements(node: ElementNode, out: ElementNode[]): void {
  out.push(node);
  const walk = (value: unknown): void => {
    if (value !== null && typeof value === 'object') {
      const v = value as { type?: unknown };
      if (v.type === 'element') collectElements(value as ElementNode, out);
      else if (Array.isArray(value)) for (const item of value) walk(item);
    }
  };
  for (const value of Object.values(node.props)) walk(value);
  const children = (node as { children?: unknown }).children;
  if (children !== undefined) walk(children);
}

function checkIdsAndAmounts(elements: ElementNode[], allowedIds: Set<string>): string[] {
  const problems: string[] = [];
  for (const el of elements) {
    const idProps = ID_PROPS[el.typeName] ?? [];
    for (const key of idProps) {
      const value = el.props[key];
      const values = Array.isArray(value) ? value : [value];
      for (const v of values) {
        if (typeof v === 'string' && !allowedIds.has(v)) {
          problems.push(`unknown ID "${v}" in ${el.typeName}.${key}`);
        }
      }
    }
    for (const [key, value] of Object.entries(el.props)) {
      for (const text of walkStrings(value)) {
        if (AMOUNT_PATTERN.test(text)) {
          problems.push(`amount-like argument in ${el.typeName}.${key}`);
          break;
        }
      }
    }
  }
  return problems;
}

function checkStances(elements: ElementNode[], expected: ColumnStances): string[] {
  const problems: string[] = [];
  const columns = elements.filter((el) => el.typeName === 'OpinionColumns');
  for (const col of columns) {
    for (const column of ['mirror', 'advisor', 'challenger'] as const) {
      const want = expected[column];
      if (want === undefined) continue;
      const raw = col.props[column];
      const children = Array.isArray(raw) ? raw : [raw];
      for (const child of children) {
        if (child === undefined || child === null) continue;
        const el = child as ElementNode;
        if (el.type !== 'element' || el.typeName !== 'Opinion') continue;
        const stance = el.props['stance'];
        if (stance !== want) {
          problems.push(`stance mismatch in ${column} opinion: program says "${String(stance)}", code computed "${want}"`);
        }
      }
    }
  }
  return problems;
}

export function validateProgram(
  text: string,
  allowedIds: Set<string>,
  expectedStances: ColumnStances,
): ValidationResult {
  const parser = createParser((specJson as { schema: unknown }).schema as never, 'Screen');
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
    const screen = elements.find((el) => el.typeName === 'Screen');
    const blocks = screen?.props['blocks'];
    if (screen !== undefined && Array.isArray(blocks) && blocks.length === 0) {
      failures.push('Screen has empty blocks');
    }
  }

  if (failures.length > 0) return { ok: false, errors: failures.filter((f) => f !== '').join('\n') };
  return { ok: true, program: text, root: result.root as ElementNode };
}
