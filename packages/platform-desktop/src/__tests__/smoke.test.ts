import { expect, it } from 'vitest';
import { packageName } from '../index.js';

it('package loads', () => {
  expect(packageName).toBe('@lifeos/platform-desktop');
});
