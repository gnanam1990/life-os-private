import { Amount } from '../components/ui/amount.js';
import { Button } from '../components/ui/button.js';
import { Chip } from '../components/ui/chip.js';
import { ValueLabel } from '../components/ui/value-label.js';
import { BoardCard, CardCaption, CardFailed, CardSkeleton, FormCard, ItemCard, SealedCard, StatusCard, SummaryCard } from '../components/ui/card-templates.js';
import { StepRow } from '../chat/parts/step-row.js';
import { GallerySection, inr, Row, Specimen } from './specimen.js';

// The six card templates of the conversation (CHAT-UI 1.5), their loading and failed states,
// and the step rows. Specimen values only; in the app every card loads its record by id.

const PART = 'part_00000000000000000000000001';

export function ChatSection() {
  return (
    <GallerySection
      id="chat"
      title="Conversation cards"
      intro="Every card in the thread and the board is one of six templates with fixed slots. A card type fills the slots and never adds chrome. Sealed is only for Decide, approval, recovery key and lock."
    >
      <Specimen title="T1 Summary">
        <SummaryCard
          eyebrow="Home assets"
          title="Repair or replace the dishwasher"
          figure={
            <>
              <span className="text-small text-ink-2">Budget</span>
              <Amount value={inr(5000000)} size="figure" />
              <ValueLabel label="owner_entered" />
            </>
          }
          meta={[
            { label: 'State', value: <Chip>Open</Chip> },
            { label: 'Offers', value: <span className="figures">3</span> },
          ]}
          caption={<CardCaption kind="stale">Updated since this message</CardCaption>}
          action={<Button size="sm">Open board</Button>}
        />
      </Specimen>
      <Specimen title="T2 Item" note="two-up when the column is 560 or wider">
        <ItemCard
          header="Appliance store · new"
          figure={
            <>
              <Amount value={inr(4200000)} size="figure" />
              <ValueLabel label="observed" />
            </>
          }
          meta="4.4 rating, 120 reviews · fetched 2 hours ago"
          actions={<Button size="sm">Open listing</Button>}
        />
      </Specimen>
      <Specimen title="T3 Board" note="compact body, the full board opens in the canvas">
        <BoardCard title="Compare offers" onOpenBoard={() => undefined} counts="3 offers, 1 incomplete">
          <p className="text-body text-ink-2">The real board component renders here in thread density.</p>
        </BoardCard>
      </Specimen>
      <Specimen title="T4 Sealed">
        <SealedCard sealLabel="Sealed. Code wrote this card and only its button saves.">
          <h3 className="text-card-title text-ink">Decide</h3>
          <p className="mt-2 text-body text-ink-2">The fixed Decide confirmation, never inside a generated layout.</p>
        </SealedCard>
      </Specimen>
      <Specimen title="T5 Status">
        <div className="flex flex-col gap-3">
          <StatusCard kind="info" sentence="A price lookup leaves this device. Check what it sends first." detail="Sends: model number, market. Does not send: names, budget, documents." action={<Button size="sm" variant="primary">Look up prices</Button>} />
          <StatusCard kind="not_set_up" sentence="Price lookup is not set up." action={<Button size="sm">Enter a figure by hand</Button>} />
          <StatusCard kind="error" sentence="The source did not answer." action={<Button size="sm">Try again</Button>} />
          <StatusCard kind="preparing" sentence="Preparing this view" />
        </div>
      </Specimen>
      <Specimen title="T6 Form">
        <FormCard heading="Repair quote">
          <p className="text-body text-ink-2">Fields with the label above and the value label beside it; saved only by its own button.</p>
        </FormCard>
      </Specimen>
      <Specimen title="Loading and failed" note="skeleton in the card's own shape">
        <div className="flex flex-col gap-3">
          <CardSkeleton template="summary" />
          <CardFailed onRetry={() => undefined} />
        </div>
      </Specimen>
      <Specimen title="Step rows">
        <Row className="flex-col items-stretch gap-0">
          <StepRow part={{ id: PART, kind: 'step', label: 'reading_invoice', state: 'done', ms: 840 }} />
          <StepRow part={{ id: PART, kind: 'step', label: 'looking_up_prices', state: 'running' }} />
          <StepRow part={{ id: PART, kind: 'step', label: 'looking_up_prices', state: 'not_set_up' }} />
          <StepRow part={{ id: PART, kind: 'step', label: 'looking_up_prices', state: 'failed' }} />
        </Row>
      </Specimen>
    </GallerySection>
  );
}
