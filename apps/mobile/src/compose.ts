import type { Ports } from '@lifeos/contracts';
import { createLifeOs, type LifeOs } from '@lifeos/app-core';

// Composition root for the phone shell. The caller supplies host ports; the
// application core itself is exactly the same object the desktop and service
// hosts run. There is no server boundary inside the app.
export function composeMobile(ports: Ports): LifeOs {
  return createLifeOs(ports);
}
