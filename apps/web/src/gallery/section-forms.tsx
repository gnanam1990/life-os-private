import { useState } from 'react';
import { Field } from '../components/ui/field.js';
import { Input, Textarea } from '../components/ui/input.js';
import { Select } from '../components/ui/select.js';
import { Switch } from '../components/ui/switch.js';
import { SliderField } from '../components/ui/slider.js';
import { SegmentedControl, TabPanel, Tabs } from '../components/ui/tabs.js';
import { ValueLabel } from '../components/ui/value-label.js';
import { GallerySection, Specimen } from './specimen.js';

const MARKETS = [
  { value: 'in', label: 'India' },
  { value: 'gb', label: 'United Kingdom' },
  { value: 'us', label: 'United States' },
  { value: 'de', label: 'Germany', disabled: true },
];

function Fields() {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Field label="Model number" help="As printed on the rating plate" labelAside={<ValueLabel label="observed" />}>
        <Input defaultValue="WM-7120" />
      </Field>
      <Field label="Quote amount" error="Enter the amount from the quote." labelAside={<ValueLabel label="missing" />}>
        <Input type="number" inputMode="decimal" />
      </Field>
      <Field label="Market">
        <Select options={MARKETS} defaultValue="in" />
      </Field>
      <Field label="Check-in date" optional>
        <Input type="date" />
      </Field>
      <Field label="Reason" className="md:col-span-2">
        <Textarea />
      </Field>
      <Field label="Disabled field" help="Confirm the model number to continue.">
        <Input disabled defaultValue="Waiting for the model number" />
      </Field>
    </div>
  );
}

function Controls() {
  const [privateOn, setPrivateOn] = useState(false);
  const [keep, setKeep] = useState(true);
  const [price, setPrice] = useState(640);
  return (
    <div className="flex flex-col gap-2">
      <Switch label="Private display" showState checked={privateOn} onCheckedChange={setPrivateOn} />
      <Switch
        label="Keep the upgrade"
        description="Adds the extended warranty to the replace option"
        checked={keep}
        onCheckedChange={setKeep}
      />
      <Switch label="Start in the tray at login" disabled defaultChecked={false} />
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
    </div>
  );
}

function TabsSpecimen() {
  const [route, setRoute] = useState('states');
  return (
    <div className="flex flex-col gap-6">
      <Tabs
        label="Case sections"
        defaultValue="compare"
        items={[
          { value: 'compare', label: 'Compare' },
          { value: 'impact', label: 'Plan impact' },
          { value: 'opinions', label: 'Opinions' },
          { value: 'decide', label: 'Decide' },
        ]}
      >
        <TabPanel value="compare">
          <p className="text-body text-ink-2">Offers side by side, each with its label and time.</p>
        </TabPanel>
        <TabPanel value="impact">
          <p className="text-body text-ink-2">The budget envelope and the trip.</p>
        </TabPanel>
        <TabPanel value="opinions">
          <p className="text-body text-ink-2">Mirror, Advisor and Challenger.</p>
        </TabPanel>
        <TabPanel value="decide">
          <p className="text-body text-ink-2">The sealed confirmation.</p>
        </TabPanel>
      </Tabs>
      <div className="flex flex-col gap-1.5">
        <span className="text-small font-medium text-ink">Model route</span>
        <SegmentedControl
          label="Model route"
          value={route}
          onValueChange={setRoute}
          items={[
            { value: 'states', label: 'States only' },
            { value: 'preview', label: 'Text with preview' },
            { value: 'local', label: 'Local' },
            { value: 'none', label: 'None' },
          ]}
        />
      </div>
    </div>
  );
}

export function FormsSection() {
  return (
    <GallerySection
      id="forms"
      title="Forms and controls"
      intro="Labels above fields, help or error below, tied with aria-describedby. Errors are words with an icon, never a red border alone. Every control works with the keyboard."
    >
      <Specimen title="Fields">
        <Fields />
      </Specimen>
      <Specimen title="Switch and slider">
        <Controls />
      </Specimen>
      <Specimen title="Tabs and segmented control" note="one tab stop, arrows move">
        <TabsSpecimen />
      </Specimen>
    </GallerySection>
  );
}
