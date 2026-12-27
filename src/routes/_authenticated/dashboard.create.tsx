import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ChevronDown, ChevronRight, Copy, Globe, Link2, Loader2, ShieldAlert, Clock, Info, Lock, Target, Sparkles, Plus } from "lucide-react";
import { ConversionSnippetDialog } from "@/components/ConversionSnippetDialog";
import { toast } from "sonner";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { useUncategorizedLabel } from "@/hooks/use-uncategorized-label";
import { useCustomDomains } from "@/hooks/use-custom-domains";
import { buildShortUrl } from "@/config/app";
import { checkUrlSafety, faviconUrlFor } from "@/lib/url-safety";
import { getRateLimitSetting } from "@/lib/rate-limit-settings";
import { formatRetryAfter } from "@/lib/format-duration";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { TagInput } from "@/components/TagInput";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { DomainSelect } from "@/components/DomainSelect";
import { UtmSection } from "@/components/UtmSection";
import { OgSection } from "@/components/OgSection";
import { RedirectRulesEditor } from "@/components/RedirectRulesSection";
import {
  RedirectTypeSelect,
  activeInterstitialFeatures,
  type RedirectType,
} from "@/components/RedirectTypeSelect";
import { CloakingSection, defaultCloakingConfig, type CloakingConfig } from "@/components/CloakingSection";
import type { LinkRedirectRuleDraft } from "@/lib/redirect-rules";
import { serializeOverrides, type OgOverrides } from "@/lib/og";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const NO_FOLDER = "__none__";
type LinkFolder = { id: string; name: string };

export const Route = createFileRoute("/_authenticated/dashboard/create")({
  // `?url=` pre-fills the destination (used by the Home quick-create bar).
  validateSearch: (search: Record<string, unknown>): { url?: string } =>
    typeof search.url === "string" && search.url ? { url: search.url } : {},
  head: () => ({ meta: [{ title: "Create Link — Lcinoly" }] }),
  component: CreateLinkPage,
});

const urlSchema = z
  .string()
  .trim()
  .min(1, "URL is required")
  .max(2048, "URL is too long")
  .regex(/^https?:\/\/.+/i, "URL must start with http:// or https://")
  .refine((v) => {
    try {
      new URL(v);
      return true;
    } catch {
      return false;
    }
  }, "Enter a valid URL");

import { validateAlias } from "@/lib/short-code";
import { validateFbPixelId, validateGaMeasurementId } from "@/lib/retargeting";

const ALPHABET =
  "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";

function generateShortCode(length = 6): string {
  let out = "";
  const array = new Uint32Array(length);
  crypto.getRandomValues(array);
  for (let i = 0; i < length; i++) {
    out += ALPHABET[array[i] % ALPHABET.length];
  }
  return out;
}

type LinkRow = {
  id: string;
  short_code: string;
  original_url: string;
  created_at: string;
  domain_id: string | null;
};

// Normalize URLs for duplicate comparison:
// - lowercase scheme + host, strip default ports and "www."
// - keep pathname/query exact, but drop a single trailing slash on non-root paths
// - drop the URL fragment (# hash)
// Falls back to a case-insensitive trim if URL parsing fails.
function normalizeUrlForDuplicateCheck(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const u = new URL(trimmed);
    const scheme = u.protocol.toLowerCase();
    let host = u.hostname.toLowerCase();
    if (host.startsWith("www.")) host = host.slice(4);
    const isDefaultPort =
      (scheme === "http:" && (u.port === "" || u.port === "80")) ||
      (scheme === "https:" && (u.port === "" || u.port === "443"));
    const port = isDefaultPort ? "" : `:${u.port}`;
    let pathname = u.pathname || "/";
    if (pathname.length > 1 && pathname.endsWith("/")) pathname = pathname.slice(0, -1);
    return `${scheme}//${host}${port}${pathname}${u.search}`;
  } catch {
    return trimmed.toLowerCase();
  }
}

type DuplicateHit = {
  id: string;
  short_code: string;
  original_url: string;
  created_at: string;
  domain_id: string | null;
};

