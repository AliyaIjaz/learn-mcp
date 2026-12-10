import { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

// One Zod schema per input and output: it gives the TypeScript type,
// the runtime check and the JSON Schema the model reads in tools/list.
const GreetInput = z.object({
  name: z
    .string()
    .trim()
    .min(1)
    .max(100)
    .describe("The name of the person to greet, for example \"Aliya\"."),
});
const GreetOutput = z.object({
  greeting: z.string(),
});

const GetTimeInput = z.object({
  timezone: z
    .string()
    .max(64)
    .optional()
    .describe(
      "An IANA time zone name such as \"Asia/Karachi\" or \"America/New_York\". Leave it out to get UTC.",
    ),
});
const GetTimeOutput = z.object({
  timezone: z.string(),
  time: z.string(),
  iso: z.string(),
});

// Called by the handler once per request. Everything the server needs is
// built here, so no request ever shares an McpServer with another one.
export function createServer(): McpServer {
  const server = new McpServer({ name: "learn-mcp-step-01", version: "1.0.0" });

  server.registerTool(
    "greet",
    {
      title: "Greet someone",
      description:
        "Return a short, friendly greeting for a person by name. Use this when the user asks you to greet or say hello to someone.",
      inputSchema: GreetInput,
      outputSchema: GreetOutput,
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ name }) => {
      const output = { greeting: `Hello, ${name}! Welcome to Stockroom's MCP server.` };
      return {
        content: [{ type: "text", text: output.greeting }],
        structuredContent: output,
      };
    },
  );

  server.registerTool(
    "get_time",
    {
      title: "Get the current time",
      description:
        "Return the current date and time, in a given IANA time zone or in UTC if none is given. Use this when the user asks what time or date it is, anywhere in the world.",
      inputSchema: GetTimeInput,
      outputSchema: GetTimeOutput,
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ timezone }) => {
      const zone = timezone ?? "UTC";
      const now = new Date();
      let time: string;
      try {
        time = new Intl.DateTimeFormat("en-US", {
          timeZone: zone,
          dateStyle: "full",
          timeStyle: "long",
        }).format(now);
      } catch {
        // A bad zone name is the caller's mistake, so say how to fix it instead of throwing.
        return {
          isError: true,
          content: [
            {
              type: "text",
              text: `"${zone}" is not a valid IANA time zone. Try a name like "Asia/Karachi", "Europe/London" or "UTC".`,
            },
          ],
        };
      }
      const output = { timezone: zone, time, iso: now.toISOString() };
      return {
        content: [{ type: "text", text: `It is ${time} in ${zone}.` }],
        structuredContent: output,
      };
    },
  );

  return server;
}
