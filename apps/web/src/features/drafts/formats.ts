export interface HandoffMessageParts {
  recipient: string;
  subject: string;
  body: string;
}

function headerValue(value: string, field: string): string {
  if (value.trim() === '') throw new Error(`${field} is required`);
  if (/[\r\n]/.test(value)) throw new Error(`${field} cannot contain a line break`);
  return value;
}

function encode(value: string): string {
  return encodeURIComponent(value);
}

export function buildMailtoUri(parts: HandoffMessageParts): string {
  const recipient = headerValue(parts.recipient, 'recipient');
  const subject = headerValue(parts.subject, 'subject');
  const params = [`subject=${encode(subject)}`];
  if (parts.body !== '') params.push(`body=${encode(parts.body)}`);
  return `mailto:${encode(recipient)}?${params.join('&')}`;
}

function emlBody(body: string): string {
  return body.replaceAll('\r\n', '\n').replaceAll('\r', '\n').replaceAll('\n', '\r\n');
}

export function buildEml(parts: HandoffMessageParts): string {
  const recipient = headerValue(parts.recipient, 'recipient');
  const subject = headerValue(parts.subject, 'subject');
  return [
    `To: ${recipient}`,
    `Subject: ${subject}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: 8bit',
    '',
    emlBody(parts.body),
  ].join('\r\n');
}
