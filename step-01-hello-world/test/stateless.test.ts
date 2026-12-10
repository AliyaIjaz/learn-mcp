import { exports } from "cloudflare:workers";
import { describe, expect, it } from "vitest";

// Sends one tools/call to greet through the Worker's own fetch handler,
// exactly as Claude or ChatGPT would over Streamable HTTP.
async function callGreet(id: number, name: string): Promise<string> {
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
      params: { name: "greet", arguments: { name } },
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
    result: { structuredContent: { greeting: string } };
  };
  expect(message.id).toBe(id);
  return message.result.structuredContent.greeting;
}

describe("stateless server", () => {
  it("keeps 20 concurrent greet calls apart", async () => {
    const names = Array.from({ length: 20 }, (_, i) => `User${i + 1}`);

    // Fire all 20 at once, so they overlap inside the same Worker isolate.
    const greetings = await Promise.all(names.map((name, i) => callGreet(i + 1, name)));

    greetings.forEach((greeting, i) => {
      expect(greeting).toContain(`${names[i]}!`);
      // No other user's name may leak into this reply.
      for (const other of names) {
        if (other !== names[i]) expect(greeting).not.toContain(`${other}!`);
      }
    });
  });
});
