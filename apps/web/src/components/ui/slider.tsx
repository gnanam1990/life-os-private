import { useId } from 'react';
import { Slider as SliderPrimitive } from 'radix-ui';
import { cn } from './cn.js';
import { Input } from './input.js';

// Slider: 4px raised track, ink range, 20px thumb with a strong hairline ring.
// Arrow keys move one step, Page Up/Down ten, Home/End to the ends. Dragging
// always has another way: SliderField pairs it with a number field.

export interface SliderProps {
  value: number;
  onValueChange: (value: number) => void;
  /** Called when the owner lets go or stops pressing keys (announce here). */
  onValueCommit?: ((value: number) => void) | undefined;
  min: number;
  max: number;
  step?: number | undefined;
  /** Accessible name when not inside SliderField. */
  label?: string | undefined;
  labelledBy?: string | undefined;
  /** Spoken value, e.g. "640.00 INR". */
  valueText?: ((value: number) => string) | undefined;
  disabled?: boolean | undefined;
  className?: string | undefined;
}

export function Slider({
  value,
  onValueChange,
  onValueCommit,
  min,
  max,
  step = 1,
  label,
  labelledBy,
  valueText,
  disabled,
  className,
}: SliderProps) {
  return (
    <SliderPrimitive.Root
      value={[value]}
      onValueChange={(v) => onValueChange(v[0] ?? value)}
      {...(onValueCommit !== undefined ? { onValueCommit: (v: number[]) => onValueCommit(v[0] ?? value) } : {})}
      min={min}
      max={max}
      step={step}
      {...(disabled !== undefined ? { disabled } : {})}
      className={cn(
        'relative flex h-11 w-full touch-none items-center select-none data-[disabled]:opacity-40',
        className,
      )}
    >
      <SliderPrimitive.Track className="relative h-1 grow overflow-hidden rounded-pill bg-raised">
        <SliderPrimitive.Range className="absolute h-full bg-ink" />
      </SliderPrimitive.Track>
      <SliderPrimitive.Thumb
        aria-label={label}
        aria-labelledby={labelledBy}
        aria-valuetext={valueText?.(value)}
        className={cn(
          'block size-5 rounded-pill border border-line-strong bg-card shadow-card',
          'transition-[box-shadow,transform] duration-(--lo-dur-1) ease-out active:scale-98',
          'dark:bg-ink',
        )}
      />
    </SliderPrimitive.Root>
  );
}

export interface SliderFieldProps extends Omit<SliderProps, 'label' | 'labelledBy'> {
  label: string;
  /** Unit shown after the number field, e.g. the currency code. */
  unit?: string | undefined;
}

/** Slider plus a number field that edit the same value. */
export function SliderField({ label, unit, ...slider }: SliderFieldProps) {
  const id = useId();
  const labelId = `slider-${id}-label`;
  const inputId = `slider-${id}-input`;
  return (
    <div className="flex flex-col gap-1.5">
      <label id={labelId} htmlFor={inputId} className="text-small font-medium text-ink">
        {label}
      </label>
      <div className="flex items-center gap-4">
        <Slider {...slider} labelledBy={labelId} className="flex-1" />
        <div className="flex items-center gap-2">
          <Input
            id={inputId}
            type="number"
            inputMode="decimal"
            className="w-28 text-right"
            value={slider.value}
            min={slider.min}
            max={slider.max}
            step={slider.step ?? 1}
            disabled={slider.disabled}
            onChange={(e) => {
              const next = Number(e.target.value);
              if (Number.isFinite(next)) slider.onValueChange(Math.min(slider.max, Math.max(slider.min, next)));
            }}
            onBlur={() => slider.onValueCommit?.(slider.value)}
          />
          {unit !== undefined ? <span className="text-small text-ink-2">{unit}</span> : null}
        </div>
      </div>
    </div>
  );
}
