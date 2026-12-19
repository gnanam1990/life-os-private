# Submission checklist

Event facts, verified 19 December 2026: submissions and edits close on 20 December 2026 at 11:59 PM Pacific (21 December 2026, 1:29 PM IST). Track: Application, judged on usefulness, interface fit and UX polish. Core rule: "OpenUI has to do real work in your build." The public post has to be public: "we check it."

Standing rule: the agent prepares files. The owner records, uploads, posts, ticks boxes and submits (HUMAN-9, HUMAN-10). The agent never does these.

M18 reads this file for its dry run of the form. M18 needs only sync point SP2.

## The form

| Form field | Limit | Artifact or file that fills it | Who | Done |
|---|---|---|---|---|
| Project name (title) | At most 80 characters | `writeup-draft.md`, Title options (T1 to T4, counted) | Agent drafts. Owner chooses | [ ] |
| One line on what it does | 30 to 400 characters | `writeup-draft.md`, One-line options (L1 to L3, counted) | Agent drafts. Owner chooses | [ ] |
| Track | Application | Fixed. Select "Application" | Owner | [ ] |
| Repo or package link | A public link | The public GitHub repo (`gnanam1990/life-os`, confirmed in HUMAN-1). Public before submitting | Owner confirms what stays in it. Agent makes it public only after that (M18) | [ ] |
| Video | About a minute. YouTube or Loom | The recording from `demo-script.md` and `video-storyboard.md` | Owner records and uploads (HUMAN-9) | [ ] |
| Public post | X tagging @openuidev, or LinkedIn tagging OpenUI, with a link to the build. Must be public | `x-thread-draft.md` | Owner posts (HUMAN-9) | [ ] |
| Link to try it | Optional for Application entries | A hosted link only if the owner offers one (it needs the owner's own keys behind it). Check the live form for whether it has a field | Owner decides | [ ] |
| Best Use of Monid box | Unticked by default | Tick only if a real Monid call is visible in the video (the Receipt row) | Owner (HUMAN-10) | [ ] |
| Leaderboard box | Ticked by default | Leave as the form has it, unless the owner decides otherwise | Owner | [ ] |
| Public fields | Public links only. No email address | Check that nothing private is typed into a public field | Owner | [ ] |
| Eligibility | 18 or older, solo or team | The owner's own confirmation | Owner | [ ] |
| Submit | Before the close | The form | Owner | [ ] |

## Before the form

| Item | Artifact or check | Who | Done |
|---|---|---|---|
| The first case works on the real path | Tag `first-case`. T01 to T31 each passed with evidence in `docs/PROVEN.md`, or listed as not passed with the reason | Claude (M16) | [ ] |
| The entry text claims only what is proven | `writeup-draft.md` honesty lists copied from `docs/PROVEN.md` | Agent drafts. Owner reads | [ ] |
| README honesty section | Proven, not proven, trust assumptions, "nothing in the shipped app is mocked" | Claude (M16) | [ ] |
| A clean clone builds and starts with the README steps | M18 test | Claude (M18) | [ ] |
| Every URL in the README and the post drafts opens | Link check, M18 test | Claude (M18) | [ ] |
| No key, token or personal data in the repo or the history | CI secret scan; `.env.local` is not committed; `08-reference/env.example` holds no value | Claude | [ ] |
| No sample or hardcoded case data in the shipped build | `pnpm scan:no-sample` (T31) | Claude | [ ] |
| OpenUI's real work is visible in the repo | `packages/openui-lib` and `packages/model`, and the README section on it | Claude | [ ] |
| The video shows a real Monid call | Receipt row readable in the last beat | Owner | [ ] |
| Private display used wherever the owner did not choose to show a value | `video-storyboard.md` checks on the finished video | Owner | [ ] |
| Repo visibility | If it was created private (HUMAN-1), it is made public only after the owner confirms what `docs/build-pack/` holds | Owner, then agent | [ ] |

## After submitting

- [ ] Open the entry as a viewer would. Title, one line, track, repo link and video all show.
- [ ] Open the public post signed out. It shows, the tag is live and the link works.
- [ ] Keep the video, the post and the repo public. Do not delete or privatise them.
- [ ] Edits are allowed until the close. If the text changes, re-check every claim against `docs/PROVEN.md`.
- [ ] Record the entry link and the post link in `docs/submission/`.
- [ ] Record in `docs/STATUS.md` what was submitted.
- [ ] Voting closes a day after submissions. Winners are announced on 22 December 2026.
