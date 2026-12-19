import type { BackgroundTrigger } from '@lifeos/contracts';

export interface ListenerHandleLike {
  remove(): Promise<void>;
}

export interface AppLifecycleLike {
  addListener(eventName: 'appStateChange', listenerFunc: (state: { isActive: boolean }) => void): Promise<ListenerHandleLike>;
}

export type MobilePlatform = 'android' | 'ios';

export class MobileBackgroundTrigger implements BackgroundTrigger {
  private handle: ListenerHandleLike | null = null;
  private tickError: unknown = null;

  constructor(
    private readonly app: AppLifecycleLike,
    private readonly platform: MobilePlatform,
  ) {}

  capabilities(): { minIntervalMinutes: number; runsWhenAppClosed: boolean } {
    // Android's minimum periodic work interval is fifteen minutes. iOS uses
    // the same requested interval but grants it at system discretion; a
    // force-closed app is not guaranteed to run.
    return { minIntervalMinutes: 15, runsWhenAppClosed: this.platform === 'android' };
  }

  async start(onTick: () => Promise<void>): Promise<void> {
    // The operating-system runner cannot open the encrypted vault or load the
    // web-view core. Its wake is therefore a measurement signal only; the real
    // watch catch-up runs once when the app is active, as the design's lower
    // rung requires.
    await onTick();
    this.handle = await this.app.addListener('appStateChange', (state) => {
      if (!state.isActive) return;
      onTick().catch((error: unknown) => {
        this.tickError = error;
      });
    });
  }

  lastError(): unknown {
    return this.tickError;
  }

  async stop(): Promise<void> {
    await this.handle?.remove();
    this.handle = null;
  }
}
