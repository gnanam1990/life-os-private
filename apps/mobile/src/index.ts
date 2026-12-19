export const appName = '@lifeos/app-mobile' as const;

export { composeMobile } from './compose.js';
export { composeMobileNative, composeMobileNativeRuntime, type MobileNativeRuntime } from './native-compose.js';
export { InProcessTransport, type TransportResult } from './transport.js';
export { runMobileCatchUp, type CatchUpResult } from './background.js';
