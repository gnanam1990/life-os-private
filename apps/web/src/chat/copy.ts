import { COPY, isCopyKey } from '@lifeos/core';
// The words of the thread (CHAT-UI section 3.3). Owner-editable like components/ui/labels.ts:
// change a sentence here and every reply that uses its key follows. A reply stores only the key
// and record ids; figures and names are filled in the page from the referenced record, through
// Amount and Masked. Keep every line free of amounts: code fills them in.
//
// Slots in braces are filled by chat/parts/code-line.tsx:
//   {case}            the case title (masked in private display)
//   {workspace}       the workspace name
//   {offer}           an offer's store
//   {offer_count}     offers stored on the thread's case
//   {incomplete_count} offers with a missing figure

export const LINES: Readonly<Record<string, string>> = {
  case_opened: 'Case opened: {case}.',
  case_bound: 'This conversation is now about {case}.',
  lookup_consent: 'A price lookup leaves this device. Check what it sends first.',
  lookup_done: '{offer_count} offers found. {incomplete_count} incomplete.',
  lookup_not_set_up: 'Price lookup is not set up. Enter a figure by hand, or open Connections.',
  calls_left_device: 'Calls left this device. Every one is in the receipt.',
  decision_saved: 'Decision saved. Nothing was sent or bought.',
  outcome_saved: 'Outcome saved. The case is closed.',
  watch_started: 'Watching the price within its caps.',
  fallback: 'Showing the standard view.',
  which_one: 'Which one do you mean?',
  help: 'Describe a decision, or add an invoice. Cards appear here as the case moves.',
  show_today: 'Here is Today.',
  show_receipt: 'Every call that left this device is in the receipt.',
  show_approvals: 'These are waiting for your approval. Typed text approves nothing.',
  reading_invoice: 'Reading the invoice on this device.',
  invoice_read: 'Invoice read. Check the fields, then open the case.',
  invoice_not_set_up: 'Invoice reading is not set up on this device. Type the fields instead.',
  quote_saved: 'Quote saved.',
  envelope_saved: 'Budget saved.',
  preparing_view: 'Preparing this view.',
  nothing_to_do: 'Nothing to do here yet.',
  draft_ready: 'A draft is ready. Nothing is sent until you approve it.',
  approval_needed: 'This needs your approval before anything leaves the device.',
  handed_off: 'Handed off. Not confirmed as sent.',
  check_in_due: 'Check-in due: {case}.',
  target_met: 'The watched price met its target.',
};

// Step labels (part kind "step").
export const STEPS: Readonly<Record<string, string>> = {
  reading_invoice: 'Reading the invoice',
  looking_up_prices: 'Looking up prices',
  looking_up_repair_shops: 'Looking up repair shops',
  looking_up_trip: 'Looking up trip prices',
  looking_up_evidence: 'Checking sources',
  preparing_view: 'Preparing this view',
  reading_message: 'Reading the message',
  opening_case: 'Opening the case',
  saving: 'Saving',
};

// What a step sends, shown quietly beside it.
export const STEP_SENDS: Readonly<Record<string, string>> = {
  reading_invoice: 'Stays on this device',
  looking_up_prices: 'Sends: model number, market',
  looking_up_repair_shops: 'Sends: area, appliance kind',
  looking_up_trip: 'Sends: places, dates',
  reading_message: 'Sends: masked text',
};

// Choice buttons (part kind "choices").
export const CHOICES: Readonly<Record<string, string>> = {
  open_case_from_attachment: 'Open a case from this invoice',
  open_case: 'Open a case',
  add_quote: 'Add a quote',
  set_envelope: 'Set the budget',
  add_trip_component: 'Add a trip item',
  lookup_prices: 'Look up prices',
  lookup_repair_shops: 'Find repair shops',
  show_compare: 'Compare offers',
  show_plan_impact: 'Show the plan impact',
  show_opinions: 'Show the opinions',
  decide: 'Decide',
  record_outcome: 'Record the outcome',
  watch: 'Watch this model',
  show_receipt: 'Show the receipt',
  show_today: 'Show Today',
  show_approvals: 'Show approvals',
  draft_message: 'Draft a message',
  question_about_document: 'Ask about a document',
  help: 'What can I do here?',
  open_library: 'Something else',
};

