import { useMemo, useState, type ReactNode } from 'react';
import { createParser, Renderer, type ActionEvent } from '@openuidev/react-lang';
import { DataClientContext, MaskContext, type DataClient } from '@lifeos/openui-lib';
import { usePrivateDisplay } from '../../private-display.js';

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
  onOpenEvidence?: (sourceId: string) => void;
}

export function dependentResultIds(fieldId: string, results: readonly CaseResultItem[]): string[] {
  return results.filter((result) => result.dependsOn.includes(fieldId)).map((result) => result.id);
}

function StandardView({
  reason,
  title,
  correction,
}: {
  reason: 'invalid_twice' | 'unavailable' | undefined;
  title: string;
  correction: CorrectionProps | undefined;
}) {
  return (
    <section>
      <h1>Standard view</h1>
      <h2>{title}</h2>
      <p>{reason === 'invalid_twice' ? 'The reply could not be used.' : 'The generated view is unavailable.'}</p>
      {correction !== undefined && correction.results.length > 0 ? (
        <section aria-label="Case results">
          <ul>
            {correction.results.map((result) => (
              <li key={result.id}>{`${result.label}: ${result.text}`}</li>
            ))}
          </ul>
        </section>
      ) : null}
    </section>
  );
}

function GeneratedProgram({
  program,
  library,
  dataClient,
  renderFallback,
  onOpenEvidence,
}: {
  program: string;
  library: unknown;
  dataClient: DataClient;
  renderFallback: (reason: 'invalid_twice') => ReactNode;
  onOpenEvidence: ((sourceId: string) => void) | undefined;
}) {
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

  const hidden = usePrivateDisplay();
  if (parse === null) return <>{renderFallback('invalid_twice')}</>;
  const handleAction = (event: ActionEvent) => {
    if (event.type === 'open_evidence' && typeof event.params['sourceId'] === 'string') onOpenEvidence?.(event.params['sourceId']);
  };
  return (
    <MaskContext.Provider value={hidden}>
      <DataClientContext.Provider value={dataClient}>
        <Renderer library={library as never} response={program} onAction={handleAction} />
      </DataClientContext.Provider>
    </MaskContext.Provider>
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
  onOpenEvidence,
}: GeneratedCaseScreenProps) {
  const renderFallback = (reason: 'invalid_twice' | 'unavailable' | undefined) => (
    <StandardView reason={reason} title={title} correction={correction} />
  );
  if (status === 'empty') {
    return (
      <section>
        <h1>{title}</h1>
        <p>This case has no evidence yet. Add a file or a figure.</p>
      </section>
    );
  }
  if (status === 'loading') {
    return (
      <section>
        <h1>{title}</h1>
        <p>Preparing this view…</p>
      </section>
    );
  }
  if (status === 'error') return renderFallback(fallbackReason);
  if (program === undefined || library === undefined || dataClient === undefined) return renderFallback('unavailable');

  return (
    <div>
      <GeneratedProgram
        program={program}
        library={library}
        dataClient={dataClient}
        renderFallback={renderFallback}
        onOpenEvidence={onOpenEvidence}
      />
      {correction !== undefined && <CorrectionPanel correction={correction} />}
    </div>
  );
}
