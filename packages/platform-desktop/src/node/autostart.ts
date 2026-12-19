import { existsSync, mkdirSync, writeFileSync, unlinkSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

// SERVICE_AUTOSTART=1 registers start at login; removing it is idempotent.
// macOS: a LaunchAgent plist. Linux: an XDG autostart desktop entry.
// Windows: electron's login-item settings (handled in the electron layer).

export interface Autostart {
  install(label: string, program: string): void;
  remove(label: string): void;
  installed(label: string): boolean;
}

function launchAgentPath(home: string, label: string): string {
  return join(home, 'Library', 'LaunchAgents', `${label}.plist`);
}

function xdgAutostartPath(home: string, label: string): string {
  return join(home, '.config', 'autostart', `${label}.desktop`);
}

export class PosixAutostart implements Autostart {
  private readonly platform: string;
  private readonly home: string;

  constructor(platform: string, home?: string) {
    this.platform = platform;
    this.home = home ?? homedir();
  }

  private path(label: string): string {
    return this.platform === 'darwin' ? launchAgentPath(this.home, label) : xdgAutostartPath(this.home, label);
  }

  install(label: string, program: string): void {
    const target = this.path(label);
    mkdirSync(join(target, '..'), { recursive: true });
    if (existsSync(target)) return; // idempotent
    const contents =
      this.platform === 'darwin'
        ? `<?xml version="1.0" encoding="UTF-8"?>\n<plist version="1.0"><dict><key>Label</key><string>${label}</string><key>ProgramArguments</key><array><string>${program}</string></array><key>RunAtLoad</key><true/></dict></plist>\n`
        : `[Desktop Entry]\nType=Application\nName=${label}\nExec=${program}\nX-GNOME-Autostart-enabled=true\n`;
    writeFileSync(target, contents, 'utf8');
  }

  remove(label: string): void {
    const target = this.path(label);
    if (existsSync(target)) unlinkSync(target); // idempotent
  }

  installed(label: string): boolean {
    return existsSync(this.path(label));
  }
}
