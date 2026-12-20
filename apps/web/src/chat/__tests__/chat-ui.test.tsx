// @vitest-environment jsdom
import '../../components/ui/__tests__/dom-setup.js';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import axe from 'axe-core';
import { useState, type ReactNode } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Message } from '@lifeos/contracts';
import { TooltipProvider } from '../../components/ui/tooltip.js';
import { PrivateDisplayContext } from '../../private-display.js';
import { Composer } from '../composer/composer.js';
import { CardView } from '../cards/card-view.js';
import { CanvasPanel } from '../canvas/canvas-panel.js';
import { Sidebar } from '../sidebar/sidebar.js';
import { ThreadProvider } from '../thread-context.js';
import { AppMessage, OwnerMessage, PendingMessage } from '../thread/messages.js';
import type { CardPart } from '../types.js';
import { ReplyTextContext } from '../reply-text.js';
import { useThreads } from '../data/use-threads.js';
import { NewChat } from '../thread/new-chat.js';
import { CASE_ID, casePayload, envelope, failure, id, message, OFFER_ID, ownerMessage, partId, routeTransport, thread, THREAD_ID, workspace, type Call } from './fixtures.js';
import { INVOICE_READER_NOT_SET_UP } from '../copy.js';

afterEach(cleanup);
beforeEach(() => localStorage.clear());

async function noAxeViolations(container: HTMLElement): Promise<void> {
  const results = await axe.run(container);
  expect(results.violations, JSON.stringify(results.violations.map((v) => v.id))).toEqual([]);
}

function WithThread({ children, calls = [], routes = {}, privateDisplay = false, openBoard = () => {} }: { children: ReactNode; calls?: Call[]; routes?: Record<string, unknown>; privateDisplay?: boolean; openBoard?: (tab?: string) => void }) {
  const transport = routeTransport({ [`/v1/cases/${CASE_ID}`]: envelope(casePayload()), ...routes }, calls);
  return (
    <PrivateDisplayContext.Provider value={privateDisplay}>
      <TooltipProvider>
        <ThreadProvider transport={transport} threadId={THREAD_ID} caseId={CASE_ID} workspaces={[workspace()]} openBoard={openBoard} openReceipt={() => openBoard('receipt')}>
          <main>{children}</main>
        </ThreadProvider>
      </TooltipProvider>
    </PrivateDisplayContext.Provider>
  );
}

