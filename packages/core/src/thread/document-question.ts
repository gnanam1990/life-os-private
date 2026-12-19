// Which field of an invoice reading answers a question ("When did I buy it?" -> purchase date).
// One table for the voice question route and the answer card, so both cite the same field.

export type DocumentField = 'brand' | 'modelNumber' | 'purchaseDate' | 'amountPaid';

const FIELD_RULES: readonly { field: DocumentField; label: string; pattern: RegExp }[] = [
  { field: 'modelNumber', label: 'Model number', pattern: /\bmodel\b/i },
  { field: 'amountPaid', label: 'Amount paid', pattern: /\b(paid|pay|cost|price|how much|amount)\b/i },
  { field: 'purchaseDate', label: 'Purchase date', pattern: /\b(when|date|bought|buy|purchased?)\b/i },
  { field: 'brand', label: 'Brand', pattern: /\b(brand|make|manufacturer)\b/i },
];

export const DOCUMENT_FIELD_LABELS: Readonly<Record<DocumentField, string>> = {
  brand: 'Brand',
  modelNumber: 'Model number',
  purchaseDate: 'Purchase date',
  amountPaid: 'Amount paid',
};

/** The field a question asks about, or null when it names none of them. */
export function documentFieldFor(question: string): { field: DocumentField; label: string } | null {
  const rule = FIELD_RULES.find((r) => r.pattern.test(question));
  return rule === undefined ? null : { field: rule.field, label: rule.label };
}
