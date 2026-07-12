import { useState } from "react";
import { Download, Share } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useInstallPrompt } from "@/hooks/use-install-prompt";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

type Props = {
  className?: string;
  variant?: "default" | "outline" | "ghost" | "secondary";
  size?: "default" | "sm" | "lg" | "icon";
  label?: string;
};

export function InstallAppButton({
  className,
  variant = "outline",
  size = "sm",
  label = "Install app",
}: Props) {
  const { canInstall, promptInstall, isIos, dismissIos } = useInstallPrompt();
  const [iosOpen, setIosOpen] = useState(false);

  if (!canInstall) return null;

  const handleClick = async () => {
    if (isIos) {
      setIosOpen(true);
      return;
    }
    const { outcome } = await promptInstall();
    if (outcome === "accepted") toast.success("App installed");
    else if (outcome === "unavailable")
      toast.message("Install isn't available in this browser right now.");
  };

  const handleIosClose = (open: boolean) => {
    setIosOpen(open);
    if (!open) dismissIos();
  };

  return (
    <>
      <Button
        type="button"
        variant={variant}
        size={size}
        onClick={handleClick}
        className={cn("gap-2", className)}
      >
        <Download className="h-4 w-4" />
        <span className="hidden sm:inline">{label}</span>
      </Button>

      <Dialog open={iosOpen} onOpenChange={handleIosClose}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Install Lcinoly on your iPhone</DialogTitle>
            <DialogDescription>
              iOS doesn't support one-tap install. Add it to your Home Screen in two steps:
            </DialogDescription>
          </DialogHeader>
          <ol className="space-y-3 text-sm text-foreground">
            <li className="flex items-start gap-2">
              <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/15 text-xs font-semibold text-primary">
                1
              </span>
              <span>
                Tap the <Share className="mx-1 inline h-4 w-4" /> Share button in Safari's toolbar.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/15 text-xs font-semibold text-primary">
                2
              </span>
              <span>
                Scroll and choose <strong>Add to Home Screen</strong>, then tap <strong>Add</strong>.
              </span>
            </li>
          </ol>
        </DialogContent>
      </Dialog>
    </>
  );
}
