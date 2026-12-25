import { createExecutionContext } from "cloudflare:test";
import { env } from "cloudflare:workers";
import worker from "../src/index";

export type Message = {
  id?: number;
  method?: string;
  result?: Record<string, unknown>;
  error?: { code: number; message: string };
};

// Sends one request the way a 2026-07-28 client does: _meta says who is
// calling, and the mcp-* headers repeat the method and the name or URI.
//
// It calls the Worker's fetch directly. The Workers runtime doesn't let one
// request read another request's stream, and the listening test needs the open
// stream and the create_note call to share one test.
export function post(method: string, params: Record<string, unknown> = {}): Promise<Response> {
  const name = params.name ?? params.uri;
  const request = new Request<unknown, IncomingRequestCfProperties>("http://localhost/mcp", {
    method: "POST",
    headers: {
      host: "localhost",
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
      "mcp-protocol-version": "2026-07-28",
      "mcp-method": method,
      ...(typeof name === "string" ? { "mcp-name": name } : {}),
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method,
      params: {
        ...params,
        _meta: {
          "io.modelcontextprotocol/protocolVersion": "2026-07-28",
          "io.modelcontextprotocol/clientInfo": { name: "test", version: "1.0.0" },
          "io.modelcontextprotocol/clientCapabilities": {},
        },
      },
    }),
  });
  return worker.fetch(request, env, createExecutionContext());
}

export async function call(method: string, params?: Record<string, unknown>): Promise<Message> {
  const response = await post(method, params);
  return (await response.json()) as Message;
}
