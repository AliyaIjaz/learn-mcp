import { env } from "cloudflare:workers";
import { createMcpHandler } from "agents/mcp/server";
import { createServer } from "./server";

// One handler, shared by every request this copy of the Worker answers. A
// "list changed" notification only reaches subscriptions/listen streams opened
// on the same handler, so a new handler per request would notify nobody.
// createServer still runs for each request, and the notes still live in KV.
const mcpHandler = createMcpHandler(
  () => createServer(env, () => mcpHandler.notify.resourcesChanged()),
  { route: "/mcp" },
);

export default {
  async fetch(request, env, ctx): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === "/mcp") {
      return mcpHandler(request, env, ctx);
    }
    return new Response("learn-mcp-step-03: the MCP endpoint is at /mcp\n", { status: 404 });
  },
} satisfies ExportedHandler<Env>;