describe('composer', () => {
  function setup(props: Partial<Parameters<typeof Composer>[0]> = {}) {
    const onSend = vi.fn(async () => true);
    const onStop = vi.fn();
    const utils = render(
      <main>
        <Composer transport={routeTransport({})} workspace={workspace()} onSend={onSend} onStop={onStop} {...props} />
      </main>,
    );
    return { ...utils, onSend, onStop, field: screen.getByRole('textbox', { name: 'Message' }) };
  }

  it('Enter sends, Shift+Enter adds a line, and the field clears after sending', async () => {
    const user = userEvent.setup();
    const { onSend, field } = setup();
    await user.type(field, 'Repair quote valid to Friday');
    await user.keyboard('{Shift>}{Enter}{/Shift}');
    expect(onSend).not.toHaveBeenCalled();
    expect((field as HTMLTextAreaElement).value).toBe('Repair quote valid to Friday\n');
    await user.keyboard('{Enter}');
    await waitFor(() => expect(onSend).toHaveBeenCalledWith({ text: 'Repair quote valid to Friday', attachments: [] }));
    await waitFor(() => expect((field as HTMLTextAreaElement).value).toBe(''));
  });

  it('does not send while an IME is composing', () => {
    const { onSend, field } = setup();
    fireEvent.change(field, { target: { value: 'にほん' } });
    fireEvent.keyDown(field, { key: 'Enter', isComposing: true, keyCode: 229 });
    expect(onSend).not.toHaveBeenCalled();
  });

  it('an empty message is not sent', async () => {
    const user = userEvent.setup();
    const { onSend } = setup();
    await user.click(screen.getByRole('button', { name: 'Send' }));
    expect(onSend).not.toHaveBeenCalled();
  });

  it('shows Stop while a reply runs and Escape stops it', async () => {
    const user = userEvent.setup();
    const { onStop, field } = setup({ running: true });
    expect(screen.queryByRole('button', { name: 'Send' })).toBeNull();
    await user.click(field);
    await user.keyboard('{Escape}');
    expect(onStop).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole('button', { name: 'Stop the reply' }));
    expect(onStop).toHaveBeenCalledTimes(2);
  });

  it('a disabled composer says why, and says what leaves the device', async () => {
    const { field, container } = setup({ disabledReason: 'Locked' });
    expect((field as HTMLTextAreaElement).disabled).toBe(true);
    expect(screen.getByText('Locked')).toBeTruthy();
    expect(screen.getByText('Home assets · Text stays on this device')).toBeTruthy();
    expect(field.getAttribute('aria-describedby')).toContain(screen.getByText('Locked').id);
    await noAxeViolations(container);
  });

  it('voice says it is not set up when no speech worker is configured', async () => {
    const user = userEvent.setup();
    setup();
    await user.click(screen.getByRole('button', { name: 'Ask by voice' }));
    expect(screen.getByText('Voice is not set up on this device.')).toBeTruthy();
  });

  it('a text_with_preview workspace shows the masked text before Send and marks the send', async () => {
    const user = userEvent.setup();
    const { onSend, field } = setup({ workspace: workspace({ modelRoute: 'text_with_preview' }) });
    await user.type(field, 'Quote is 12000 till Friday');
    const preview = screen.getByTestId('composer-preview');
    expect(preview.textContent).toContain('[slot_');
    expect(preview.textContent).not.toContain('12000');
    await user.keyboard('{Enter}');
    await waitFor(() => expect(onSend).toHaveBeenCalledWith({ text: 'Quote is 12000 till Friday', attachments: [], previewShown: true }));
  });

  it('a pasted PDF is imported first and only its source id is sent', async () => {
    const calls: Call[] = [];
    const src = id('src', '8');
    const transport = routeTransport({ 'POST /v1/imports': envelope({ sourceId: src }) }, calls);
    const onSend = vi.fn(async () => true);
    render(<Composer transport={transport} workspace={workspace()} onSend={onSend} />);
    const field = screen.getByRole('textbox', { name: 'Message' });
    const file = new File(['%PDF-1.4'], 'invoice.pdf', { type: 'application/pdf' });
    fireEvent.paste(field, { clipboardData: { items: [{ kind: 'file', type: 'application/pdf', getAsFile: () => file }], files: [file] } });
    expect(await screen.findByText('Ready')).toBeTruthy();
    const imp = calls.find((c) => c.path === '/v1/imports');
    expect(imp?.requestId).toBeTruthy();
    expect((imp?.body as { mime: string }).mime).toBe('application/pdf');
    fireEvent.keyDown(field, { key: 'Enter' });
    await waitFor(() => expect(onSend).toHaveBeenCalledWith({ text: '', attachments: [{ sourceId: src, mime: 'application/pdf' }] }));
  });

  it('a photo when the invoice reader is not set up says how to set it up (QA 0.1.0)', async () => {
    const transport = routeTransport({ 'POST /v1/imports': failure('NOT_SET_UP', 'invoice reading is not set up on this device; type the fields instead') });
    render(<Composer transport={transport} workspace={workspace()} onSend={async () => true} />);
    const file = new File(['x'], 'photo.png', { type: 'image/png' });
    fireEvent.paste(screen.getByRole('textbox', { name: 'Message' }), { clipboardData: { items: [{ kind: 'file', type: 'image/png', getAsFile: () => file }], files: [file] } });
    expect(await screen.findByText(INVOICE_READER_NOT_SET_UP)).toBeTruthy();
    expect(INVOICE_READER_NOT_SET_UP).toMatch(/Python 3\.12/);
    expect(INVOICE_READER_NOT_SET_UP).toMatch(/restart Life OS/);
  });

  it('an import that returns no source id says so and offers Try again', async () => {
    const transport = routeTransport({ 'POST /v1/imports': envelope({ documentId: 'doc_1' }) });
    render(<Composer transport={transport} workspace={workspace()} onSend={async () => true} />);
    const file = new File(['x'], 'photo.png', { type: 'image/png' });
    fireEvent.paste(screen.getByRole('textbox', { name: 'Message' }), { clipboardData: { items: [{ kind: 'file', type: 'image/png', getAsFile: () => file }], files: [file] } });
    expect(await screen.findByRole('button', { name: 'Try again' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Send' }).getAttribute('aria-disabled')).toBe('true');
  });
});

describe('messages', () => {
  it('an owner message shows its text; a failed send says Not delivered with Try again', async () => {
    const onResend = vi.fn();
    const { container } = render(
      <TooltipProvider>
        <main>
          <OwnerMessage message={ownerMessage('Is the repair worth it?')} />
          <PendingMessage pending={{ localId: 'l', requestId: 'req-9', text: 'Second try', attachments: [], state: 'not_delivered', createdAt: '2026-12-19T10:00:00Z' }} onResend={onResend} />
        </main>
      </TooltipProvider>,
    );
    expect(screen.getByText('Is the repair worth it?')).toBeTruthy();
    expect(screen.getByText('Not delivered')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onResend).toHaveBeenCalledWith('req-9');
    await noAxeViolations(container);
  });

  function reply(parts: Message['parts'], over: Partial<Message> = {}) {
    return message({ id: id('msg', 'C'), seq: 2, parts, ...over });
  }

  it('renders code lines from the copy table with slots from records, and step rows', async () => {
    const callId = id('call', '9');
    const opened: (string | undefined)[] = [];
    const { container } = render(
      <WithThread openBoard={(t) => opened.push(t)}>
        <AppMessage
          latest
          allowModelText
          onChoose={async () => null}
          onRetry={async () => null}
          message={reply([
            { id: partId(), kind: 'line', origin: 'code', key: 'case_opened', refs: { case: CASE_ID } },
            { id: partId(), kind: 'step', label: 'looking_up_prices', state: 'done', callId, ms: 1200 },
            { id: partId(), kind: 'step', label: 'looking_up_prices', state: 'running' },
          ])}
        />
      </WithThread>,
    );
    expect(await screen.findByText('Repair or replace the dishwasher')).toBeTruthy();
    expect(screen.getByText('1.2 s')).toBeTruthy();
    expect(screen.getByText('Checking…')).toBeTruthy();
    fireEvent.click(screen.getAllByRole('button', { name: /Open its receipt row/ })[0] as HTMLElement);
    expect(opened).toContain('receipt');
    await noAxeViolations(container);
  });

  it('a stopped reply keeps what finished and shows unstarted steps as Not started', () => {
    render(
      <WithThread>
        <AppMessage latest allowModelText onChoose={async () => null} onRetry={async () => null} message={reply([{ id: partId(), kind: 'step', label: 'looking_up_prices', state: 'waiting' }], { status: 'stopped' })} />
      </WithThread>,
    );
    expect(screen.getByText('Not started')).toBeTruthy();
    expect(screen.getByText('Stopped')).toBeTruthy();
  });

  it('a model line is replaced by its code line where model text may not show', () => {
    render(
      <WithThread>
        <AppMessage latest allowModelText={false} onChoose={async () => null} onRetry={async () => null} message={reply([{ id: partId(), kind: 'line', origin: 'model', text: 'The repair looks reasonable', fallbackKey: 'help' }])} />
      </WithThread>,
    );
    expect(screen.queryByText('The repair looks reasonable')).toBeNull();
  });

  it('choices run exactly the chosen option; an error part retries only that part', async () => {
    const onChoose = vi.fn(async () => null);
    const onRetry = vi.fn(async () => null);
    const failedPart = partId();
    render(
      <WithThread>
        <AppMessage
          latest
          allowModelText
          onChoose={onChoose}
          onRetry={onRetry}
          message={reply([
            { id: partId(), kind: 'choices', options: [{ intent: 'open_case', refs: {}, label: 'open_case' }, { intent: 'help', refs: {}, label: 'help' }] },
            { id: partId(), kind: 'error', code: 'SOURCE_UNAVAILABLE', partRef: failedPart, retryable: true },
          ] as Message['parts'])}
        />
      </WithThread>,
    );
    const group = screen.getByRole('group', { name: 'Choices' });
    fireEvent.click(within(group).getAllByRole('button')[1] as HTMLElement);
    await waitFor(() => expect(onChoose).toHaveBeenCalledWith(id('msg', 'C'), 1));
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(onRetry).toHaveBeenCalledWith(id('msg', 'C'), failedPart));
  });

  it('a running reply with no parts says Working…', () => {
    render(
      <WithThread>
        <AppMessage latest allowModelText onChoose={async () => null} onRetry={async () => null} message={reply([], { status: 'running' })} />
      </WithThread>,
    );
    expect(screen.getByText('Working…')).toBeTruthy();
  });
});

describe('cards', () => {
  // The card registry loads on first use; load it once here so the first test does not time out on the import.
  beforeAll(async () => {
    await import('../cards/card-body.js');
  });

  const card = (over: Partial<CardPart>): CardPart => ({ id: partId(), kind: 'card', template: 'summary', cardType: 'case_opened', ref: { kind: 'case', id: CASE_ID }, ...over }) as CardPart;

  it('a summary card loads its record by id and labels its figure', async () => {
    const { container } = render(
      <WithThread>
        <CardView part={card({})} />
      </WithThread>,
    );
    expect(await screen.findByText('Repair or replace the dishwasher')).toBeTruthy();
    expect(screen.getByText('Budget')).toBeTruthy();
    expect(screen.getByText(/owner-entered/i)).toBeTruthy();
    await noAxeViolations(container);
  });

  it('private display masks amounts and names on cards', async () => {
    render(
      <WithThread privateDisplay>
        <CardView part={card({ template: 'item', cardType: 'offer', ref: { kind: 'offer', id: OFFER_ID } })} />
      </WithThread>,
    );
    await screen.findByText('Open listing');
    expect(document.body.textContent).not.toContain('Appliance Mart');
    expect(document.body.textContent).not.toContain('42,000');
  });

  it('a card whose record moved on says "Updated since this message"', async () => {
    render(
      <WithThread>
        <CardView part={card({ revisionAtPost: 1 })} />
      </WithThread>,
    );
    expect(await screen.findByText('Updated since this message')).toBeTruthy();
  });

  it('a card that cannot load says so and offers Try again', async () => {
    render(
      <WithThread routes={{ [`/v1/cases/${CASE_ID}`]: { success: false, data: null, error: { code: 'INTERNAL', message: 'store unavailable' }, meta: {} } }}>
        <CardView part={card({})} />
      </WithThread>,
    );
    expect(await screen.findByText('Could not load this card.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
  });

  it('the sealed Decide card saves only through its own button', async () => {
    const calls: Call[] = [];
    const user = userEvent.setup();
    const payload = casePayload({ quote: { id: id('quote', '1'), caseId: CASE_ID, amount: { amountMinor: 1000000, currency: 'INR' }, includes: [], validUntil: '2027-01-30', revision: 1 } as never });
    const { container } = render(
      <WithThread calls={calls} routes={{ [`/v1/cases/${CASE_ID}`]: envelope(payload) }}>
        <CardView part={card({ template: 'sealed', cardType: 'decide' })} />
      </WithThread>,
    );
    const form = await screen.findByRole('form', { name: 'Decide' });
    expect(form.closest('[data-sealed]')).not.toBeNull();
    await user.click(within(form).getByRole('button', { name: 'Save decision' }));
    expect(await within(form).findByRole('alert')).toBeTruthy();
    expect(calls.some((c) => c.method === 'POST')).toBe(false);
    await noAxeViolations(container);
  });

  it('a quote form starts from the figures in the owner message and saves only when the owner presses Save', async () => {
    const calls: Call[] = [];
    const user = userEvent.setup();
    render(
      <WithThread calls={calls} routes={{ [`PUT /v1/cases/${CASE_ID}/quote`]: envelope({}) }}>
        <ReplyTextContext.Provider value="the repair quote is 18,500 rupees, valid until 15 January 2027">
          <CardView part={card({ template: 'form', cardType: 'quote_form' })} />
        </ReplyTextContext.Provider>
      </WithThread>,
    );
    const form = await screen.findByRole('form', { name: 'Repair quote' });
    expect((within(form).getByLabelText(/Quote/) as HTMLInputElement).value).toBe('18500');
    expect((within(form).getByLabelText('Valid until') as HTMLInputElement).value).toBe('2027-01-15');
    expect(within(form).getByText(/Filled in from your message \(owner-entered\)/)).toBeTruthy();
    expect(calls.some((c) => c.method === 'PUT')).toBe(false);
    await user.click(within(form).getByRole('button', { name: 'Save quote' }));
    await waitFor(() => expect(JSON.parse(String(calls.find((c) => c.method === 'PUT')?.body))).toMatchObject({ amount: { amountMinor: 1850000, currency: 'INR' }, validUntil: '2027-01-15' }));
  });

  it('a draft card shows the draft studio, and its preview names the configured endpoint before anything is sent', async () => {
    const calls: Call[] = [];
    const user = userEvent.setup();
    render(
      <WithThread calls={calls} routes={{ '/v1/drafts/endpoints': envelope({ hosted: { baseUrl: 'https://api.example.test', model: 'draft-model' } }) }}>
        <CardView part={card({ template: 'form', cardType: 'draft_form' })} />
      </WithThread>,
    );
    const studio = await screen.findByRole('region', { name: 'Drafts' });
    await user.click(within(studio).getByRole('button', { name: 'Preview request' }));
    expect(await within(studio).findByText(/api\.example\.test/)).toBeTruthy();
    expect(calls.some((c) => c.method === 'POST' && c.path === '/v1/drafts')).toBe(false);
  });

  it('the conversation list runs due check-ins at start and reloads the list when one was posted', async () => {
    const calls: Call[] = [];
    const transport = routeTransport({ 'POST /v1/check-ins/run': envelope({ posted: 1 }) }, calls);
    function Probe() {
      useThreads(transport);
      return null;
    }
    render(<Probe />);
    await waitFor(() => expect(calls.filter((c) => c.method === 'POST' && c.path === '/v1/check-ins/run')).toHaveLength(1));
    // The posted check-in reloads the list (the start load and the reload).
    await waitFor(() => expect(calls.filter((c) => c.method === 'GET' && c.path.startsWith('/v1/threads/unread')).length).toBeGreaterThanOrEqual(2));
  });

  it('first run asks for market and currency before the first message, and saves them to the vault', async () => {
    const calls: Call[] = [];
    const routes: Record<string, unknown> = { '/v1/settings': envelope({}), '/v1/connections': envelope({}), '/v1/cases': envelope({ cases: [] }) };
    const user = userEvent.setup();
    render(
      <PrivateDisplayContext.Provider value={false}>
        <TooltipProvider>
          <NewChat transport={routeTransport(routes, calls)} workspaces={[workspace()]} workspacesLoaded create={async () => ({ ok: false, message: 'not used' })} disabledReason={null} />
        </TooltipProvider>
      </PrivateDisplayContext.Provider>,
    );
    const form = await screen.findByRole('form', { name: 'Market and currency' });
    expect(screen.getAllByText('Set your market and currency to start.').length).toBeGreaterThan(0);
    const market = within(form).getByLabelText(/Market/) as HTMLInputElement;
    await user.clear(market);
    await user.type(market, 'in');
    await user.type(within(form).getByLabelText(/Currency/), 'inr');
    routes['/v1/settings'] = envelope({ APP_MARKET: 'IN', APP_CURRENCY: 'INR' });
    await user.click(within(form).getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(screen.queryByRole('form', { name: 'Market and currency' })).toBeNull());
    expect(calls.find((c) => c.method === 'PATCH' && c.path === '/v1/settings')?.body).toEqual({ APP_MARKET: 'IN', APP_CURRENCY: 'INR' });
  });

  it('a thread that needs a currency shows the market and currency form as a card', async () => {
    render(
      <WithThread>
        <CardView part={card({ template: 'form', cardType: 'preferences_form', ref: { kind: 'workspace', id: id('ws', '2') } })} />
      </WithThread>,
    );
    expect(await screen.findByRole('form', { name: 'Market and currency' })).toBeTruthy();
  });

  it('a message with a repair figure and a new-one figure fills the quote card and the offer card with each', async () => {
    const text = 'Washing machine stopped spinning. Repair quote 4500, new one 32000. Repair or replace?';
    render(
      <WithThread>
        <ReplyTextContext.Provider value={text}>
          <CardView part={card({ template: 'form', cardType: 'quote_form' })} />
          <CardView part={card({ template: 'form', cardType: 'offer_form' })} />
        </ReplyTextContext.Provider>
      </WithThread>,
    );
    const quote = await screen.findByRole('form', { name: 'Repair quote' });
    expect((within(quote).getByLabelText(/^Quote/) as HTMLInputElement).value).toBe('4500');
    const offer = await screen.findByRole('form', { name: 'Enter an offer' });
    expect((within(offer).getByLabelText(/^Price/) as HTMLInputElement).value).toBe('32000');
    // The item comes from the same message, the way the amounts do.
    expect((within(offer).getByLabelText(/^Item/) as HTMLInputElement).value).toBe('Washing machine');
    expect(within(offer).getByText(/owner-entered/)).toBeTruthy();
    // A shop's spoken quote has no link: the field is optional.
    expect((within(offer).getByLabelText(/^Link/) as HTMLInputElement).required).toBe(false);
  });

  it('a document answer shows the field the question asks about, observed, with where it was read, and needs no case', async () => {
    const docId = id('doc', '5');
    const region = { page: 1, x: 10, y: 20, w: 100, h: 12 };
    const stored = { id: docId, caseId: null, mime: 'image/png', createdAt: '2026-12-19T10:00:00.000Z', revision: 1, reading: { fields: { purchaseDate: { text: '2024-03-02', region, confidence: 0.95, perChar: [0.9] }, brand: { text: 'Bosch', region, confidence: 0.9, perChar: [0.9] } } } };
    render(
      <PrivateDisplayContext.Provider value={false}>
        <TooltipProvider>
          <ThreadProvider transport={routeTransport({ [`/v1/documents/${docId}`]: envelope(stored) })} threadId={THREAD_ID} caseId={null} workspaces={[workspace()]} openBoard={() => {}} openReceipt={() => {}}>
            <ReplyTextContext.Provider value="When did I buy this?">
              <CardView part={card({ template: 'summary', cardType: 'document_answer', ref: { kind: 'document_reading', id: docId } })} />
            </ReplyTextContext.Provider>
          </ThreadProvider>
        </TooltipProvider>
      </PrivateDisplayContext.Provider>,
    );
    expect(await screen.findByText('Purchase date')).toBeTruthy();
    expect(screen.getByText('2024-03-02')).toBeTruthy();
    expect(screen.getByText('page 1')).toBeTruthy();
    expect(screen.getByText(/Invoice read on 2026-12-19/)).toBeTruthy();
    expect(screen.getAllByText(/Observed/i).length).toBeGreaterThan(0);
  });

  it('a draft card in a conversation without a case says where the hand-off is kept', async () => {
    render(
      <PrivateDisplayContext.Provider value={false}>
        <TooltipProvider>
          <ThreadProvider transport={routeTransport({})} threadId={THREAD_ID} caseId={null} workspaces={[workspace()]} openBoard={() => {}} openReceipt={() => {}}>
            <CardView part={card({ template: 'form', cardType: 'draft_form', ref: { kind: 'workspace', id: id('ws', '2') } })} />
          </ThreadProvider>
        </TooltipProvider>
      </PrivateDisplayContext.Provider>,
    );
    expect(await screen.findByText(/kept with a case/)).toBeTruthy();
  });

  it('a figure in another currency than the case is not filled in, and the form says why', async () => {
    render(
      <WithThread>
        <ReplyTextContext.Provider value="budget 400 EUR">
          <CardView part={card({ template: 'form', cardType: 'envelope_form' })} />
        </ReplyTextContext.Provider>
      </WithThread>,
    );
    const form = await screen.findByRole('form', { name: 'Budget' });
    expect((within(form).getByLabelText(/Money available/) as HTMLInputElement).value).toBe('');
    expect(within(form).getByText(/this case is in INR/)).toBeTruthy();
  });

  it('the plan-impact board computes in the page and opens the board on its tab', async () => {
    const opened: (string | undefined)[] = [];
    render(
      <WithThread openBoard={(t) => opened.push(t)}>
        <CardView part={card({ template: 'board', cardType: 'plan_impact' })} />
      </WithThread>,
    );
    fireEvent.click(await screen.findByRole('button', { name: /Open board/ }));
    expect(opened).toEqual(['plan']);
  });

  it('the consent card sends nothing until Look up prices is pressed', async () => {
    const calls: Call[] = [];
    render(
      <WithThread calls={calls}>
        <CardView part={card({ template: 'status', cardType: 'consent_lookup' })} />
      </WithThread>,
    );
    expect(await screen.findByText(/Sends: model number, market/)).toBeTruthy();
    expect(calls.filter((c) => c.method === 'POST')).toEqual([]);
    fireEvent.click(screen.getByRole('button', { name: 'Look up prices' }));
    await waitFor(() => expect(calls.some((c) => c.path === `/v1/cases/${CASE_ID}/lookups/price`)).toBe(true));
  });
});

describe('sidebar', () => {
  function setup() {
    const onUpdate = vi.fn(async () => null);
    const onNew = vi.fn();
    const threads = [
      thread({ id: id('thr', 'A'), title: 'Dishwasher repair', unreadAppMessages: 1, caseId: CASE_ID }),
      thread({ id: id('thr', 'B'), title: 'Car insurance renewal', pinned: true }),
    ];
    const utils = render(
      <PrivateDisplayContext.Provider value={false}>
        <Sidebar threads={threads} workspaces={[workspace()]} unread={{}} caseStates={new Map([[CASE_ID, 'waiting']])} current={id('thr', 'A')} loadError={null} onNewConversation={onNew} onUpdate={onUpdate} />
      </PrivateDisplayContext.Provider>,
    );
    return { ...utils, onUpdate, onNew };
  }

  it('lists pinned and grouped conversations, marks the current one and unread ones', async () => {
    const { container } = setup();
    const current = screen.getByRole('link', { current: 'page' });
    expect(current.textContent).toContain('Dishwasher repair');
    expect(current.textContent).toContain('unread');
    expect(screen.getByText('Pinned')).toBeTruthy();
    expect(screen.getByText('Home assets')).toBeTruthy();
    await noAxeViolations(container);
  });

  it('search filters titles; New conversation starts one', async () => {
    const user = userEvent.setup();
    const { onNew } = setup();
    await user.type(screen.getByRole('searchbox', { name: 'Search conversations' }), 'insurance');
    expect(screen.getByText('Results')).toBeTruthy();
    expect(screen.queryByText('Dishwasher repair')).toBeNull();
    await user.click(screen.getByRole('button', { name: 'New conversation' }));
    expect(onNew).toHaveBeenCalled();
  });

  it('rename edits in place from the row menu with the keyboard', async () => {
    const user = userEvent.setup();
    const { onUpdate } = setup();
    const options = screen.getAllByRole('button', { name: 'Conversation options' });
    options[0]?.focus();
    await user.keyboard('{Enter}');
    await user.click(await screen.findByRole('menuitem', { name: 'Rename' }));
    const field = await screen.findByRole('textbox', { name: 'Conversation title' });
    await user.clear(field);
    await user.type(field, 'Kitchen repair{Enter}');
    await waitFor(() => expect(onUpdate).toHaveBeenCalledWith(expect.objectContaining({ title: 'Car insurance renewal' }), { title: 'Kitchen repair' }));
  });

  it('the Library opens the existing pages', async () => {
    const user = userEvent.setup();
    setup();
    await user.click(screen.getByRole('button', { name: 'Library' }));
    const lib = screen.getByRole('navigation', { name: 'Library' });
    expect(within(lib).getByRole('link', { name: 'Cases' }).getAttribute('href')).toBe('#/cases');
  });
});

describe('canvas', () => {
  function Harness({ mode }: { mode: 'column' | 'overlay' }) {
    const [tab, setTab] = useState<'compare' | 'plan' | 'receipt'>('compare');
    const [open, setOpen] = useState(true);
    return (
      <WithThread>
        <CanvasPanel mode={mode} open={open} tab={tab} keepOpen={false} onTab={(t) => setTab(t as typeof tab)} onClose={() => setOpen(false)} onToggleKeepOpen={() => {}} />
      </WithThread>
    );
  }

  it('the column has a keyboard-resizable edge between 480 and 720', async () => {
    render(<Harness mode="column" />);
    const handle = await screen.findByRole('separator', { name: 'Resize the board' });
    expect(handle.getAttribute('aria-valuenow')).toBe('560');
    fireEvent.keyDown(handle, { key: 'ArrowLeft' });
    expect(handle.getAttribute('aria-valuenow')).toBe('576');
    fireEvent.keyDown(handle, { key: 'Home' });
    expect(handle.getAttribute('aria-valuenow')).toBe('720');
    fireEvent.keyDown(handle, { key: 'End' });
    expect(handle.getAttribute('aria-valuenow')).toBe('480');
    expect(localStorage.getItem('lifeos.chat.canvasWidth')).toBe('480');
  });

  it('shows the case board with the existing tabs; Escape closes the overlay', async () => {
    const { container } = render(<Harness mode="overlay" />);
    expect(await screen.findByRole('heading', { name: 'Repair or replace the dishwasher' })).toBeTruthy();
    const tabs = screen.getByRole('tablist', { name: 'Board sections' });
    expect(within(tabs).getAllByRole('tab').map((t) => t.textContent)).toEqual(['Capture', 'Compare', 'Plan impact', 'Opinions', 'Decide', 'Receipt', 'Outcome']);
    await noAxeViolations(container);
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    });
    expect(screen.queryByRole('tablist')).toBeNull();
  });

  it('the overlay sits inside the conversation area, below the lock banner, never over it (acceptance 0.1.0)', async () => {
    render(<Harness mode="overlay" />);
    const panel = (await screen.findByRole('heading', { name: 'Repair or replace the dishwasher' })).closest('section') as HTMLElement;
    // Fixed to the viewport, the panel covered the banner's "I completed device sign-in" button.
    expect(panel.className).not.toMatch(/\bfixed\b/);
    expect(panel.className).toMatch(/\babsolute\b/);
  });
});

