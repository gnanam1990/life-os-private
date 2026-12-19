import { useState, type ReactNode } from 'react';
import { EyeIcon, EyeSlashIcon, LockSimpleIcon, TrayIcon } from '@phosphor-icons/react';
import { cn } from '../ui/cn.js';
import { buttonVariants } from '../ui/button.js';
import { LazyConfirmDialog } from '../ui/dialog-lazy.js';
import { LazySheet } from '../ui/sheet-lazy.js';

// The four always-reachable controls (04-UIUX-SPEC 4.3): role switcher,
// private display, approvals, lock. Icons on a phone (each 44x44 with an
// accessible name), icon + word at 1440. Each control is optional so the shell
// never shows a control that does nothing.

export interface PrivateDisplayControl {
  on: boolean;
  onChange: (on: boolean) => void;
}

export interface ApprovalsControl {
  onOpen: () => void;
  /** Items waiting that this role can see. */
  count?: number | undefined;
  current?: boolean | undefined;
}

export interface TopBarControlsProps {
  /** A role switcher (e.g. a DropdownMenu with an IconButton trigger). */
  role?: ReactNode | undefined;
  privateDisplay?: PrivateDisplayControl | undefined;
  approvals?: ApprovalsControl | undefined;
  onLock?: (() => void) | undefined;
}

const controlClass = cn(
  'relative inline-flex h-11 min-w-11 items-center justify-center gap-2 rounded-pill px-2.5 text-small font-medium text-ink-2',
  'transition-colors duration-(--lo-dur-2) ease-out hover:bg-raised hover:text-ink',
  '[&_svg]:size-4.5 [&_svg]:shrink-0',
);

function isWide(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(min-width: 768px)').matches;
}

function PrivateDisplayToggle({ on, onChange }: PrivateDisplayControl) {
  const [confirming, setConfirming] = useState(false);
  const [wide, setWide] = useState(false);
  const Icon = on ? EyeSlashIcon : EyeIcon;
  const toggle = () => {
    // Switching on is instant; switching off asks once (spec 12.3).
    if (!on) {
      onChange(true);
      return;
    }
    setWide(isWide());
    setConfirming(true);
  };
  const confirmShow = () => {
    setConfirming(false);
    onChange(false);
  };
  return (
    <>
      <button type="button" role="switch" aria-checked={on} aria-label="Private display" onClick={toggle} className={controlClass}>
        <Icon aria-hidden="true" />
        <span className="hidden xl:inline">Private display</span>
        <span
          aria-hidden="true"
          className={cn(
            'relative hidden h-5 w-9 rounded-pill border xl:inline-block',
            on ? 'border-transparent bg-ink' : 'border-line-strong bg-raised',
          )}
        >
          <span
            className={cn(
              'absolute top-0.5 left-0 size-3.5 rounded-pill transition-transform duration-(--lo-dur-1) ease-out',
              on ? 'translate-x-4.5 bg-ink-inverse' : 'translate-x-0.5 bg-ink-3',
            )}
          />
        </span>
      </button>
      {on ? (
        <span className="hidden text-caption text-ink-3 md:inline">Private display, on</span>
      ) : null}
      {wide ? (
        <LazyConfirmDialog
          open={confirming}
          onOpenChange={setConfirming}
          title="Show amounts and names?"
          cancelLabel="Keep hidden"
          confirmLabel="Show"
          onConfirm={confirmShow}
          safePrimary
        />
      ) : (
        <LazySheet open={confirming} onOpenChange={setConfirming} title="Show amounts and names?">
          <div className="flex flex-col gap-3">
            <button type="button" onClick={() => setConfirming(false)} className={buttonVariants({ variant: 'primary', block: true })}>
              Keep hidden
            </button>
            <button type="button" onClick={confirmShow} className={buttonVariants({ variant: 'secondary', block: true })}>
              Show
            </button>
          </div>
        </LazySheet>
      )}
    </>
  );
}

export function TopBarControls({ role, privateDisplay, approvals, onLock }: TopBarControlsProps) {
  const count = approvals?.count;
  const approvalsName = count !== undefined && count > 0 ? `Approvals, ${count} waiting` : 'Approvals';
  return (
    <div className="flex items-center gap-1 xl:gap-2">
      {role}
      {privateDisplay !== undefined ? <PrivateDisplayToggle {...privateDisplay} /> : null}
      {approvals !== undefined ? (
        <button
          type="button"
          aria-label={approvalsName}
          aria-current={approvals.current === true ? 'page' : undefined}
          onClick={approvals.onOpen}
          className={cn(controlClass, approvals.current === true && 'bg-card text-ink shadow-card')}
        >
          <TrayIcon aria-hidden="true" weight={approvals.current === true ? 'fill' : 'regular'} />
          <span className="hidden xl:inline">Approvals</span>
          {count !== undefined && count > 0 ? (
            <span
              aria-hidden="true"
              className="figures absolute top-1 right-1 flex h-4 min-w-4 items-center justify-center rounded-pill bg-ink px-1 text-caption text-ink-inverse xl:static xl:h-5 xl:min-w-5"
            >
              {count}
            </span>
          ) : null}
        </button>
      ) : null}
      {onLock !== undefined ? (
        <button type="button" aria-label="Lock" onClick={onLock} className={controlClass}>
          <LockSimpleIcon aria-hidden="true" />
          <span className="hidden xl:inline">Lock</span>
        </button>
      ) : null}
    </div>
  );
}
