import { createRoot } from 'react-dom/client';
import { App } from './app.js';
import { HttpTransport } from './transport.js';
import './theme.css';

const baseUrl = (import.meta.env['VITE_SERVICE_URL'] as string | undefined) ?? 'http://127.0.0.1:8787';
// The service mints the session token at launch (M09). The desktop/mobile
// shells inject it at runtime through a global before the bundle loads; in
// dev it comes from VITE_SESSION_TOKEN. A production build never carries one
// in its JavaScript.
const injected = (globalThis as { __LIFEOS_SESSION_TOKEN__?: string }).__LIFEOS_SESSION_TOKEN__;
const sessionToken = injected ?? (import.meta.env.DEV ? (import.meta.env['VITE_SESSION_TOKEN'] as string | undefined) : undefined);
const rootEl = document.getElementById('root');
if (rootEl !== null) {
  createRoot(rootEl).render(<App transport={new HttpTransport(baseUrl, sessionToken)} />);
}
