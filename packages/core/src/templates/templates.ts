// Case templates are data, never code: the engine reads them (plan §22).

export type TemplateName =
  | 'repair_or_replace'
  | 'buy_or_wait'
  | 'renew_or_cancel'
  | 'recover_money'
  | 'book_or_hold'
  | 'resolve_conflict'
  | 'review_judgement';

export interface CaseTemplate {
  name: TemplateName;
  requiredFields: readonly string[];
  options: readonly string[];
  endStates: readonly string[];
  calculation: string;
}

export const TEMPLATES: readonly CaseTemplate[] = [
  {
    name: 'repair_or_replace',
    requiredFields: ['asset', 'fault', 'quote', 'replacement_offer', 'protected_goal'],
    options: ['repair', 'replace', 'wait'],
    endStates: ['invoice_attached_outcome_checked'],
    calculation: 'horizon_comparison',
  },
  {
    name: 'buy_or_wait',
    requiredFields: ['item', 'budget', 'target_price', 'needed_by'],
    options: ['buy', 'wait', 'watch', 'drop'],
    endStates: ['order_confirmation_attached', 'dropped'],
    calculation: 'landed_cost',
  },
  {
    name: 'renew_or_cancel',
    requiredFields: ['renewal_date', 'price', 'term'],
    options: ['keep', 'downgrade', 'cancel', 'let_lapse'],
    endStates: ['provider_confirmation_attached'],
    calculation: 'subscription_cost',
  },
  {
    name: 'recover_money',
    requiredFields: ['amount_due', 'due_date', 'evidence', 'counterparty'],
    options: ['wait', 'follow_up', 'escalate', 'withdraw'],
    endStates: ['credit_matched', 'denied', 'withdrawn', 'unresolved'],
    calculation: 'open_amount',
  },
  {
    name: 'book_or_hold',
    requiredFields: ['dates', 'components', 'envelope'],
    options: ['book', 'hold', 'change', 'cancel'],
    endStates: ['confirmation_documents_attached'],
    calculation: 'landed_cost',
  },
  {
    name: 'resolve_conflict',
    requiredFields: ['commitment_a', 'commitment_b', 'affected', 'locked'],
    options: ['move_one', 'delegate', 'keep_both_with_cost'],
    endStates: ['both_confirmations_recorded'],
    calculation: 'none',
  },
  {
    name: 'review_judgement',
    requiredFields: ['proposal', 'alternatives', 'evidence', 'review_date'],
    options: ['accept', 'change', 'reject', 'defer'],
    endStates: ['verdict_recorded_outcome_checked'],
    calculation: 'exposure_and_result',
  },
];

export type WorkspaceName =
  | 'home'
  | 'vehicles'
  | 'industry'
  | 'property'
  | 'shopping'
  | 'family'
  | 'events'
  | 'subscriptions'
  | 'personal'
  | 'finance'
  | 'office'
  | 'startup'
  | 'travel'
  | 'education'
  | 'health'
  | 'developer'
  | 'trading';

export const WORKSPACE_TEMPLATES: Readonly<Record<WorkspaceName, readonly TemplateName[]>> = {
  home: ['repair_or_replace'],
  vehicles: ['repair_or_replace', 'renew_or_cancel'],
  industry: ['repair_or_replace'],
  property: ['repair_or_replace', 'renew_or_cancel'],
  shopping: ['buy_or_wait'],
  family: ['buy_or_wait', 'resolve_conflict'],
  events: ['buy_or_wait', 'book_or_hold'],
  subscriptions: ['renew_or_cancel'],
  personal: ['renew_or_cancel'],
  finance: ['recover_money'],
  office: ['recover_money', 'resolve_conflict'],
  startup: ['recover_money', 'review_judgement'],
  travel: ['book_or_hold', 'resolve_conflict'],
  education: ['book_or_hold'],
  health: ['resolve_conflict'],
  developer: ['review_judgement'],
  trading: ['review_judgement'],
};

export function templateFor(name: TemplateName): CaseTemplate {
  const found = TEMPLATES.find((t) => t.name === name);
  if (found === undefined) throw new Error(`unknown template: ${name}`);
  return found;
}