function CreateLinkPage() {
  const { user } = useAuth();
  const { label: uncategorizedLabel } = useUncategorizedLabel("links");
  const navigate = useNavigate();
  const { url: initialUrl } = Route.useSearch();
  const [url, setUrl] = useState(initialUrl ?? "");
  const [title, setTitle] = useState("");
  const [titleError, setTitleError] = useState<string | null>(null);
  const [alias, setAlias] = useState("");
  const [domainId, setDomainId] = useState<string | null>(null);
  const [folderId, setFolderId] = useState<string>(NO_FOLDER);
  const [folders, setFolders] = useState<LinkFolder[]>([]);
  const [expiresAt, setExpiresAt] = useState(""); // datetime-local value
  const [startsAt, setStartsAt] = useState(""); // datetime-local value
  const [startsError, setStartsError] = useState<string | null>(null);
  const [tags, setTags] = useState<string[]>([]);
  const [redirectType, setRedirectType] = useState<RedirectType>("302");
  const [passwordEnabled, setPasswordEnabled] = useState(false);
  const [password, setPassword] = useState("");
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [urlError, setUrlError] = useState<string | null>(null);
  const [aliasError, setAliasError] = useState<string | null>(null);
  const [expiryError, setExpiryError] = useState<string | null>(null);
  const [safetyError, setSafetyError] = useState<string | null>(null);
  const [backupsOpen, setBackupsOpen] = useState(false);
  const [backupUrl1, setBackupUrl1] = useState("");
  const [backupUrl2, setBackupUrl2] = useState("");
  const [backup1Error, setBackup1Error] = useState<string | null>(null);
  const [backup2Error, setBackup2Error] = useState<string | null>(null);
  const [pixelsOpen, setPixelsOpen] = useState(false);
  const [fbPixelId, setFbPixelId] = useState("");
  const [gaMeasurementId, setGaMeasurementId] = useState("");
  const [fbPixelError, setFbPixelError] = useState<string | null>(null);
  const [gaMeasurementError, setGaMeasurementError] = useState<string | null>(null);
  const [utmOpen, setUtmOpen] = useState(false);
  const [utmSource, setUtmSource] = useState("");
  const [utmMedium, setUtmMedium] = useState("");
  const [utmCampaign, setUtmCampaign] = useState("");
  const [utmTerm, setUtmTerm] = useState("");
  const [utmContent, setUtmContent] = useState("");
  const [ogOpen, setOgOpen] = useState(false);
  const [ogTitle, setOgTitle] = useState("");
  const [ogDescription, setOgDescription] = useState("");
  const [ogImageUrl, setOgImageUrl] = useState("");
  const [ogOverrides, setOgOverrides] = useState<OgOverrides>({});
  const [rules, setRules] = useState<LinkRedirectRuleDraft[]>([]);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [cloakOpen, setCloakOpen] = useState(false);
  const [cloakCfg, setCloakCfg] = useState<CloakingConfig>(defaultCloakingConfig);
  const [submitting, setSubmitting] = useState(false);
  const [trackConversions, setTrackConversions] = useState(false);
  const [snippetOpen, setSnippetOpen] = useState(false);
  const [suggesting, setSuggesting] = useState(false);
  const [suggestion, setSuggestion] = useState<{
    tags: string[];
    alias: string;
    title: string;
    suggested_folder: string | null;
    contentAvailable: boolean;
  } | null>(null);
  const [suggestError, setSuggestError] = useState<string | null>(null);

  const [checkingSafety, setCheckingSafety] = useState(false);
  const [lastCreated, setLastCreated] = useState<LinkRow | null>(null);
  const [rateLimit, setRateLimit] = useState<{ retryAfter: number; windowSeconds: number } | null>(null);
  const [duplicate, setDuplicate] = useState<DuplicateHit | null>(null);
  const [duplicateOverride, setDuplicateOverride] = useState(false);
  const { domains } = useCustomDomains();
  const domainNameById = useMemo(() => {
    const m = new Map<string, string>();
    for (const d of domains) m.set(d.id, d.domain);
    return m;
  }, [domains]);
  const resolveDomain = (id: string | null) =>
    id ? domainNameById.get(id) ?? null : null;

  const faviconPreview = useMemo(() => faviconUrlFor(url), [url]);

  const urlIsValid = useMemo(() => urlSchema.safeParse(url).success, [url]);

  const runAliasAvailabilityCheck = async (candidate: string) => {
    const parsedAlias = validateAlias(candidate);
    if (!parsedAlias.ok) {
      setAliasError(parsedAlias.error);
      return;
    }
    setAliasError(null);
    const { data: available, error } = await supabase.rpc(
      "is_short_code_available",
      { _code: parsedAlias.value, _domain_id: domainId ?? undefined },
    );
    if (error) return;
    if (available === false) {
      setAliasError("This alias is already in use, please choose another.");
    }
  };

  const handleSuggest = async () => {
    if (!urlIsValid || suggesting) return;
    setSuggesting(true);
    setSuggestError(null);
    setSuggestion(null);
    try {
      const { data, error } = await supabase.functions.invoke("suggest-link-metadata", {
        body: {
          original_url: url.trim(),
          folder_names: folders.map((f) => f.name),
        },
      });
      if (error) {
        setSuggestError("Couldn't generate suggestions — try again or enter manually.");
      } else if (data && typeof data === "object" && "error" in data) {
        setSuggestError("Couldn't generate suggestions — try again or enter manually.");
      } else if (
        data &&
        Array.isArray((data as any).tags) &&
        typeof (data as any).alias === "string"
      ) {
        const d = data as any;
        setSuggestion({
          tags: d.tags,
          alias: d.alias,
          title: typeof d.title === "string" ? d.title : "",
          suggested_folder:
            typeof d.suggested_folder === "string" ? d.suggested_folder : null,
          contentAvailable: Boolean(d.contentAvailable),
        });
      } else {
        setSuggestError("Couldn't generate suggestions — try again or enter manually.");
      }
    } catch {
      setSuggestError("Couldn't generate suggestions — try again or enter manually.");
    } finally {
      setSuggesting(false);
    }
  };

  const addSuggestedTag = (t: string) => {
    setTags((prev) => (prev.includes(t) ? prev : [...prev, t]));
  };
  const addAllSuggestedTags = () => {
    if (!suggestion) return;
    setTags((prev) => {
      const next = [...prev];
      for (const t of suggestion.tags) if (!next.includes(t)) next.push(t);
      return next;
    });
  };
  const useSuggestedAlias = () => {
    if (!suggestion) return;
    setAlias(suggestion.alias);
    void runAliasAvailabilityCheck(suggestion.alias);
  };
  const useSuggestedTitle = () => {
    if (!suggestion || !suggestion.title) return;
    setTitle(suggestion.title);
  };
  const useSuggestedFolder = () => {
    if (!suggestion || !suggestion.suggested_folder) return;
    const match = folders.find(
      (f) => f.name.toLowerCase() === suggestion.suggested_folder!.toLowerCase(),
    );
    if (match) setFolderId(match.id);
  };

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      const { data } = await (supabase as any)
        .from("link_folders")
        .select("id, name")
        .eq("user_id", user.id)
        .order("name", { ascending: true });
      if (cancelled) return;
      setFolders((data ?? []) as LinkFolder[]);
    })();
    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  // Debounced duplicate lookup: whenever the URL changes and looks valid,
  // check if the current user already has a short link with the same
  // (normalized) destination. Shows a non-blocking warning card.
  useEffect(() => {
    if (!user) return;
    setDuplicateOverride(false);
    const parsed = urlSchema.safeParse(url);
    if (!parsed.success) {
      setDuplicate(null);
      return;
    }
    const normalized = normalizeUrlForDuplicateCheck(parsed.data);
    if (!normalized) {
      setDuplicate(null);
      return;
    }
    let cancelled = false;
    const handle = setTimeout(async () => {
      const { data, error } = await supabase
        .from("links")
        .select("id, short_code, original_url, created_at, domain_id")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(500);
      if (cancelled || error || !data) return;
      const hit =
        data.find(
          (row) =>
            normalizeUrlForDuplicateCheck(row.original_url) === normalized,
        ) ?? null;
      setDuplicate(hit);
    }, 400);
    return () => {
      cancelled = true;
      clearTimeout(handle);
    };
  }, [url, user]);

  const handleCopy = async (code: string, domainId: string | null) => {
    try {
      await navigator.clipboard.writeText(
        buildShortUrl(code, resolveDomain(domainId)),
      );
      toast.success("Copied to clipboard");
    } catch {
      toast.error("Failed to copy");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setUrlError(null);
    setAliasError(null);
    setExpiryError(null);
    setSafetyError(null);
    setPasswordError(null);
    setBackup1Error(null);
    setBackup2Error(null);
    setFbPixelError(null);
    setGaMeasurementError(null);
    setTitleError(null);
    setRateLimit(null);

    const parsedUrl = urlSchema.safeParse(url);
    if (!parsedUrl.success) {
      setUrlError(parsedUrl.error.issues[0].message);
      return;
    }

    const trimmedTitle = title.trim();
    if (trimmedTitle.length > 200) {
      setTitleError("Title is too long");
      return;
    }

    // Validate optional backup URLs using the same schema.
    let backup1: string | null = null;
    let backup2: string | null = null;
    if (backupUrl1.trim().length > 0) {
      const p = urlSchema.safeParse(backupUrl1);
      if (!p.success) {
        setBackup1Error(p.error.issues[0].message);
        setBackupsOpen(true);
        return;
      }
      backup1 = p.data;
    }
    if (backupUrl2.trim().length > 0) {
      const p = urlSchema.safeParse(backupUrl2);
      if (!p.success) {
        setBackup2Error(p.error.issues[0].message);
        setBackupsOpen(true);
        return;
      }
      backup2 = p.data;
    }

    // Retargeting pixels — optional. Validate format if provided.
    const fbCheck = validateFbPixelId(fbPixelId);
    if (!fbCheck.ok) {
      setFbPixelError(fbCheck.error);
      setPixelsOpen(true);
      return;
    }
    const gaCheck = validateGaMeasurementId(gaMeasurementId);
    if (!gaCheck.ok) {
      setGaMeasurementError(gaCheck.error);
      setPixelsOpen(true);
      return;
    }
    const fbPixelValue = fbCheck.value;
    const gaMeasurementValue = gaCheck.value;

    // Duplicate URL guard — non-blocking. If a duplicate is detected and the
    // user hasn't explicitly chosen "Create new link anyway", surface the
    // warning card and stop. Users can override by clicking that button.
    if (duplicate && !duplicateOverride) {
      toast.error("You already have a short link for this URL. Use the warning above to reuse or override.");
      return;
    }

    // Primary safety check: Google Safe Browsing (remote). Runs FIRST so canonical
    // test URLs and Google-flagged destinations always reach the real API.
    // Fails open on service errors — the local heuristic below still applies.
    setCheckingSafety(true);
    try {
      const { data: sbData, error: sbErr } = await supabase.functions.invoke(
        "check-url-safety",
        { body: { url: parsedUrl.data } },
      );
      if (!sbErr && sbData && sbData.safe === false) {
        setCheckingSafety(false);
        const threat = String(sbData.threatType ?? "UNKNOWN")
          .toLowerCase()
          .replace(/_/g, " ");
        setSafetyError(
          `This URL was flagged as potentially unsafe (detected: ${threat}) and cannot be shortened. If you believe this is a mistake, please contact support.`,
        );
        return;
      }
    } catch (err) {
      // Fail open — do not block on transient errors.
      console.warn("Safe Browsing check failed, proceeding:", err);
    }
    setCheckingSafety(false);

    // Secondary/backup check: local heuristic (IP literals, punycode,
    // shortener hosts, obvious phishing keywords). Blocks when triggered.
    const safety = checkUrlSafety(parsedUrl.data);
    if (!safety.safe) {
      setSafetyError(safety.reason);
      return;
    }


    // Expiry
    setStartsError(null);
    let expiresIso: string | null = null;
    if (expiresAt.trim().length > 0) {
      const d = new Date(expiresAt);
      if (Number.isNaN(d.getTime())) {
        setExpiryError("Enter a valid expiry date/time.");
        return;
      }
      if (d.getTime() <= Date.now()) {
        setExpiryError("Expiry must be in the future.");
        return;
      }
      expiresIso = d.toISOString();
    }

    // Starts-at (schedule)
    let startsIso: string | null = null;
    if (startsAt.trim().length > 0) {
      const d = new Date(startsAt);
      if (Number.isNaN(d.getTime())) {
        setStartsError("Enter a valid start date/time.");
        return;
      }
      if (expiresIso && d.getTime() >= new Date(expiresIso).getTime()) {
        setStartsError("Start date must be before the expiry date.");
        return;
      }
      startsIso = d.toISOString();
    }

    let shortCode: string;
    const isCustom = alias.trim().length > 0;

    if (isCustom) {
      const parsedAlias = validateAlias(alias);
      if (!parsedAlias.ok) {
        setAliasError(parsedAlias.error);
        return;
      }
      shortCode = parsedAlias.value;

      const { data: available, error: checkErr } = await supabase.rpc(
        "is_short_code_available",
        { _code: shortCode, _domain_id: domainId ?? undefined },
      );
      if (checkErr) {
        console.error("is_short_code_available RPC failed", checkErr);
        toast.error("Could not verify alias availability");
        return;
      }
      if (available === false) {
        setAliasError("This alias is already in use, please choose another.");
        return;
      }
    } else {
      let attempts = 0;
      let candidate = generateShortCode();
      while (attempts < 5) {
        const { data: ok } = await supabase.rpc("is_short_code_available", {
          _code: candidate,
          _domain_id: domainId ?? undefined,
        });
        if (ok !== false) break;
        candidate = generateShortCode();
        attempts++;
      }
      shortCode = candidate;
    }

    setSubmitting(true);

    // Rate limit: thresholds come from rate_limit_settings (admin-adjustable).
    const rlSetting = await getRateLimitSetting("create_link");
    const { data: allowed, error: rlErr } = await supabase.rpc("check_rate_limit", {
      _action_type: "create_link",
      _max_actions: rlSetting.max_actions,
      _window_seconds: rlSetting.window_seconds,
    });
    if (rlErr) {
      setSubmitting(false);
      toast.error("Could not verify rate limit, please retry");
      return;
    }
    if (allowed === false) {
      setSubmitting(false);
      const { data: retry } = await supabase.rpc("get_create_rate_retry_seconds", {
        _action_type: "create_link",
        _window_seconds: rlSetting.window_seconds,
      });
      const retrySeconds =
        typeof retry === "number" && retry > 0 ? retry : rlSetting.window_seconds;
      setRateLimit({ retryAfter: retrySeconds, windowSeconds: rlSetting.window_seconds });
      toast.error(
        `Too many links created. Try again in ${formatRetryAfter(retrySeconds)}.`,
      );
      return;
    }


    // Password hashing (server-side RPC). Never store plain password.
    let passwordHash: string | null = null;
    if (passwordEnabled) {
      if (password.length < 4) {
        setSubmitting(false);
        setPasswordError("Password must be at least 4 characters");
        return;
      }
      const { data: hashed, error: hashErr } = await supabase.rpc("hash_link_password", {
        _password: password,
      });
      if (hashErr || !hashed) {
        setSubmitting(false);
        setPasswordError(hashErr?.message ?? "Could not hash password");
        return;
      }
      passwordHash = hashed as string;
    }

    const { data, error } = await supabase
      .from("links")
      .insert({
        user_id: user.id,
        original_url: parsedUrl.data,
        title: trimmedTitle.length > 0 ? trimmedTitle : null,
        short_code: shortCode,
        custom_alias: isCustom,
        is_active: true,
        is_safe: true,
        click_count: 0,
        expires_at: expiresIso,
        starts_at: startsIso,
        favicon_url: faviconUrlFor(parsedUrl.data),
        tags,
        password_hash: passwordHash,
        redirect_type: redirectType,
        backup_url_1: backup1,
        backup_url_2: backup2,
        fb_pixel_id: fbPixelValue,
        ga_measurement_id: gaMeasurementValue,
        domain_id: domainId,
        folder_id: folderId === NO_FOLDER ? null : folderId,
        track_conversions: trackConversions,
        utm_source: utmSource.trim() || null,
        utm_medium: utmMedium.trim() || null,
        utm_campaign: utmCampaign.trim() || null,
        utm_term: utmTerm.trim() || null,
        utm_content: utmContent.trim() || null,
        og_title: ogTitle.trim() || null,
        og_description: ogDescription.trim() || null,
        og_image_url: ogImageUrl.trim() || null,
        og_platform_overrides: serializeOverrides(ogOverrides),
        cloaking_enabled: cloakCfg.cloaking_enabled,
        cta_banner_enabled: cloakCfg.cloaking_enabled && cloakCfg.cta_banner_enabled,
        cta_banner_logo_url: cloakCfg.cta_banner_logo_url,
        cta_banner_text: cloakCfg.cta_banner_text,
        cta_banner_redirect_url: cloakCfg.cta_banner_redirect_url,
        cta_banner_bg_color: cloakCfg.cta_banner_bg_color,
        cta_banner_text_color: cloakCfg.cta_banner_text_color,
        cta_banner_position: cloakCfg.cta_banner_position,
      } as never)
      .select("id, short_code, original_url, created_at, domain_id")
      .single();
    setSubmitting(false);

    if (error || !data) {
      if (error?.code === "23505") {
        setAliasError("This alias is already in use, please choose another.");
      } else {
        toast.error(error?.message ?? "Failed to create short link");
      }
      return;
    }

    setLastCreated(data);
    // Persist any configured redirect rules for the new link. Non-fatal:
    // the link itself was created successfully — surface an error toast if
    // rule insertion fails but still navigate on.
    if (rules.length > 0) {
      const { error: rulesErr } = await (supabase as any)
        .from("link_redirect_rules")
        .insert(
          rules.map((r) => ({
            link_id: data.id,
            target_country: r.target_country,
            target_os: r.target_os,
            target_browser: r.target_browser,
            redirect_url: r.redirect_url,
          })),
        );
      if (rulesErr) toast.error(rulesErr.message ?? "Failed to save redirect rules");
    }
    toast.success("Short link created");

    setTimeout(() => {
      navigate({ to: "/dashboard/links" });
    }, 900);
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-6 sm:px-6 sm:py-8 space-y-8">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-semibold tracking-[-0.02em] sm:text-3xl">Create a link</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Paste a long URL and optionally pick a custom alias.
          </p>
        </div>
        <Button variant="ghost" size="sm" onClick={() => navigate({ to: "/dashboard" })}>
          <ArrowLeft className="h-4 w-4" />
          Back
        </Button>
      </div>

      {rateLimit ? (
        <Alert variant="destructive" className="border-warning/40 bg-warning/5 text-foreground">
          <Clock className="h-4 w-4 text-warning" />
          <AlertTitle>You've hit the link-creation limit</AlertTitle>
          <AlertDescription className="text-muted-foreground">
            You can create another short link in{" "}
            <span className="font-medium text-foreground">
              {formatRetryAfter(rateLimit.retryAfter)}
            </span>
            . The current cap resets on a rolling {formatRetryAfter(rateLimit.windowSeconds)} window.
          </AlertDescription>
        </Alert>
      ) : null}

      {duplicate && !lastCreated ? (
        <Card className="border-warning/40 bg-warning/5 shadow-sm">
          <CardHeader className="pb-3">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-warning/15 text-warning">
                <Info className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <CardTitle className="text-base">
                  You already have a short link for this URL:
                </CardTitle>
                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
                  <a
                    href={buildShortUrl(duplicate.short_code, resolveDomain(duplicate.domain_id))}
                    target="_blank"
                    rel="noreferrer"
                    className="truncate font-medium text-primary hover:underline"
                  >
                    {buildShortUrl(duplicate.short_code, resolveDomain(duplicate.domain_id))}
                  </a>
                  <span className="text-xs text-muted-foreground">
                    Created {new Date(duplicate.created_at).toLocaleDateString(undefined, {
                      year: "numeric",
                      month: "short",
                      day: "numeric",
                    })}
                  </span>
                </div>
              </div>
            </div>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(buildShortUrl(duplicate.short_code, resolveDomain(duplicate.domain_id)));
                    toast.success("Existing short link copied to clipboard");
                  } catch {
                    toast.error("Failed to copy");
                  }
                }}
              >
                <Copy className="h-4 w-4" />
                Use existing link
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  setDuplicateOverride(true);
                  setDuplicate(null);
                  toast.message("You can now create a new link for this URL.");
                }}
              >
                Create new link anyway
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}


      <Card className="rounded-xl border-border/60 shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg">Short link details</CardTitle>
          <CardDescription>Enter a destination URL to shorten.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="long-url">Long URL</Label>
              <div className="relative">
                <div className="pointer-events-none absolute left-3 top-1/2 flex h-5 w-5 -translate-y-1/2 items-center justify-center">
                  {faviconPreview ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={faviconPreview}
                      alt=""
                      width={16}
                      height={16}
                      className="h-4 w-4 rounded-sm"
                      onError={(e) => {
                        (e.currentTarget as HTMLImageElement).style.visibility = "hidden";
                      }}
                    />
                  ) : (
                    <Globe className="h-4 w-4 text-muted-foreground" />
                  )}
                </div>
                <Input
                  id="long-url"
                  type="url"
                  placeholder="https://example.com/very/long/path"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  aria-invalid={!!urlError || !!safetyError}
                  className="h-11 rounded-lg pl-10"
                />
              </div>
              {urlError && <p className="text-sm text-destructive">{urlError}</p>}
              {safetyError && (
                <p className="flex items-start gap-1.5 text-sm text-destructive">
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{safetyError}</span>
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="title">Title (optional)</Label>
              <Input
                id="title"
                type="text"
                placeholder="e.g. Summer campaign landing"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                aria-invalid={!!titleError}
                className="h-11 rounded-lg"
                maxLength={200}
              />
              {titleError && <p className="text-sm text-destructive">{titleError}</p>}
              <p className="text-xs text-muted-foreground">
                Shown on your Links list. Leave blank to fall back to the destination URL.
              </p>
            </div>

            <div className="rounded-lg border border-border bg-muted/50 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2 text-sm font-medium">
                  <Sparkles className="h-4 w-4 text-primary" />
                  AI suggestions
                  <span className="text-xs font-normal text-muted-foreground">for tags, alias, title &amp; folder</span>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleSuggest}
                  disabled={!urlIsValid || suggesting}
                  className="h-8 border-primary/40 bg-background/60 hover:bg-primary/10"
                >
                  {suggesting ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Suggesting…
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-3.5 w-3.5" />
                      Suggest with AI
                    </>
                  )}
                </Button>
              </div>
              {!urlIsValid && (
                <p className="text-xs text-muted-foreground">
                  Enter a valid URL above to enable suggestions.
                </p>
              )}
              {suggestError && (
                <p className="text-xs text-destructive">{suggestError}</p>
              )}
              {suggestion && (
                <div className="space-y-2.5">
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-medium text-muted-foreground">Suggested tags</span>
                      <button
                        type="button"
                        onClick={addAllSuggestedTags}
                        className="text-xs text-primary hover:underline"
                      >
                        Add all
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {suggestion.tags.map((t) => {
                        const added = tags.includes(t);
                        return (
                          <button
                            key={t}
                            type="button"
                            onClick={() => addSuggestedTag(t)}
                            disabled={added}
                            className="inline-flex items-center gap-1 rounded-full border border-primary/30 bg-primary/10 px-2 py-0.5 text-xs text-foreground transition hover:bg-primary/20 disabled:opacity-50"
                          >
                            {!added && <Plus className="h-3 w-3" />}
                            {t}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  {suggestion.title && (
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs text-muted-foreground">Suggested title:</span>
                      <span className="rounded bg-muted px-1.5 py-0.5 text-xs">{suggestion.title}</span>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={useSuggestedTitle}
                        className="h-7 px-2 text-xs text-primary hover:bg-primary/10"
                      >
                        Use this
                      </Button>
                    </div>
                  )}
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs text-muted-foreground">Suggested alias:</span>
                    <code className="rounded bg-muted px-1.5 py-0.5 text-xs">{suggestion.alias}</code>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={useSuggestedAlias}
                      className="h-7 px-2 text-xs text-primary hover:bg-primary/10"
                    >
                      Use this
                    </Button>
                  </div>
                  {suggestion.suggested_folder && (
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs text-muted-foreground">Suggested folder:</span>
                      <span className="rounded bg-muted px-1.5 py-0.5 text-xs">{suggestion.suggested_folder}</span>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={useSuggestedFolder}
                        className="h-7 px-2 text-xs text-primary hover:bg-primary/10"
                      >
                        Use this
                      </Button>
                    </div>
                  )}
                  {!suggestion.contentAvailable && (
                    <p className="text-[11px] text-muted-foreground italic">
                      Based on URL only — destination content unavailable.
                    </p>
                  )}
                </div>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="alias">Custom alias (optional)</Label>
              <Input
                id="alias"
                type="text"
                placeholder="my-link"
                value={alias}
                onChange={(e) => setAlias(e.target.value)}
                onBlur={() => alias.trim() && runAliasAvailabilityCheck(alias)}
                aria-invalid={!!aliasError}
                className="h-11 rounded-lg"
              />
              {aliasError && <p className="text-sm text-destructive">{aliasError}</p>}
              <p className="text-xs text-muted-foreground">
                Leave blank to auto-generate. Letters, numbers, hyphens only.
              </p>
            </div>

            <DomainSelect
              id="domain"
              value={domainId}
              onChange={setDomainId}
              helperText="Which domain should host this short link. Same alias can be reused across different domains."
            />

            <div className="space-y-2">
              <Label htmlFor="folder">Folder (optional)</Label>
              <Select value={folderId} onValueChange={setFolderId}>
                <SelectTrigger id="folder" className="h-11 rounded-lg">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NO_FOLDER}>{uncategorizedLabel}</SelectItem>
                  {folders.map((f) => (
                    <SelectItem key={f.id} value={f.id}>
                      {f.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                Assign this link to a folder to keep it organized. Manage folders on the Links page.
              </p>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="starts-at">Starts at (optional)</Label>
                <Input
                  id="starts-at"
                  type="datetime-local"
                  value={startsAt}
                  onChange={(e) => setStartsAt(e.target.value)}
                  aria-invalid={!!startsError}
                  className="h-11 rounded-lg"
                />
                {startsError && <p className="text-sm text-destructive">{startsError}</p>}
                <p className="text-xs text-muted-foreground">
                  The short link won't redirect until this time. Leave blank to activate immediately.
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="expires-at">Expires at (optional)</Label>
                <Input
                  id="expires-at"
                  type="datetime-local"
                  value={expiresAt}
                  onChange={(e) => setExpiresAt(e.target.value)}
                  aria-invalid={!!expiryError}
                  className="h-11 rounded-lg"
                />
                {expiryError && <p className="text-sm text-destructive">{expiryError}</p>}
                <p className="text-xs text-muted-foreground">
                  After this time the short link will stop redirecting. Leave blank for no expiry.
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="tags">Tags (optional)</Label>
              <TagInput id="tags" value={tags} onChange={setTags} placeholder="Add a tag and press Enter" />
              <p className="text-xs text-muted-foreground">
                Use tags to organize and filter your links.
              </p>
            </div>

            <div className="pt-3">
              <h2 className="font-semibold tracking-tight">More options</h2>
              <p className="text-sm text-muted-foreground">Open only what this link needs.</p>
            </div>

            <div className="rounded-lg border border-border/60">
              <button
                type="button"
                onClick={() => setBackupsOpen((v) => !v)}
                className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
                aria-expanded={backupsOpen}
              >
                <span className="flex items-center gap-2">
                  <Link2 className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm font-medium">Add backup URLs (optional)</span>
                  {(backupUrl1.trim() || backupUrl2.trim()) && (
                    <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs text-primary">
                      {[backupUrl1, backupUrl2].filter((v) => v.trim().length > 0).length} set
                    </span>
                  )}
                </span>
                {backupsOpen ? (
                  <ChevronDown className="h-4 w-4 text-muted-foreground" />
                ) : (
                  <ChevronRight className="h-4 w-4 text-muted-foreground" />
                )}
              </button>
              {backupsOpen && (
                <div className="space-y-4 border-t border-border/60 px-4 py-4">
                  <p className="text-xs text-muted-foreground">
                    If the primary URL becomes unreachable, visitors will be redirected to the first working backup URL instead.
                  </p>
                  <div className="space-y-2">
                    <Label htmlFor="backup-url-1">Backup URL 1</Label>
                    <Input
                      id="backup-url-1"
                      type="url"
                      placeholder="https://example.com/mirror"
                      value={backupUrl1}
                      onChange={(e) => setBackupUrl1(e.target.value)}
                      aria-invalid={!!backup1Error}
                      className="h-11 rounded-lg"
                    />
                    {backup1Error && <p className="text-sm text-destructive">{backup1Error}</p>}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="backup-url-2">Backup URL 2</Label>
                    <Input
                      id="backup-url-2"
                      type="url"
                      placeholder="https://example.com/mirror-2"
                      value={backupUrl2}
                      onChange={(e) => setBackupUrl2(e.target.value)}
                      aria-invalid={!!backup2Error}
                      className="h-11 rounded-lg"
                    />
                    {backup2Error && <p className="text-sm text-destructive">{backup2Error}</p>}
                  </div>
                </div>
              )}
            </div>

            <div className="rounded-lg border border-border/60">
              <button
                type="button"
                onClick={() => setPixelsOpen((v) => !v)}
                className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
                aria-expanded={pixelsOpen}
              >
                <span className="flex items-center gap-2">
                  <Link2 className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm font-medium">Retargeting pixels (optional)</span>
                  {(fbPixelId.trim() || gaMeasurementId.trim()) && (
                    <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs text-primary">
                      {[fbPixelId, gaMeasurementId].filter((v) => v.trim().length > 0).length} set
                    </span>
                  )}
                </span>
                {pixelsOpen ? (
                  <ChevronDown className="h-4 w-4 text-muted-foreground" />
                ) : (
                  <ChevronRight className="h-4 w-4 text-muted-foreground" />
                )}
              </button>
              {pixelsOpen && (
                <div className="space-y-4 border-t border-border/60 px-4 py-4">
                  <p className="text-xs text-muted-foreground">
                    Fire a Meta (Facebook) Pixel or Google Analytics (GA4) tag on every visit to this short link, before redirecting the visitor.
                  </p>
                  <div className="space-y-2">
                    <Label htmlFor="fb-pixel">Facebook Pixel ID</Label>
                    <Input
                      id="fb-pixel"
                      type="text"
                      inputMode="numeric"
                      placeholder="1234567890123456"
                      value={fbPixelId}
                      onChange={(e) => setFbPixelId(e.target.value)}
                      aria-invalid={!!fbPixelError}
                      className="h-11 rounded-lg"
                    />
                    {fbPixelError && <p className="text-sm text-destructive">{fbPixelError}</p>}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="ga-id">Google Analytics ID (GA4)</Label>
                    <Input
                      id="ga-id"
                      type="text"
                      placeholder="G-XXXXXXXXXX"
                      value={gaMeasurementId}
                      onChange={(e) => setGaMeasurementId(e.target.value)}
                      aria-invalid={!!gaMeasurementError}
                      className="h-11 rounded-lg"
                    />
                    <p className="text-xs text-muted-foreground">Format: G-XXXXXXXXXX (GA4 Measurement ID).</p>
                    {gaMeasurementError && <p className="text-sm text-destructive">{gaMeasurementError}</p>}
                  </div>
                </div>
              )}
            </div>

            <UtmSection
              open={utmOpen}
              setOpen={setUtmOpen}
              baseUrl={url}
              utm={{ utm_source: utmSource, utm_medium: utmMedium, utm_campaign: utmCampaign, utm_term: utmTerm, utm_content: utmContent }}
              set={{ setUtmSource, setUtmMedium, setUtmCampaign, setUtmTerm, setUtmContent }}
            />

            <OgSection
              open={ogOpen}
              setOpen={setOgOpen}
              destinationUrl={url}
              ogTitle={ogTitle}
              setOgTitle={setOgTitle}
              ogDescription={ogDescription}
              setOgDescription={setOgDescription}
              ogImageUrl={ogImageUrl}
              setOgImageUrl={setOgImageUrl}
              overrides={ogOverrides}
              setOverrides={setOgOverrides}
            />

            <RedirectTypeSelect
              value={redirectType}
              onChange={setRedirectType}
              inactiveFeatures={activeInterstitialFeatures({
                password: passwordEnabled,
                cloaking: cloakCfg.cloaking_enabled,
                pixels: !!(fbPixelId.trim() || gaMeasurementId.trim()),
                rules: rules.length > 0,
              })}
            />

            <RedirectRulesEditor
              open={rulesOpen}
              setOpen={setRulesOpen}
              rules={rules}
              onChange={setRules}
            />

            <CloakingSection
              open={cloakOpen}
              setOpen={setCloakOpen}
              value={cloakCfg}
              onChange={setCloakCfg}
            />










            <div className="space-y-2 rounded-lg border border-border/60 p-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Lock className="h-4 w-4 text-muted-foreground" />
                  <Label htmlFor="password-toggle" className="cursor-pointer">
                    Password protect this link
                  </Label>
                </div>
                <Switch
                  id="password-toggle"
                  checked={passwordEnabled}
                  onCheckedChange={(v) => {
                    setPasswordEnabled(v);
                    if (!v) {
                      setPassword("");
                      setPasswordError(null);
                    }
                  }}
                />
              </div>
              {passwordEnabled && (
                <div className="space-y-1 pt-1">
                  <Input
                    id="password"
                    type="password"
                    autoComplete="new-password"
                    placeholder="At least 4 characters"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    aria-invalid={!!passwordError}
                    className="h-10 rounded-lg"
                  />
                  {passwordError && <p className="text-sm text-destructive">{passwordError}</p>}
                  <p className="text-xs text-muted-foreground">
                    Visitors must enter this password before being redirected. Stored as a secure hash.
                  </p>
                </div>
              )}
            </div>

            <div className="space-y-2 rounded-lg border border-border/60 p-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Target className="h-4 w-4 text-muted-foreground" />
                  <Label htmlFor="track-conversions-toggle" className="cursor-pointer">
                    Track conversions
                  </Label>
                </div>
                <Switch
                  id="track-conversions-toggle"
                  checked={trackConversions}
                  onCheckedChange={setTrackConversions}
                />
              </div>
              {trackConversions && (
                <div className="space-y-2 pt-1">
                  <p className="text-xs text-muted-foreground">
                    Appends a unique <code className="mx-0.5 rounded bg-muted px-1 py-0.5 text-[11px]">lc_cid</code>
                    parameter to your destination URL on every click. Embed the
                    tracking pixel on your success page to record conversions
                    against these clicks.
                  </p>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setSnippetOpen(true)}
                  >
                    Get tracking snippet
                  </Button>
                </div>
              )}
            </div>

            <ConversionSnippetDialog open={snippetOpen} onOpenChange={setSnippetOpen} />



            <Button type="submit" disabled={submitting || checkingSafety} className="h-11">
              {checkingSafety ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Checking URL safety…
                </>
              ) : submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Creating…
                </>
              ) : (
                "Create Short Link"
              )}
            </Button>

          </form>

          {lastCreated && (
            <div className="mt-6 rounded-lg border border-primary/20 bg-primary/5 p-4">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Your short link
              </p>
              <div className="mt-2 flex items-center justify-between gap-2">
                <a
                  href={buildShortUrl(lastCreated.short_code, resolveDomain(lastCreated.domain_id))}
                  className="truncate font-medium text-primary hover:underline"
                  target="_blank"
                  rel="noreferrer"
                >
                  {buildShortUrl(lastCreated.short_code, resolveDomain(lastCreated.domain_id))}
                </a>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleCopy(lastCreated.short_code, lastCreated.domain_id)}
                >
                  <Copy className="h-4 w-4" />
                  Copy
                </Button>
              </div>
              <p className="mt-2 text-xs text-muted-foreground">
                Redirecting you to your links…
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
