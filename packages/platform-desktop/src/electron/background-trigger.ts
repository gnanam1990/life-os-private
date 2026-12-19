// A timer in the tray process plus a wake event. The trigger fires the watch
// scheduler even when the window is closed.

export type TickHandler = (at: string) => void;

export class BackgroundTrigger {
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor(
    private readonly onTick: TickHandler,
    private readonly intervalMs = 60_000,
  ) {}

  start(now: () => string = () => new Date().toISOString()): void {
    if (this.timer !== null) return; // idempotent
    this.timer = setInterval(() => this.onTick(now()), this.intervalMs);
  }

  wake(now: () => string = () => new Date().toISOString()): void {
    this.onTick(now());
  }

  stop(): void {
    if (this.timer === null) return;
    clearInterval(this.timer);
    this.timer = null;
  }

  get running(): boolean {
    return this.timer !== null;
  }
}
