// Supabase Edge Function: fetch-youtube-videos
// Given a channel ID (UC…) or @handle, returns the latest 6 videos from the
// channel's uploads playlist. Requires YOUTUBE_DATA_API_KEY in Supabase secrets.
// Fails gracefully with { videos: [], error } on any failure.

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

type Video = {
  videoId: string;
  title: string;
  thumbnailUrl: string;
  publishedAt: string;
};

export function extractChannelInput(raw: string): { channelId?: string; handle?: string; name?: string } {
  const trimmed = raw.trim();
  if (!trimmed) return {};
  // Already a channel ID
  if (/^UC[A-Za-z0-9_-]{22}$/.test(trimmed)) return { channelId: trimmed };
  // Plain @handle
  if (trimmed.startsWith("@")) {
    const h = trimmed.slice(1).split(/[/?#]/)[0];
    return h ? { handle: h } : {};
  }
  // Full URL?
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const u = new URL(trimmed);
      const parts = u.pathname.split("/").filter(Boolean);
      if (parts.length === 0) return {};
      const first = parts[0];
      if (first.startsWith("@")) {
        const h = first.slice(1);
        return h ? { handle: h } : {};
      }
      if (first === "channel" && parts[1]) {
        if (/^UC[A-Za-z0-9_-]{22}$/.test(parts[1])) return { channelId: parts[1] };
        return { name: parts[1] };
      }
      if ((first === "c" || first === "user") && parts[1]) {
        return { name: parts[1] };
      }
      // Bare /Something
      return { name: first };
    } catch {
      // fall through
    }
  }
  // Plain custom name
  return { name: trimmed.split(/[/?#]/)[0] };
}

export async function resolveChannelId(input: string, apiKey: string): Promise<string | null> {
  const parsed = extractChannelInput(input);
  if (parsed.channelId) return parsed.channelId;
  const handle = parsed.handle ?? parsed.name;
  if (!handle) return null;
  // Try forHandle first (most quota-efficient — 1 unit)
  const byHandle = await fetch(
    `https://www.googleapis.com/youtube/v3/channels?part=id&forHandle=@${encodeURIComponent(handle)}&key=${apiKey}`,
  ).catch(() => null);
  if (byHandle?.ok) {
    const j = await byHandle.json();
    const id = j?.items?.[0]?.id;
    if (typeof id === "string") return id;
  }
  // Fallback: search (100 units) — last resort
  const bySearch = await fetch(
    `https://www.googleapis.com/youtube/v3/search?part=snippet&type=channel&maxResults=1&q=${encodeURIComponent(handle)}&key=${apiKey}`,
  ).catch(() => null);
  if (bySearch?.ok) {
    const j = await bySearch.json();
    const id = j?.items?.[0]?.snippet?.channelId ?? j?.items?.[0]?.id?.channelId;
    if (typeof id === "string") return id;
  }
  return null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }
  try {
    const apiKey = Deno.env.get("YOUTUBE_DATA_API_KEY");
    if (!apiKey) {
      console.warn("[fetch-youtube-videos] YOUTUBE_DATA_API_KEY not set");
      return new Response(
        JSON.stringify({ videos: [], error: "missing_api_key" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }
    const { channel } = await req.json().catch(() => ({ channel: undefined }));
    if (!channel || typeof channel !== "string") {
      return new Response(
        JSON.stringify({ videos: [], error: "invalid_input" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }
    const channelId = await resolveChannelId(channel, apiKey);
    if (!channelId) {
      return new Response(
        JSON.stringify({ videos: [], error: "channel_not_found" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }
    // Uploads playlist ID is derived by flipping the 2nd char of the channel ID
    // (UC… -> UU…). This avoids a channels.list call entirely.
    const uploadsPlaylistId = "UU" + channelId.slice(2);
    const res = await fetch(
      `https://www.googleapis.com/youtube/v3/playlistItems?part=snippet&maxResults=6&playlistId=${uploadsPlaylistId}&key=${apiKey}`,
    ).catch(() => null);
    if (!res || !res.ok) {
      if (res) {
        const body = await res.clone().text().catch(() => "");
        console.error("[fetch-youtube-videos] YouTube API error", { status: res.status, body, endpoint: "playlistItems" });
      } else {
        console.error("[fetch-youtube-videos] YouTube API fetch threw", { endpoint: "playlistItems" });
      }
      // Fallback: derived ID can fail for channels with unusual states — try channels.list
      const chRes = await fetch(
        `https://www.googleapis.com/youtube/v3/channels?part=contentDetails&id=${channelId}&key=${apiKey}`,
      ).catch(() => null);
      if (chRes && !chRes.ok) {
        const body = await chRes.clone().text().catch(() => "");
        console.error("[fetch-youtube-videos] YouTube API error", { status: chRes.status, body, endpoint: "channels" });
      } else if (!chRes) {
        console.error("[fetch-youtube-videos] YouTube API fetch threw", { endpoint: "channels" });
      }
      const uploads = chRes && chRes.ok
        ? (await chRes.json())?.items?.[0]?.contentDetails?.relatedPlaylists?.uploads
        : null;
      if (!uploads) {
        return new Response(
          JSON.stringify({ videos: [], error: "fetch_failed" }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
      const retry = await fetch(
        `https://www.googleapis.com/youtube/v3/playlistItems?part=snippet&maxResults=6&playlistId=${uploads}&key=${apiKey}`,
      );
      if (!retry.ok) {
        const body = await retry.clone().text().catch(() => "");
        console.error("[fetch-youtube-videos] YouTube API error", { status: retry.status, body, endpoint: "playlistItems (retry)" });
        return new Response(
          JSON.stringify({ videos: [], error: "fetch_failed" }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }

      const data = await retry.json();
      return new Response(
        JSON.stringify({ videos: mapVideos(data), error: null }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }
    const data = await res.json();
    return new Response(
      JSON.stringify({ videos: mapVideos(data), error: null }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (e) {
    console.error("[fetch-youtube-videos] error", e);
    return new Response(
      JSON.stringify({ videos: [], error: "server_error" }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});

function mapVideos(data: unknown): Video[] {
  const items = (data as { items?: Array<{ snippet?: Record<string, unknown> }> })?.items ?? [];
  const out: Video[] = [];
  for (const it of items) {
    const s = it.snippet ?? {};
    const rid = (s.resourceId ?? {}) as { videoId?: string };
    const videoId = rid.videoId;
    if (!videoId || typeof videoId !== "string") continue;
    const thumbs = (s.thumbnails ?? {}) as Record<string, { url?: string }>;
    const thumbnailUrl =
      thumbs.medium?.url ?? thumbs.high?.url ?? thumbs.default?.url ??
      `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`;
    out.push({
      videoId,
      title: String(s.title ?? ""),
      thumbnailUrl,
      publishedAt: String(s.publishedAt ?? ""),
    });
  }
  return out;
}
