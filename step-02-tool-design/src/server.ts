import { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

// Why KV and not a variable in memory: Cloudflare runs many copies of this
// Worker and starts and stops them at will. A note kept in one copy's memory
// is missing when another copy answers the next call. Every copy reads KV.

// Each note is stored under "note:<id>". The full note is the value; a small
// summary is also stored as KV metadata, so list_notes can show summaries
// without opening every note.
const KEY_PREFIX = "note:";

type Note = {
  id: string;
  title: string;
  body: string;
  account?: string;
  createdAt: string;
};
type NoteSummary = Omit<Note, "body">;

// One Zod schema per input: it gives the TypeScript type, the runtime check
// and the JSON Schema the model reads in tools/list.
// The { error: "..." } texts replace Zod's default messages. The SDK sends
// them back to the model as an error result, so they say how to fix the call.
const NoteId = z
  .uuid({ error: "id must be a note ID such as 3f2b8c1e-5d4a-4c6b-9e7f-1a2b3c4d5e6f. Call list_notes to find the right ID." })
  .describe("The note's ID, as returned by create_note or list_notes.");

const ListNotesInput = z.object({
  limit: z
    .number()
    .int()
    .min(1, { error: "limit must be at least 1." })
    .max(50, { error: "limit can be at most 50. To see more notes, pass nextCursor to list_notes for the next page." })
    .default(20)
    .describe("How many notes to return, from 1 to 50. Defaults to 20."),
  cursor: z
    .string()
    .max(1000)
    .optional()
    .describe("Leave this out for the first page. To get the next page, pass the nextCursor from the previous list_notes result."),
});

const GetNoteInput = z.object({ id: NoteId });

const CreateNoteInput = z.object({
  title: z
    .string()
    .trim()
    .min(1, { error: "title can't be empty. Give the note a short headline." })
    .max(120, { error: "title can be at most 120 characters. Put the details in body instead." })
    .describe("A short headline for the note, for example \"Price list for Karachi Foods\"."),
  body: z
    .string()
    .trim()
    .min(1, { error: "body can't be empty. Put the text of the note here." })
    .max(2000, { error: "body can be at most 2000 characters. Shorten it, or split it into several notes." })
    .describe("The full text of the note, up to 2000 characters."),
  account: z
    .string()
    .trim()
    .min(1, { error: "account can't be empty. Leave it out if the note is not about one customer." })
    .max(100, { error: "account can be at most 100 characters." })
    .optional()
    .describe("The customer account the note is about, for example \"Karachi Foods\". Leave it out if the note is not about one customer."),
});

const DeleteNoteInput = z.object({ id: NoteId });

// Output schemas: the shape of structuredContent. Clients can check the result
// against them, and code (like a widget in step 9) can read fields reliably.
const NoteSummaryOutput = z.object({
  id: z.string(),
  title: z.string(),
  account: z.string().optional(),
  createdAt: z.string(),
});
const NoteOutput = NoteSummaryOutput.extend({ body: z.string() });
const ListNotesOutput = z.object({
  notes: z.array(NoteSummaryOutput),
  nextCursor: z
    .string()
    .nullable()
    .describe("Pass this to list_notes to get the next page. null means there are no more notes."),
});
const DeleteNoteOutput = z.object({ id: z.string(), deleted: z.literal(true) });

// Annotations: hints about side effects. Hosts use them to decide what to
// auto-approve and what to confirm with the user first.
const READ_ONLY = {
  readOnlyHint: true, // changes nothing
  destructiveHint: false,
  idempotentHint: true, // calling twice gives the same result
  openWorldHint: false, // only touches this server's own KV, no outside services
} as const;

// Errors are returned as results with isError: true, never thrown. A thrown
// error reaches the model as a vague failure; an error result tells it what
// went wrong and what to do next, so it can fix the call or tell the user.
function toolError(text: string) {
  return { isError: true as const, content: [{ type: "text" as const, text }] };
}
const STORAGE_ERROR =
  "Couldn't reach note storage just now. This is usually brief: wait a few seconds and try the same call again.";

// A one-line description of a note for the text summaries.
function describeNote(note: NoteSummary): string {
  const account = note.account ? ` (${note.account})` : "";
  return `"${note.title}"${account}, ID ${note.id}, created ${note.createdAt}`;
}

// Called once per request with that request's env.
export function createServer(env: Env): McpServer {
  const server = new McpServer({ name: "learn-mcp-step-02", version: "1.0.0" });

  server.registerTool(
    "list_notes",
    {
      title: "List account notes",
      description:
        "List the sales rep's account notes as short summaries (ID, title, account and date), one page at a time. Use this to browse notes or to find a note's ID. It does not return the note text: use get_note for that.",
      inputSchema: ListNotesInput,
      outputSchema: ListNotesOutput,
      annotations: READ_ONLY,
    },
    async ({ limit, cursor }) => {
      let page: KVNamespaceListResult<NoteSummary>;
      try {
        page = await env.NOTES.list<NoteSummary>({ prefix: KEY_PREFIX, limit, cursor });
      } catch {
        return toolError(
          cursor
            ? "That cursor is not valid or has expired. Call list_notes again without a cursor to start from the first page."
            : STORAGE_ERROR,
        );
      }
      const notes = page.keys.flatMap((key) => (key.metadata ? [key.metadata] : []));
      const result = {
        notes,
        nextCursor: page.list_complete ? null : page.cursor,
      };
      const lines = notes.map((note) => `- ${describeNote(note)}`);
      const summary =
        notes.length === 0
          ? "No notes found."
          : `Found ${notes.length} note(s):\n${lines.join("\n")}`;
      const more = result.nextCursor ? "\nMore notes are available: pass nextCursor to list_notes." : "";
      return {
        content: [{ type: "text", text: summary + more }],
        structuredContent: result,
      };
    },
  );

  server.registerTool(
    "get_note",
    {
      title: "Get an account note",
      description:
        "Get one account note by its ID, including its full text. Use list_notes first if you don't know the ID.",
      inputSchema: GetNoteInput,
      outputSchema: NoteOutput,
      annotations: READ_ONLY,
    },
    async ({ id }) => {
      let note: Note | null;
      try {
        note = await env.NOTES.get<Note>(KEY_PREFIX + id, "json");
      } catch {
        return toolError(STORAGE_ERROR);
      }
      if (!note) {
        return toolError(
          `No note has the ID ${id}. It may have been deleted, or the ID may be wrong. Call list_notes to see the notes that exist and their IDs.`,
        );
      }
      return {
        content: [{ type: "text", text: `Note ${describeNote(note)}:\n\n${note.body}` }],
        structuredContent: note,
      };
    },
  );

  server.registerTool(
    "create_note",
    {
      title: "Create an account note",
      description:
        "Save a new account note, such as a call summary or a follow-up for a customer. Returns the new note with its ID. Use this only when the user asks to write, save or add a note.",
      inputSchema: CreateNoteInput,
      outputSchema: NoteOutput,
      annotations: {
        readOnlyHint: false, // it writes to KV
        destructiveHint: false, // it only adds; nothing existing is changed or lost
        idempotentHint: false, // calling twice makes two notes
        openWorldHint: false,
      },
    },
    async ({ title, body, account }) => {
      const note: Note = {
        id: crypto.randomUUID(),
        title,
        body,
        ...(account ? { account } : {}),
        createdAt: new Date().toISOString(),
      };
      const summary: NoteSummary = {
        id: note.id,
        title: note.title,
        ...(note.account ? { account: note.account } : {}),
        createdAt: note.createdAt,
      };
      try {
        await env.NOTES.put(KEY_PREFIX + note.id, JSON.stringify(note), { metadata: summary });
      } catch {
        return toolError(`The note was not saved. ${STORAGE_ERROR}`);
      }
      return {
        content: [{ type: "text", text: `Created note ${describeNote(note)}.` }],
        structuredContent: note,
      };
    },
  );

  server.registerTool(
    "delete_note",
    {
      title: "Delete an account note",
      description:
        "Permanently delete one account note by its ID. Use this only when the user asks to delete or remove a specific note. Use list_notes first if you don't know the ID.",
      inputSchema: DeleteNoteInput,
      outputSchema: DeleteNoteOutput,
      annotations: {
        readOnlyHint: false,
        destructiveHint: true, // removes data for good, so hosts should confirm first
        idempotentHint: true, // deleting the same note twice leaves the same end state
        openWorldHint: false,
      },
    },
    async ({ id }) => {
      const key = KEY_PREFIX + id;
      try {
        // KV's delete succeeds even when the key is missing, so check first.
        const existing = await env.NOTES.get(key);
        if (existing === null) {
          return toolError(
            `No note has the ID ${id}, so nothing was deleted. It may already be deleted. Call list_notes to see the notes that exist and their IDs.`,
          );
        }
        await env.NOTES.delete(key);
      } catch {
        return toolError(`The note was not deleted. ${STORAGE_ERROR}`);
      }
      return {
        content: [{ type: "text", text: `Deleted note ${id}.` }],
        structuredContent: { id, deleted: true as const },
      };
    },
  );

  return server;
}
