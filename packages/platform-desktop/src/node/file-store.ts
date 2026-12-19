import { mkdirSync, renameSync, writeFileSync, readFileSync, existsSync, unlinkSync } from 'node:fs';
import { dirname, join } from 'node:path';

// FileStore: atomic writes (write-then-rename), never a half-written file.
export class FileStore {
  private readonly root: string;

  constructor(root: string) {
    this.root = root;
    mkdirSync(root, { recursive: true });
  }

  write(relPath: string, contents: string): void {
    const target = join(this.root, relPath);
    mkdirSync(dirname(target), { recursive: true });
    const tmp = `${target}.tmp-${process.pid}`;
    writeFileSync(tmp, contents, 'utf8');
    renameSync(tmp, target);
  }

  read(relPath: string): string | null {
    const target = join(this.root, relPath);
    if (!existsSync(target)) return null;
    return readFileSync(target, 'utf8');
  }

  remove(relPath: string): void {
    const target = join(this.root, relPath);
    if (existsSync(target)) unlinkSync(target);
  }
}
