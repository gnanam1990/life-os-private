// Every reply line, step label, card title and choice label the core writes into a thread
// (docs/design/CHAT-UI.md 3.3). A stored part carries only the key and id refs; the UI renders
// the text from this table and fills each {slot} from the referenced record through Amount or
// Masked, so no figure or name is ever stored in a part. Plain, friendly English; the app never
// calls itself an assistant (DIRECTION 10). Owner-editable like labels.ts.

export const COPY = {
  // Reply lines
  help: 'Describe a decision, or add an invoice. From here you can open a case, compare offers, see the plan impact and the three opinions, then decide.',
  choose_one: 'Which one do you mean?',
  typed_text_approves_nothing: 'Typed text cannot approve anything. Use the buttons on the card.',
  case_opened: 'Case opened: {case}.',
  case_currency_missing: 'Set your market and currency on the card first, then try again.',
  case_not_opened: 'The case could not be opened. Try again.',
  case_already_here: 'This conversation already has a case. Start a new conversation for another one.',
  needs_case: 'Open a case first. Describe the decision, or add an invoice.',
  document_read: 'Here is what was read from the document. Check the fields, then open the case.',
  document_added: 'Here is what was read from the document. Check the fields before you save them to {case}.',
  document_missing: 'That file could not be found. Add it again.',
  quote_entry: 'Enter the quote on the card. Nothing is saved until you press Save.',
  envelope_entry: 'Enter the budget on the card. Nothing is saved until you press Save.',
  trip_entry: 'Add the booking on the card. Nothing is saved until you press Save.',
  lookup_needs_consent: 'A price lookup is an outside call. Check what it sends, then press Look up prices.',
  repair_shops_need_consent: 'Finding repair shops is an outside call. Check what it sends first.',
  watch_needs_consent: 'Watching a price makes outside calls on a schedule. Check what it sends first.',
  compare_shown: 'Here are the offers for {case}.',
  plan_impact_shown: 'Here is the plan impact for {case}.',
  opinions_shown: 'Here are the three opinions on {case}.',
  decide_shown: 'Choose an option on the card. Nothing is saved until you press Save decision.',
  outcome_entry: 'Record what happened on the card.',
  no_decision_yet: 'There is no decision on this case yet.',
  receipt_shown: 'This is what left this device.',
  no_outside_calls: 'Nothing has left this device yet.',
  today_shown: 'These decisions are open.',
  no_open_decisions: 'No open decisions. Add one.',
  approvals_shown: 'These are waiting for your approval. Only the card buttons approve.',
  no_approvals: 'Nothing is waiting for your approval.',
  draft_start: 'Pick the text for the draft. You will see exactly what goes out before anything leaves this device.',
  document_answer_shown: 'Here is the answer from your document.',
  document_no_answer: 'No document in this vault answers that. Try the model number, brand, purchase date or amount paid.',
  library_hint: 'Open the Library to find it.',
  watch_target_met: 'Target met for {watch}. The card shows the price.',
  check_in_due: 'Check-in due for {case}. Record how it went.',
  figures_to_confirm: 'Your message had figures. They are filled in below; check them, then save each card.',
  part_failed: 'This part did not finish. Try again.',
  not_set_up: 'This is not set up yet. Open Connections, or enter a figure by hand.',
  stopped: 'Stopped.',
  fallback: 'Showing the standard view. {reason}',

  // Step labels
  reading_document: 'Reading the document',
  reading_message: 'Reading your message',
  preparing_view: 'Preparing this view',

  // Card types (titles)
  case_summary: 'Case opened',
  capture: 'Check what was read',
  quote_form: 'Repair quote',
  offer_form: 'Price of a new one',
  preferences_form: 'Market and currency',
  envelope_form: 'Budget',
  trip_component_form: 'Booking',
  lookup_consent: 'Look up prices',
  repair_shops_consent: 'Find repair shops',
  watch_consent: 'Watch this price',
  decide: 'Decide',
  outcome_form: 'Record the outcome',
  receipt: 'Receipt',
  today_decision: 'Open decision',
  approval: 'Approval',
  draft_form: 'Draft a message',
  document_answer: 'From your document',
  watch_alert: 'Watch alert',

  // Choice labels
  intent_open_case_from_attachment: 'Open a case from this file',
  intent_open_case: 'Open a case from this',
  intent_add_quote: 'Add a quote to this case',
  intent_set_envelope: 'Set the budget',
  intent_add_trip_component: 'Add a booking',
  intent_lookup_prices: 'Look up prices',
  intent_lookup_repair_shops: 'Find repair shops',
  intent_show_compare: 'Compare offers',
  intent_show_plan_impact: 'Show the plan impact',
  intent_show_opinions: 'Show the three opinions',
  intent_decide: 'Decide',
  intent_record_outcome: 'Record the outcome',
  intent_watch: 'Watch the price',
  intent_show_receipt: 'Show the receipt',
  intent_show_today: 'Show what is open',
  intent_show_approvals: 'Show approvals',
  intent_draft_message: 'Draft a message',
  intent_question_about_document: 'Answer from a document',
  intent_help: 'What can I do here?',
  intent_open_library: 'Something else',
} as const satisfies Record<string, string>;

export type CopyTableKey = keyof typeof COPY;

export function isCopyKey(key: string): key is CopyTableKey {
  return Object.prototype.hasOwnProperty.call(COPY, key);
}

/** The {slot} names a copy line expects, in order. */
export function copySlots(key: CopyTableKey): string[] {
  return [...COPY[key].matchAll(/\{([a-z_]+)\}/g)].map((m) => m[1] as string);
}

/** Render a line with its slots filled (the UI fills them from records it loaded by id). */
export function renderCopy(key: CopyTableKey, values: Readonly<Record<string, string>> = {}): string {
  return COPY[key].replace(/\{([a-z_]+)\}/g, (whole, name: string) => values[name] ?? whole);
}
