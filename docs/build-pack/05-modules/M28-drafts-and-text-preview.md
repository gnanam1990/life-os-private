# M28 | Drafts, text preview and the local model route

| | |
|---|---|
| Lane | Claude (even module numbers) |
| Branch | `m28-drafts-and-text-preview` |
| Depends on | M06 (Claude), M24 (Claude) |
| Unblocks | M36 |
| Plan sections | §24, §27, §30 of `docs/build-pack/00-context/00-full-plan.md` |
| Prompt | `docs/build-pack/06-prompts/claude/15-M28-drafts-and-text-preview.md` |

## Goal

Let the owner draft a reply, a reminder or a notice with a model only after seeing exactly what will be sent, and hand the result to their own app.

## Paths you own

Only these may be edited in this module.

- `packages/model/src/drafts/**`, `apps/web/src/features/drafts/**`, `tools/spikes/s12-local-drafting.ts`

## Read first

- `AGENTS.md` at the repo root
- `docs/build-pack/WORK-SPLIT.md` sections 4 and 5
- `docs/build-pack/02-TDD.md` §9

## Owner steps

Stop and ask at each of these. Do not work around them.

- [HUMAN-12] Judge the ten drafts of check S12 (local model against hosted) and choose the default route for private text.

## Tests to write first

Write these, run them and see them fail before implementing.

- W23 (handed off, not sent; the case stays in Waiting).
- W24 (preview declined: a network spy sees no request; the editor works).
- W25 (an identity number is masked in the request).

## Steps

1. `text_with_preview` route: the preview names the endpoint and shows the exact text. Declining sends nothing and the editor still works.
2. `local` route to `LOCAL_MODEL_BASE_URL`. S12 compares it with the hosted route on ten real replies.
3. Identity numbers and secrets are masked before any prompt.
4. Hand-off: copy, a `mailto:` link, or an exported `.eml` file. The case records "handed off", not "sent", and stays in Waiting.
5. Text that came from a message or a listing is untrusted and cannot change a recipient or a rule.

## Definition of done

- [ ] `D-private-text-route` is recorded from S12.
- [ ] Local gates and CI are green, and the PR is merged by the flow below.

## Ship it

1. Work on a branch cut from an up-to-date `main`: `git switch main && git pull && git switch -c m28-drafts-and-text-preview`.
2. On that branch, add one line to `docs/STATUS.md` and, where something was measured or decided, to `docs/PROVEN.md` and `docs/DECISIONS.md`.
3. Local gates: `pnpm lint && pnpm typecheck && pnpm test && pnpm scan:no-sample && pnpm check:isomorphic`.
4. `gh pr create --title "feat: M28 drafts with preview, hand-off and the local model route" --body-file <filled PR template>`. Put the evidence in the PR: test output, and screenshots for UI work.
5. `gh pr checks --watch` until green. Fix red CI on the branch. Never merge on red.
6. Self-review with `gh pr diff` against the Definition of Done and the paths you own. Remove any file outside your paths.
7. Merge: `gh pr merge --squash --delete-branch`.
8. Do not start the next module until this one is merged.
