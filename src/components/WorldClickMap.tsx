import { useMemo, useRef, useState } from "react";
import { ComposableMap, Geographies, Geography, Marker } from "react-simple-maps";
import { geoCentroid } from "d3-geo";
import countries from "i18n-iso-countries";

// Public TopoJSON — small (~100KB gz), CDN-cached, no license issues.
const WORLD_TOPOJSON_URL =
  "https://cdn.jsdelivr.net/npm/world-atlas@2/countries-110m.json";

// A few names differ between i18n-iso-countries English and the world-atlas
// dataset. Normalize on both sides to maximize match coverage.
const NAME_ALIASES: Record<string, string> = {
  "united states": "united states of america",
  "russia": "russian federation",
  "south korea": "korea, republic of",
  "north korea": "korea, democratic people's republic of",
  "iran": "iran, islamic republic of",
  "syria": "syrian arab republic",
  "vietnam": "viet nam",
  "laos": "lao people's democratic republic",
  "moldova": "republic of moldova",
  "tanzania": "united republic of tanzania",
  "bolivia": "bolivia, plurinational state of",
  "venezuela": "venezuela, bolivarian republic of",
  "czech republic": "czechia",
  "ivory coast": "côte d'ivoire",
  "cape verde": "cabo verde",
  "swaziland": "eswatini",
};

function normalize(name: string): string {
  const lower = name.trim().toLowerCase();
  return NAME_ALIASES[lower] ?? lower;
}

export type CountryDatum = { name: string; value: number };

type HoverState = {
  name: string;
  value: number | null;
  x: number;
  y: number;
};

/**
 * Dark-theme world map with click markers per country, sized by volume.
 * Renders SSR-safe: the topojson is fetched client-side after mount.
 */
export default function WorldClickMap({ data }: { data: CountryDatum[] }) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [hover, setHover] = useState<HoverState | null>(null);
  const [hoveredGeoKey, setHoveredGeoKey] = useState<string | null>(null);

  // Build lookup: normalized country name → click count. Skip "Unknown".
  const lookup = useMemo(() => {
    const m = new Map<string, number>();
    for (const d of data) {
      if (!d.name || d.name.toLowerCase() === "unknown") continue;
      m.set(normalize(d.name), d.value);
    }
    return m;
  }, [data]);

  const maxValue = useMemo(
    () => Math.max(1, ...Array.from(lookup.values())),
    [lookup],
  );

  // Also allow matching via the feature's numeric id (ISO 3166 numeric),
  // which is how world-atlas identifies countries.
  const numericLookup = useMemo(() => {
    const m = new Map<string, number>();
    for (const d of data) {
      if (!d.name || d.name.toLowerCase() === "unknown") continue;
      const alpha2 = countries.getAlpha2Code(d.name, "en");
      if (!alpha2) continue;
      const numeric = countries.alpha2ToNumeric(alpha2);
      if (numeric) m.set(numeric, d.value);
    }
    return m;
  }, [data]);

  const setHoverFromEvent = (
    e: React.MouseEvent,
    name: string,
    value: number | null,
  ) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    setHover({
      name,
      value,
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    });
  };

  return (
    <div ref={containerRef} className="relative h-[280px] w-full">
      <ComposableMap
        projectionConfig={{ scale: 140 }}
        width={800}
        height={460}
        preserveAspectRatio="xMidYMid slice"
        style={{ width: "100%", height: "100%" }}
      >
        <Geographies geography={WORLD_TOPOJSON_URL}>
          {({ geographies }) => (
            <>
              {geographies.map((geo) => {
                const name = (geo.properties as { name?: string }).name ?? "";
                const byName = lookup.get(normalize(name));
                const byId = numericLookup.get(String(geo.id).padStart(3, "0"));
                const value = byName ?? byId ?? null;
                const isHovered = hoveredGeoKey === geo.rsmKey;

                // Intensity for countries WITH click data.
                const t = value ? value / maxValue : 0;
                const dataFill = value
                  ? `color-mix(in oklab, var(--color-primary) ${18 + Math.round(t * 32)}%, var(--color-card))`
                  : "color-mix(in oklab, var(--color-primary) 10%, var(--color-card))";
                const hoverFill = value
                  ? `color-mix(in oklab, var(--color-primary-glow) ${45 + Math.round(t * 30)}%, var(--color-card))`
                  : "color-mix(in oklab, var(--color-primary) 28%, var(--color-card))";

                return (
                  <Geography
                    key={geo.rsmKey}
                    geography={geo}
                    onMouseEnter={(e) => {
                      setHoveredGeoKey(geo.rsmKey);
                      setHoverFromEvent(e, name || "Unknown", value);
                    }}
                    onMouseMove={(e) => {
                      setHoverFromEvent(e, name || "Unknown", value);
                    }}
                    onMouseLeave={() => {
                      setHoveredGeoKey((k) => (k === geo.rsmKey ? null : k));
                      setHover(null);
                    }}
                    style={{
                      default: {
                        fill: isHovered ? hoverFill : dataFill,
                        stroke: "color-mix(in oklab, var(--color-border) 80%, transparent)",
                        strokeWidth: 0.4,
                        outline: "none",
                        transition: "fill 120ms ease",
                        cursor: "pointer",
                      },
                      hover: {
                        fill: hoverFill,
                        outline: "none",
                        cursor: "pointer",
                      },
                      pressed: { outline: "none" },
                    }}
                  />
                );
              })}
              {geographies.map((geo) => {
                const name = (geo.properties as { name?: string }).name ?? "";
                const byName = lookup.get(normalize(name));
                const byId = numericLookup.get(String(geo.id).padStart(3, "0"));
                const value = byName ?? byId;
                if (!value) return null;
                const centroid = geoCentroid(geo as never) as [number, number];
                if (!centroid || Number.isNaN(centroid[0])) return null;
                const t = value / maxValue;
                const r = 3 + Math.sqrt(t) * 7; // 3px..10px
                const opacity = 0.55 + t * 0.4;
                return (
                  <Marker
                    key={`m-${geo.rsmKey}`}
                    coordinates={centroid}
                    style={{ default: { pointerEvents: "none" } as never }}
                  >
                    <circle
                      r={r + 4}
                      fill="var(--color-primary-glow)"
                      opacity={0.18}
                    />
                    <circle
                      r={r}
                      fill="var(--color-primary-glow)"
                      fillOpacity={opacity}
                      stroke="var(--color-primary)"
                      strokeWidth={0.8}
                    />
                  </Marker>
                );
              })}
            </>
          )}
        </Geographies>
      </ComposableMap>
      {hover && (
        <div
          className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full rounded-md border border-border bg-popover px-2.5 py-1.5 text-xs text-popover-foreground shadow-lg whitespace-nowrap"
          style={{ left: hover.x, top: hover.y - 10 }}
        >
          <div className="font-medium">{hover.name}</div>
          {hover.value != null ? (
            <div className="text-muted-foreground">
              {hover.value.toLocaleString()} click{hover.value === 1 ? "" : "s"}
            </div>
          ) : (
            <div className="text-muted-foreground">No clicks</div>
          )}
        </div>
      )}
    </div>
  );
}
