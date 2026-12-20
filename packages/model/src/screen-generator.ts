import type { FallbackReason, HttpClient, ScreenCall, ScreenGenerator, SecretStore } from '@lifeos/contracts';
import { ModelClient, type LogLine } from './index.js';

// The ScreenGenerator port over ModelClient, shared by every host (service, desktop, phone),
// so they all map fallback reasons and record receipt meta the same way.

export interface ScreenGeneratorOptions {
  httpClient: HttpClient;
  secretStore: SecretStore;
  baseUrl: string;
  model: string;
  reasoningEffort?: 'none' | 'low' | 'medium' | 'high';
  timeoutMs?: number;
  /** False for a model server on this device, which takes no key (ModelClient keyRequired). */
  keyRequired?: boolean;
  // Each finished generation reports its log line (passed, retries, ms, validator errors).
  onLog?: (line: LogLine) => void;
}

export function createScreenGenerator(opts: ScreenGeneratorOptions): ScreenGenerator {
  return {
    async generate(input) {
      let meta = { model: opts.model, promptRevision: '', retries: 0, ms: 0 };
      // Every request the client sends, ok or not, goes back to the caller for the Receipt.
      const calls: ScreenCall[] = [];
      const client = new ModelClient({
        httpClient: opts.httpClient,
        baseUrl: opts.baseUrl,
        model: opts.model,
        secretStore: opts.secretStore,
        ...(opts.reasoningEffort !== undefined ? { reasoningEffort: opts.reasoningEffort } : {}),
        ...(opts.timeoutMs !== undefined ? { timeoutMs: opts.timeoutMs } : {}),
        ...(opts.keyRequired !== undefined ? { keyRequired: opts.keyRequired } : {}),
        onReceipt: (row) => calls.push({ ...row }),
        onLog: (line) => {
          meta = { model: line.model, promptRevision: line.promptRevision, retries: line.retries, ms: line.ms };
          opts.onLog?.(line);
        },
      });
      const result = await client.generateScreen({
        caseDescription: input.caseDescription,
        group: input.group === 'repair_or_replace' ? 'repair_or_replace' : 'core',
        route: input.route,
        expectedStances: input.expectedStances,
        allowedIds: input.allowedIds,
      });
      if (!result.fallback) return { fallback: false, program: result.program, meta, calls };
      // The model layer and the port name fallback reasons differently.
      const reason: FallbackReason =
        result.reason === 'validation_failed' || result.reason === 'empty_reply'
          ? 'invalid_twice'
          : result.reason === 'route_blocked'
            ? 'route_none'
            : result.reason;
      return { fallback: true, reason, calls };
    },
  };
}
