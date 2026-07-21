import { useState } from "react";
import { MoreVertical, Pencil, Loader2 } from "lucide-react";
import { toast } from "sonner";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useIsAdmin } from "@/hooks/use-is-admin";
import {
  useUncategorizedLabel,
  type UncategorizedKind,
} from "@/hooks/use-uncategorized-label";

/**
 * Renders the ⋮ menu for the virtual "Uncategorized" folder. Only shows to
 * admins (only admins can write `app_settings`). The menu is Rename-only —
 * this is a virtual folder, so it can't be deleted.
 */
export function UncategorizedRenameMenu({
  kind,
  triggerClassName,
  ariaLabel,
}: {
  kind: UncategorizedKind;
  triggerClassName?: string;
  ariaLabel?: string;
}) {
  const isAdmin = useIsAdmin();
  const { label, rename } = useUncategorizedLabel(kind);
  const [renameOpen, setRenameOpen] = useState(false);
  const [name, setName] = useState(label);
  const [saving, setSaving] = useState(false);

  if (!isAdmin) return null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed || trimmed === label) {
      setRenameOpen(false);
      return;
    }
    setSaving(true);
    const { error } = await rename(trimmed);
    setSaving(false);
    if (error) {
      toast.error(error);
      return;
    }
    toast.success("Renamed");
    setRenameOpen(false);
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className={triggerClassName ?? "h-6 w-6"}
            aria-label={ariaLabel ?? `Manage folder ${label}`}
          >
            <MoreVertical className="h-3.5 w-3.5" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          <DropdownMenuItem
            onSelect={(e) => {
              e.preventDefault();
              setName(label);
              setRenameOpen(true);
            }}
          >
            <Pencil className="mr-2 h-4 w-4" /> Rename
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={renameOpen} onOpenChange={setRenameOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rename folder</DialogTitle>
            <DialogDescription>
              Renames the default "{label}" label everywhere on this section.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={submit} className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor={`rename-uncategorized-${kind}`}>Name</Label>
              <Input
                id={`rename-uncategorized-${kind}`}
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={60}
                autoFocus
              />
            </div>
            <DialogFooter>
              <Button type="submit" disabled={saving || !name.trim()}>
                {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Save
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
