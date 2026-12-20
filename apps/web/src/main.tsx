import { createRoot } from 'react-dom/client';
import type { IpcBridge } from '@lifeos/platform-desktop/electron';
import { App } from './app.js';
import { HttpTransport, type Transport } from './transport.js';
import './theme.css';

const baseUrl = (import.meta.env['VITE_SERVICE_URL'] as string | undefined) ?? 'http://127.0.0.1:8787';
// Inside the desktop shell the page talks to the main process over the
// context bridge; no network port is opened. In the browser the service
// mints the session token at launch (M09) and injects it through a global;
// in dev it comes from VITE_SESSION_TOKEN. A production build never carries
// one in its JavaScript.
const bridge = (globalThis as { lifeosBridge?: IpcBridge }).lifeosBridge;
const injected = (globalThis as { __LIFEOS_SESSION_TOKEN__?: string }).__LIFEOS_SESSION_TOKEN__;
const sessionToken = injected ?? (import.meta.env.DEV ? (import.meta.env['VITE_SESSION_TOKEN'] as string | undefined) : undefined);

// The owner has exactly one local vault on a device. Its id is generated once
// and kept in localStorage; the vault itself is created by the service on
// first write. The id is a random token, not a credential.
const CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
function newUlid(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(20));
  let bits = '';
  for (const b of bytes) bits += b.toString(2).padStart(8, '0');
  let out = '';
  for (let i = 0; i < 26; i++) out += CROCKFORD[Number.parseInt(bits.slice(i * 5, i * 5 + 5), 2)];
  return out;
}
function ownerVaultId(): string {
  const stored = localStorage.getItem('lifeos.vaultId');
  if (stored !== null && /^vault_[0-9A-HJKMNP-TV-Z]{26}$/.test(stored)) return stored;
  const fresh = `vault_${newUlid()}`;
  localStorage.setItem('lifeos.vaultId', fresh);
  return fresh;
}
const vaultId = ownerVaultId();

// The desktop transport (and the contract schemas it checks frames with) loads only inside the
// desktop shell, from local files; the browser build's first paint does not carry it.
async function desktopTransport(desktopBridge: IpcBridge): Promise<Transport> {
  const { IpcTransport } = await import('@lifeos/platform-desktop/electron');
  return new IpcTransport(desktopBridge, vaultId);
}

const rootEl = document.getElementById('root');
if (rootEl !== null) {
  const root = createRoot(rootEl);
  // The component gallery exists only in development builds: in a production
  // build `import.meta.env.DEV` is false, so this branch and the gallery
  // chunk are removed by the bundler.
  if (import.meta.env.DEV && window.location.pathname === '/__gallery') {
    void import('./gallery/index.js').then(({ Gallery }) => root.render(<Gallery />));
  } else if (bridge !== undefined) {
    void desktopTransport(bridge).then(
      (transport) => {
        root.render(<App transport={transport} />);
        // The local model setup prompt: its own chunk, loaded only in the desktop app.
        void import('./features/model-setup/launch.js');
      },
      () => root.render(<p role="alert">The desktop app could not start its connection. Restart the app.</p>),
    );
  } else {
    root.render(<App transport={new HttpTransport(baseUrl, sessionToken, vaultId)} />);
  }
}
