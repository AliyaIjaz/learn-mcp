import { describe, expect, it } from "vitest";
import { call } from "./mcp-client";

// Runs prompts/get and returns the text of its one message.
async function getPromptText(args: Record<string, string>): Promise<string> {
  const message = await call("prompts/get", { name: "summarize_notes", arguments: args });
  const messages = message.result?.messages as { role: string; content: { text: string } }[];
  expect(messages).toHaveLength(1);
  expect(messages[0].role).toBe("user");
  return messages[0].content.text;
}

describe("summarize_notes prompt", () => {
  it("is listed with an optional tag", async () => {
    const message = await call("prompts/list");
    const [prompt] = message.result?.prompts as {
      name: string;
      arguments: { name: string; required?: boolean }[];
    }[];
    expect(prompt.name).toBe("summarize_notes");
    expect(prompt.arguments[0].name).toBe("tag");
    expect(prompt.arguments[0].required).toBeFalsy();
  });

  it("asks for all notes when there is no tag", async () => {
    const text = await getPromptText({});
    expect(text).toContain("all my account notes");
    expect(text).toContain("list_notes");
    expect(text).toContain("note://");
  });

  it("asks only for notes with the tag, in lower case", async () => {
    const text = await getPromptText({ tag: "Pricing" });
    expect(text).toContain('tagged "pricing"');
    expect(text).not.toContain("all my account notes");
  });

  it("refuses a tag that is too long", async () => {
    const message = await call("prompts/get", {
      name: "summarize_notes",
      arguments: { tag: "x".repeat(31) },
    });
    expect(message.error?.code).toBe(-32602);
  });
});

describe("note tags", () => {
  it("saves a tag in lower case and shows it in list_notes", async () => {
    const created = await call("tools/call", {
      name: "create_note",
      arguments: { title: "Tagged", body: "Discount agreed.", tag: "Pricing" },
    });
    const { id } = created.result?.structuredContent as { id: string };

    const listed = await call("tools/call", { name: "list_notes", arguments: {} });
    const { notes } = listed.result?.structuredContent as { notes: { id: string; tag?: string }[] };
    expect(notes.find((note) => note.id === id)?.tag).toBe("pricing");
  });
});
