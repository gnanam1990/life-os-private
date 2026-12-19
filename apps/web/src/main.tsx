import { createRoot } from 'react-dom/client';
import { App } from './app.js';
import { HttpTransport } from './transport.js';
import './theme.css';

const baseUrl = (import.meta.env['VITE_SERVICE_URL'] as string | undefined) ?? 'http://127.0.0.1:8787';
// The service mints the session token at launch (M09) and the desktop/mobile
// shells inject it; in dev it comes from VITE_SESSION_TOKEN. A production
// build must never carry one: the token would ship in the JavaScript.
const sessionToken = import.meta.env.DEV ? (import.meta.env['VITE_SESSION_TOKEN'] as string | undefined) : undefined;
const rootEl = document.getElementById('root');
if (rootEl !== null) {
  createRoot(rootEl).render(<App transport={new HttpTransport(baseUrl, sessionToken)} />);
}
