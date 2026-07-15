// Regression guard for the Midnight Indigo bar gradient. SVG's
// `<stop stop-color>` doesn't reliably parse CSS4 space-separated
// `rgb(r g b)` syntax — when that slips into `TONES`, the gradient
// resolves to nothing and every bar renders invisibly on our dark
// card. This test locks the rendered stop colors to SVG-safe forms
// (hex or comma-separated rgb / rgba, or a CSS var()) so a future
// refactor can't silently reintroduce the bug.
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { BarGradient } from "@/components/chart-bar";

// Allowed: #hex(3/6/8), rgb(r,g,b), rgba(r,g,b,a), or var(--token).
const SVG_SAFE = /^(#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})|rgba?\(\s*\d+\s*,\s*\d+\s*,\s*\d+\s*(,\s*(0|1|0?\.\d+)\s*)?\)|var\(--[a-zA-Z0-9-_]+\))$/;

function stops(container: HTMLElement) {
  return Array.from(container.querySelectorAll("stop")).map((s) => ({
    color: s.getAttribute("stop-color") ?? "",
    opacity: s.getAttribute("stop-opacity") ?? "",
  }));
}

describe("BarGradient", () => {
  it("renders two stops with SVG-parseable colors for every tone", () => {
    for (const tone of ["indigo", "violet", "teal", "amber"] as const) {
      const { container, unmount } = render(
        <svg>
          <BarGradient id={`t-${tone}`} tone={tone} />
        </svg>,
      );
      const s = stops(container);
      expect(s, `tone=${tone}`).toHaveLength(2);
      for (const stop of s) {
        expect(stop.color, `tone=${tone} stop-color`).toMatch(SVG_SAFE);
      }
      unmount();
    }
  });

  it("uses the Midnight Indigo palette for the default indigo tone", () => {
    const { container } = render(
      <svg>
        <BarGradient id="indigo-default" tone="indigo" />
      </svg>,
    );
    const s = stops(container);
    // indigo-400 top, indigo-950 bottom — see chart-bar.tsx TONES.indigo.
    expect(s[0].color.toLowerCase()).toBe("#818cf8");
    expect(s[1].color.toLowerCase()).toBe("#1e1b4b");
  });
});
