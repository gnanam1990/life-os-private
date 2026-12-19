# Connector check template

Before any provider connector is added, answer each item and record the result in `docs/PROVEN.md`.

1. What does the connector read, and what does it write?
2. Manifest: organisation, scopes, outgoingFields, storedFields, costPerCall, revokeUrl.
3. Which fields leave the device? Are they in the broker allow-list?
4. Cost per call and the cap applied.
5. How revocation is done, and what is invalidated.
6. Does it pass the conformance kit in `packages/connector-sdk`?
