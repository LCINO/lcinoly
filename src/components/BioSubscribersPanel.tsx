import { useEffect, useState } from "react";
import { Download, Loader2, Mail } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

type Row = { id: string; email: string; subscribed_at: string };

function csvEscape(v: string) {
  if (/[",\n\r]/.test(v)) return `"${v.replace(/"/g, '""')}"`;
  return v;
}

export function BioSubscribersPanel({ bioPageId }: { bioPageId: string }) {
  const { user } = useAuth();
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      const { data } = await supabase
        .from("bio_page_subscribers")
        .select("id, email, subscribed_at")
        .eq("bio_page_id", bioPageId)
        .order("subscribed_at", { ascending: false });
      if (cancelled) return;
      setRows(((data ?? []) as Row[]));
      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, [user?.id, bioPageId]);

  function exportCsv() {
    const lines = ["email,subscribed_at"];
    for (const r of rows) {
      lines.push(`${csvEscape(r.email)},${csvEscape(r.subscribed_at)}`);
    }
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `subscribers-${bioPageId.slice(0, 8)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  return (
    <Card className="rounded-xl border-border/60 shadow-sm">
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Mail className="h-5 w-5 text-primary" />
              <CardTitle className="text-lg">Subscribers</CardTitle>
            </div>
            <CardDescription>
              {loading
                ? "Loading…"
                : `${rows.length} subscriber${rows.length === 1 ? "" : "s"} collected from your Email Capture blocks.`}
            </CardDescription>
          </div>
          <Button
            size="sm"
            variant="outline"
            type="button"
            onClick={exportCsv}
            disabled={loading || rows.length === 0}
          >
            <Download className="mr-2 h-4 w-4" /> Export CSV
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading subscribers…
          </div>
        ) : rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No subscribers yet. Add an Email Capture block to your page to start collecting emails.
          </p>
        ) : (
          <div className="overflow-hidden rounded-md border border-border/60">
            <table className="w-full text-sm">
              <thead className="bg-muted/40 text-left text-xs uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-3 py-2 font-medium">Email</th>
                  <th className="px-3 py-2 font-medium">Subscribed</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td className="px-3 py-2 break-all">{r.email}</td>
                    <td className="px-3 py-2 whitespace-nowrap text-muted-foreground">
                      {new Date(r.subscribed_at).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
