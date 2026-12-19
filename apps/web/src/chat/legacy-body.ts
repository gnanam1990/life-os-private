import { cn } from '../components/ui/cn.js';

// Screens written before the kit (case tabs, Library pages) render plain HTML: headings, forms,
// labels, inputs and buttons with no classes. This wrapper gives them the kit's type, controls and
// rhythm from one place, so they read as part of the same app inside the canvas and the thread
// column. Their markup and behaviour stay as they are; move a screen to the kit to drop it.
export const LEGACY_BODY = cn(
  'min-w-0 text-body text-ink',
  '[&_h1]:mb-4 [&_h1]:text-title-sm [&_h1]:text-ink',
  '[&_h2]:mt-6 [&_h2]:mb-3 [&_h2]:text-section [&_h2]:text-ink',
  '[&_h3]:mt-4 [&_h3]:mb-2 [&_h3]:text-card-title [&_h3]:text-ink',
  '[&_p]:my-2 [&_p]:max-w-prose [&_small]:text-small [&_small]:text-ink-2',
  '[&_ul]:my-2 [&_ul]:flex [&_ul]:flex-col [&_ul]:gap-2 [&_li]:min-w-0',
  '[&_table]:w-full [&_table]:text-small [&_th]:py-2 [&_th]:pr-3 [&_th]:text-left [&_th]:font-medium [&_th]:text-ink-2 [&_td]:border-t [&_td]:border-line [&_td]:py-2 [&_td]:pr-3',
  '[&_form]:my-4 [&_form]:flex [&_form]:flex-col [&_form]:gap-3 [&_form]:rounded-card [&_form]:border [&_form]:border-line [&_form]:bg-card [&_form]:p-4 md:[&_form]:p-6',
  '[&_label]:flex [&_label]:flex-col [&_label]:gap-1.5 [&_label]:text-small [&_label]:font-medium [&_label]:text-ink',
  '[&_input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file])]:h-11 [&_input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file])]:w-full',
  '[&_input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file])]:rounded-input [&_input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file])]:border',
  '[&_input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file])]:border-line-strong [&_input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file])]:bg-card',
  '[&_input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file])]:px-3 [&_input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file])]:text-body [&_input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file])]:font-normal',
  '[&_select]:h-11 [&_select]:rounded-input [&_select]:border [&_select]:border-line-strong [&_select]:bg-card [&_select]:px-3 [&_select]:text-body',
  '[&_textarea]:min-h-24 [&_textarea]:rounded-input [&_textarea]:border [&_textarea]:border-line-strong [&_textarea]:bg-card [&_textarea]:p-3 [&_textarea]:text-body [&_textarea]:font-normal',
  '[&_input[type=range]]:w-full [&_input[type=range]]:accent-ink',
  '[&_button:not([data-kit])]:inline-flex [&_button:not([data-kit])]:h-11 [&_button:not([data-kit])]:items-center [&_button:not([data-kit])]:justify-center [&_button:not([data-kit])]:self-start',
  '[&_button:not([data-kit])]:rounded-pill [&_button:not([data-kit])]:border [&_button:not([data-kit])]:border-secondary-border [&_button:not([data-kit])]:bg-secondary',
  '[&_button:not([data-kit])]:px-5 [&_button:not([data-kit])]:text-body [&_button:not([data-kit])]:font-medium [&_button:not([data-kit])]:text-secondary-ink',
  '[&_button:not([data-kit])]:transition-colors [&_button:not([data-kit])]:duration-(--lo-dur-2) [&_button:not([data-kit]):hover]:bg-secondary-hover',
  '[&_button:disabled]:opacity-40 [&_form_button[type=submit]]:border-primary-border [&_form_button[type=submit]]:bg-primary [&_form_button[type=submit]]:text-primary-ink',
  '[&_a]:underline [&_a]:underline-offset-4',
  // A screen's own skip link stays for keyboards but shows only on focus (the shell has one).
  '[&_a[href^="#"]:not([href^="#/"]):not(:focus)]:sr-only',
  '[&_section]:my-4 [&_nav_ul]:flex-row [&_nav_ul]:flex-wrap',
);