// Card eyebrows by card type (part kind "card").
export const CARD_TYPES: Readonly<Record<string, string>> = {
  case_opened: 'Case opened',
  case_summary: 'Case',
  envelope_summary: 'Budget',
  watch: 'Watch',
  asset: 'Asset',
  decision_record: 'Decision',
  outcome_due: 'Check-in due',
  today_decision: 'Decision to make',
  offer: 'Offer',
  repair_shop: 'Repair shop',
  evidence: 'Evidence',
  compare: 'Compare offers',
  plan_impact: 'Plan impact',
  opinions: 'Opinions',
  timeline: 'Timeline',
  planner: 'Planner',
  decide: 'Decide',
  approval: 'Approval',
  recovery_key: 'Recovery key',
  lock: 'Lock',
  consent_lookup: 'Before a lookup',
  not_set_up: 'Not set up',
  capture: 'Invoice',
  quote_entry: 'Repair quote',
  envelope_entry: 'Budget',
  trip_entry: 'Trip item',
  watch_definition: 'Watch',
  receipt_summary: 'Receipt',
  quote: 'Repair quote',
  workspace: 'Workspace',
};

// Error parts (TDD 6.3), one sentence each.
export const ERRORS: Readonly<Record<string, string>> = {
  NOT_SET_UP: 'This is not set up yet. Enter a figure by hand, or open Connections.',
  COST_CAP_EXCEEDED: 'This lookup would go over the cost cap, so it did not run.',
  RATE_LIMITED: 'The source asked us to wait. Try again in a minute.',
  LOCKED: 'Locked. Unlock the app to continue.',
  CONFLICT_STALE_REVISION: 'This changed since the message. The card shows the stored state.',
  SOURCE_UNAVAILABLE: 'The source did not answer. Try again, or enter a figure by hand.',
  MODEL_ROUTE_NONE: 'This workspace does not allow model calls.',
  SCOPE_DENIED: 'This role cannot see that.',
  NOT_FOUND: 'That record is no longer there.',
  VALIDATION_FAILED: 'That could not be read. Check it and try again.',
  INTERNAL: 'Something went wrong on this device. Try again.',
};

// Why a generated block shows the standard view instead (FallbackReason).
export const FALLBACK_REASONS: Readonly<Record<string, string>> = {
  generator_unavailable: 'The layout generator is not available.',
  not_set_up: 'No model is set up.',
  endpoint_unreachable: 'The model endpoint did not answer.',
  invalid_twice: 'The generated layout failed its checks twice.',
  route_none: 'This workspace does not allow model calls.',
  // Reasons found in the page, not by the server's pipeline.
  invalid_here: 'The generated layout did not pass its checks on this device.',
  render_failed: 'The generated layout could not be drawn.',
  case_unavailable: 'The case could not be loaded for the generated layout.',
};

/** Words for a key no table has yet: never blank, never a raw key with underscores. */
export function plainKey(key: string): string {
  const words = key.replace(/_/g, ' ').trim();
  return words.length === 0 ? '' : `${words[0]?.toUpperCase() ?? ''}${words.slice(1)}`;
}

/** The core's copy table (packages/core/src/thread/copy.ts) is the contract and wins; the UI
 * tables cover keys the core does not write. */
export function lookup(table: Readonly<Record<string, string>>, key: string): string {
  if (isCopyKey(key)) return COPY[key];
  return table[key] ?? plainKey(key);
}

// The composer and thread chrome.
export const COMPOSER_LABEL = 'Message';
export const COMPOSER_HINT = 'Describe a decision, or add an invoice';
/** One line on a phone. */
export const COMPOSER_HINT_SHORT = 'Describe a decision';

export const ROUTE_CAPTIONS: Readonly<Record<string, string>> = {
  states_only: 'Text stays on this device',
  text_with_preview: 'Text is shown before it is sent to the hosted model',
  local: 'Text goes only to your own model endpoint',
  none: 'No model calls in this workspace',
};

/** The public README's setup steps for the invoice reader. Opened in the browser on desktop. */
export const INVOICE_READER_HELP_URL = 'https://github.com/gnanam1990/life-os#invoice-reading';

/** Invoice upload when the local reader does not run: what to do now, and how to turn it on. */
export const INVOICE_READER_NOT_SET_UP =
  'Invoice reading is not set up on this device. Type the figures instead. To turn it on, install Python 3.12 and the reader packages as the README section "Invoice reading" shows, then restart Life OS.';
