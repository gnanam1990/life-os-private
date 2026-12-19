import { useMemo, useState } from 'react';
import { Button } from '../components/ui/button.js';
import { StateChip } from '../components/ui/chip.js';
import { DataTable, type DataColumn } from '../components/ui/data-table.js';
import { EmptyState } from '../components/ui/feedback.js';
import { Amount } from '../components/ui/amount.js';
import { BudgetEnvelope, type EnvelopeRow } from '../components/ui/budget-envelope.js';
import { Progress, Steps } from '../components/ui/progress.js';
import { SliderField } from '../components/ui/slider.js';
import { Switch } from '../components/ui/switch.js';
import type { ScenarioState } from '../components/ui/labels.js';
import { GallerySection, Specimen, inr } from './specimen.js';

interface CaseRow {
  id: string;
  title: string;
  workspace: string;
  state: ScenarioState;
  deadline: string;
  endpoint: string;
}

const CASE_ROWS: readonly CaseRow[] = [
  { id: 'c1', title: 'Repair or replace the washer', workspace: 'Home', state: 'fits_tight', deadline: '21 Dec', endpoint: 'GET /v1/lookup' },
  { id: 'c2', title: 'Renew the broadband plan', workspace: 'Subscriptions', state: 'fits', deadline: '02 Jan', endpoint: 'GET /v1/plans' },
  { id: 'c3', title: 'Refund for the mixer', workspace: 'Shopping', state: 'stale', deadline: '28 Dec', endpoint: 'POST /v1/claims' },
];

const COLUMNS: readonly DataColumn<CaseRow>[] = [
  { id: 'title', header: 'Case', cell: (r) => r.title },
  { id: 'workspace', header: 'Workspace', cell: (r) => r.workspace },
  { id: 'state', header: 'State', cell: (r) => <StateChip state={r.state} /> },
  { id: 'endpoint', header: 'Endpoint', cell: (r) => r.endpoint, mono: true },
  { id: 'deadline', header: 'Deadline', cell: (r) => r.deadline, align: 'end' },
];

function TableSpecimen() {
  const [selected, setSelected] = useState<string | undefined>('c1');
  return (
    <DataTable
      caption="Cases"
      columns={COLUMNS}
      data={CASE_ROWS}
      getRowId={(r) => r.id}
      selectedRowId={selected}
      onOpenRow={(r) => setSelected(r.id)}
      openLabel={(r) => `Open ${r.title}`}
    />
  );
}

const BUDGET_MINOR = 120000;

function EnvelopeSpecimen() {
  const [price, setPrice] = useState(1100);
  const [upgrade, setUpgrade] = useState(true);
  const rows = useMemo<EnvelopeRow[]>(() => {
    const replace = BUDGET_MINOR - price * 100 - (upgrade ? 25000 : 0);
    const replaceState: ScenarioState = replace < 0 ? 'shortfall' : replace < 15000 ? 'fits_tight' : 'fits';
    return [
      { id: 'repair', name: 'Repair', remaining: inr(78000), state: 'fits' },
      { id: 'replace', name: 'Replace', remaining: inr(replace), state: replaceState, whatIf: true },
      { id: 'wait', name: 'Wait a month', remaining: inr(9000), state: 'stale' },
      { id: 'resale', name: 'Sell and replace', remaining: null, state: 'incomplete' },
    ];
  }, [price, upgrade]);
  return (
    <div className="flex flex-col gap-6">
      <BudgetEnvelope rows={rows} />
      <div className="grid gap-4 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] md:items-end">
        <SliderField
          label="Replacement price"
          unit="INR"
          min={0}
          max={2000}
          step={10}
          value={price}
          onValueChange={setPrice}
          valueText={(v) => `${v} INR`}
        />
        <Switch label="Keep the upgrade" checked={upgrade} onCheckedChange={setUpgrade} />
      </div>
    </div>
  );
}

export function DataSection() {
  return (
    <GallerySection
      id="data"
      title="Tables, envelope and progress"
      intro="The budget envelope is the one loud place: one bar per scenario around a zero line, a pattern and an outline per state, the figure and the word always in text. Move the slider to see bars change length."
    >
      <Specimen title="Budget envelope" note="signature element; narrow columns put the figure above the bar" stacked>
        <EnvelopeSpecimen />
      </Specimen>
      <Specimen title="Table" note="becomes cards below 768" stacked>
        <TableSpecimen />
      </Specimen>
      <Specimen title="Empty table">
        <DataTable
          caption="Watchlist"
          columns={COLUMNS}
          data={[]}
          getRowId={(r) => r.id}
          empty={<EmptyState title="Nothing is being watched." action={<Button size="sm">Watch a price</Button>} />}
        />
      </Specimen>
      <Specimen title="Progress and steps">
        <div className="flex flex-col gap-6">
          <Progress label="Backup" value={3} max={5} valueText="3 of 5 files" />
          <div className="flex items-center gap-2 text-small text-ink-2">
            Spent today <Amount value={inr(1840)} size="small" />
          </div>
          <Steps
            label="Agent progress"
            steps={[
              { id: 's1', label: 'Read the quote', state: 'done', detail: '14:02' },
              { id: 's2', label: 'Look up prices', state: 'current' },
              { id: 's3', label: 'Compare offers', state: 'waiting' },
              { id: 's4', label: 'Check the warranty', state: 'failed', detail: 'Source timed out' },
            ]}
          />
        </div>
      </Specimen>
    </GallerySection>
  );
}
