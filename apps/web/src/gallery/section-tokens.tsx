import { GallerySection, Specimen } from './specimen.js';

// Tokens at a glance: the 60/30/10 split, the type scale, radius and depth.
// Every value comes from styles/tokens.css.

const SURFACES = [
  ['page', 'bg-page'],
  ['card', 'bg-card'],
  ['raised', 'bg-raised'],
  ['muted', 'bg-muted'],
  ['chip', 'bg-chip'],
] as const;
const INKS = [
  ['ink', 'bg-ink'],
  ['ink-2', 'bg-ink-2'],
  ['ink-3', 'bg-ink-3'],
  ['line', 'bg-line'],
  ['line-strong', 'bg-line-strong'],
] as const;
const MEANING = [
  ['success', 'bg-success-fill', 'bg-success'],
  ['danger', 'bg-danger-fill', 'bg-danger'],
  ['alert', 'bg-alert-fill', 'bg-alert'],
  ['info', 'bg-info-fill', 'bg-info'],
  ['purple', 'bg-purple-fill', 'bg-purple'],
  ['pink', 'bg-pink-fill', 'bg-pink'],
] as const;
const TYPE = [
  ['text-title', 'Title 32/36 600', 'Today'],
  ['text-section', 'Section 20/28 500', 'Decisions'],
  ['text-figure figures', 'Figure 28/32 500', '1,240.00 INR'],
  ['text-card-title', 'Card 16/24 500', 'Repair or replace the washer'],
  ['text-body', 'Body 16/24 400', 'Saving does not send or buy anything.'],
  ['text-small', 'Small 14/20 400', 'Last checked 2 hours ago'],
  ['text-caption', 'Caption 12/16 500', 'Owner-entered'],
  ['font-mono text-code', 'Code 13/20 mono', 'GET /v1/lookup · model, market'],
] as const;
const RADII = [
  ['tag 6', 'rounded-tag'],
  ['chip 10', 'rounded-chip'],
  ['input 13', 'rounded-input'],
  ['card 16', 'rounded-card'],
  ['panel 19.5', 'rounded-panel'],
  ['pill', 'rounded-pill'],
] as const;

function Swatch({ name, className }: { name: string; className: string }) {
  return (
    <div className="flex flex-col gap-1">
      <span className={`h-10 w-full rounded-chip border border-line ${className}`} />
      <span className="text-caption text-ink-2">{name}</span>
    </div>
  );
}

export function TokensSection() {
  return (
    <GallerySection
      id="tokens"
      title="Tokens"
      intro="60 surfaces, 30 ink, 10 meaning. Status colours appear only on label icons, state icons and envelope bars. Edit styles/tokens.css to change any of these."
    >
      <Specimen title="Surfaces and ink">
        <div className="grid grid-cols-5 gap-2">
          {SURFACES.map(([name, cls]) => (
            <Swatch key={name} name={name} className={cls} />
          ))}
          {INKS.map(([name, cls]) => (
            <Swatch key={name} name={name} className={cls} />
          ))}
        </div>
      </Specimen>
      <Specimen title="Meaning" note="fill (bars) above, ink (icons) below">
        <div className="grid grid-cols-3 gap-2 md:grid-cols-6">
          {MEANING.map(([name, fill, ink]) => (
            <div key={name} className="flex flex-col gap-1">
              <span className={`h-6 rounded-tag ${fill}`} />
              <span className={`h-6 rounded-tag ${ink}`} />
              <span className="text-caption text-ink-2">{name}</span>
            </div>
          ))}
        </div>
      </Specimen>
      <Specimen title="Type" note="Inter (optical sizes) and Geist Mono, bundled">
        <div className="flex flex-col gap-3">
          {TYPE.map(([cls, name, text]) => (
            <div key={name} className="flex flex-col gap-0.5 border-b border-line pb-3 last:border-b-0 last:pb-0">
              <span className="text-caption text-ink-3">{name}</span>
              <span className={`${cls} text-ink`}>{text}</span>
            </div>
          ))}
        </div>
      </Specimen>
      <Specimen title="Radius and depth">
        <div className="grid grid-cols-3 gap-3 md:grid-cols-6">
          {RADII.map(([name, cls]) => (
            <div key={name} className="flex flex-col gap-1">
              <span className={`h-12 border border-line-strong bg-card ${cls}`} />
              <span className="text-caption text-ink-2">{name}</span>
            </div>
          ))}
        </div>
        <div className="mt-4 grid grid-cols-3 gap-6 p-2">
          <div className="flex h-16 items-center justify-center rounded-card bg-card text-caption text-ink-2 shadow-card">card</div>
          <div className="flex h-16 items-center justify-center rounded-card bg-card text-caption text-ink-2 shadow-float">float</div>
          <div className="flex h-16 items-center justify-center rounded-input bg-card text-caption text-ink-2 shadow-sealed">sealed</div>
        </div>
      </Specimen>
    </GallerySection>
  );
}
