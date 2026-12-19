import { useState } from 'react';
import { ArchiveIcon, ClockIcon, DotsThreeVerticalIcon, MinusCircleIcon, UserCircleIcon } from '@phosphor-icons/react';
import { Button } from '../components/ui/button.js';
import { ConfirmDialog, Dialog, DialogClose } from '../components/ui/dialog.js';
import { DropdownMenu } from '../components/ui/dropdown-menu.js';
import { IconButton } from '../components/ui/icon-button.js';
import { Sheet, SheetClose } from '../components/ui/sheet.js';
import { toast } from '../components/ui/toast.js';
import { Tooltip } from '../components/ui/tooltip.js';
import { GallerySection, Row, Specimen } from './specimen.js';

function RecoveryKeyDialog() {
  const [saved, setSaved] = useState(false);
  return (
    <Dialog
      sealed
      hideClose={!saved}
      title="Recovery key"
      description="Keep this key somewhere safe. It is shown once."
      trigger={<Button>Show recovery key (sealed)</Button>}
      footer={
        <DialogClose asChild>
          <Button variant="primary" disabledReason={saved ? undefined : 'Tick the box first'}>
            Close
          </Button>
        </DialogClose>
      }
    >
      <p className="rounded-input bg-muted p-4 font-mono text-body tracking-wide text-ink">XXXX XXXX XXXX XXXX</p>
      <label className="mt-4 flex min-h-11 items-center gap-3 text-body text-ink">
        <input type="checkbox" className="size-4 accent-current" checked={saved} onChange={(e) => setSaved(e.target.checked)} />
        I have saved the key
      </label>
    </Dialog>
  );
}

export function OverlaysSection() {
  return (
    <GallerySection
      id="overlays"
      title="Dialogs, sheets and menus"
      intro="Dialogs only confirm a destructive step, show a recovery key or preview a draft. Focus is trapped, Escape closes where allowed, and focus returns to the trigger. These follow the page theme."
    >
      <Specimen title="Dialog and confirm" single>
        <Row>
          <ConfirmDialog
            trigger={<Button variant="destructive">Revoke</Button>}
            title="Revoke this grant?"
            description="Items shared under it stop working on the next check."
            cancelLabel="Keep the grant"
            confirmLabel="Revoke"
            onConfirm={() => toast('Grant revoked.')}
          />
          <ConfirmDialog
            trigger={<Button>Show amounts and names</Button>}
            title="Show amounts and names?"
            cancelLabel="Keep hidden"
            confirmLabel="Show"
            safePrimary
            onConfirm={() => undefined}
          />
          <RecoveryKeyDialog />
        </Row>
      </Specimen>
      <Specimen title="Sheet" note="phone bottom sheet (vaul): drag the handle or press Escape" single>
        <Sheet trigger={<Button>Open filters</Button>} title="Filters" description="Show cases by role and state.">
          <div className="flex flex-col gap-3">
            <Button block>Role: all</Button>
            <Button block>State: open</Button>
            <SheetClose asChild>
              <Button variant="primary" block>
                Show cases
              </Button>
            </SheetClose>
          </div>
        </Sheet>
      </Specimen>
      <Specimen title="Dropdown menu, tooltip and toast" single>
        <Row>
          <DropdownMenu
            trigger={<IconButton label="Row actions" icon={<DotsThreeVerticalIcon aria-hidden="true" />} />}
            items={[
              { label: 'Snooze until tomorrow', icon: <ClockIcon aria-hidden="true" />, onSelect: () => toast('Snoozed.') },
              { label: 'Archive', icon: <ArchiveIcon aria-hidden="true" />, onSelect: () => toast('Archived.') },
              { kind: 'separator' },
              { label: 'Stop watching', icon: <MinusCircleIcon aria-hidden="true" />, destructive: true, onSelect: () => undefined },
              { label: 'Exclude (no offers yet)', disabled: true, onSelect: () => undefined },
            ]}
          />
          <DropdownMenu
            trigger={<IconButton label="Role, Household" icon={<UserCircleIcon aria-hidden="true" />} />}
            items={[{ kind: 'label', label: 'Roles on this install' }]}
            radio={{
              value: 'household',
              onValueChange: () => undefined,
              options: [
                { value: 'household', label: 'Household' },
                { value: 'office', label: 'Office' },
              ],
            }}
          />
          <Tooltip content="19 Dec 2026, 14:05">
            <button type="button" className="rounded-tag text-small text-ink-2 underline decoration-dotted underline-offset-4">
              2 hours ago
            </button>
          </Tooltip>
          <Button size="sm" onClick={() => toast('Decision saved. Nothing was sent or bought.')}>
            Show a toast
          </Button>
        </Row>
      </Specimen>
    </GallerySection>
  );
}
