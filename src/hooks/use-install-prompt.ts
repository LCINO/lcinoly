import { useEffect, useState, useCallback, useRef } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useAuth } from "@/hooks/use-auth";
import { getLastInstallDismissal } from "@/lib/pwa.functions";
import {
  logInstallEvent,
  markDismissedLocally,
  readLocalDismissedAt,
  isCooldownActive,
  isStandalone,
} from "@/lib/pwa-tracking";

// Chromium's beforeinstallprompt event isn't in lib.dom yet.
interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
  prompt: () => Promise<void>;
}

function isIos() {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  return /iphone|ipad|ipod/i.test(ua) && !/crios|fxios|edgios/i.test(ua);
}

export function useInstallPrompt() {
  const { user } = useAuth();
  const fetchLastDismissal = useServerFn(getLastInstallDismissal);
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [iosEligible, setIosEligible] = useState(false);
  const [cooldownActive, setCooldownActive] = useState<boolean>(() =>
    typeof window === "undefined" ? false : isCooldownActive(readLocalDismissedAt()),
  );
  const promptShownLogged = useRef(false);
  const iosShownLogged = useRef(false);

  // Server-side cooldown lookup for signed-in users (cross-session, cross-device).
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    fetchLastDismissal({})
      .then((res) => {
        if (cancelled) return;
        if (res.lastDismissedAt) {
          const at = new Date(res.lastDismissedAt);
          if (isCooldownActive(at)) setCooldownActive(true);
        }
      })
      .catch(() => {
        /* non-fatal */
      });
    return () => {
      cancelled = true;
    };
  }, [user, fetchLastDismissal]);

  useEffect(() => {
    const standalone = isStandalone();
    setInstalled(standalone);
    const ios = isIos() && !standalone;
    setIosEligible(ios);

    if (ios && !iosShownLogged.current && !cooldownActive) {
      iosShownLogged.current = true;
      void logInstallEvent("ios_instructions_shown", "ios");
    }

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      if (!promptShownLogged.current && !cooldownActive) {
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
  }, [cooldownActive]);

  const promptInstall = useCallback(async () => {
    if (!deferredPrompt) return { outcome: "unavailable" as const };
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    setDeferredPrompt(null);
    if (choice.outcome === "dismissed") {
      markDismissedLocally();
      setCooldownActive(true);
    }
    void logInstallEvent(
      choice.outcome === "accepted" ? "prompt_accepted" : "prompt_dismissed",
      choice.platform,
    );
    return { outcome: choice.outcome };
  }, [deferredPrompt]);

  const dismissIos = useCallback(() => {
    markDismissedLocally();
    setCooldownActive(true);
    void logInstallEvent("prompt_dismissed", "ios");
  }, []);

  const canInstall =
    !installed && !cooldownActive && (deferredPrompt !== null || iosEligible);

  return {
    canInstall,
    installed,
    promptInstall,
    dismissIos,
    isIos: iosEligible && !deferredPrompt,
  };
}
