# Step 02: Designing Good Tools: my notes

**Live MCP URL:** https://learn-mcp-step-02.aliyaijaz786.workers.dev/mcp

## What this server does

Account notes for Stockroom's sales reps, stored in Cloudflare Workers KV (binding `NOTES`, namespace `learn-mcp-step-02-notes`). Four tools:

| Tool | What it does | Annotations |
|---|---|---|
| `list_notes` | Short summaries (ID, title, account, date), one page at a time, with `nextCursor` | read-only, idempotent |
| `get_note` | One note's full text by ID | read-only, idempotent |
| `create_note` | Saves a new note (`title`, `body`, optional `account`) and returns its ID | writes, not destructive, not idempotent |
| `delete_note` | Deletes one note by ID | writes, **destructive**, idempotent |

All four have `openWorldHint: false`: they only touch this server's own KV.

## How it is built

- **KV, not memory.** Cloudflare runs many copies of the Worker. A note kept in one copy's memory is missing when another copy answers, so notes live in KV, which every copy can read. KV is eventually consistent (up to a minute to reach other regions), which is fine for notes.
- **KV metadata** holds each note's summary, so `list_notes` reads every summary in one `list` call without fetching each full note.
- `src/index.ts` builds the MCP handler per request and calls `createServer(env)`, so the tools can reach `env.NOTES`.
- Every tool returns `structuredContent` (matching an `outputSchema`) plus a short text summary.
- Errors are returned as `isError` results that say what to do next (for example "Call list_notes to see the notes that exist"), never thrown.
- `src/bad-create-note.ts` is a deliberately bad `save` tool (not registered). [tool-design-comparison.md](tool-design-comparison.md) compares it with `create_note`.

## Run, test and deploy

Run everything from inside `step-02-tool-design/`.

```bash
npm install
npm run typecheck   # wrangler types && tsc
npm run dev         # local server at http://localhost:8787/mcp, with a local KV in .wrangler/
npm test            # 20 concurrent create_note + get_note calls, plus error messages
npm run deploy
```

## Testing tool selection in Claude and ChatGPT

| # | Prompt | Expected tool | Claude | ChatGPT |
|---|---|---|---|---|
| 1 | "Write down that I called Ali at Karachi Foods and he wants a price list on Friday." | `create_note` | ✅ | ✅ |
| 2 | "What notes do I have so far?" | `list_notes` | ✅ | ✅ |
| 3 | "Show me the full text of my Karachi Foods note." | `list_notes` → `get_note` | ✅ | ✅ |
| 4 | "Add a follow-up for Lahore Traders: send the revised quote by Monday." | `create_note` | ✅ | ✅ |
| 5 | "I don't need the Karachi Foods note anymore, please remove it." | `delete_note` | ✅ | ✅ |

All five prompts picked the expected tool in both Claude and ChatGPT, without naming the tool.

## Things I ran into

- Wrangler asked whether local dev should use the remote KV. I said **No**, so local tests use a pretend KV in `.wrangler/state/` and the real namespace stays clean.
- `delete_note` ran without asking me first, even with `destructiveHint: true`. Annotations are only hints: the app's own tool permissions win. A server can't force a confirmation this way; step 16 adds a real server-side confirmation (elicitation).
- ChatGPT turned "Friday" into a full date and rewrote my note as bullet points: the model writes the `body`, not the user.
- `delete_note` is idempotent (deleting twice leaves the note gone either way), but `create_note` isn't (twice makes two notes).

## Practice questions

Practice: 1 B, 2 C, 3 B, 4 D, 5 A, 6 B, 7 D, 8 A, 9 C, 10 D, 11 A, 12 C, 13 D, 14 C, 15 B

Score: 13 of 15. Missed 2 (answer A) and 3 (answer C).

## Reflection

- **What I learned:** workers kv, namespace and binding
- **What was hard and how I got past it:** nothing was hard. I just learned and understand
- **What I'll learn next on my own:** I will revise the topics in this step.
