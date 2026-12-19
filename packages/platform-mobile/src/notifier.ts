import type { Notifier } from '@lifeos/contracts';
import { notificationId } from './binary.js';

export interface LocalNotificationsLike {
  schedule(options: {
    notifications: { id: number; title: string; body: string; extra?: unknown }[];
  }): Promise<unknown>;
}

export class MobileNotifier implements Notifier {
  constructor(private readonly notifications: LocalNotificationsLike) {}

  async notify(note: { id: string; title: string; body: string; route: string }): Promise<void> {
    await this.notifications.schedule({
      notifications: [
        {
          id: notificationId(note.id),
          title: note.title,
          body: note.body,
          extra: { route: note.route },
        },
      ],
    });
  }
}
