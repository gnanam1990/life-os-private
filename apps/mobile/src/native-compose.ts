import type { OutboundCall, Ports, ScreenGenerator } from '@lifeos/contracts';
import { OutboundCallSchema } from '@lifeos/contracts';
import type { LifeOs } from '@lifeos/app-core';
import { openVault, Repository } from '@lifeos/store';
import { ModelClient } from '@lifeos/model';
import { LookupBrokerImpl, MonidClient } from '@lifeos/monid';
import { createNativeMobilePorts } from '@lifeos/platform-mobile/native';
import { composeMobile } from './compose.js';

const MONID_BASE_URL = 'https://api.monid.ai';
const DEFAULT_MODEL_BASE_URL = 'https://api.openai.com';
const DEFAULT_MODEL_NAME = 'gpt-4o-mini';

function mobileConfig(name: 'MODEL_BASE_URL' | 'MODEL'): string | null {
  const configured = globalThis as { __LIFEOS_MODEL_BASE_URL__?: unknown; __LIFEOS_MODEL__?: unknown };
  const value = name === 'MODEL_BASE_URL' ? configured.__LIFEOS_MODEL_BASE_URL__ : configured.__LIFEOS_MODEL__;
  return typeof value === 'string' && value.length > 0 ? value : null;
}

function mobileScreenGenerator(ports: Pick<Ports, 'httpClient' | 'secretStore'>, modelBaseUrl: string, modelName: string): ScreenGenerator {
  return {
    async generate(input) {
      let meta = { model: modelName, promptRevision: 'm06-r1', retries: 0, ms: 0 };
      const metered = new ModelClient({
        httpClient: ports.httpClient,
        baseUrl: modelBaseUrl,
        model: modelName,
        secretStore: ports.secretStore,
        onLog: (line) => {
          meta = { model: line.model, promptRevision: line.promptRevision, retries: line.retries, ms: line.ms };
        },
      });
      const group = input.group === 'core' || input.group === 'repair_or_replace' ? input.group : 'core';
      const result = await metered.generateScreen({
        caseDescription: input.caseDescription,
        group,
        route: input.route,
        expectedStances: input.expectedStances,
      });
      if (result.fallback) {
        const reason =
          result.reason === 'validation_failed'
            ? 'invalid_twice'
            : result.reason === 'route_blocked'
              ? 'route_none'
              : result.reason === 'empty_reply'
                ? 'invalid_twice'
                : result.reason;
        return { fallback: true, reason };
      }
      return { fallback: false, program: result.program, meta };
    },
  };
}

export interface MobileNativeRuntime {
  core: LifeOs;
  ports: Ports;
}

// Native composition: every port is the operating-system implementation. A
// missing key remains a NOT_SET_UP state inside the relevant client; no local
// fallback source is invented.
export async function composeMobileNativeRuntime(): Promise<MobileNativeRuntime> {
  const base = createNativeMobilePorts();

  const writeReceipt = async (call: OutboundCall): Promise<void> => {
    const keyResult = await base.keyProvider.getVaultKey(call.vaultId);
    if (!keyResult.ok) throw new Error('vault key unavailable for receipt write');
    const opened = await openVault(base.dbFactory, call.vaultId, keyResult.value, []);
    if (!opened.ok) throw new Error('vault unavailable for receipt write');
    try {
      const receipts = new Repository<OutboundCall>(opened.value.db, OutboundCallSchema, 'outbound_call', opened.value.key);
      await receipts.ensureTable();
      const written = await receipts.create(call, { requestId: `receipt:${call.id}` });
      if (!written.ok) throw new Error('receipt write rejected');
    } finally {
      await opened.value.db.close();
    }
  };

  const monid = new MonidClient(base.httpClient, MONID_BASE_URL, () => base.secretStore.get('MONID_API_KEY'));
  const lookupBroker = new LookupBrokerImpl(monid, {
    clock: () => base.clock.now(),
    writeReceipt,
  });
  const modelBaseUrl = mobileConfig('MODEL_BASE_URL') ?? DEFAULT_MODEL_BASE_URL;
  const modelName = mobileConfig('MODEL') ?? DEFAULT_MODEL_NAME;

  const ports: Ports = {
    ...base,
    lookupBroker,
    screenGenerator: mobileScreenGenerator({ httpClient: base.httpClient, secretStore: base.secretStore }, modelBaseUrl, modelName),
  };
  return { core: composeMobile(ports), ports };
}

export async function composeMobileNative(): Promise<LifeOs> {
  return (await composeMobileNativeRuntime()).core;
}
