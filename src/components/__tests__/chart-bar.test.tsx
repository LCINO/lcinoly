import { render } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { BarGradient, barVisualProps } from "../chart-bar";

describe("chart-bar resting gradient (indigo tone)", () => {
  it("renders the resting linearGradient with #C084FC → #7C3AED at full opacity", () => {
    const { container } = render(
      <svg>
        <BarGradient id="test-grad" />
      </svg>,
    );

    const gradient = container.querySelector("#test-grad");
    expect(gradient).not.toBeNull();

    const stops = gradient!.querySelectorAll("stop");
    expect(stops).toHaveLength(2);

    expect(stops[0].getAttribute("offset")).toBe("0%");
    expect(stops[0].getAttribute("stop-color")).toBe("#C084FC");
    expect(stops[0].getAttribute("stop-opacity")).toBe("1");

    expect(stops[1].getAttribute("offset")).toBe("100%");
    expect(stops[1].getAttribute("stop-color")).toBe("#7C3AED");
    expect(stops[1].getAttribute("stop-opacity")).toBe("1");
  });

  it("defaults to the indigo tone when no tone prop is passed", () => {
    const { container: defaulted } = render(
      <svg>
        <BarGradient id="a" />
      </svg>,
    );
    const { container: explicit } = render(
      <svg>
        <BarGradient id="b" tone="indigo" />
      </svg>,
    );

    const defaultStops = Array.from(
      defaulted.querySelectorAll("#a stop"),
    ).map((s) => [s.getAttribute("stop-color"), s.getAttribute("stop-opacity")]);
    const explicitStops = Array.from(
      explicit.querySelectorAll("#b stop"),
    ).map((s) => [s.getAttribute("stop-color"), s.getAttribute("stop-opacity")]);

    expect(defaultStops).toEqual(explicitStops);
  });

  it("also emits an -active gradient with the same purple hex range", () => {
    const { container } = render(
      <svg>
        <BarGradient id="g" />
      </svg>,
    );
    const active = container.querySelector("#g-active");
    expect(active).not.toBeNull();
    const stops = active!.querySelectorAll("stop");
    expect(stops[0].getAttribute("stop-color")).toBe("#C084FC");
    expect(stops[1].getAttribute("stop-color")).toBe("#7C3AED");
  });

  it("barVisualProps references the gradient id for fill and active fill", () => {
    const props = barVisualProps("xyz");
    expect(props.fill).toBe("url(#xyz)");
    expect(props.activeBar.fill).toBe("url(#xyz-active)");
  });

  it("teal tone emits #5EEAD4 → #0D9488 for resting and -active gradients", () => {
    const { container } = render(
      <svg>
        <BarGradient id="t" tone="teal" />
      </svg>,
    );
    const resting = container.querySelectorAll("#t stop");
    expect(resting[0].getAttribute("stop-color")).toBe("#5EEAD4");
    expect(resting[1].getAttribute("stop-color")).toBe("#0D9488");
    const active = container.querySelectorAll("#t-active stop");
    expect(active[0].getAttribute("stop-color")).toBe("#5EEAD4");
    expect(active[1].getAttribute("stop-color")).toBe("#0D9488");
  });
});
