// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { DraftStudio } from '../draft-studio.js';
import { quoteRequestSource } from '../quote-request.js';
import type { Transport } from '../../../transport.js';

// QA 0.1.0: "Create a draft quote request" opened the studio as a Reply with the whole case
// sentence as source, so the model wrote a reply and told the shop the owner's budget. A quote
// request asks a shop for a price for the problem and the parts to quote, and shares no figure
// the owner typed (budget, other quotes, the new price).

afterEach(cleanup);

const OBJECTIVE = 'Our washing machine stopped draining. The repair shop quoted ₹6,500 to replace the drain pump. A new front-loader costs ₹32,000. My budget this month is ₹40,000.';

describe('quote request source', () => {
  it('keeps the problem and the parts to quote, and no amount the owner typed', () => {
    const source = quoteRequestSource(OBJECTIVE, ['drain pump']);
    expect(source).toContain('Our washing machine stopped draining');
    expect(source).toContain('drain pump');
    expect(source).toMatch(/quote/i);
    for (const figure of ['6,500', '32,000', '40,000', '₹', 'budget']) expect(source).not.toContain(figure);
  });

  it('names the parts from the case text when the quote lists none, still without any amount', () => {
    const source = quoteRequestSource(OBJECTIVE, []);
    expect(source).toContain('Parts to quote: drain pump.');
    for (const figure of ['6,500', '32,000', '40,000', '₹']) expect(source).not.toContain(figure);
  });

  it('prefers the parts on the stored quote over the case text', () => {
    expect(quoteRequestSource(OBJECTIVE, ['door seal'])).toContain('Parts to quote: door seal.');
  });

  it('asks for the price breakdown and how long it is valid', () => {
    expect(quoteRequestSource('The fridge stopped cooling.', [])).toMatch(/parts[\s\S]*labour[\s\S]*valid/i);
  });
});

describe('the studio opened for a quote request', () => {
  it('starts on the purpose Quote request', () => {
    render(
      <DraftStudio
        transport={{} as Transport}
        caseId={`case_${'1'.repeat(26)}`}
        endpoints={{ local: { baseUrl: 'http://127.0.0.1:11434', model: 'lifeos-draft' } }}
        approverId="owner"
        initialPurpose="quote_request"
        initialSourceText={quoteRequestSource(OBJECTIVE, [])}
      />,
    );
    expect((screen.getByLabelText('Purpose') as HTMLSelectElement).value).toBe('quote_request');
    expect(screen.getByRole('option', { name: 'Quote request' })).toBeTruthy();
  });
});
