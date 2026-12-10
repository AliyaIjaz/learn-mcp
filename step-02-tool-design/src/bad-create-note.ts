// ⚠️ A DELIBERATELY BAD tool, kept only for the comparison in
// tool-design-comparison.md. It is NOT registered in server.ts, so no client
// ever sees it. Compare it with create_note in server.ts.
import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

export function registerBadCreateNote(server: McpServer, env: Env): void {
  server.registerTool(
    // Bad name: "save" what? It matches nothing a user would say about notes.
    "save",
    {
      // No title, no description: the model has to guess what this does.
      // Loose schema: one free-text field, no limits, no .describe(), and the
      // title, body and account are all mashed together.
      inputSchema: z.object({ input: z.string() }),
      // No outputSchema and no annotations: the host must assume it may delete things.
    },
    async ({ input }) => {
      // No checks: an empty string or 5 MB of text is saved as is
      // (KV values can be up to 25 MiB).
      if (input.length === 0) {
        // Thrown instead of returned: the model sees a vague failure.
        throw new Error("ERR_EMPTY");
      }
      await env.NOTES.put(`note:${crypto.randomUUID()}`, input);
      // Bare "ok": no ID, so the model can't get, show or delete what it made.
      // (It also writes no metadata, so list_notes would show nothing for it.)
      return { content: [{ type: "text", text: "ok" }] };
    },
  );
}
