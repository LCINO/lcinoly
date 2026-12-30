import { createStart, createMiddleware } from "@tanstack/react-start";

import { handleAgentRequest } from "./lib/agent/handler";
import { handleClickRequest } from "./lib/click-log";
import { renderErrorPage } from "./lib/error-page";
import { attachSupabaseAuth } from "@/integrations/supabase/auth-attacher";

const errorMiddleware = createMiddleware().server(async ({ next }) => {
  try {
    return await next();
  } catch (error) {
    if (error != null && typeof error === "object" && "statusCode" in error) {
      throw error;
    }
    console.error(error);
    return new Response(renderErrorPage(), {
      status: 500,
      headers: { "content-type": "text/html; charset=utf-8" },
    });
  }
});

// MCP, REST API and OAuth for agents and the CLI; everything else is the web app.
const agentMiddleware = createMiddleware().server(async ({ next, request }) => {
  return (await handleAgentRequest(request)) ?? next();
});

const clickMiddleware = createMiddleware().server(async ({ next, request }) => {
  return (await handleClickRequest(request)) ?? next();
});

export const startInstance = createStart(() => ({
  functionMiddleware: [attachSupabaseAuth],
  requestMiddleware: [errorMiddleware, clickMiddleware, agentMiddleware],
}));
