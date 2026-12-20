import { INVOICE_READER_HELP_URL, INVOICE_READER_NOT_SET_UP } from '../copy.js';

// The invoice-reader message names a README section; the owner gets the link to it, not only its
// name (acceptance 0.1.0). On desktop an https link opens in the default browser through the
// app's window-open handler; the page itself never navigates away.

export function ReaderHelpLink() {
  return (
    <a href={INVOICE_READER_HELP_URL} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4">
      Open the README section "Invoice reading"
    </a>
  );
}

/** A failure message as text, with the README link after the reader-not-set-up one. */
export function ImportMessage({ text }: { text: string }) {
  return (
    <>
      <span>{text}</span>
      {text === INVOICE_READER_NOT_SET_UP ? (
        <>
          {' '}
          <ReaderHelpLink />
        </>
      ) : null}
    </>
  );
}
