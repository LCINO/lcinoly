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
  const [pinned, setPinned] = useState<
    { geoKey: string; state: HoverState } | null
  >(null);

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

  const setHoverFromElement = (
    el: SVGGraphicsElement,
    name: string,
    value: number,
  ) => {
    const containerRect = containerRef.current?.getBoundingClientRect();
    const elRect = el.getBoundingClientRect();
    if (!containerRect) return;
    setHover({
      name,
      value,
      x: elRect.left - containerRect.left + elRect.width / 2,
      y: elRect.top - containerRect.top + elRect.height / 2,
    });
  };

  return (
    <div
      ref={containerRef}
      className="relative h-[190px] w-full sm:h-[240px] lg:h-[320px]"
      onClick={(e) => {
        // Clicking on empty map area (not a country path) clears the pin.
        const target = e.target as Element | null;
        if (!target || !target.closest("[data-country-path='true']")) {
          setPinned(null);
        }
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape" && pinned) {
          setPinned(null);
          setHover(null);
          setHoveredGeoKey(null);
        }
      }}
    >
      <ComposableMap
        projectionConfig={{ scale: 155 }}
        width={800}
        height={400}
        preserveAspectRatio="xMidYMid meet"
        style={{ width: "100%", height: "100%" }}
        role="img"
        aria-label="World map of clicks by country"
      >
        <Geographies geography={WORLD_TOPOJSON_URL}>
          {({ geographies }) => (
            <>
              {geographies.map((geo) => {
                const name = (geo.properties as { name?: string }).name ?? "";
                const byName = lookup.get(normalize(name));
                const byId = numericLookup.get(String(geo.id).padStart(3, "0"));
                const value = byName ?? byId ?? null;
                const hasData = value != null && value > 0;
                const isHovered = hoveredGeoKey === geo.rsmKey;
                const isPinned = pinned?.geoKey === geo.rsmKey;
                const isActive = (isHovered || isPinned) && hasData;

                const t = value ? value / maxValue : 0;
                const dataFill = value
                  ? `color-mix(in oklab, var(--color-primary) ${18 + Math.round(t * 32)}%, var(--color-card))`
                  : "color-mix(in oklab, var(--color-primary) 10%, var(--color-card))";
                const hoverFill = value
                  ? `color-mix(in oklab, var(--color-primary-glow) ${45 + Math.round(t * 30)}%, var(--color-card))`
                  : "color-mix(in oklab, var(--color-primary) 10%, var(--color-card))";

                const ariaLabel = hasData
                  ? `${name}: ${value!.toLocaleString()} click${value === 1 ? "" : "s"}${isPinned ? " (pinned)" : ""}`
                  : undefined;

                return (
                  <Geography
                    key={geo.rsmKey}
                    geography={geo}
                    data-country-path="true"
                    tabIndex={hasData ? 0 : -1}
                    role={hasData ? "button" : "presentation"}
                    aria-label={ariaLabel}
                    aria-pressed={hasData ? isPinned : undefined}
                    focusable={hasData ? true : undefined}
                    onMouseEnter={(e) => {
                      if (!hasData) return;
                      setHoveredGeoKey(geo.rsmKey);
                      setHoverFromEvent(e, name || "Unknown", value);
                    }}
                    onMouseMove={(e) => {
                      if (!hasData) return;
                      setHoverFromEvent(e, name || "Unknown", value);
                    }}
                    onMouseLeave={() => {
                      setHoveredGeoKey((k) => (k === geo.rsmKey ? null : k));
                      setHover(null);
                    }}
                    onFocus={(e) => {
                      if (!hasData) return;
                      setHoveredGeoKey(geo.rsmKey);
                      setHoverFromElement(
                        e.currentTarget as unknown as SVGGraphicsElement,
                        name || "Unknown",
                        value!,
                      );
                    }}
                    onBlur={() => {
                      setHoveredGeoKey((k) => (k === geo.rsmKey ? null : k));
                      setHover(null);
                    }}
                    onClick={(e) => {
                      if (!hasData) return;
                      e.stopPropagation();
                      // Toggle: clicking the pinned country again unpins it.
                      if (pinned?.geoKey === geo.rsmKey) {
                        setPinned(null);
                        return;
                      }
                      const el = e.currentTarget as unknown as SVGGraphicsElement;
                      const containerRect =
                        containerRef.current?.getBoundingClientRect();
                      const elRect = el.getBoundingClientRect();
                      if (!containerRect) return;
                      setPinned({
                        geoKey: geo.rsmKey,
                        state: {
                          name: name || "Unknown",
                          value: value!,
                          x: elRect.left - containerRect.left + elRect.width / 2,
                          y: elRect.top - containerRect.top + elRect.height / 2,
                        },
                      });
                    }}
                    onKeyDown={(e) => {
                      if (!hasData) return;
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        e.stopPropagation();
                        if (pinned?.geoKey === geo.rsmKey) {
                          setPinned(null);
                          return;
                        }
                        const el = e.currentTarget as unknown as SVGGraphicsElement;
                        const containerRect =
                          containerRef.current?.getBoundingClientRect();
                        const elRect = el.getBoundingClientRect();
                        if (!containerRect) return;
                        setPinned({
                          geoKey: geo.rsmKey,
                          state: {
                            name: name || "Unknown",
                            value: value!,
                            x: elRect.left - containerRect.left + elRect.width / 2,
                            y: elRect.top - containerRect.top + elRect.height / 2,
                          },
                        });
                      }
                    }}
                    style={{
                      default: {
                        fill: isActive ? hoverFill : dataFill,
                        stroke: isPinned
                          ? "var(--color-primary-glow)"
                          : "color-mix(in oklab, var(--color-border) 80%, transparent)",
                        strokeWidth: isPinned ? 1.2 : 0.4,
                        outline: "none",
                        transition: "fill 120ms ease, stroke 120ms ease",
                        cursor: hasData ? "pointer" : "default",
                      },
                      hover: {
                        fill: hasData ? hoverFill : dataFill,
                        stroke: isPinned
                          ? "var(--color-primary-glow)"
                          : "color-mix(in oklab, var(--color-border) 80%, transparent)",
                        strokeWidth: isPinned ? 1.2 : 0.4,
                        outline: "none",
                        cursor: hasData ? "pointer" : "default",
                      },
                      pressed: { outline: "none" },
                    }}
                    className={hasData ? "focus:outline-none focus-visible:[stroke:var(--color-primary-glow)] focus-visible:[stroke-width:1.5]" : undefined}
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
                const r = 3 + Math.sqrt(t) * 7;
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
      {(() => {
        const active = hover ?? pinned?.state ?? null;
        if (!active || active.value == null) return null;
        const isPinned = !hover && !!pinned;
        return (
          <div
            role="tooltip"
            className="pointer-events-auto absolute z-10 -translate-x-1/2 -translate-y-full rounded-md border border-border bg-popover px-2.5 py-1.5 text-xs text-popover-foreground shadow-lg whitespace-nowrap"
            style={{ left: active.x, top: active.y - 10 }}
          >
            <div className="flex items-center gap-1.5 font-medium">
              {active.name}
              {isPinned && (
                <span className="rounded-sm bg-primary/20 px-1 py-px text-[10px] font-medium uppercase tracking-wide text-primary">
                  Pinned
                </span>
              )}
            </div>
            <div className="text-muted-foreground">
              {active.value.toLocaleString()} click{active.value === 1 ? "" : "s"}
            </div>
            {isPinned && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setPinned(null);
                }}
                className="mt-1 text-[10px] text-muted-foreground underline underline-offset-2 hover:text-foreground"
              >
                Unpin (Esc)
              </button>
            )}
          </div>
        );
      })()}
      <div aria-live="polite" aria-atomic="true" className="sr-only">
        {(() => {
          const active = hover ?? pinned?.state ?? null;
          if (!active || active.value == null) return "";
          const suffix = !hover && pinned ? ", pinned" : "";
          return `${active.name}, ${active.value.toLocaleString()} click${active.value === 1 ? "" : "s"}${suffix}`;
        })()}
      </div>
    </div>
  );
}
