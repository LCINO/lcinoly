import { createFileRoute } from "@tanstack/react-router";
import { ClicksOverTimeCard } from "@/components/ClicksOverTimeCard";

export const Route = createFileRoute("/_debug-chart")({
  component: DebugChart,
});

function DebugChart() {
  const data = Array.from({ length: 7 }).map((_, i) => ({
    date: `${9 + i} Jul`,
    fullDate: `2026-07-${String(9 + i).padStart(2, "0")}`,
    clicks: i === 3 ? 12 : i === 5 ? 4 : i === 6 ? 6 : 0,
    uniqueClicks: i === 3 ? 8 : i === 5 ? 3 : i === 6 ? 4 : 0,
  }));
  return (
    <div className="p-8 bg-background min-h-screen">
      <ClicksOverTimeCard
        variant="bar"
        title="Clicks over time"
        description="debug"
        barKey="clicks"
        data={data}
      />
    </div>
  );
}
