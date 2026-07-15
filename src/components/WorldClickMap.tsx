import { useEffect, useMemo, useState } from "react";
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

/**
 * Dark-theme world map with click markers per country, sized by volume.
 * Renders SSR-safe: the topojson is fetched client-side after mount.
 */
export default function WorldClickMap({ data }: { data: CountryDatum[] }) {
  const [hover, setHover] = useState<{
    name: string;
    value: number;
    x: number;
    y: number;
  } | null>(null);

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

  return (
    <div className="relative w-full">
      <ComposableMap
        projectionConfig={{ scale: 140 }}
        width={800}
        height={380}
        style={{ width: "100%", height: "auto" }}
      >
        <Geographies geography={WORLD_TOPOJSON_URL}>
          {({ geographies }) => (
            <>
              {geographies.map((geo) => (
                <Geography
                  key={geo.rsmKey}
                  geography={geo}
                  style={{
                    default: {
                      fill: "color-mix(in oklab, var(--color-primary) 10%, var(--color-card))",
                      stroke: "color-mix(in oklab, var(--color-border) 80%, transparent)",
                      strokeWidth: 0.4,
                      outline: "none",
                    },
                    hover: {
                      fill: "color-mix(in oklab, var(--color-primary) 18%, var(--color-card))",
                      outline: "none",
                    },
                    pressed: { outline: "none" },
                  }}
                />
              ))}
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
                    onMouseEnter={(e) => {
                      const rect = (
                        e.currentTarget.ownerSVGElement as SVGSVGElement
                      )?.getBoundingClientRect();
                      const pt = e.currentTarget.getBoundingClientRect();
                      setHover({
                        name,
                        value,
                        x: rect ? pt.left - rect.left + pt.width / 2 : 0,
                        y: rect ? pt.top - rect.top : 0,
                      });
                    }}
                    onMouseLeave={() => setHover(null)}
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
                      style={{ cursor: "pointer" }}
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
          className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full rounded-md border border-border bg-popover px-2.5 py-1.5 text-xs text-popover-foreground shadow-lg"
          style={{ left: hover.x, top: hover.y - 6 }}
        >
          <div className="font-medium">{hover.name}</div>
          <div className="text-muted-foreground">
            {hover.value.toLocaleString()} click{hover.value === 1 ? "" : "s"}
          </div>
        </div>
      )}
    </div>
  );
}
