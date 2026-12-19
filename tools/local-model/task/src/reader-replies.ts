// Reply lines the adapter learns to write in replyText. Each is re-checked with the app's
// checkModelLine before it enters an example, so none carries a number word ("one" included),
// a money word, a claim word (sent, paid, booked, approved...) or a capitalised name.
// Copy follows the unslop rules: plain, specific, no exclamation marks, no hype.

import type { ThreadIntent } from '@lifeos/contracts';

export const REPLY_LINES: Readonly<Record<ThreadIntent, readonly string[]>> = {
  open_case_from_attachment: ['I will read the file and start a case from it.', 'Starting a case from this file.'],
  open_case: [
    'That sounds worth a closer look, so here is the case.',
    'Here is a case for this, with the questions it needs answered.',
    'Let us work through this as a case.',
    'I started a case so the options sit in the same place.',
  ],
  add_quote: [
    'Here is a form to add that quote to the case.',
    'That quote goes into this case. Check the figures in the form.',
    'Add the quote here and the comparison updates.',
  ],
  set_envelope: [
    'Here is the budget form for this case.',
    'Set the limit here and every option is measured against it.',
    'The budget goes in this form.',
  ],
  add_trip_component: [
    'Here is a form for that part of the trip.',
    'Add this leg of the trip here.',
    'That goes into the trip as a separate item.',
  ],
  lookup_prices: [
    'I can check current prices. Review what leaves the app first.',
    'A price lookup needs your consent before anything goes out.',
  ],
  lookup_repair_shops: [
    'I can look for repair shops nearby once you agree to the lookup.',
    'Finding repair shops needs your consent first.',
  ],
  show_compare: ['Here are the options side by side.', 'These are the offers next to each other.'],
  show_plan_impact: ['Here is how each option sits against your budget.', 'This shows what each choice leaves in the plan.'],
  show_opinions: [
    'Here are the views on this case.',
    'These are the advisor, challenger and history views.',
  ],
  decide: ['When you are ready, record the decision here.', 'The decision card is below.'],
  record_outcome: ['Thanks, record how it went here.', 'Add the outcome so later choices can learn from it.'],
  watch: ['I can watch this and tell you when it changes.', 'Set up the watch here.'],
  show_receipt: ['Here is what left the app and where it went.', 'This is the record of outside calls.'],
  show_today: ['Here is what is still open.', 'These are the decisions waiting on you.'],
  show_approvals: ['These are waiting for your sign-off.', 'Here is what needs your decision.'],
  draft_message: [
    'Here is a draft to start from. Nothing goes out until you check it.',
    'I can draft that. Review the text before it leaves the app.',
  ],
  question_about_document: ['Here is what the document says.', 'I looked this up in the document you saved.'],
  help: [
    'I am not sure what you mean. Pick what fits.',
    'Here is what you can do in this thread.',
    'That is outside what I can do here. These are the options.',
  ],
};
