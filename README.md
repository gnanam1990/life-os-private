# Life OS

One app for a person with many roles. When something changes — a broken appliance nine days before a family trip — Life OS shows what each option does to the plans the owner has protected, gives three separate opinions computed in code, saves the decision, and keeps watching until the outcome is verified.

- **No chat window.** Screens are composed with OpenUI from the state of the case.
- **Code owns the numbers.** Money, permissions and stances are computed in code. The model only arranges IDs and labels.
- **Real prices, with a cost cap.** Public listings come through Monid; every outside call is on the Receipt screen.
- **Local first.** One encrypted vault per role, on the device. No account, no telemetry.

## Install and run

Requires Node 22.13 or newer.

```sh
corepack enable
export DO_NOT_TRACK=1   # required: blocks the OpenUI install-time telemetry hook
pnpm install --frozen-lockfile
pnpm lint && pnpm typecheck && pnpm test
pnpm scan:no-sample
pnpm check:isomorphic
```

`pnpm test` needs no key and no network. `pnpm test:live` runs the real-path suites and skips cleanly without keys.

## Layout

`packages/` holds the product logic (`@lifeos/*`), `apps/` the three hosts (service, desktop, mobile) plus the web bundle, `workers/ocr` the invoice-reading worker, `docs/build-pack/` the full plan the build follows. `docs/STATUS.md` tracks each module.

## What is proven

Nothing is proven yet. `docs/PROVEN.md` records each check as it runs. Nothing in the shipped app is mocked, sampled or replayed: test doubles and recorded responses exist only under `__tests__`, `fixtures/` and `e2e/`, enforced by `pnpm scan:no-sample`.
