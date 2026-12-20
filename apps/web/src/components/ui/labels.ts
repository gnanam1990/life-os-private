import {
  ApproximateEqualsIcon,
  CheckCircleIcon,
  CircleDashedIcon,
  ClockIcon,
  EyeIcon,
  MinusCircleIcon,
  PencilSimpleLineIcon,
  WarningIcon,
  type Icon,
} from '@phosphor-icons/react';

// The five value labels and five scenario states of 04-UIUX-SPEC 2.5 and 2.6.
// Each has a word, an icon shape and an icon colour class. The word is always
// shown in ink; only the icon takes the colour. Change a word or icon here and
// every screen follows.

/** Said under every remaining amount, so a bare figure always reads as what is left. */
export const LEFT_OF_BUDGET = 'Left of budget after this';

/** Contract values, as in @lifeos/contracts (`label` enums). */
export type ValueLabelKind = 'observed' | 'owner_entered' | 'estimated' | 'missing' | 'stale';

/** Contract values of a scenario state. */
export type ScenarioState = 'fits' | 'fits_tight' | 'shortfall' | 'incomplete' | 'stale';

export interface LabelMeta {
  readonly word: string;
  readonly icon: Icon;
  /** Tailwind text-colour class for the icon only. */
  readonly iconClass: string;
}

export const VALUE_LABELS: Readonly<Record<ValueLabelKind, LabelMeta>> = {
  observed: { word: 'Observed', icon: EyeIcon, iconClass: 'text-label-observed' },
  owner_entered: { word: 'Owner-entered', icon: PencilSimpleLineIcon, iconClass: 'text-label-owner-entered' },
  estimated: { word: 'Estimated', icon: ApproximateEqualsIcon, iconClass: 'text-label-estimated' },
  missing: { word: 'Missing', icon: CircleDashedIcon, iconClass: 'text-label-missing' },
  stale: { word: 'Stale', icon: ClockIcon, iconClass: 'text-label-stale' },
};

export interface StateMeta extends LabelMeta {
  /** CSS colour of the bar fill. */
  readonly fill: string;
  /** CSS colour of the 1px bar outline and pattern lines. */
  readonly ink: string;
  readonly pattern: 'solid' | 'diagonal' | 'crossed' | 'dashed-outline' | 'half';
}

export const SCENARIO_STATES: Readonly<Record<ScenarioState, StateMeta>> = {
  fits: {
    word: 'Fits',
    icon: CheckCircleIcon,
    iconClass: 'text-state-fits',
    fill: 'var(--lo-state-fits-fill)',
    ink: 'var(--lo-state-fits)',
    pattern: 'solid',
  },
  fits_tight: {
    word: 'Fits, tight',
    icon: WarningIcon,
    iconClass: 'text-state-fits-tight',
    fill: 'var(--lo-state-fits-tight-fill)',
    ink: 'var(--lo-state-fits-tight)',
    pattern: 'diagonal',
  },
  shortfall: {
    word: 'Shortfall',
    icon: MinusCircleIcon,
    iconClass: 'text-state-shortfall',
    fill: 'var(--lo-state-shortfall-fill)',
    ink: 'var(--lo-state-shortfall)',
    pattern: 'crossed',
  },
  incomplete: {
    word: 'Incomplete',
    icon: CircleDashedIcon,
    iconClass: 'text-state-incomplete',
    fill: 'var(--lo-state-incomplete-fill)',
    ink: 'var(--lo-state-incomplete)',
    pattern: 'dashed-outline',
  },
  stale: {
    word: 'Stale',
    icon: ClockIcon,
    iconClass: 'text-state-stale',
    fill: 'var(--lo-state-stale-fill)',
    ink: 'var(--lo-state-stale)',
    pattern: 'half',
  },
};
