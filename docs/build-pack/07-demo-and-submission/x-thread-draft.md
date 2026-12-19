# Post drafts

Public post drafts for the Burn the Chat entry: one for X and one for LinkedIn. The owner posts. The agent never posts, replies, likes or edits a post (HUMAN-9).

Event rule (verified 19 December 2026): a public post on X tagging @openuidev, or on LinkedIn tagging OpenUI, with a link to the build. "The post has to be public: we check it."

## Slots

| Slot | Fill with | Source |
|---|---|---|
| `[REPO LINK]` | The public GitHub link to the repo (owner and name confirmed in HUMAN-1) | `submission-checklist.md` row "Repo or package link" |
| `[VIDEO LINK]` | The YouTube or Loom link of the video | `submission-checklist.md` row "Video" |

Which account posts, and whether the post links to the repo, the video, or the burnthechat.com share link of the build, is the owner's choice. The plan reads the link as the build's own burnthechat.com share link (an inference from the site's code, not stated by the event). Check on the live form and put the right link in the slot.

## Rules before posting

- Every claim in the post has a row in `docs/PROVEN.md`. A claim with no row is cut.
- Do not tag or name Monid's account unless the owner has confirmed its handle. "Monid" as plain text is fine. Mention Monid only if a real Monid call is in the video.
- No amount, no name, no key, no unrelated personal data in the text or the image.
- Do not say "on-device" for a model. A hosted or self-hosted model is called that.
- Post publicly. After posting, open the post in a signed-out browser window and check it shows, tags OpenUI and carries the link.

## X post

Counts use 23 characters for each link (how X counts links). The post is 272 characters with both links in, under the 280 limit of a standard account.

```
Life OS: a decision app with no chat box.

A washing machine breaks before a trip. It shows what repair or replacement does to the budget, with three separate opinions.

Screens by @openuidev. Prices via Monid.

Video: [VIDEO LINK]
Code: [REPO LINK]
```

### Optional replies in the same thread

Reply 1 (234 characters):

```
How OpenUI does the work: the model writes each screen as an OpenUI Lang program from a strict case description. Code validates it, then the Renderer shows it. If it fails twice, a fixed view appears. The model never writes an amount.
```

Reply 2 (149 characters):

```
Nothing in the app is mocked. Every outside call is a row on the Receipt, with the list of what was not sent. Recorded responses exist only in tests.
```

Use reply 1 only if T10 to T12 are in `docs/PROVEN.md`. Use reply 2 only if T24 and T31 are.

## LinkedIn post

Tag OpenUI by typing the name in the composer and choosing the company page from the list, so that it becomes a real tag. Check that it did. The text is 405 characters with both links in.

```
Life OS is a decision app with no chat box. When a washing machine breaks before a family trip, it shows what repair or replacement does to the trip budget. It gives three separate opinions, saves the decision and follows up on it. Screens are composed by OpenUI from the state of the case. Public prices come through Monid. Every outside call is listed on a Receipt. Video: [VIDEO LINK] Code: [REPO LINK]
```

With the tag, add a line at the start: `@OpenUI` (selected from the list).

## After posting

- [ ] The post is public and opens when signed out.
- [ ] The tag to OpenUI is live (a link, not plain text).
- [ ] The link in the post opens.
- [ ] The post URL is saved for the form, if the form asks for it (check on the live form).
