import { useMemo, useState } from 'react';
import { createParser, Renderer } from '@openuidev/react-lang';
import { DataClientContext, type DataClient } from '@lifeos/openui-lib';

export interface CaseResultItem {
  id: string;
  label: string;
  text: string;
  dependsOn: readonly string[];
}

export interface CorrectionField {
  id: string;
  label: string;
  value: string;
}

export interface CorrectionProps {
  fields: readonly CorrectionField[];
  results: readonly CaseResultItem[];
  onCorrectField: (fieldId: string, correctedValue: string) => void;
}

export type GeneratedCaseStatus = 'empty' | 'loading' | 'error' | 'success';

interface GeneratedCaseScreenProps {
  status: GeneratedCaseStatus;
  title: string;
  program?: string;
  library?: unknown;
  dataClient?: DataClient;
  correction?: CorrectionProps;
  fallbackReason?: 'invalid_twice' | 'unavailable';
}

export function dependentResultIds(fieldId: string, results: readonly CaseResultItem[]): string[] {
  return results.filter((result) => result.dependsOn.includes(fieldId)).map((result) => result.id);
}

function StandardView({ reason }: { reason: 'invalid_twice' | 'unavailable' | undefined }) {
  return (
    <main>
      <h1>Standard view</h1>
      <p>{reason === 'invalid_twice' ? 'The reply could not be used.' : 'The generated view is unavailable.'}</p>
    </main>
  );
}

function GeneratedProgram({ program, library, dataClient }: { program: string; library: unknown; dataClient: DataClient }) {
  const parse = useMemo(() => {
    const runtimeLibrary = library as { toJSONSchema?: () => unknown };
    if (typeof runtimeLibrary.toJSONSchema !== 'function') return null;
    const parser = createParser(runtimeLibrary.toJSONSchema() as never, 'Screen');
    const result = parser.parse(program);
    if (result.root === null || result.meta.errors.length > 0 || result.meta.unresolved.length > 0 || result.meta.incomplete) {
      return null;
    }
    return result;
  }, [program, library]);

  if (parse === null) return <StandardView reason="invalid_twice" />;
  return (
    <DataClientContext.Provider value={dataClient}>
      <Renderer library={library as never} response={program} onAction={() => undefined} />
    </DataClientContext.Provider>
  );
}

function CorrectionPanel({ correction }: { correction: CorrectionProps }) {
  const firstField = correction.fields[0]?.id ?? '';
  const [fieldId, setFieldId] = useState(firstField);
  const [correctedValue, setCorrectedValue] = useState('');
  const [refreshedIds, setRefreshedIds] = useState<readonly string[]>([]);
  const [updateCount, setUpdateCount] = useState<number | null>(null);

  const submit = () => {
    const ids = dependentResultIds(fieldId, correction.results);
    setRefreshedIds(ids);
    setUpdateCount(ids.length);
    correction.onCorrectField(fieldId, correctedValue);
  };

  return (
    <section aria-label="Correct a field">
      <h2>Correct a field</h2>
      <label htmlFor="correction-field">Field</label>
      <select id="correction-field" value={fieldId} onChange={(event) => setFieldId(event.target.value)}>
        {correction.fields.map((field) => (
          <option key={field.id} value={field.id}>{field.label}</option>
        ))}
      </select>
      <label htmlFor="correction-value">Corrected value</label>
      <input id="correction-value" value={correctedValue} onChange={(event) => setCorrectedValue(event.target.value)} />
      <button type="button" onClick={submit}>Correct field</button>
      {updateCount !== null && <p>Updated {updateCount} results that depend on this field.</p>}
      <ul>
        {correction.results.map((result) => (
          <li key={result.id} data-testid={`result-${result.id}`} data-refresh={refreshedIds.includes(result.id) ? 'updated' : 'unchanged'}>
            {result.label}: {result.text}
          </li>
        ))}
      </ul>
    </section>
  );
}

export function GeneratedCaseScreen({
  status,
  title,
  program,
  library,
  dataClient,
  correction,
  fallbackReason,
}: GeneratedCaseScreenProps) {
  if (status === 'empty') {
    return (
      <main>
        <h1>{title}</h1>
        <p>This case has no evidence yet. Add a file or a figure.</p>
      </main>
    );
  }
  if (status === 'loading') {
    return (
      <main>
        <h1>{title}</h1>
        <p>Preparing this view…</p>
      </main>
    );
  }
  if (status === 'error') return <StandardView reason={fallbackReason} />;
  if (program === undefined || library === undefined || dataClient === undefined) return <StandardView reason="unavailable" />;

  return (
    <div>
      <GeneratedProgram program={program} library={library} dataClient={dataClient} />
      {correction !== undefined && <CorrectionPanel correction={correction} />}
    </div>
  );
}
