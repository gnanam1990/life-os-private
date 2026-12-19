// Desktop notification with no amounts and no personal names in the payload.
// A click opens Today. The Electron Notification primitive is injected so the
// logic is testable without Electron.

export interface NotificationEvent {
  kind: 'watch-target-crossed' | 'watch-updated' | 'case-waiting';
  caseTitle?: string;
  watchLabel?: string;
  amountMinor?: number;
  currency?: string;
}

export interface NotificationPayload {
  title: string;
  body: string;
}

const TITLES: Record<NotificationEvent['kind'], string> = {
  'watch-target-crossed': 'A watch crossed its target',
  'watch-updated': 'A watched price moved',
  'case-waiting': 'A case needs a decision',
};

// Amounts, model numbers and any digit run stay out of the notification:
// notifications pass through the operating system and are not private.
export function buildNotificationPayload(event: NotificationEvent): NotificationPayload {
  return {
    title: TITLES[event.kind],
    body: 'Open Life OS to see the details.',
  };
}

export interface ShowNotification {
  (payload: NotificationPayload, onClick: () => void): void;
}

export class Notifier {
  constructor(
    private readonly show: ShowNotification,
    private readonly openToday: () => void,
  ) {}

  notify(event: NotificationEvent): void {
    this.show(buildNotificationPayload(event), () => this.openToday());
  }
}
