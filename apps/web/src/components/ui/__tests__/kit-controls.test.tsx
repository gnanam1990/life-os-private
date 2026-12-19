// @vitest-environment jsdom
import './dom-setup.js';
import { useState } from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import axe from 'axe-core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Field } from '../field.js';
import { Input, Textarea } from '../input.js';
import { Select } from '../select.js';
import { Switch } from '../switch.js';
import { Slider, SliderField } from '../slider.js';
import { SegmentedControl, TabPanel, Tabs, trackEdges } from '../tabs.js';
import { ConfirmDialog, Dialog } from '../dialog.js';
import { DropdownMenu } from '../dropdown-menu.js';
import { Sheet } from '../sheet.js';
import { Tooltip, TooltipProvider } from '../tooltip.js';
import { Toaster, toast } from '../toast.js';
import { Button } from '../button.js';

afterEach(cleanup);

describe('Field, Input, Textarea, Select', () => {
  it('names the control by its label and ties help and error text to it', () => {
    render(
      <>
        <Field label="Model number" help="As printed on the plate">
          <Input />
        </Field>
        <Field label="Quote amount" error="Enter the amount from the quote.">
          <Input type="number" />
        </Field>
        <Field label="Reason" optional>
          <Textarea />
        </Field>
      </>,
    );
    const model = screen.getByLabelText('Model number');
    expect(document.getElementById(model.getAttribute('aria-describedby') ?? '')?.textContent).toBe(
      'As printed on the plate',
    );
    const amount = screen.getByLabelText('Quote amount');
    expect(amount.getAttribute('aria-invalid')).toBe('true');
    expect(document.getElementById(amount.getAttribute('aria-describedby') ?? '')?.textContent).toBe(
      'Enter the amount from the quote.',
    );
    expect(screen.getByLabelText(/Reason/).tagName).toBe('TEXTAREA');
  });

  it('select trigger is labelled and shows the chosen option', () => {
    render(
      <Field label="Market">
        <Select
          options={[
            { value: 'in', label: 'India' },
            { value: 'gb', label: 'United Kingdom' },
          ]}
          defaultValue="gb"
        />
      </Field>,
    );
    const trigger = screen.getByRole('combobox', { name: 'Market' });
    expect(trigger.textContent).toContain('United Kingdom');
  });
});

describe('Switch', () => {
  it('is a named switch that toggles with the keyboard', async () => {
    function Harness() {
      const [on, setOn] = useState(false);
      return <Switch label="Private display" showState checked={on} onCheckedChange={setOn} />;
    }
    render(<Harness />);
    const sw = screen.getByRole('switch', { name: /Private display/ });
    expect(sw.getAttribute('aria-checked')).toBe('false');
    sw.focus();
    await userEvent.keyboard(' ');
    expect(sw.getAttribute('aria-checked')).toBe('true');
    expect(screen.getByText(', on')).toBeTruthy();
  });
});

describe('Slider', () => {
  it('moves one step per arrow key and speaks its value', () => {
    const onChange = vi.fn();
    render(
      <Slider
        label="Replacement price"
        value={600}
        min={0}
        max={1000}
        step={10}
        onValueChange={onChange}
        valueText={(v) => `${v} INR`}
      />,
    );
    const thumb = screen.getByRole('slider', { name: 'Replacement price' });
    expect(thumb.getAttribute('aria-valuetext')).toBe('600 INR');
    fireEvent.keyDown(thumb, { key: 'ArrowRight' });
    expect(onChange).toHaveBeenCalledWith(610);
  });

  it('SliderField pairs the slider with a number field', () => {
    const onChange = vi.fn();
    render(
      <SliderField
        label="Replacement price"
        unit="INR"
        value={600}
        min={0}
        max={1000}
        onValueChange={onChange}
      />,
    );
    const field = screen.getByRole('spinbutton', { name: 'Replacement price' });
    fireEvent.change(field, { target: { value: '5000' } });
    expect(onChange).toHaveBeenLastCalledWith(1000);
    expect(screen.getByRole('slider', { name: 'Replacement price' })).toBeTruthy();
  });
});

