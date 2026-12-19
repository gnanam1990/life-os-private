import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import type { z } from 'zod';
import * as contracts from '../index.js';

const examplesDir = join(
  process.cwd(),
  'docs/build-pack/08-reference/schemas/examples',
);

function schemaFor(name: string): z.ZodTypeAny {
  const exportName =
    name
      .split('-')
      .map((w) => w[0]!.toUpperCase() + w.slice(1))
      .join('') + 'Schema';
  const schema = (contracts as unknown as Record<string, z.ZodTypeAny>)[exportName];
  if (!schema) throw new Error(`no exported schema ${exportName} for ${name}`);
  return schema;
}

const files = readdirSync(examplesDir).filter((f) => f.endsWith('.example.json'));

it('every schema has an example file', () => {
  expect(files.length).toBe(41);
});

for (const file of files) {
  const name = file.replace('.example.json', '');
  it(`${name}: example parses and re-serialises unchanged`, () => {
    const raw = readFileSync(join(examplesDir, file), 'utf8');
    const parsed = schemaFor(name).parse(JSON.parse(raw));
    expect(JSON.stringify(parsed)).toBe(JSON.stringify(JSON.parse(raw)));
  });
}
