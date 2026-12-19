import { PrivateDisplayContext } from '../private-display.js';
import { Amount, Stat } from '../components/ui/amount.js';
import { Masked } from '../components/ui/masked.js';
import { SCENARIO_STATES, VALUE_LABELS, type ScenarioState, type ValueLabelKind } from '../components/ui/labels.js';
import { ValueLabel } from '../components/ui/value-label.js';
import { GallerySection, Row, Specimen, inr } from './specimen.js';

const LABELS = Object.keys(VALUE_LABELS) as ValueLabelKind[];
const STATES = Object.keys(SCENARIO_STATES) as ScenarioState[];

export function LabelsSection() {
  return (
    <GallerySection
      id="labels"
      title="Labels, states and amounts"
      intro="Every value shows its label as an icon and a word. Only the icon carries colour. Amounts use tabular figures, the true minus sign and never animate."
    >
      <Specimen title="Value label, inline" note="rows and tables">
        <div className="flex flex-col gap-2">
          {LABELS.map((l) => (
            <ValueLabel
              key={l}
              label={l}
              {...(l === 'observed' || l === 'stale' ? { time: l === 'observed' ? '2 hours ago' : '14 hours ago' } : {})}
            />
          ))}
          <ValueLabel label="observed" time="2 hours ago" exactTime="19 Dec 2026, 14:05" />
        </div>
      </Specimen>
      <Specimen title="Value label, chip" note="only with an evidence ID; opens the source">
        <Row>
          {LABELS.map((l) => (
            <ValueLabel key={l} label={l} evidenceId={`ev-${l}`} onOpenEvidence={() => undefined} />
          ))}
        </Row>
      </Specimen>
      <Specimen title="Scenario state" note="icon + word">
        <Row>
          {STATES.map((s) => {
            const meta = SCENARIO_STATES[s];
            const Icon = meta.icon;
            return (
              <span key={s} className="inline-flex items-center gap-1 text-small text-ink">
                <Icon aria-hidden="true" className={`size-4 ${meta.iconClass}`} />
                {meta.word}
              </span>
            );
          })}
        </Row>
      </Specimen>
      <Specimen title="Amount and stat">
        <div className="flex flex-col gap-4">
          <Row className="gap-6">
            <Amount value={inr(124000)} size="figure" />
            <Amount value={inr(-15000)} size="figure" shortfallWord />
            <Amount value={inr(6400)} size="small" />
          </Row>
          <div className="grid gap-6 md:grid-cols-2">
            <Stat
              label="Remaining"
              value={inr(42000)}
              provenance={{ label: 'owner_entered' }}
              note="Budget envelope for the washer"
            />
            <Stat label="Open amount" value={null} provenance={{ label: 'missing' }} />
          </div>
        </div>
      </Specimen>
      <Specimen title="Private display mask" note="the real text is not in the page">
        <PrivateDisplayContext.Provider value={true}>
          <Row className="gap-6">
            <Amount value={inr(124000)} size="figure" />
            <span className="text-card-title">
              <Masked>Washer repair</Masked>
            </span>
            <ValueLabel label="observed" time="2 hours ago" />
          </Row>
        </PrivateDisplayContext.Provider>
      </Specimen>
    </GallerySection>
  );
}
