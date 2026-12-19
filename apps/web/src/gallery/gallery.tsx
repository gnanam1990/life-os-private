import { useState } from 'react';
import {
  CardsIcon,
  ChatCircleIcon,
  CursorClickIcon,
  LayoutIcon,
  PaletteIcon,
  StackIcon,
  TableIcon,
  TagIcon,
  TextboxIcon,
  SparkleIcon,
  WarningCircleIcon,
} from '@phosphor-icons/react';
import { AppShell, PageHeader, TopBarControls, type ShellNavItem } from '../components/app-shell/index.js';
import { PrivateDisplayContext } from '../private-display.js';
import { toast } from '../components/ui/toast.js';
import { TokensSection } from './section-tokens.js';
import { ActionsSection, SurfacesSection } from './section-actions.js';
import { LabelsSection } from './section-labels.js';
import { FormsSection } from './section-forms.js';
import { OverlaysSection } from './section-overlays.js';
import { DataSection } from './section-data.js';
import { FeedbackSection, PagePartsSection } from './section-feedback.js';
import { ChatSection } from './section-chat.js';
import { MotionSection } from './section-motion.js';

// Component gallery: every kit component in its states, light and dark.
// Development builds only: open http://localhost:5173/__gallery after
// `pnpm dev`. It is rendered inside the real AppShell, so the frame itself
// (sidebar, rail, tab bar, More sheet, top-bar controls, theme) can be checked
// at 375, 768 and 1440 too. Nothing here ships in a production build.

const SECTIONS: readonly ShellNavItem[] = [
  { id: 'tokens', label: 'Tokens', icon: PaletteIcon },
  { id: 'actions', label: 'Buttons', icon: CursorClickIcon },
  { id: 'surfaces', label: 'Surfaces', icon: CardsIcon },
  { id: 'labels', label: 'Labels', icon: TagIcon },
  { id: 'forms', label: 'Forms', icon: TextboxIcon },
  { id: 'overlays', label: 'Overlays', icon: StackIcon },
  { id: 'data', label: 'Data', icon: TableIcon },
  { id: 'feedback', label: 'States', icon: WarningCircleIcon },
  { id: 'chat', label: 'Conversation', icon: ChatCircleIcon },
  { id: 'motion', label: 'Motion', icon: SparkleIcon },
  { id: 'page', label: 'Page', icon: LayoutIcon },
];

export function Gallery() {
  const [current, setCurrent] = useState('tokens');
  const [privateDisplay, setPrivateDisplay] = useState(false);
  const go = (id: string) => {
    setCurrent(id);
    document.getElementById(id)?.scrollIntoView({ block: 'start' });
  };
  return (
    <PrivateDisplayContext.Provider value={privateDisplay}>
      <AppShell
        nav={SECTIONS.slice(0, 6)}
        secondaryNav={SECTIONS.slice(6)}
        phoneTabs={['tokens', 'actions', 'data']}
        current={current}
        onNavigate={go}
        title="Gallery"
        primaryAction={{ label: 'Show a toast', onSelect: () => toast('Saved.') }}
        controls={
          <TopBarControls
            privateDisplay={{ on: privateDisplay, onChange: setPrivateDisplay }}
            approvals={{ onOpen: () => toast('Approvals opens screen 16.'), count: 2 }}
            onLock={() => toast('Lock applies at once in the app.')}
          />
        }
      >
        <PageHeader
          title="Component gallery"
          context="development only"
          description="Every component of the kit in its states, in the light and the dark theme. Edit styles/tokens.css or a file in components/ui and this page updates."
        />
        <TokensSection />
        <ActionsSection />
        <SurfacesSection />
        <LabelsSection />
        <FormsSection />
        <OverlaysSection />
        <DataSection />
        <FeedbackSection />
        <ChatSection />
        <MotionSection />
        <PagePartsSection />
      </AppShell>
    </PrivateDisplayContext.Provider>
  );
}
