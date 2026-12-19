import { cloneElement, isValidElement, useId, type ReactElement, type ReactNode } from 'react';
import { WarningIcon } from '@phosphor-icons/react';
import { cn } from './cn.js';

// Field: label above, control, then help or error text below. Wires the ids so
// the control is named by the label and described by the help/error text
// (aria-describedby), and sets aria-invalid when there is an error.
//
//   <Field label="Model number" help="As printed on the plate" labelAside={<ValueLabel label="observed" />}>
//     <Input />
//   </Field>

interface ControlProps {
  id?: string | undefined;
  'aria-describedby'?: string | undefined;
  'aria-invalid'?: boolean | undefined;
}

export interface FieldProps {
  label: ReactNode;
  children: ReactElement<ControlProps>;
  help?: ReactNode | undefined;
  error?: ReactNode | undefined;
  /** Shown to the right of the label, e.g. a ValueLabel. */
  labelAside?: ReactNode | undefined;
  /** Visible "Optional" after the label. */
  optional?: boolean | undefined;
  className?: string | undefined;
}

export function Field({ label, children, help, error, labelAside, optional = false, className }: FieldProps) {
  const autoId = useId();
  const id = children.props.id ?? `field-${autoId}`;
  const helpId = help !== undefined ? `${id}-help` : undefined;
  const errorId = error !== undefined ? `${id}-error` : undefined;
  const describedBy = [errorId, helpId].filter(Boolean).join(' ') || undefined;
  const control = isValidElement(children)
    ? cloneElement(children, {
        id,
        'aria-describedby': describedBy,
        ...(error !== undefined ? { 'aria-invalid': true } : {}),
      })
    : children;

  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label htmlFor={id} className="text-small font-medium text-ink">
          {label}
          {optional ? <span className="ml-1 font-normal text-ink-3">Optional</span> : null}
        </label>
        {labelAside}
      </div>
      {control}
      {error !== undefined ? (
        <p id={errorId} className="flex items-start gap-1 text-small text-ink">
          <WarningIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-danger" />
          {error}
        </p>
      ) : null}
      {help !== undefined ? (
        <p id={helpId} className="text-small text-ink-2">
          {help}
        </p>
      ) : null}
    </div>
  );
}
