# Step 01: Hello World: my notes

**Live MCP URL:** https://learn-mcp-step-01.aliyaijaz786.workers.dev/mcp

## What this server does

A minimal remote MCP server on Cloudflare Workers, served over Streamable HTTP at `/mcp`, with two tools:

- `greet`: takes a required `name` and returns a friendly greeting.
- `get_time`: takes an optional IANA `timezone` (for example `Asia/Karachi`) and returns the current time there, or in UTC. A bad zone returns `isError: true` with a message that tells the model how to fix it.

## How it is built

- `src/index.ts` creates the MCP handler **once**, with `createMcpHandler` from `agents/mcp/server`.
- For **every request**, the handler calls `createServer()` in `src/server.ts`, which builds a fresh `McpServer` and registers the tools. Nothing about a request is kept in module scope, so any copy of the Worker can answer any request.
- Inputs and outputs are Zod 4 schemas wrapped in `z.object(...)`, so one schema gives the TypeScript type, the runtime check and the JSON Schema the model reads.

## Run, test and deploy

Run everything from inside `step-01-hello-world/`.

```bash
npm install
npm run typecheck   # wrangler types && tsc
npm run dev         # local server at http://localhost:8787/mcp
npm test            # 20 concurrent greet calls, each must get its own name back
npm run deploy      # needs `npx wrangler login` first
```

Inspector: `npx @modelcontextprotocol/inspector@2.18.0`, transport **Streamable HTTP**, URL `http://localhost:8787/mcp` (or the live URL).

## Things I ran into

- A `GET /mcp` answered with **405 Method Not Allowed** is normal: the server is stateless and keeps no open stream, so clients use POST only.
- The Inspector's form didn't show the optional `timezone` field. The CLI mode passes it fine:
  `npx @modelcontextprotocol/inspector@2.18.0 --cli http://localhost:8787/mcp --method tools/call --tool-name get_time --tool-arg timezone=Asia/Karachi`
- My repo is on a non-Mac drive, so macOS adds `._*` files. Vitest skips them (see `vitest.config.ts`) and I added `._*` to `.gitignore`.
- If the McpServer is created once at module level instead of in the factory, the concurrent test fails (HTTP 500s), because one server can only serve one request at a time.

## Practice questions

Practice: 1 B, 2 D, 3 A, 4 A, 5 A, 6 C, 7 B, 8 D, 9 D, 10 C, 11 D, 12 C, 13 D, 14 A, 15 A

Score: 11 of 15. Missed 4 (C), 9 (B), 13 (A), 15 (D).

## Reflection

- **What I learned:** how a stateless MCP server works: the handler is created once, but every request gets a fresh `McpServer`, so no user's data can leak into another user's reply and any copy of the Worker can answer. My 20-concurrent-call test proves it.
- **What was hard and how I got past it:** the MCP Inspector's UI. The GET 405 looked like an error and the form hid the optional `timezone` field, but after a few minutes of focus I found all its options, and I used its CLI mode to call `get_time` with an argument.
- **What I'll learn next on my own:** revise these concepts, especially why the 2026-07-28 spec has no sessions or `initialize` handshake and how `server/discover` works (book lesson 17.4 and field guide F8), since I missed practice questions 4 and 15 on them.
