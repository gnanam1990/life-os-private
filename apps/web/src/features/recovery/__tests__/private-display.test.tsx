// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { createSharedExport, PrivateSurface, safeExportFilename, sanitizeSharedText } from '../index.js';

afterEach(cleanup);

const identifier = `case_${'1'.repeat(26)}`;
const vaultIdentifier = `vault_${'2'.repeat(26)}`;
const shopIdentifier = `shop_${'3'.repeat(26)}`;
const recoveryKey = 'ab'.repeat(32);
const privateLink = 'https://private.example/export?session=abc123';
const inboxPreview = 'Inbox preview: refund message from the bank';

describe('W13 private display hardening', () => {
  it('screen-shared surfaces contain no secret, identifier, private link or inbox preview', async () => {
    render(
      <PrivateSurface privateDisplay={true}>
        <div>
          <p>Recovery key {recoveryKey}</p>
          <p>Case {identifier} in {vaultIdentifier}; seller {shopIdentifier}</p>
          <a href={privateLink}>{privateLink}</a>
          <section data-inbox-preview="true">{inboxPreview}</section>
        </div>
      </PrivateSurface>,
    );

    await waitFor(() => {
      const text = document.body.textContent ?? '';
      expect(text).not.toContain(recoveryKey);
      expect(text).not.toContain(identifier);
      expect(text).not.toContain(vaultIdentifier);
      expect(text).not.toContain(shopIdentifier);
      expect(text).not.toContain(privateLink);
      expect(text).not.toContain(inboxPreview);
    });
    expect(screen.getByTestId('private-surface').textContent).toContain('•••');
    expect(screen.getByRole('link').getAttribute('href')).toBe('about:blank');
  });

  it('the same content is visible when private display is off', async () => {
    render(
      <PrivateSurface privateDisplay={false}>
        <p>Case {identifier}</p>
      </PrivateSurface>,
    );
    await screen.findByText(new RegExp(identifier));
    expect(document.body.textContent).toContain(identifier);
  });

  it('exports carry redacted text and a redacted file name', () => {
    const exported = createSharedExport({
      title: `Receipt ${identifier} ${vaultIdentifier}`,
      body: [`key ${recoveryKey}`, privateLink, inboxPreview, 'outside call /v1/run'].join('\n'),
      privateDisplay: true,
      exportedAt: '2026-12-19T10:15:00Z',
    });
    expect(exported.filename).toBe('lifeos-receipt-export-2026-12-19.txt');
    expect(exported.text).not.toContain(recoveryKey);
    expect(exported.text).not.toContain(identifier);
    expect(exported.text).not.toContain(vaultIdentifier);
    expect(exported.text).not.toContain(privateLink);
    expect(exported.text).not.toContain(inboxPreview);
    expect(exported.text).toContain('outside call /v1/run');
  });

  it('sanitizeSharedText redacts ULID-shaped identifiers, hex recovery keys, links and inbox previews', () => {
    const sanitized = sanitizeSharedText(`${identifier} ${recoveryKey} ${privateLink} ${inboxPreview}`);
    expect(sanitized).not.toContain(identifier);
    expect(sanitized).not.toContain(recoveryKey);
    expect(sanitized).not.toContain(privateLink);
    expect(sanitized).not.toContain(inboxPreview);
  });

  it('safeExportFilename never carries an identifier, key or private link into the file name', () => {
    const filename = safeExportFilename(`receipt ${identifier} ${recoveryKey} ${privateLink}`, '2026-12-19T10:15:00Z');
    expect(filename).toBe('lifeos-receipt-export-2026-12-19.txt');
  });
});
