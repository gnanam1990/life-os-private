const MASK = '•••';
const ULID_IDENTIFIER = /\b(?:act|alloc|call|case|comp|dec|ep|ev|grant|led|obs|offer|prof|quote|run|scn|src|trip|vault|watch|ws)_[0-9A-HJKMNP-TV-Z]{26}\b/g;
const HEX_KEY = /\b[0-9a-f]{64}\b/gi;
const PRIVATE_LINK = /https?:\/\/[^\s<>"']+/gi;
const INBOX_PREVIEW = /inbox preview:?[^\n]*/gi;
const AUTHORIZATION = /\b(?:bearer|authorization)\s+[A-Za-z0-9._~+/=-]{12,}\b/gi;

export function sanitizeSharedText(text: string): string {
  return text
    .replace(INBOX_PREVIEW, MASK)
    .replace(PRIVATE_LINK, MASK)
    .replace(HEX_KEY, MASK)
    .replace(ULID_IDENTIFIER, MASK)
    .replace(AUTHORIZATION, MASK);
}

function datePart(exportedAt: string): string {
  return /^\d{4}-\d{2}-\d{2}/.test(exportedAt) ? exportedAt.slice(0, 10) : 'undated';
}

function safeTitleWord(title: string): string {
  const sanitized = sanitizeSharedText(title).replaceAll('•', ' ');
  const words = sanitized.match(/[A-Za-z][A-Za-z0-9-]{1,23}/g) ?? [];
  return (words[0] ?? 'shared').toLowerCase();
}

export function safeExportFilename(title: string, exportedAt: string): string {
  return `lifeos-${safeTitleWord(title)}-export-${datePart(exportedAt)}.txt`;
}

export function safeBackupFilename(exportedAt: string): string {
  return `lifeos-vault-backup-${datePart(exportedAt)}.lifeos-backup`;
}

export interface SharedExport {
  filename: string;
  text: string;
}

export function createSharedExport({
  title,
  body,
  privateDisplay,
  exportedAt,
}: {
  title: string;
  body: string;
  privateDisplay: boolean;
  exportedAt: string;
}): SharedExport {
  return {
    filename: safeExportFilename(title, exportedAt),
    text: privateDisplay ? sanitizeSharedText(body) : body,
  };
}
