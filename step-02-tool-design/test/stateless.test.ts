import { exports } from "cloudflare:workers";
import { describe, expect, it } from "vitest";

type ToolResult = {
  isError?: boolean;
  content: { type: string; text: string }[];
  structuredContent?: Record<string, unknown>;
};

// Sends one tools/call through the Worker's own fetch handler,
// exactly as Claude or ChatGPT would over Streamable HTTP.
async function callTool(
  id: number,
  name: string,
  args: Record<string, unknown>,
): Promise<ToolResult> {
  const response = await exports.default.fetch("http://localhost/mcp", {
    method: "POST",
    headers: {
      // An in-process call has no network hop to add a Host header, and the
      // MCP handler rejects requests without one (DNS-rebinding protection).
      host: "localhost",
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id,
      method: "tools/call",
      params: { name, arguments: args },
    }),
  });
  expect(response.status).toBe(200);

  // The reply may come as JSON or as one server-sent event ("data: {...}").
  const text = await response.text();
  const json = text.startsWith("{")
    ? text
    : text
        .split("\n")
        .filter((line) => line.startsWith("data: "))
        .map((line) => line.slice("data: ".length))
        .join("");
  const message = JSON.parse(json) as {
    id: number;
    result: ToolResult;
  };
  expect(message.id).toBe(id);
  return message.result;
}

describe("stateless notes server", () => {
  it("keeps 20 concurrent create_note calls apart, and get_note reads each back", async () => {
    const titles = Array.from({ length: 20 }, (_, i) => `Note ${i + 1}`);

    // Fire all 20 at once, so they overlap inside the same Worker isolate.
    const created = await Promise.all(
      titles.map((title, i) => callTool(i + 1, "create_note", { title, body: `Body of ${title}` })),
    );
    const ids = created.map((result) => result.structuredContent?.id as string);
    expect(new Set(ids).size).toBe(20);

    // Each note comes back from KV with its own text, not another one's.
    const fetched = await Promise.all(ids.map((id, i) => callTool(100 + i, "get_note", { id })));
    fetched.forEach((result, i) => {
      expect(result.structuredContent?.title).toBe(titles[i]);
      expect(result.structuredContent?.body).toBe(`Body of ${titles[i]}`);
    });
  });

  it("returns a recoverable error for a note that does not exist", async () => {
    const result = await callTool(200, "get_note", { id: crypto.randomUUID() });
    expect(result.isError).toBe(true);
    // The message names the next step, so the model can recover.
    expect(result.content[0].text).toContain("list_notes");
  });

  it("refuses bad input with a message that says how to fix it", async () => {
    const result = await callTool(201, "create_note", { title: "", body: "Call back on Friday" });
    expect(result.isError).toBe(true);
    expect(result.content[0].text).toContain("title can't be empty");
  });
});
