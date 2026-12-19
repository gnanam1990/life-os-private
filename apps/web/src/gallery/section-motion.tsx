import { useState, type CSSProperties } from 'react';
import { ArrowClockwiseIcon } from '@phosphor-icons/react';
import { Button } from '../components/ui/button.js';
import { Card, type CardSize } from '../components/ui/card.js';
import { BrandMark, BrandTile } from '../components/brand-mark.js';
import { GallerySection, Specimen } from './specimen.js';

// Motion and card sizes (DECISIONS D-motion, D-card-sizes). "Replay" remounts each specimen so
// its entrance runs again; with reduce-motion on, everything appears at once.

const TOKENS = [
  ['--lo-dur-1', '100ms', 'press, hover'],
  ['--lo-dur-2', '160ms', 'colour, menus'],
  ['--lo-dur-3', '240ms', 'cards, panels, route'],
  ['--lo-dur-4', '320ms', 'theme, canvas'],
  ['--lo-stagger', '40ms', 'between parts, six steps at most'],
] as const;

const SIZES: readonly CardSize[] = ['compact', 'standard', 'wide'];

export function MotionSection() {
  const [run, setRun] = useState(0);
  return (
    <GallerySection id="motion" title="Motion and card sizes" intro="Transform and opacity only. Amounts never count between values; sealed cards never bounce.">
      <div>
        <Button size="sm" variant="secondary" icon={<ArrowClockwiseIcon aria-hidden="true" />} onClick={() => setRun((n) => n + 1)}>
          Replay
        </Button>
      </div>
      <Specimen title="Tokens" single>
        <dl className="grid grid-cols-[auto_auto_1fr] gap-x-6 gap-y-2 text-small">
          {TOKENS.map(([name, value, use]) => (
            <div key={name} className="contents">
              <dt className="font-mono text-ink">{name}</dt>
              <dd className="figures text-ink-2">{value}</dd>
              <dd className="text-ink-2">{use}</dd>
            </div>
          ))}
        </dl>
      </Specimen>
      <Specimen title="A reply arriving: message, then its parts in a stagger" single>
        <div key={`reply-${run}`} className="flex animate-rise-in gap-3">
          <BrandTile className="mt-0.5 size-7 rounded-chip" />
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            {[0, 1, 2].map((i) => (
              <div key={i} className="animate-part-in stagger" style={{ '--i': i } as CSSProperties}>
                <Card size="compact">Part {i + 1}</Card>
              </div>
            ))}
            <div className="flex gap-2">
              {['Compare', 'Decide'].map((label, i) => (
                <Button key={label} size="sm" variant="secondary" className="animate-choice-in stagger" style={{ '--i': i + 3 } as CSSProperties}>
                  {label}
                </Button>
              ))}
            </div>
          </div>
        </div>
      </Specimen>
      <Specimen title="Card sizes" single>
        <div className="flex flex-col gap-3">
          {SIZES.map((size) => (
            <Card key={`${size}-${run}`} size={size} className="animate-route-in">
              <p className="text-small text-ink-2">{size}</p>
            </Card>
          ))}
        </div>
      </Specimen>
      <Specimen title="Brand mark" single>
        <div className="flex items-center gap-4 text-ink">
          <BrandMark className="size-10" />
          <BrandTile className="size-10 rounded-chip" />
          <BrandTile className="size-6" />
        </div>
      </Specimen>
    </GallerySection>
  );
}
