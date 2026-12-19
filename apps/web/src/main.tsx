import { createRoot } from 'react-dom/client';
import { IpcTransport, type IpcBridge } from '@lifeos/platform-desktop/electron';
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
const transport: Transport = bridge !== undefined ? new IpcTransport(bridge) : new HttpTransport(baseUrl, sessionToken);
const rootEl = document.getElementById('root');
if (rootEl !== null) {
  createRoot(rootEl).render(<App transport={transport} />);
}