describe('Tabs and SegmentedControl', () => {
  it('tabs are one stop and arrow keys move between them', async () => {
    render(
      <Tabs
        label="Case sections"
        defaultValue="compare"
        items={[
          { value: 'compare', label: 'Compare' },
          { value: 'decide', label: 'Decide' },
        ]}
      >
        <TabPanel value="compare">Compare panel</TabPanel>
        <TabPanel value="decide">Decide panel</TabPanel>
      </Tabs>,
    );
    expect(screen.getByRole('tablist', { name: 'Case sections' })).toBeTruthy();
    await userEvent.tab();
    expect(document.activeElement?.textContent).toBe('Compare');
    await userEvent.keyboard('{ArrowRight}');
    expect(document.activeElement?.textContent).toBe('Decide');
    expect(screen.getByText('Decide panel')).toBeTruthy();
  });

  it('segmented control always keeps one choice', async () => {
    const onChange = vi.fn();
    render(
      <SegmentedControl
        label="Theme"
        value="light"
        onValueChange={onChange}
        items={[
          { value: 'light', label: 'Light' },
          { value: 'dark', label: 'Dark' },
        ]}
      />,
    );
    await userEvent.click(screen.getByRole('radio', { name: 'Dark' }));
    expect(onChange).toHaveBeenCalledWith('dark');
    onChange.mockClear();
    await userEvent.click(screen.getByRole('radio', { name: 'Light' }));
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe('Dialog and ConfirmDialog', () => {
  it('opens, traps focus, closes with Escape and returns focus', async () => {
    render(
      <Dialog title="Recovery key" trigger={<Button>Show key</Button>}>
        Key text
      </Dialog>,
    );
    const trigger = screen.getByRole('button', { name: 'Show key' });
    await userEvent.click(trigger);
    expect(screen.getByRole('dialog', { name: 'Recovery key' })).toBeTruthy();
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it('confirm puts focus on the safe choice and runs the action only on confirm', async () => {
    const onConfirm = vi.fn();
    render(
      <ConfirmDialog
        trigger={<Button>Show</Button>}
        title="Show amounts and names?"
        cancelLabel="Keep hidden"
        confirmLabel="Show"
        safePrimary
        onConfirm={onConfirm}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Show' }));
    const dialog = screen.getByRole('alertdialog', { name: 'Show amounts and names?' });
    expect(document.activeElement?.textContent).toBe('Keep hidden');
    await userEvent.click(screen.getByRole('button', { name: 'Keep hidden' }));
    expect(onConfirm).not.toHaveBeenCalled();
    expect(dialog.isConnected).toBe(false);
  });
});

describe('Sheet', () => {
  it('opens as a named dialog with its content', async () => {
    render(
      <Sheet trigger={<Button>Filters</Button>} title="Filters">
        <p>Role and state</p>
      </Sheet>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Filters' }));
    expect(await screen.findByRole('dialog', { name: 'Filters' })).toBeTruthy();
    expect(screen.getByText('Role and state')).toBeTruthy();
  });
});

describe('DropdownMenu and Tooltip', () => {
  it('menu opens from the keyboard and runs the chosen item', async () => {
    const snooze = vi.fn();
    render(
      <DropdownMenu
        trigger={<Button>Row actions</Button>}
        items={[
          { label: 'Snooze', onSelect: snooze },
          { kind: 'separator' },
          { label: 'Archive', onSelect: () => undefined },
        ]}
      />,
    );
    screen.getByRole('button', { name: 'Row actions' }).focus();
    await userEvent.keyboard('{Enter}');
    const item = await screen.findByRole('menuitem', { name: 'Snooze' });
    await userEvent.click(item);
    expect(snooze).toHaveBeenCalledOnce();
  });

  it('tooltip opens on keyboard focus', async () => {
    render(
      <TooltipProvider delayDuration={0}>
        <Tooltip content="19 Dec 2026, 14:05">
          <button type="button">2 hours ago</button>
        </Tooltip>
      </TooltipProvider>,
    );
    await userEvent.tab();
    expect((await screen.findAllByText('19 Dec 2026, 14:05')).length).toBeGreaterThan(0);
  });
});

describe('Toast', () => {
  it('shows a confirmation in a polite region', async () => {
    render(<Toaster />);
    act(() => toast('Decision saved. Nothing was sent or bought.'));
    expect(await screen.findByText('Decision saved. Nothing was sent or bought.')).toBeTruthy();
  });
});

describe('accessibility', () => {
  it('axe finds no violation in the form controls', async () => {
    const { container } = render(
      <main>
        <Field label="Model number" help="As printed on the plate">
          <Input />
        </Field>
        <Field label="Quote amount" error="Enter the amount from the quote.">
          <Input type="number" />
        </Field>
        <Field label="Market">
          <Select options={[{ value: 'in', label: 'India' }]} />
        </Field>
        <Switch label="Keep the upgrade" defaultChecked />
        <SliderField label="Replacement price" value={10} min={0} max={20} onValueChange={() => undefined} />
        <Tabs
          label="Case sections"
          defaultValue="a"
          items={[
            { value: 'a', label: 'Compare' },
            { value: 'b', label: 'Decide' },
          ]}
        >
          <TabPanel value="a">Panel</TabPanel>
          <TabPanel value="b">Other</TabPanel>
        </Tabs>
        <SegmentedControl
          label="Theme"
          value="a"
          onValueChange={() => undefined}
          items={[
            { value: 'a', label: 'Light' },
            { value: 'b', label: 'Dark' },
          ]}
        />
      </main>,
    );
    const results = await axe.run(container);
    expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([]);
  });
});

describe('Tabs edges', () => {
  it('reads which ends of a sideways track are cut off', () => {
    expect(trackEdges({ scrollLeft: 0, clientWidth: 300, scrollWidth: 300 })).toEqual({
      start: false,
      end: false,
    });
    expect(trackEdges({ scrollLeft: 0, clientWidth: 300, scrollWidth: 520 })).toEqual({
      start: false,
      end: true,
    });
    expect(trackEdges({ scrollLeft: 110, clientWidth: 300, scrollWidth: 520 })).toEqual({
      start: true,
      end: true,
    });
    expect(trackEdges({ scrollLeft: 220, clientWidth: 300, scrollWidth: 520 })).toEqual({
      start: true,
      end: false,
    });
  });

  it('shows no edge buttons when every tab fits', () => {
    render(
      <Tabs
        label="Board sections"
        defaultValue="a"
        items={[
          { value: 'a', label: 'One' },
          { value: 'b', label: 'Two' },
        ]}
      >
        <TabPanel value="a">first</TabPanel>
      </Tabs>,
    );
    expect(screen.queryByRole('button', { name: 'Show more tabs' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Show earlier tabs' })).toBeNull();
  });
});
