import { describe, expect, it } from "vitest";
import { call, post, type Message } from "./mcp-client";

async function createNote(title: string, body: string): Promise<string> {
  const message = await call("tools/call", { name: "create_note", arguments: { title, body } });
  return (message.result?.structuredContent as { id: string }).id;
}

// Opens a subscriptions/listen stream and returns a function that waits for
// the next message on it.
async function listen() {
  const response = await post("subscriptions/listen", {
    notifications: { resourcesListChanged: true },
  });
  const reader = response.body!.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  const next = async (): Promise<Message> => {
    for (;;) {
      const end = buffer.indexOf("\n\n");
      if (end >= 0) {
        const event = buffer.slice(0, end);
        buffer = buffer.slice(end + 2);
        const data = event.split("\n").find((line) => line.startsWith("data: "));
        if (data) return JSON.parse(data.slice("data: ".length)) as Message;
        continue;
      }
      const { value, done } = await reader.read();
      if (done) throw new Error("The stream closed before the next message.");
      buffer += decoder.decode(value, { stream: true });
    }
  };
  return { next, close: () => reader.cancel() };
}

describe("notes as resources", () => {
  it("lists a new note and reads its text back", async () => {
    const id = await createNote("Price list", "Send the price list on Friday.");
    const uri = `note://${id}`;

    const list = await call("resources/list");
    expect(list.result?.resources).toContainEqual(
      expect.objectContaining({ uri, title: "Price list", mimeType: "text/plain" }),
    );

    const read = await call("resources/read", { uri });
    expect(read.result?.contents).toEqual([
      { uri, mimeType: "text/plain", text: "Send the price list on Friday." },
    ]);
  });

  it("offers the note://{id} template", async () => {
    const message = await call("resources/templates/list");
    expect(message.result?.resourceTemplates).toContainEqual(
      expect.objectContaining({ uriTemplate: "note://{id}" }),
    );
  });

  it.each([`note://${crypto.randomUUID()}`, "note://not-a-real-id"])(
    "answers %s with a not-found error",
    async (uri) => {
      const message = await call("resources/read", { uri });
      expect(message.result).toBeUndefined();
      expect(message.error?.code).toBe(-32602);
    },
  );

  it("tells a listening client when a note is created and when it is deleted", async () => {
    const stream = await listen();
    expect((await stream.next()).method).toBe("notifications/subscriptions/acknowledged");

    const id = await createNote("Temporary", "Delete me.");
    expect((await stream.next()).method).toBe("notifications/resources/list_changed");

    await call("tools/call", { name: "delete_note", arguments: { id } });
    expect((await stream.next()).method).toBe("notifications/resources/list_changed");
    await stream.close();
  });
});
