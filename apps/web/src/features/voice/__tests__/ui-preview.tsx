import { createRoot } from 'react-dom/client';
import { prepare } from '@lifeos/core';
import type { Action } from '@lifeos/contracts';
import { ApprovalInbox, type ExactActionDetails } from '../../approvals/approval-inbox.js';
import { AgentProgress, type AgentProgressStep } from '../../progress/agent-progress.js';
import type { Transport } from '../../../transport.js';
import { VoiceQuestion, type OneShotRecognizer } from '../voice-question.js';
import '../../../theme.css';

const NOW = '2026-12-19T12:00:00Z';

function envelope(data: unknown) {
  return { success: true, data, error: null, meta: {} };
}

const details: ExactActionDetails = {
  recipient: 'provider support',
  item: 'Washing machine pump WX-1000-AB',
  quantity: 1,
  amount: { amountMinor: 42000, currency: 'INR' },
  exactMessage: 'Please confirm repair order RO-71 for one washing machine pump.',
  permissions: ['send one message to the recipient'],
  validUntil: '2026-12-19T13:00:00.000Z',
};

const changedDetails: ExactActionDetails = {
  ...details,
  amount: { amountMinor: 43000, currency: 'INR' },
  exactMessage: 'Please confirm repair order RO-71 for one washing machine pump and a new inlet valve.',
};

function approvalTransport(actions: readonly Action[]): Transport {
  return {
    async get(path: string) {
      if (path === '/v1/actions') return { ok: true as const, value: envelope({ actions, inbox: actions }) };
      return { ok: false as const, error: 'not found' };
    },
    async post() {
      return { ok: false as const, error: 'not used' };
    },
    async patch() {
      return { ok: false as const, error: 'not used' };
    },
    async put() {
      return { ok: false as const, error: 'not used' };
    },
  };
}

const voiceTransport: Transport = {
  async get() {
    return { ok: false as const, error: 'not used' };
  },
  async post(path: string) {
    if (path !== '/v1/voice/questions') return { ok: false as const, error: 'not found' };
    return {
      ok: true as const,
      value: envelope({
        question: 'Did the invoice total 1500 on 2026-11-02?',
        answer: 'The invoice total is 1500.00 INR.',
        source: {
          label: 'Invoice total',
          excerpt: 'Grand total paid: 1500',
          region: { page: 1, x: 20, y: 120, w: 240, h: 28 },
          pageImage: {
            mime: 'image/png',
            contentBase64:
              'iVBORw0KGgoAAAANSUhEUgAAAUAAAAC0CAIAAABqhmJGAAAB3UlEQVR42u3cwQkEIRBEUYMwsIndhBwYL3X1IjbzXgjLfqhlsdsEymo+AhAwIGBAwCBgQMCAgAEBg4ABAQMCBgEDAgYEDAgYBAwIGBAwIGAQMCBgQMAgYEDAgIABAYOAAQEDAgYEDAIGBAwIGAQMCBioE/AAPgIGAZvQYEIDAgYEDAgYBAwIGBAwCBgQMCBgQMAgYEDAgIABAYOAF8+4wUUOELAJDSY0IGBAwICAQcCAgAEBg4ABAQMCBgQMAgYEDAgYEDAIOHnGDS5ygIBNaDChAQEDAgYEDAIGBAwIGAQMCBgQMCBgEDAgYEDAgIBBwMkzbnCRAwRsQoMJDQgYEDAgYBAwIGBAwCBgQMCAgAEBg4ABAQMCBgQMAk6ecYOLHCBgExpMaEDAgIABAYOAAQEDAgYBAwIGBAwIGAQMCBgQMCBgEHDyjBtc5AABm9BgQgO/C7jDHQQsYAQsYBCwgEHAAkbAAhYwAhYwCNj/wOB/YEDADwf5EgtYwAJGwAIWMH4DAwIGAe/wjBtc5AABm9BgQgMCBgQMCBgEDAgYEDAIGBAwIGBAwCBgQMCAgAEBg4CTZ9zgIgcI2IQGExoQMCBgQMAgYEDAgIBBwICAAQEDAgYBAwIGBAwIGOp7AaIVqzjXgKicAAAAAElFTkSuQmCC',
            width: 320,
            height: 180,
          },
        },
        missingRegistrationCondition: null,
      }),
    };
  },
  async patch() {
    return { ok: false as const, error: 'not used' };
  },
  async put() {
    return { ok: false as const, error: 'not used' };
  },
};

