# Demo script

A timed script for a video of about one minute, with an optional longer cut of about 90 seconds. The event asks for a "demo video". Everything in it is recorded from the real running app, on the owner's own real case, with real lookups and real saved data.

The owner records. The agent never records, uploads, posts or submits (HUMAN-9).

## Rules for every take

- Nothing is staged. No seeded data, no sample household, no recorded response, no canned screen. `pnpm scan:no-sample` (T31) passes on the build being recorded.
- The first seconds show a screen that is plainly not a chat. There is no chat box anywhere in the app.
- Use the real returned price and the owner's real entries. Say what the screen shows. Do not read out the reference figures of the plan unless they are the owner's real figures.
- If the watch fires because the presenter edited the threshold, say so. The app labels it as a manual change.
- If the generated screen did not pass validation and the Standard view shows, say that. Do not claim OpenUI composed a screen it did not compose.
- No cut hides a failure. A take with a failure (a lookup shows unavailable, the fallback appears, a wrong value shows) is either kept and the failure said aloud, or thrown away and recorded again from the start. It is never trimmed so the failure disappears.
- A line is said only if its test is marked passed with evidence in `docs/PROVEN.md`. If a test is not passed, drop the line or say what is not proven.
- Private display (T26) is on wherever a real amount or name would show, unless the owner chooses to show it. With it on, the bars, states and labels still show. Speak in states ("fits", "short"), not in figures.

## Pre-recording checklist

The owner first performs the run in `03-TEST-PLAN.md`, section 8 (Acceptance run for the event video), with the recorder off. Then, before any take, in this order:

- [ ] The tests for the shown beats are passed with evidence in `docs/PROVEN.md`: T03, T05, T07, T08, T09, T10 to T12, T13 to T17, T18, T20, T24, T25, T26, T27, T31. The release blockers of plan section 18 are clear.
- [ ] The Monid key and the model endpoint are set. Check Settings, Connections, which shows only "set" or "not set". No key appears on screen.
- [ ] A spend cap for Monid is set, and credit remains for the lookups in the take.
- [ ] The owner has entered the real case (HUMAN-8): the real appliance, the real quote with its valid-until date, the real envelope and the real trip. Nothing entered is committed.
- [ ] The real invoice file is ready to drop. It stays on the machine.
- [ ] Private display is on, unless the owner has chosen to show amounts.
- [ ] Window width is 1440 px (T27). Notifications are muted. Other windows and unrelated personal data are closed.
- [ ] If the Today alert is shown: the background service is running, and the owner knows whether the target was crossed by the market or by an edit of the threshold (T29).
- [ ] One dry run without recording, to learn the timing and to see that each lookup returns.
- [ ] A fresh lookup is made inside the take, so that the Receipt shows a Monid row from this session.

## 60-second cut

| Time | On screen | Said | Proved by |
|---|---|---|---|
| 0:00 to 0:07 | Capture. The owner drops the real invoice. The regions that were read are boxed. The model number is confirmed. Any low-confidence digit is highlighted | "My washing machine broke before a family trip. I drop in the invoice and confirm the model number." | T09, T23 |
| 0:07 to 0:19 | Compare, generated. The live offer and nearby repair shops arrive, each with source and time. One offer is labelled incomplete or excluded if that is what the data says | "It looks up the live price and nearby repair shops. OpenUI composes this screen from my case. There is no chat box." | T10, T11, T12, T13, T17, T08 |
| 0:19 to 0:31 | Plan impact. The owner moves the slider, switches off the optional upgrade, and the bars and states change. The locked trip dates stay | "I move the slider and switch off the upgrade. The numbers change at once, in code. No model is called. The trip dates stay locked." | T03, T05 |
| 0:31 to 0:41 | Opinions, three columns. The Mirror abstains if there is no history. The Challenger asks a sourced question | "Three separate opinions. The Mirror says it has no history yet. The Challenger asks what is missing." | T18 (T30 if history exists) |
| 0:41 to 0:48 | Decide. The owner chooses an option, types a reason, sets a check-in date, saves | "I choose, give a reason, set a check-in date, and save. Nothing is bought. Nothing is sent." | T07, T24 |
| 0:48 to 1:00 | Receipt. The Monid row: provider, endpoint, time, latency, billed cost. Then the "not sent" list | "The Receipt lists every outside call. Monid got a model number and a market. My budget, my trip and my name were not sent." | T24, T25, T13 |

If the Monid row is not on screen in the last beat, do not tick "Best Use of Monid" (HUMAN-10).

## Optional 90-second cut

Adds the Today alert at the start, a longer look at the tools, and the restart at the end.

| Time | On screen | Said | Proved by |
|---|---|---|---|
| 0:00 to 0:08 | Today. A case card with "Target met" beside the short-of-trip state. Shown only if a real watch crossed its target. If the owner edited the threshold, the card says manual change and the owner says so | "A good price can still be the wrong time to buy. Here the price is met, and my trip is at risk." | T07, T29 |
| 0:08 to 0:16 | Capture, as above | "I drop in my real invoice and confirm the model number." | T09 |
| 0:16 to 0:32 | Compare, generated. Then a short look at the Receipt row for the lookup that just ran, and back | "The live price and repair shops arrive. The Receipt records this call at the moment it is made." | T10, T11, T12, T13, T14, T15, T16, T17 |
| 0:32 to 0:50 | Plan impact. Slider, upgrade toggle, date lock, undo. Undo returns exactly the saved plan | "Slider, toggle, lock, undo. All arithmetic runs in code, with no model call. A locked part cannot be removed." | T03, T04, T05, T06 |
| 0:50 to 1:02 | Opinions, as above, and an evidence chip opened | "Advice and evidence have separate roles. The app says when it does not know." | T18, T19 |
| 1:02 to 1:10 | Decide, as above | "I decide. Saving buys nothing and sends nothing." | T07 |
| 1:10 to 1:20 | Receipt, with the Monid row and the "not sent" list | "Monid got a model number and a market. Nothing else." | T24, T25 |
| 1:20 to 1:30 | Close the app, reopen it. The case, the choice and the watch are still there | "Close it, open it again. The case and the watch are still here." | T20 |

## After the take

- Watch it once from start to end. Every figure on screen must be one the owner entered or one that came back live.
- Check that no key, no personal name and no unrelated data is visible in any frame.
- Upload it to YouTube or Loom (HUMAN-9). The link goes into the form (`submission-checklist.md`).
