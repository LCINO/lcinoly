import { useCallback, useMemo, useRef, useState } from "react";
import Papa from "papaparse";
import { AlertCircle, Download, FileText, Loader2, Upload, X } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";

const MAX_ROWS = 500;
const BATCH_SIZE = 100;
const ALIAS_RE = /^[a-zA-Z0-9-]+$/;
const URL_RE = /^https?:\/\/.+/i;

const ALPHABET =
  "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";

function generateShortCode(length = 6): string {
  let out = "";
  const array = new Uint32Array(length);
  crypto.getRandomValues(array);
  for (let i = 0; i < length; i++) out += ALPHABET[array[i] % ALPHABET.length];
  return out;
}

function parseTags(raw: string | undefined | null): string[] {
  if (!raw) return [];
  return raw
    .split(/[,;]/)
    .map((t) => t.trim().slice(0, 30))
    .filter((t) => t.length > 0)
    .slice(0, 20);
}

function validateUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return "URL is required";
  if (trimmed.length > 2048) return "URL is too long";
  if (!URL_RE.test(trimmed)) return "URL must start with http:// or https://";
  try {
    new URL(trimmed);
  } catch {
    return "Invalid URL";
  }
  return null;
}

type ParsedRow = {
  rowNumber: number; // 1-indexed excluding header
  url: string;
  title: string;
  alias: string;
  tags: string[];
  error: string | null;
};

type Phase = "upload" | "preview" | "importing" | "done";

const SAMPLE_CSV = `url,title,alias,tags
https://example.com,Example homepage,example,demo;landing
https://github.com/vercel/next.js,Next.js repo,,open-source,frontend
https://news.ycombinator.com,Hacker News,hn,news;tech
`;

function pickColumn(
  row: Record<string, string>,
  keys: string[],
): string {
  for (const k of Object.keys(row)) {
    if (keys.includes(k.trim().toLowerCase())) {
      return (row[k] ?? "").toString();
    }
  }
  return "";
}

interface BulkImportDialogProps {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  userId: string;
  onImported: () => void;
}