const recognizer: OneShotRecognizer = {
  async start() {
    return { ok: true, value: null };
  },
  async stopAndRecognize() {
    return {
      ok: true,
      value: {
        text: 'Did the invoice total 1500 on 2026-11-02?',
        segments: [{ text: 'Did the invoice total 1500 on 2026-11-02?', confidence: 0.91 }],
        ambiguousTerms: [{ kind: 'amount', first: '1500', second: '15000' }],
      },
    };
  },
  async finish() {},
};

const steps: readonly AgentProgressStep[] = [
  {
    id: 'step_lookup',
    step: 'Check the current public price',
    owner: 'price watch',
    source: 'Monid public listing lookup',
    checkedAt: '2026-12-19T11:30:00Z',
    cost: { amountMinor: 2, currency: 'USD' },
    status: 'done',
    blockedReason: null,
    safeRead: true,
    missingField: null,
  },
  {
    id: 'step_manual',
    step: 'Read the repair invoice',
    owner: 'invoice reader',
    source: 'Vault document',
    checkedAt: '2026-12-19T11:34:00Z',
    cost: null,
    status: 'blocked',
    blockedReason: 'model number is missing',
    safeRead: false,
    missingField: 'model number',
  },
];

async function actionFor(state: Action['state']): Promise<Action> {
  const preview = await prepare(details as unknown as Record<string, unknown>, NOW, 3600);
  return {
    id: `act_${'1'.repeat(26)}`,
    caseId: `case_${'2'.repeat(26)}`,
    level: 'external_commitment',
    kind: 'send_message',
    state,
    proposalHash: preview.hash,
    target: 'provider support',
    authorisedFields: ['recipient', 'item', 'quantity', 'amount', 'exactMessage'],
    expiresAt: preview.expiresAt,
    idempotencyKey: 'idem_preview_action',
    providerRef: null,
    evidenceIds: [],
    vaultId: `vault_${'3'.repeat(26)}`,
    workspaceId: `ws_${'5'.repeat(26)}`,
    revision: 1,
    createdAt: NOW,
    updatedAt: NOW,
  };
}

async function mount() {
  const params = new URLSearchParams(window.location.search);
  const screen = params.get('screen') ?? 'approvals';
  const action = await actionFor(screen === 'approval-changed' ? 'authorized' : 'awaiting_approval');
  const current = screen === 'approval-changed' ? changedDetails : details;
  const view =
    screen === 'progress' ? (
      <AgentProgress steps={steps} onRetry={() => {}} onSupplyMissingField={() => {}} onReload={() => {}} />
    ) : screen === 'voice' ? (
      <VoiceQuestion transport={voiceTransport} recognizer={recognizer} />
    ) : (
      <ApprovalInbox
        transport={approvalTransport([action])}
        approverId={`prof_${'4'.repeat(26)}`}
        previews={[{ actionId: action.id, approved: details, current }]}
      />
    );
  const root = document.getElementById('root');
  if (root !== null) {
    createRoot(root).render(
      <main className="lo-shell" style={{ padding: 24 }}>
        <div style={{ margin: '0 auto', maxWidth: screen === 'voice' ? 760 : 980 }}>{view}</div>
      </main>,
    );
  }
  if (screen === 'voice' && params.get('answer') === '1') {
    const clickButton = (label: string) => {
      [...document.querySelectorAll('button')].find((button) => button.textContent === label)?.click();
    };
    window.setTimeout(() => clickButton('Speak'), 100);
    window.setTimeout(() => clickButton('Stop and recognise'), 300);
    window.setTimeout(() => clickButton('Use 1500'), 600);
    window.setTimeout(() => clickButton('Confirm question'), 900);
  }
}

void mount();
