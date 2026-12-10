# Bad vs good: `save` vs `create_note`

Both tools save a note to the same Workers KV namespace. The bad one is in `src/bad-create-note.ts` (not registered, so no client sees it). The good one is `create_note` in `src/server.ts`.

The model never reads our code. It sees only a tool's **name, description, input schema and annotations**, so those decide whether it picks the tool and calls it correctly.

| What the model sees | Bad: `save` | Good: `create_note` | Why the good one gets called correctly more often |
|---|---|---|---|
| **Name** | `save` | `create_note` | Clients like claude.ai search tool names for the user's words. "Add a note" matches `create_note`; `save` could mean anything (save a file? a setting?). |
| **Title and description** | none | "Save a new account note, such as a call summary or a follow-up for a customer. Returns the new note with its ID. Use this only when the user asks to write, save or add a note." | The description says what it does, what it returns and when to use it. With none, the model guesses, or skips the tool. |
| **Input schema** | `{ input: string }`, no limits, no descriptions | `title` (1 to 120 characters), `body` (1 to 2000), optional `account` (1 to 100), each with `.describe()` and an example | Separate, described fields tell the model exactly what to send. Limits stop empty or huge notes before the code runs. With one `input` string, every call is formatted differently. |
| **Output** | `"ok"` | Short text plus `structuredContent` with the new `id`, matching an `outputSchema` | With the ID, the model can show, fetch or delete the note it just made. With `"ok"`, it can't refer to it at all. |
| **Annotations** | none, so the host assumes the worst (might delete data) | `readOnlyHint: false`, `destructiveHint: false`, `idempotentHint: false`, `openWorldHint: false` | The host knows this only adds data, so it can ask the user in a calm way instead of treating it like a delete. |
| **Errors** | throws `ERR_EMPTY` | Returns `isError` with "title can't be empty. Give the note a short headline." | A thrown error looks like "the server is broken." A clear error result lets the model fix its call and try again. |
| **Fits the rest of the toolset** | Writes no metadata, so `list_notes` can't show the note | Writes the summary as KV metadata | Tools that share one design work together: create, then list, then get, then delete. |

## In one sentence

The model only knows what the tool *tells* it, so a clear name, a description that says when to use it, a tight described schema, an ID in the result, honest annotations and fixable errors make the good tool the obvious, safe choice, while the bad one is a guess every time.
