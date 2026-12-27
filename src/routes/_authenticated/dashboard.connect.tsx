import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Bot, Copy, Terminal } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const Route = createFileRoute("/_authenticated/dashboard/connect")({
  head: () => ({ meta: [{ title: "AI & CLI — Lcinoly" }] }),
  component: ConnectPage,
});

function Snippet({ text }: { text: string }) {
  return (
    <div className="flex items-start gap-2 rounded-lg border bg-muted/40 p-3">
      <pre className="min-w-0 flex-1 overflow-x-auto whitespace-pre font-mono text-xs leading-6">
        {text}
      </pre>
      <Button
        variant="ghost"
        size="icon"
        aria-label="Copy"
        onClick={() =>
          navigator.clipboard.writeText(text).then(
            () => toast.success("Copied"),
            () => toast.error("Failed to copy"),
          )
        }
      >
        <Copy className="h-4 w-4" />
      </Button>
    </div>
  );
}

function ConnectPage() {
  const [origin, setOrigin] = useState("https://lcinoly.lcino.com");
  useEffect(() => setOrigin(window.location.origin), []);
  const mcp = `${origin}/mcp`;

  return (
    <div className="mx-auto max-w-3xl space-y-6 p-4 sm:p-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-[-0.02em] sm:text-3xl">AI & CLI</h1>
        <p className="text-sm text-muted-foreground">
          Create and manage links from Claude, ChatGPT, other AI agents, or your terminal.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Bot className="h-5 w-5 text-primary" /> MCP server
          </CardTitle>
          <CardDescription>
            Add this address as a custom connector (Claude, ChatGPT, Grok, Muse). You will be asked
            to sign in and allow access.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Snippet text={mcp} />
          <p className="text-sm font-medium">Claude Code</p>
          <Snippet text={`claude mcp add --transport http lcinoly ${mcp}`} />
          <p className="text-sm font-medium">Gemini CLI (~/.gemini/settings.json)</p>
          <Snippet text={`{ "mcpServers": { "lcinoly": { "httpUrl": "${mcp}" } } }`} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Terminal className="h-5 w-5 text-primary" /> Command line
          </CardTitle>
          <CardDescription>Needs Node.js 18 or newer.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Snippet text={`npm install -g ${origin}/cli/lcinoly-cli.tgz`} />
          <Snippet
            text={`lcinoly login\nlcinoly create https://example.com --alias demo\nlcinoly list\nlcinoly stats demo`}
          />
          <p className="text-sm text-muted-foreground">
            For agents that only run local MCP servers, use <code>lcinoly mcp</code> as the command
            after signing in once.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
