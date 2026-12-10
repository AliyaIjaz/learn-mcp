import { createMcpHandler } from "agents/mcp/server";
import { createServer } from "./server";

// Built once, when the Worker starts. The handler holds no request data:
// for every request it calls createServer() to get a fresh McpServer.
const mcpHandler = createMcpHandler(() => createServer(), { route: "/mcp" });

export default {
  async fetch(request, env, ctx): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === "/mcp") {
      return mcpHandler(request, env, ctx);
    }
    return new Response("learn-mcp-step-01: the MCP endpoint is at /mcp\n", { status: 404 });
  },
} satisfies ExportedHandler<Env>;
