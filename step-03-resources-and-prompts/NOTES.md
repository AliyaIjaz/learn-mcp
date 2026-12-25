# Step 03: Resources and Prompts: my notes

**Live MCP URL:** https://learn-mcp-step-03.aliyaijaz786.workers.dev/mcp

## What this server does

The step 02 notes server, now offering all three MCP building blocks. Notes are stored in Cloudflare Workers KV (binding `NOTES`, namespace `learn-mcp-step-03-notes`).

- **4 tools:** `list_notes`, `get_note`, `create_note`, `delete_note`. Notes can now have an optional `tag`.
- **1 resource template:** `note://{id}`, which returns a note's text. `resources/list` shows up to 50 notes, and the template can read any note by its ID.
- **1 prompt:** `summarize_notes`, with an optional `tag`.

## Tool, resource or prompt?

| Feature | What it is | Who chooses it | Why |
|---|---|---|---|
| `create_note` | Tool | The model | It changes data, and the model fills in the title, body, account and tag |
| `delete_note` | Tool | The model | It changes data for good, so it must never happen just by reading something |
| `list_notes` | Tool | The model | The model needs it in the middle of a task, to find a note's ID |
| `get_note` | Tool | The model | The model reads a note when it needs the text to answer |
| `note://{id}` | Resource | The app or the user | Read-only data at a fixed address, attached to a chat on purpose |
| `summarize_notes` | Prompt | The user | A task the user starts from a menu |

**Why is the same note both a tool and a resource?** `get_note` is for when the model decides it needs the note. `note://{id}` is for when I decide to attach it. Not every app shows resources, so the tools make sure the notes can always be reached.

**Should anything move?** Nothing has to move now. `summarize_notes` is the best candidate: in step 10 it could become a skill.

## How the "list changed" notification works

- A client opens a `subscriptions/listen` stream and waits.
- `create_note` and `delete_note` send `notifications/resources/list_changed` after they succeed.
- The notification doesn't contain the new note. The client calls `resources/list` again to see it.
- It only reaches clients listening on the same handler, so `src/index.ts` now shares one handler instead of making a new one for each request.
- Cloudflare runs many copies of the Worker, so a listener on another copy misses it. That is fine here, because a client can always ask for the list again.

## Why MCP prompts are rarely used today

Prompts are still in the MCP spec, but few servers offer them. The user has to know the prompt exists and pick it, and apps differ in how they show prompts, or whether they show them at all. A skill served over MCP (step 10) fits the same job better:

| | Prompt | Skill over MCP |
|---|---|---|
| Who picks it | The user, from a menu | The model, when the task needs it |
| When it loads | When the user picks it | Short description first, full steps only when needed |
| Across apps | Needs a menu for prompts in the app | Built on resources, so it doesn't need a prompt menu, but the app must support skills |

## Run and test

Run everything from inside `step-03-resources-and-prompts/`.

```bash
npm install
npm run typecheck
npm test            # tools, resources, prompt, tags and the notification
npm run dev         # local server at http://localhost:8787/mcp
```

In the MCP Inspector, I created a tagged note, opened it as a resource and ran `summarize_notes`. The Inspector shows the prepared message, not a summary, because it has no AI model.

## How Claude and ChatGPT show resources and prompts

**Claude**

- **Resource:** in the **+** menu, the notes are under **Plugins**, then **Files**. I attached the Lahore Traders note and asked what the customer wants. Claude answered from the note: deliveries on Mondays (`claude.png`).
- **Prompt:** `summarize_notes` is in the same **+** menu, under **Plugins**. I ran it with the tag `pricing`. Claude added it to the chat as an attachment, used my server, and summarized only the Karachi Foods note. Lahore Traders, tagged `delivery`, was left out (`claude1.png`).

**ChatGPT**

- **Tools:** work. ChatGPT showed all my notes.
- **Resource:** I found no way to attach a note. When I asked, ChatGPT listed only the four tools and said the app doesn't expose its notes as resources (`chatgpt.png`). That is wrong: this server does expose them, and Claude listed and attached them. The app decides whether to show resources, which is why the notes tools stay.
- **Prompt:** I could not find `summarize_notes` anywhere in ChatGPT, so there was no way to pick it.

**MCP Inspector** (connected to the server, for what ChatGPT doesn't show)

- **Resource:** both notes and the `note://{id}` template are listed, and opening the Lahore Traders note shows its text (`inspector.png`).
- **Prompt:** `summarize_notes` with the tag `pricing` returns the prepared message, not a summary (`inspector1.png`).

## Things I ran into

- With `compatibility_date` set to the day I created the step, the tests wouldn't start: the pinned Wrangler version only supports dates up to 2026-12-21, so I use that date.

## Practice questions

Practice: 1 D, 2 A, 3 B, 4 C, 5 D, 6 A, 7 D, 8 C, 9 D, 10 B, 11 C, 12 B, 13 A, 14 D, 15 A

Score: 14 of 15. Missed 7 (answer B).

## Reflection

- **What I learned:** The three MCP primitives. The model chooses tools, the app or user has option to attach resources, and the user picks prompts. A search is still a tool even though it only reads data.
- **What was hard and how I got past it:** I couldn't find my notes as resources in Claude until I looked under Plugins, then Files. ChatGPT couldn't attach a note and there was no prompt template and gave me a wrong reason, so I checked with the MCP Inspector.
- **What I'll learn next on my own:** How to use skills instead of prompt templates
