import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { z } from 'zod';
import type { ZodType } from 'zod';
import * as contracts from '../index.js';

const schemasDir = join(process.cwd(), 'docs/build-pack/08-reference/schemas');

interface JsonSchemaShape {
  properties?: Record<string, unknown>;
  required?: string[];
}

function exportName(name: string): string {
  return name
    .split('-')
    .map((w) => w[0]!.toUpperCase() + w.slice(1))
    .join('');
}

const files = readdirSync(schemasDir).filter((f) => f.endsWith('.json'));

for (const file of files) {
  const name = file.replace('.json', '');
  it(`${name}: zod export matches the pack schema field by field`, () => {
    const reference = JSON.parse(readFileSync(join(schemasDir, file), 'utf8')) as JsonSchemaShape;
    const schema = (contracts as unknown as Record<string, ZodType<unknown>>)[exportName(name) + 'Schema'];
    expect(schema, `missing export for ${name}`).toBeDefined();
    const exported = z.toJSONSchema(schema as z.core.$ZodType) as unknown as JsonSchemaShape;

    if (reference.properties) {
      // Contract changes are additive (AGENTS.md section 7): every pack field must be
      // present, and extra optional fields are allowed.
      const exportedProps = Object.keys(exported.properties ?? {});
      for (const prop of Object.keys(reference.properties)) {
        expect(exportedProps, `${name} missing pack field ${prop}`).toContain(prop);
      }
      const exportedRequired = exported.required ?? [];
      for (const req of reference.required ?? []) {
        expect(exportedRequired, `${name} pack field ${req} must stay required`).toContain(req);
      }
      for (const req of exportedRequired) {
        expect(
          Object.keys(reference.properties),
          `${name} requires unknown field ${req}`,
        ).toContain(req);
      }
    }
  });
}
