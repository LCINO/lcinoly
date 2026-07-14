import { useState } from "react";
import { Download, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  downloadCsv,
  fetchClicksForExport,
  todayStamp,
  type ExportLinkMeta,
} from "@/lib/analytics-export";

type Props = {
  links: ExportLinkMeta[] | null;
  days: number;
  // Optional total-click hint so we can disable the button when we already
  // know there is nothing to export.
  totalClicksHint?: number | null;
  filenamePrefix: string;
};

export function ExportClicksButton({ links, days, totalClicksHint, filenamePrefix }: Props) {
  const [busy, setBusy] = useState(false);
  const disabled =
    busy || !links || links.length === 0 || totalClicksHint === 0;

  const handle = async () => {
    if (!links || links.length === 0) return;
    setBusy(true);
    try {
      const since = new Date();
      since.setHours(0, 0, 0, 0);
      since.setDate(since.getDate() - (days - 1));
      const rows = await fetchClicksForExport(links, since.toISOString());
      if (rows.length === 0) {
        toast.info("No clicks in the selected range");
        return;
      }
      downloadCsv(rows, `${filenamePrefix}-${days}d-${todayStamp()}.csv`);
      toast.success(`Exported ${rows.length.toLocaleString()} clicks`);
    } catch (err) {
      console.error("[export] failed:", err);
      toast.error("Export failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Button variant="outline" size="sm" onClick={handle} disabled={disabled}>
      {busy ? (
        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
      ) : (
        <Download className="mr-2 h-4 w-4" />
      )}
      {busy ? "Exporting…" : "Export CSV"}
    </Button>
  );
}
