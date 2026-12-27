import { render } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { BarGradient, barVisualProps } from "../chart-bar";

describe("chart-bar resting gradient (coral tone)", () => {
  it("renders the resting linearGradient with the coral chart token", () => {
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
    expect(stops[0].getAttribute("stop-color")).toBe("var(--color-chart-1)");
    expect(stops[0].getAttribute("stop-opacity")).toBe("1");

    expect(stops[1].getAttribute("offset")).toBe("100%");
    expect(stops[1].getAttribute("stop-color")).toBe("var(--color-chart-1)");
    expect(stops[1].getAttribute("stop-opacity")).toBe("0.78");
  });

  it("defaults to the coral tone when no tone prop is passed", () => {
    const { container: defaulted } = render(
      <svg>
        <BarGradient id="a" />
      </svg>,
    );
    const { container: explicit } = render(
      <svg>
        <BarGradient id="b" tone="coral" />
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

  it("also emits an -active gradient with the same token", () => {
    const { container } = render(
      <svg>
        <BarGradient id="g" />
      </svg>,
    );
    const active = container.querySelector("#g-active");
    expect(active).not.toBeNull();
    const stops = active!.querySelectorAll("stop");
    expect(stops[0].getAttribute("stop-color")).toBe("var(--color-chart-1)");
    expect(stops[1].getAttribute("stop-color")).toBe("var(--color-chart-1)");
  });

  it("barVisualProps references the gradient id for fill and active fill", () => {
    const props = barVisualProps("xyz");
    expect(props.fill).toBe("url(#xyz)");
    expect(props.activeBar.fill).toBe("url(#xyz-active)");
  });

  it("pine tone emits the chart-2 token for resting and -active gradients", () => {
    const { container } = render(
      <svg>
        <BarGradient id="t" tone="pine" />
      </svg>,
    );
    const resting = container.querySelectorAll("#t stop");
    expect(resting[0].getAttribute("stop-color")).toBe("var(--color-chart-2)");
    expect(resting[1].getAttribute("stop-color")).toBe("var(--color-chart-2)");
    const active = container.querySelectorAll("#t-active stop");
    expect(active[0].getAttribute("stop-color")).toBe("var(--color-chart-2)");
    expect(active[1].getAttribute("stop-color")).toBe("var(--color-chart-2)");
  });
});
