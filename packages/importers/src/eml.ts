// .eml import: headers, text body, attachment list. No link is ever followed.

export interface EmlMessage {
  headers: Readonly<Record<string, string>>;
  textBody: string;
  attachments: readonly { filename: string; contentType: string }[];
}

export function parseEml(bytes: Uint8Array): EmlMessage {
  const text = new TextDecoder().decode(bytes);
  const splitAt = text.indexOf('\r\n\r\n');
  const sepLen = 4;
  const headerBlock = splitAt === -1 ? text : text.slice(0, splitAt);
  const body = splitAt === -1 ? '' : text.slice(splitAt + sepLen);
  const headers: Record<string, string> = {};
  let currentKey: string | null = null;
  for (const line of headerBlock.split('\r\n')) {
    if ((line.startsWith(' ') || line.startsWith('\t')) && currentKey !== null) {
      headers[currentKey] = `${headers[currentKey]} ${line.trim()}`;
      continue;
    }
    const colon = line.indexOf(':');
    if (colon === -1) continue;
    currentKey = line.slice(0, colon).trim().toLowerCase();
    headers[currentKey] = line.slice(colon + 1).trim();
  }
  const contentType = headers['content-type'] ?? '';
  const attachments: { filename: string; contentType: string }[] = [];
  let textBody = body;
  const boundaryMatch = /boundary="?([^";]+)"?/.exec(contentType);
  if (boundaryMatch !== null) {
    const boundary = boundaryMatch[1] as string;
    const parts = body.split(`--${boundary}`);
    textBody = '';
    for (const part of parts) {
      if (part.trim() === '' || part.trim() === '--') continue;
      const partLower = part.toLowerCase();
      const cd = /content-disposition:\s*attachment[^\n]*filename="?([^";\n]+)"?/i.exec(part);
      const ct = /content-type:\s*([^;\r\n]+)/i.exec(part);
      if (cd !== null) {
        attachments.push({ filename: (cd[1] as string).trim(), contentType: (ct?.[1] ?? 'application/octet-stream').trim() });
      } else if (partLower.includes('content-type: text/plain')) {
        const blankAt = part.indexOf('\r\n\r\n');
        if (blankAt !== -1) textBody += part.slice(blankAt + 4);
      }
    }
  }
  return { headers, textBody: textBody.trim(), attachments };
}
