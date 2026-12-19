import { expect, it } from 'vitest';
import { appName } from '../index.js';

it('app loads', () => {
  expect(appName).toBe('@lifeos/app-desktop');
});