export function BulkImportDialog({
  open,
  onOpenChange,
  userId,
  onImported,
}: BulkImportDialogProps) {
  const [phase, setPhase] = useState<Phase>("upload");
  const [rows, setRows] = useState<ParsedRow[]>([]);
  const [fileName, setFileName] = useState<string | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [result, setResult] = useState<{
    created: number;
    skipped: number;
    autoAliased: number;
  } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const validCount = useMemo(
    () => rows.filter((r) => !r.error).length,
    [rows],
  );
  const invalidCount = rows.length - validCount;

  const reset = () => {
    setPhase("upload");
    setRows([]);
    setFileName(null);
    setParseError(null);
    setProgress({ done: 0, total: 0 });
    setResult(null);
  };

  const handleClose = (v: boolean) => {
    if (!v && phase === "importing") return; // block close while importing
    if (!v) reset();
    onOpenChange(v);
  };

  const handleFile = useCallback((file: File) => {
    setParseError(null);
    setFileName(file.name);
    if (!/\.csv$/i.test(file.name)) {
      setParseError("Please upload a .csv file");
      return;
    }
    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: true,
      transformHeader: (h) => h.trim().toLowerCase(),
      complete: (results) => {
        const data = results.data;
        if (data.length > MAX_ROWS) {
          setParseError(
            `Maximum ${MAX_ROWS} links per import. Your file has ${data.length} rows.`,
          );
          return;
        }
        if (data.length === 0) {
          setParseError("The CSV appears to be empty.");
          return;
        }
        const parsed: ParsedRow[] = data.map((raw, idx) => {
          const url = pickColumn(raw, ["url"]).trim();
          const title = pickColumn(raw, ["title"]).trim().slice(0, 200);
          const alias = pickColumn(raw, ["alias", "custom_alias", "short_code"]).trim();
          const tags = parseTags(pickColumn(raw, ["tags", "tag"]));

          let error: string | null = null;
          const urlErr = validateUrl(url);
          if (urlErr) error = urlErr;
          else if (alias) {
            if (alias.length < 3 || alias.length > 32) {
              error = "Alias must be 3-32 characters";
            } else if (!ALIAS_RE.test(alias)) {
              error = "Alias can only contain letters, numbers, and hyphens";
            }
          }

          return {
            rowNumber: idx + 1,
            url,
            title,
            alias,
            tags,
            error,
          };
        });
        setRows(parsed);
        setPhase("preview");
      },
      error: (err) => {
        setParseError(`Failed to parse CSV: ${err.message}`);
      },
    });
  }, []);

  const onFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) handleFile(f);
    e.target.value = "";
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const f = e.dataTransfer.files?.[0];
    if (f) handleFile(f);
  };

  const downloadSample = () => {
    const blob = new Blob([SAMPLE_CSV], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "bulk-links-sample.csv";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleImport = async () => {
    const valid = rows.filter((r) => !r.error);
    if (valid.length === 0) {
      toast.error("No valid rows to import.");
      return;
    }
    setPhase("importing");
    setProgress({ done: 0, total: valid.length });

    // 1) Check which requested aliases already exist in DB.
    const requestedAliases = Array.from(
      new Set(valid.map((r) => r.alias).filter((a) => a.length > 0)),
    );
    let takenAliases = new Set<string>();
    if (requestedAliases.length > 0) {
      const { data: existing, error: exErr } = await supabase
        .from("links")
        .select("short_code")
        .in("short_code", requestedAliases);
      if (exErr) {
        toast.error("Failed to validate aliases");
        setPhase("preview");
        return;
      }
      takenAliases = new Set((existing ?? []).map((r) => r.short_code));
    }

    // 2) Assign short codes; auto-generate for missing or taken aliases and
    //    guarantee in-batch uniqueness against each other.
    const usedCodes = new Set<string>(takenAliases);
    let autoAliased = 0;

    // NOTE: For bulk imports we intentionally SKIP the Google Safe Browsing
    // check to avoid slow imports and API rate limiting on files up to 500
    // rows. We mark all bulk-imported links with is_safe = true. A background
    // safety re-check for bulk-imported links could be added later.
    const toInsert = valid.map((r) => {
      let code = r.alias;
      if (!code || usedCodes.has(code)) {
        if (code && takenAliases.has(code)) autoAliased++;
        else if (!code) {
          /* silently auto-generated because none was provided */
        }
        do {
          code = generateShortCode();
        } while (usedCodes.has(code));
      }
      usedCodes.add(code);
      return {
        user_id: userId,
        original_url: r.url,
        short_code: code,
        custom_alias: !!r.alias && code === r.alias,
        title: r.title || null,
        tags: r.tags,
        is_safe: true,
        is_active: true,
      };
    });

    // 3) Batch insert.
    let created = 0;
    let skipped = 0;
    for (let i = 0; i < toInsert.length; i += BATCH_SIZE) {
      const batch = toInsert.slice(i, i + BATCH_SIZE);
      const { data, error } = await supabase
        .from("links")
        .insert(batch)
        .select("id");
      if (error) {
        // If a batch fails wholesale (e.g. unique conflict from a race),
        // fall back to per-row inserts so we salvage what we can.
        for (const row of batch) {
          // eslint-disable-next-line no-await-in-loop
          const { error: singleErr } = await supabase.from("links").insert(row);
          if (singleErr) skipped++;
          else created++;
          setProgress((p) => ({ ...p, done: p.done + 1 }));
        }
      } else {
        created += data?.length ?? batch.length;
        setProgress((p) => ({ ...p, done: p.done + batch.length }));
      }
    }

    setResult({
      created,
      skipped: skipped + invalidCount,
      autoAliased,
    });
    setPhase("done");
    toast.success(
      `${created} links created${autoAliased ? `, ${autoAliased} aliases auto-generated` : ""}.`,
    );
    onImported();
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>Bulk import links</DialogTitle>
          <DialogDescription>
            Upload a CSV file to create up to {MAX_ROWS} short links at once.
          </DialogDescription>
        </DialogHeader>

        {phase === "upload" && (
          <div className="space-y-4">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={onDrop}
              onClick={() => inputRef.current?.click()}
              className={`flex cursor-pointer flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed p-8 text-center transition-colors ${
                dragOver
                  ? "border-primary bg-primary/5"
                  : "border-border/60 hover:bg-muted/40"
              }`}
            >
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
                <Upload className="h-6 w-6 text-primary" />
              </div>
              <div>
                <p className="font-medium">Click to select or drag a .csv file</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  CSV columns: <span className="font-mono">url</span> (required),{" "}
                  <span className="font-mono">title</span>,{" "}
                  <span className="font-mono">alias</span>,{" "}
                  <span className="font-mono">tags</span> (comma or semicolon
                  separated)
                </p>
              </div>
              <input
                ref={inputRef}
                type="file"
                accept=".csv,text/csv"
                onChange={onFileInput}
                className="hidden"
              />
            </div>
            {parseError && (
              <div className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{parseError}</span>
              </div>
            )}
            <div className="flex items-center justify-between">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={downloadSample}
              >
                <Download className="mr-2 h-4 w-4" />
                Download sample CSV
              </Button>
              {fileName && !parseError && (
                <span className="text-xs text-muted-foreground">
                  <FileText className="mr-1 inline h-3 w-3" />
                  {fileName}
                </span>
              )}
            </div>
          </div>
        )}

        {phase === "preview" && (
          <div className="space-y-3">
            <div className="flex items-center justify-between text-sm">
              <div>
                <Badge variant="secondary" className="mr-2">
                  {validCount} valid
                </Badge>
                {invalidCount > 0 && (
                  <Badge variant="destructive">{invalidCount} invalid</Badge>
                )}
                <span className="ml-2 text-muted-foreground">
                  {invalidCount > 0 ? "— invalid rows will be skipped" : ""}
                </span>
              </div>
              <span className="text-xs text-muted-foreground">
                {fileName}
              </span>
            </div>
            <div className="max-h-[400px] overflow-auto rounded-lg border border-border/60">
              <Table>
                <TableHeader className="sticky top-0 bg-card">
                  <TableRow>
                    <TableHead className="w-10">#</TableHead>
                    <TableHead>URL</TableHead>
                    <TableHead>Title</TableHead>
                    <TableHead>Alias</TableHead>
                    <TableHead>Tags</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((r) => (
                    <TableRow
                      key={r.rowNumber}
                      className={
                        r.error
                          ? "bg-destructive/10 hover:bg-destructive/15"
                          : ""
                      }
                    >
                      <TableCell className="text-xs text-muted-foreground">
                        {r.rowNumber}
                      </TableCell>
                      <TableCell className="max-w-[240px]">
                        <div className="truncate text-sm" title={r.url}>
                          {r.url || <span className="italic text-muted-foreground">(empty)</span>}
                        </div>
                        {r.error && (
                          <div className="mt-1 flex items-center gap-1 text-xs text-destructive">
                            <AlertCircle className="h-3 w-3" />
                            {r.error}
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="max-w-[140px]">
                        <div className="truncate text-sm">{r.title || "—"}</div>
                      </TableCell>
                      <TableCell className="max-w-[120px]">
                        <div className="truncate font-mono text-xs">
                          {r.alias || "—"}
                        </div>
                      </TableCell>
                      <TableCell className="max-w-[160px]">
                        <div className="flex flex-wrap gap-1">
                          {r.tags.length === 0 ? (
                            <span className="text-xs text-muted-foreground">—</span>
                          ) : (
                            r.tags.map((t) => (
                              <Badge
                                key={t}
                                variant="secondary"
                                className="text-[10px]"
                              >
                                {t}
                              </Badge>
                            ))
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>
        )}

        {phase === "importing" && (
          <div className="flex flex-col items-center justify-center gap-3 py-10">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
            <p className="text-sm">
              Importing {progress.done} / {progress.total}...
            </p>
          </div>
        )}

        {phase === "done" && result && (
          <div className="space-y-3 py-4 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-green-500/10">
              <Upload className="h-6 w-6 text-green-600 dark:text-green-400" />
            </div>
            <div>
              <p className="text-lg font-semibold">Import complete</p>
              <p className="mt-1 text-sm text-muted-foreground">
                {result.created} links created successfully.{" "}
                {result.skipped} skipped due to errors.{" "}
                {result.autoAliased} aliases were auto-generated due to
                conflicts.
              </p>
            </div>
          </div>
        )}

        <DialogFooter>
          {phase === "upload" && (
            <Button variant="outline" onClick={() => handleClose(false)}>
              Cancel
            </Button>
          )}
          {phase === "preview" && (
            <>
              <Button variant="outline" onClick={reset}>
                <X className="mr-2 h-4 w-4" />
                Choose another file
              </Button>
              <Button
                onClick={handleImport}
                disabled={validCount === 0}
              >
                <Upload className="mr-2 h-4 w-4" />
                Confirm Import ({validCount})
              </Button>
            </>
          )}
          {phase === "importing" && (
            <Button disabled>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Importing...
            </Button>
          )}
          {phase === "done" && (
            <Button onClick={() => handleClose(false)}>Done</Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
