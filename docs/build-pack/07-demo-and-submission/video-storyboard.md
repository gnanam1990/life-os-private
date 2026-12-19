# Video storyboard

The shot list for the video of `demo-script.md`. The video is a screen recording of the real app. The owner records it (HUMAN-9). Nothing here is staged: every frame of the app is the running app on the owner's own case.

## Look

The cards and captions use the look of the event. The app itself keeps its own look. Never restyle the app for the video.

| Token | Value | Use |
|---|---|---|
| Red | `rgb(226,36,27)` | Card background, caption bar |
| Ink | `rgb(20,13,10)` | Text on cream and on yellow, card background |
| Cream | `rgb(255,243,225)` | Text on red and on ink, card background |
| Yellow | `rgb(255,197,49)` | One highlight per card, caption highlight |
| Display font | "Anton", uppercase | Card titles and short captions |
| Body font | "Bricolage Grotesque", weight 800 | Sub-lines and the repo link |

Use these only on large type (above 24 px at 1080p). Put cream or ink on red, ink on yellow, cream on ink. Do not put yellow text on cream.

## Canvas

- 16:9, 1920 by 1080. The app window is 1440 px wide (T27) and is scaled to fit. No device frame, no zoom blur.
- Record the whole window, not the whole desktop. Hide the taskbar and unrelated windows.
- Captions sit in a bar at the bottom, 1 line, 4 words at most.

## Private display

Switch private display on (T26) before recording any screen where a real amount or a name would show: the envelope, trip costs, the quote, prices, the repair shops' names, the Receipt rows, the owner's name. Check each frame. The owner may choose to show their own figures. That choice is theirs, per shot, and is written in the take log, not decided here.

With private display on, bars, states and labels still show. Captions and cards never contain an amount or a name unless the owner chooses.

## Shot list for the 60-second cut

| Shot | Time | Framing | On-screen text | Notes |
|---|---|---|---|---|
| 1 | 0:00 to 0:02 | Capture screen, full window. A small name tag at the top left: product name | Name tag, Anton, cream on red: "LIFE OS" | No title card before the app. The first frame is the app and it is plainly not a chat |
| 2 | 0:02 to 0:07 | Capture. Push in on the dropped invoice and the boxed regions. Then the model number field | Caption: "THE OWNER CONFIRMS" | Show a low-confidence digit if one is highlighted. Keep real digits hidden if private display is on |
| 3 | 0:07 to 0:19 | Compare, full window. Hold on the cards as they arrive. One slow push in on an offer's source and time line | Caption: "NOT A CHAT BOX" | If the Standard view appears, remove this caption and say so |
| 4 | 0:19 to 0:31 | Plan impact. Wide on the bars. Then close on the slider as it moves, then the toggle, then the lock | Caption: "NO MODEL CALL" | Show the slider at normal speed. The bars must visibly change. Do not slow the take down |
| 5 | 0:31 to 0:41 | Opinions, three columns, even widths. Hold on each column in turn | Caption: "THREE OPINIONS" | The abstain text of the Mirror is on screen as the app shows it |
| 6 | 0:41 to 0:48 | Decide. Wide, then close on the Save button and the line that says nothing is sent | Caption: "NOTHING IS SENT" | Only if the screen shows that line. Do not add it as an overlay otherwise |
| 7 | 0:48 to 1:00 | Receipt. Wide, then push in on the Monid row, then pan to the "not sent" list | Caption: "WHAT WAS NOT SENT" | The Monid row must be readable. This is the proof for the Monid box |
| 8 | 1:00 to 1:03 | End card, full frame | See below | Three seconds. This makes the video about 63 seconds. If the owner wants 60 seconds, cut the end card to 1 second or shorten the pauses, never cut a beat that shows a failure |

## Shot list for the 90-second cut

Same as above with these changes:

| Shot | Time | Change |
|---|---|---|
| 1 | 0:00 to 0:08 | Start on Today. Name tag as above. Caption: "TARGET MET. TRIP AT RISK" only if the app shows both. If the owner edited the threshold, the caption reads "MANUAL TARGET" |
| 3 | 0:16 to 0:32 | After Compare, 4 seconds on the Receipt row, then back. Caption: "EVERY CALL LISTED" |
| 4 | 0:32 to 0:50 | Adds undo. Caption: "UNDO RESTORES THE PLAN" |
| 8 | 1:20 to 1:30 | Restart. Close the app window, reopen. Hold on Today with the case and watch. Caption: "STILL HERE" |
| 9 | 1:30 to 1:33 | End card |

## End card

| Item | Value |
|---|---|
| Background | Red `rgb(226,36,27)` |
| Line 1 | Product name, Anton, uppercase, cream: "LIFE OS" |
| Line 2 | Bricolage Grotesque 800, cream: the one-line description of the entry, shortened to one line at most 60 characters (pick from `writeup-draft.md`) |
| Line 3 | Bricolage Grotesque 800, ink on yellow bar: the repo link (slot: `[REPO LINK]`) |
| Line 4 | Small, cream: "Built with OpenUI" and, only if a real Monid call is shown in the video, "and Monid" |
| Never | A price, a name, a claim not in `docs/PROVEN.md`, a QR code that leads anywhere not yet public |

## Title card (optional)

Not used in the 60-second cut, because the first frame must be the app. If the owner wants one for the longer cut: 1.5 seconds, ink background, "LIFE OS" in Anton uppercase cream with one yellow underline. No sub-line.

## Checks on the finished video

- [ ] The first frame is the app, and it is not a chat.
- [ ] Every figure that shows is the owner's entry or came back live. No sample data anywhere.
- [ ] The Monid row is readable in the Receipt shot, and the "not sent" list is on screen.
- [ ] No key, no unrelated personal data, no real name that the owner did not choose to show.
- [ ] No caption says more than the screen shows.
- [ ] No cut hides a failure.
- [ ] The video is about a minute. It is on YouTube or Loom and the link opens when signed out.
