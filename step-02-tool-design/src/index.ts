import { createMcpHandler } from "agents/mcp/server";
import { createServer } from "./server";

export default {
  async fetch(request, env, ctx): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === "/mcp") {
      // Built for each request, so the tools get this request's env (and its NOTES
      // KV binding). Nothing is kept between requests: the notes live in KV.
      const mcpHandler = createMcpHandler(() => createServer(env), { route: "/mcp" });
      return mcpHandler(request, env, ctx);
    }
    return new Response("learn-mcp-step-02: the MCP endpoint is at /mcp\n", { status: 404 });
  },
} satisfies ExportedHandler<Env>;
