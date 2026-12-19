import type { OutboundCall, Ports } from '@lifeos/contracts';
import { OutboundCallSchema } from '@lifeos/contracts';
import type { LifeOs } from '@lifeos/app-core';
import { openVault, Repository } from '@lifeos/store';
import { LookupBrokerImpl, MonidClient } from '@lifeos/monid';
import { createNativeMobilePorts } from '@lifeos/platform-mobile/native';
import { composeMobile } from './compose.js';
import { mobileModelConfig, mobileModelPorts } from './model-ports.js';

const MONID_BASE_URL = 'https://api.monid.ai';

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

  const ports: Ports = {
    ...base,
    lookupBroker,
    ...mobileModelPorts({ httpClient: base.httpClient, secretStore: base.secretStore }, mobileModelConfig()),
  };
  return { core: composeMobile(ports), ports };
}

export async function composeMobileNative(): Promise<LifeOs> {
  return (await composeMobileNativeRuntime()).core;
}
