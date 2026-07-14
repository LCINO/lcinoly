import Papa from "papaparse";
import { supabase } from "@/integrations/supabase/client";

export type ExportLinkMeta = {
  id: string;
  short_code: string;
  title: string | null;
  original_url: string;
};

export type ExportRow = {
  short_code: string;
  title: string;
  original_url: string;
  clicked_at: string;
  referrer: string;
  device_type: string;
  browser: string;
  os: string;
  country: string;
  city: string;
  language: string;
};

export const EXPORT_COLUMNS: (keyof ExportRow)[] = [
  "short_code",
  "title",
  "original_url",
  "clicked_at",
  "referrer",
  "device_type",
  "browser",
  "os",
  "country",
  "city",
  "language",
];

function fmtTs(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ` +
    `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
  );
}

const PAGE = 1000;

/**
 * Fetch click rows for the given links since `sinceIso`, paged to avoid the
 * default 1000-row Supabase limit. Returns rows joined with link metadata.
 */
export async function fetchClicksForExport(
  links: ExportLinkMeta[],
  sinceIso: string,
): Promise<ExportRow[]> {
  if (links.length === 0) return [];
  const byId = new Map(links.map((l) => [l.id, l]));
  const linkIds = links.map((l) => l.id);

  const rows: ExportRow[] = [];
  let from = 0;
  // Yield to the UI between pages so a large export doesn't block rendering.
  for (;;) {
    const { data, error } = await supabase
      .from("clicks")
      .select(
        "link_id, clicked_at, referrer, device_type, browser, os, country, city, language",
      )
      .in("link_id", linkIds)
      .gte("clicked_at", sinceIso)
      .order("clicked_at", { ascending: false })
      .range(from, from + PAGE - 1);
    if (error) throw error;
    if (!data || data.length === 0) break;
    for (const r of data) {
      const meta = byId.get(r.link_id as string);
      rows.push({
        short_code: meta?.short_code ?? "",
        title: meta?.title ?? "",
        original_url: meta?.original_url ?? "",
        clicked_at: fmtTs(r.clicked_at as string),
        referrer: (r.referrer as string | null) ?? "",
        device_type: (r.device_type as string | null) ?? "",
        browser: (r.browser as string | null) ?? "",
        os: (r.os as string | null) ?? "",
        country: (r.country as string | null) ?? "",
        city: (r.city as string | null) ?? "",
        language: (r.language as string | null) ?? "",
      });
    }
    if (data.length < PAGE) break;
    from += PAGE;
    // Give the event loop a tick between pages.
    await new Promise((res) => setTimeout(res, 0));
  }
  return rows;
}

export function downloadCsv(rows: ExportRow[], filename: string): void {
  const csv = Papa.unparse(rows, { columns: EXPORT_COLUMNS as string[] });
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

export function todayStamp(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
