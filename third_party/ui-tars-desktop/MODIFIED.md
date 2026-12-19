# Files ported from UI-TARS Desktop

Upstream: https://github.com/bytedance/UI-TARS-desktop, commit 3ac2cb8d946d78d5ff92ad17b318eaafa18c178c.
Licence: Apache-2.0, copied verbatim in `LICENSE` beside this file. Each file below starts with the
attribution header from `docs/design/CHAT-UI.md` section 4.3.

| Life OS file | Upstream file | Commit | What changed |
|---|---|---|---|
| `apps/web/src/chat/data/sse-frames.ts` | `multimodal/tarko/agent-ui/src/common/services/apiService.ts` (the `sendStreamingQuery` frame splitter) | 3ac2cb8d | A pure function over a text buffer that returns whole blocks and the remainder; adds `id:` and `event:` fields and skips comment lines. Used by `HttpTransport.subscribe` in `apps/web/src/transport.ts` |
| `apps/web/src/chat/sidebar/group-threads.ts` | `multimodal/tarko/agent-ui/src/standalone/sidebar/ChatSession.tsx` (date buckets and search filter) | 3ac2cb8d | A pure function; a workspace level above the date buckets; pinned and archived groups; buckets computed in a given time zone, not the browser clock |
| `apps/web/src/chat/thread/use-stick-to-bottom.ts` | `multimodal/tarko/agent-ui/src/standalone/chat/hooks/useScrollToBottom.ts` | 3ac2cb8d | Replay mode and jotai removed; the owner's own send is a counter; 50px threshold; reduced motion respected |
| `apps/web/src/chat/composer/autosize.ts` | `multimodal/tarko/agent-ui/src/standalone/chat/MessageInput/ChatInput.tsx` (inline autosize) | 3ac2cb8d | Extracted into a function with a floor and a ceiling; overflow switches on above the ceiling |
| `apps/web/src/chat/composer/paste-files.ts` | `multimodal/tarko/agent-ui/src/common/utils/clipboard.ts` (`handleMultimodalPaste`) | 3ac2cb8d | No custom clipboard protocol; returns image and PDF files from a paste or drop; base64 reader for `POST /v1/imports`; text paste left to the field |

Re-implemented patterns (no code copied) are credited in the pull request body only.
