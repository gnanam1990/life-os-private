import { useState } from 'react';
import { ArrowClockwiseIcon, PlusIcon } from '@phosphor-icons/react';
import { Banner, PageHeader, Section } from '../components/app-shell/page-parts.js';
import { Button } from '../components/ui/button.js';
import { Card } from '../components/ui/card.js';
import { Checking, EmptyState, ErrorState, Loading, NotSetUp, Skeleton } from '../components/ui/feedback.js';
import { GallerySection, Specimen } from './specimen.js';

function ErrorSpecimen() {
  const [tries, setTries] = useState(0);
  return (
    <Card>
      <ErrorState message="Source timed out. Enter a figure by hand." onRetry={() => setTries((t) => t + 1)} />
      {tries > 0 ? <p className="mt-2 text-small text-ink-3">{`Tried again ${tries} times`}</p> : null}
    </Card>
  );
}

export function FeedbackSection() {
  return (
    <GallerySection
      id="feedback"
      title="Empty, loading and error"
      intro="States live inside the card that owns them and keep its frame. One sentence, one action. No illustration. Not set up is a state, never an error."
    >
      <Specimen title="Empty state">
        <Card>
          <EmptyState
            title="No open decisions. Add one."
            action={
              <Button variant="primary" icon={<PlusIcon aria-hidden="true" />}>
                Add a decision
              </Button>
            }
          />
        </Card>
      </Specimen>
      <Specimen title="Error, inline">
        <ErrorSpecimen />
      </Specimen>
      <Specimen title="Not set up">
        <NotSetUp
          message="Price lookup is not set up."
          actions={
            <>
              <Button size="sm">Enter a figure by hand</Button>
              <Button size="sm" variant="text">
                Open Connections
              </Button>
            </>
          }
        />
      </Specimen>
      <Specimen title="Loading and checking" note="skeleton matches the final card">
        <Card>
          <Loading label="Loading your decisions" visibleLabel="Preparing this view…">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-6 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
          </Loading>
          <div className="mt-4 border-t border-line pt-4">
            <Checking />
          </div>
        </Card>
      </Specimen>
    </GallerySection>
  );
}

export function PagePartsSection() {
  return (
    <GallerySection
      id="page"
      title="Page header, sections and banners"
      intro="One h1 per screen in the two-tone pattern; the grey part names the date or context. Banners sit under the top bar, one at a time; locked is the only inverted strip."
    >
      <Specimen title="Page header" stacked>
        <PageHeader
          as="h3"
          title="Today"
          context="Friday 19 December"
          actions={
            <>
              <Button variant="primary" icon={<PlusIcon aria-hidden="true" />}>
                Add a decision
              </Button>
              <Button icon={<ArrowClockwiseIcon aria-hidden="true" />}>Refresh</Button>
            </>
          }
        />
        <Section title="Waiting" context="2" as="h4">
          <Card>
            <p className="text-body text-ink">Refund for the mixer</p>
            <p className="text-small text-ink-2">Shopping · last change 18 Dec</p>
          </Card>
        </Section>
      </Specimen>
      <Specimen title="Banners">
        <div className="flex flex-col gap-3 overflow-hidden rounded-card">
          <Banner kind="locked" action={<Button size="sm" className="border-banner-ink/30 bg-transparent text-banner-ink hover:border-banner-ink/50 hover:bg-banner-ink/10">
                Unlock
              </Button>}>
            Locked. Only saved data can be read.
          </Banner>
          <Banner kind="offline">Offline. Saved cases still open.</Banner>
          <Banner kind="not-set-up" action={<Button size="sm" variant="text">Open Connections</Button>}>
            The model endpoint is not set up.
          </Banner>
        </div>
      </Specimen>
    </GallerySection>
  );
}
