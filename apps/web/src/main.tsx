import { createRoot } from 'react-dom/client';
import { App } from './app.js';
import { HttpTransport } from './transport.js';
import './theme.css';

const baseUrl = (import.meta.env['VITE_SERVICE_URL'] as string | undefined) ?? 'http://127.0.0.1:8787';
const rootEl = document.getElementById('root');
if (rootEl !== null) {
  createRoot(rootEl).render(<App transport={new HttpTransport(baseUrl)} />);
}
