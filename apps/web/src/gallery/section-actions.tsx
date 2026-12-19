import {
  ArrowClockwiseIcon,
  ArrowSquareOutIcon,
  ClockIcon,
  CopyIcon,
  DotsThreeVerticalIcon,
  LockSimpleIcon,
  PlusIcon,
  SquaresFourIcon,
} from '@phosphor-icons/react';
import { Button } from '../components/ui/button.js';
import { Card, CardFooter, CardHeader, MutedPanel, SealedFrame } from '../components/ui/card.js';
import { Chip, ChipButton, Keycap, StateChip } from '../components/ui/chip.js';
import { IconButton } from '../components/ui/icon-button.js';
import { ValueLabel } from '../components/ui/value-label.js';
import { Amount } from '../components/ui/amount.js';
import { GallerySection, Row, Specimen, inr } from './specimen.js';

export function ActionsSection() {
  return (
    <GallerySection
      id="actions"
      title="Buttons and chips"
      intro="Pill buttons, 44 tall. One primary per card. Destructive is a secondary button with a danger icon. Disabled buttons say why, in text."
    >
      <Specimen title="Button">
        <div className="flex flex-col gap-4">
          <Row>
            <Button variant="primary">Save decision</Button>
            <Button>Back</Button>
            <Button variant="destructive">Revoke</Button>
            <Button variant="text">Clear filters</Button>
          </Row>
          <Row>
            <Button variant="primary" size="sm" icon={<PlusIcon aria-hidden="true" />}>
              Add a decision
            </Button>
            <Button size="sm" icon={<ArrowClockwiseIcon aria-hidden="true" />}>
              Refresh
            </Button>
            <Button size="sm" variant="destructive">
              Stop
            </Button>
          </Row>
          <Button variant="primary" disabledReason="Locked">
            Look up prices
          </Button>
          <Button variant="primary" block>
            Open the case
          </Button>
        </div>
      </Specimen>
      <Specimen title="Icon button" note="label is the accessible name">
        <Row>
          <IconButton label="Snooze" icon={<ClockIcon aria-hidden="true" />} />
          <IconButton label="Refresh" icon={<ArrowClockwiseIcon aria-hidden="true" />} />
          <IconButton label="Row actions" size="sm" icon={<DotsThreeVerticalIcon aria-hidden="true" />} />
          <IconButton label="Copy row" size="sm" tone="outline" icon={<CopyIcon aria-hidden="true" />} />
          <IconButton label="Lock" disabled icon={<LockSimpleIcon aria-hidden="true" />} />
        </Row>
      </Specimen>
      <Specimen title="Chip and state chip">
        <Row>
          <Chip icon={<SquaresFourIcon aria-hidden="true" />}>Standard view</Chip>
          <Chip icon={<LockSimpleIcon aria-hidden="true" />}>Locked</Chip>
          <ChipButton icon={<ArrowSquareOutIcon aria-hidden="true" />}>Evidence</ChipButton>
          <StateChip state="fits" />
          <StateChip state="fits_tight" />
          <StateChip state="shortfall" />
          <StateChip state="incomplete" />
          <StateChip state="stale" />
          <Keycap>Esc</Keycap>
        </Row>
      </Specimen>
    </GallerySection>
  );
}

export function SurfacesSection() {
  return (
    <GallerySection
      id="surfaces"
      title="Surfaces"
      intro="Three surfaces only. Cards never nest; group inside a card with a hairline or a muted panel. The sealed frame is the signature and is used only on surfaces the model can never touch."
    >
      <Specimen title="Card">
        <Card>
          <CardHeader title="Repair or replace the washer" context="Home" actions={<Chip>Open</Chip>} />
          <p className="text-body text-ink">Waiting two more days loses the repair quote.</p>
          <div className="mt-2">
            <ValueLabel label="stale" time="14 hours ago" exactTime="18 Dec 2026, 19:05" />
          </div>
          <CardFooter>
            <Button size="sm">Refresh the quote</Button>
            <Row className="gap-1">
              <IconButton size="sm" label="Snooze" icon={<ClockIcon aria-hidden="true" />} />
              <IconButton size="sm" label="Refresh" icon={<ArrowClockwiseIcon aria-hidden="true" />} />
            </Row>
          </CardFooter>
        </Card>
      </Specimen>
      <Specimen title="Muted panel">
        <MutedPanel>
          <p className="text-small font-medium text-ink">Not sent</p>
          <p className="text-small text-ink-2">Envelope, trip amounts, names, invoice image, calendar</p>
        </MutedPanel>
      </Specimen>
      <Specimen title="Sealed frame" note="Decide, Approval card, recovery key, lock card only">
        <SealedFrame sealLabel="Written by code. It will not change.">
          <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-small">
            <dt className="text-ink-2">Choice</dt>
            <dd className="text-ink">Repair</dd>
            <dt className="text-ink-2">Remaining</dt>
            <dd>
              <Amount value={inr(42000)} />
            </dd>
          </dl>
          <p className="mt-4 flex items-center gap-1 text-small text-ink-2">
            <LockSimpleIcon aria-hidden="true" className="size-4" />
            Saving does not send or buy anything.
          </p>
          <div className="mt-4 flex flex-wrap justify-end gap-3">
            <Button>Back</Button>
            <Button variant="primary">Save decision</Button>
          </div>
        </SealedFrame>
      </Specimen>
    </GallerySection>
  );
}
