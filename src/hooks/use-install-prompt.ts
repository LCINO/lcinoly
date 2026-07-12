import { useEffect, useState, useCallback, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";

// Chromium's beforeinstallprompt event isn't in lib.dom yet.
interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
  prompt: () => Promise<void>;
}

type InstallEvent =
  | "prompt_shown"
  | "prompt_accepted"
  | "prompt_dismissed"
  | "installed"
  | "ios_instructions_shown";

function isStandalone() {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia?.("(display-mode: standalone)").matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

function isIos() {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  return /iphone|ipad|ipod/i.test(ua) && !/crios|fxios|edgios/i.test(ua);
}

function detectPlatform(): string {
  if (typeof navigator === "undefined") return "unknown";
  const ua = navigator.userAgent || "";
  if (/android/i.test(ua)) return "android";
  if (/iphone|ipad|ipod/i.test(ua)) return "ios";
  if (/windows/i.test(ua)) return "windows";
  if (/mac/i.test(ua)) return "macos";
  if (/linux/i.test(ua)) return "linux";
  return "other";
}

async function logInstallEvent(event: InstallEvent, platform?: string) {
  try {
    const ua = typeof navigator !== "undefined" ? navigator.userAgent : null;
    const { data } = await supabase.auth.getSession();
    await supabase.from("pwa_install_events").insert({
      user_id: data.session?.user?.id ?? null,
      event,
      platform: platform ?? detectPlatform(),
      user_agent: ua,
    });
  } catch (err) {
    // Best-effort telemetry; never break the UX.
    console.warn("Failed to log install event", err);
  }
}

export function useInstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [iosEligible, setIosEligible] = useState(false);
  const promptShownLogged = useRef(false);
  const iosShownLogged = useRef(false);

  useEffect(() => {
    const standalone = isStandalone();
    setInstalled(standalone);
    const ios = isIos() && !standalone;
    setIosEligible(ios);

    // Log iOS "prompt shown" once — this is the point at which the user could install.
    if (ios && !iosShownLogged.current) {
      iosShownLogged.current = true;
      void logInstallEvent("ios_instructions_shown", "ios");
    }

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      if (!promptShownLogged.current) {
        promptShownLogged.current = true;
        void logInstallEvent("prompt_shown");
      }
    };
    const onInstalled = () => {
      setInstalled(true);
      setDeferredPrompt(null);
      void logInstallEvent("installed");
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const promptInstall = useCallback(async () => {
    if (!deferredPrompt) return { outcome: "unavailable" as const };
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    setDeferredPrompt(null);
    void logInstallEvent(
      choice.outcome === "accepted" ? "prompt_accepted" : "prompt_dismissed",
      choice.platform,
    );
    return { outcome: choice.outcome };
  }, [deferredPrompt]);

  const canInstall = !installed && (deferredPrompt !== null || iosEligible);

  return { canInstall, installed, promptInstall, isIos: iosEligible && !deferredPrompt };
}
