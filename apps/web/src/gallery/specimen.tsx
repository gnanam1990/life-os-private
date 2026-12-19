import type { ReactNode } from 'react';
import type { Money } from '@lifeos/core';
import { cn } from '../components/ui/cn.js';

// Gallery helpers. Development only (see main.tsx). Each specimen renders its
// content twice, in the light and the dark theme, side by side (stacked on a
// phone), so a token change can be judged in both at once. Overlays (dialogs,
// menus, sheets, toasts) open at the page level and follow the page theme:
// switch it with the Theme control in the sidebar or the More sheet.

export function GallerySection({ id, title, intro, children }: { id: string; title: string; intro: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="mb-12 scroll-mt-20">
      <h2 id={`${id}-title`} className="text-section text-ink">
        {title}
      </h2>
      <p className="mt-1 mb-4 max-w-prose text-small text-ink-2">{intro}</p>
      <div className="flex flex-col gap-6">{children}</div>
    </section>
  );
}

export function Specimen({
  title,
  note,
  children,
  single = false,
  stacked = false,
}: {
  title: string;
  note?: string;
  children: ReactNode;
  /** Light only (overlays follow the page theme). */
  single?: boolean;
  /** Light above dark at full width, for wide components. */
  stacked?: boolean;
}) {
  return (
    <div className="flex flex-col gap-2">
      <h3 className="text-small font-medium text-ink">
        {title}
        {note !== undefined ? <span className="ml-2 font-normal text-ink-3">{note}</span> : null}
      </h3>
      <div className={cn('grid gap-3', !single && !stacked && 'xl:grid-cols-2')}>
        <ThemePanel theme="light">{children}</ThemePanel>
        {single ? null : <ThemePanel theme="dark">{children}</ThemePanel>}
      </div>
    </div>
  );
}

function ThemePanel({ theme, children }: { theme: 'light' | 'dark'; children: ReactNode }) {
  return (
    <div data-theme={theme} className="min-w-0 rounded-card border border-line bg-page p-4 text-ink">
      <p className="mb-3 text-caption text-ink-3">{theme === 'light' ? 'Light' : 'Dark'}</p>
      {children}
    </div>
  );
}

export function Row({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('flex flex-wrap items-center gap-3', className)}>{children}</div>;
}

/** Money for specimens. The kit formats it with formatMoney from the core. */
export function inr(amountMinor: number): Money {
  return { amountMinor, currency: 'INR' };
}
