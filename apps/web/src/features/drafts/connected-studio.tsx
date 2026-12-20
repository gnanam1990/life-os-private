import type { DraftEndpointSetting, TextDraftRoute } from '@lifeos/model/drafts';
import { apiGet } from '../../api.js';
import type { Transport } from '../../transport.js';
import { useLoad } from '../../use-load.js';
import { DraftStudio } from './draft-studio.js';

// The draft studio with the endpoints the host configured (GET /v1/drafts/endpoints, no keys),
// so its preview names the real endpoint. Without this the studio could only say "not set up".

export interface DraftEndpoints {
  hosted?: DraftEndpointSetting;
  local?: DraftEndpointSetting;
}

/** Only well-formed endpoint entries; anything else is left out. */
export function asDraftEndpoints(data: unknown): DraftEndpoints {
  if (typeof data !== 'object' || data === null) return {};
  const pick = (v: unknown): DraftEndpointSetting | undefined => {
    if (typeof v !== 'object' || v === null) return undefined;
    const { baseUrl, model } = v as Record<string, unknown>;
    return typeof baseUrl === 'string' && typeof model === 'string' ? { baseUrl, model } : undefined;
  };
  const hosted = pick((data as Record<string, unknown>)['hosted']);
  const local = pick((data as Record<string, unknown>)['local']);
  return { ...(hosted !== undefined ? { hosted } : {}), ...(local !== undefined ? { local } : {}) };
}

export interface ConnectedDraftStudioProps {
  transport: Transport;
  caseId: string;
  initialSourceText: string;
  /** The workspace's model route; a `local` workspace starts on the local endpoint. */
  workspaceRoute?: string | undefined;
  initialPurpose?: 'reply' | 'reminder' | 'notice' | 'quote_request';
}

export function ConnectedDraftStudio({ transport, caseId, initialSourceText, workspaceRoute, initialPurpose }: ConnectedDraftStudioProps) {
  const loaded = useLoad(() => apiGet<unknown>(transport, '/v1/drafts/endpoints'), 'draft-endpoints');
  if (loaded.state === 'loading') return <p role="status">Loading the drafting endpoints</p>;
  if (loaded.state === 'error') {
    return (
      <p role="alert">
        The drafting endpoints could not be read. <button type="button" onClick={loaded.reload}>Try again</button>
      </p>
    );
  }
  const endpoints = asDraftEndpoints(loaded.data);
  const defaultRoute: TextDraftRoute = workspaceRoute === 'local' || (endpoints.hosted === undefined && endpoints.local !== undefined) ? 'local' : 'text_with_preview';
  return <DraftStudio transport={transport} caseId={caseId} endpoints={endpoints} approverId="owner" initialSourceText={initialSourceText} defaultRoute={defaultRoute} {...(initialPurpose !== undefined ? { initialPurpose } : {})} />;
}
