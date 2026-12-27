import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Check, Minus } from "lucide-react";
import { MiniVisual } from "@/components/landing/mini-visuals";
import { GUIDES, guideAbout, type GuideMeta } from "@/content/guides/meta";
import { CHECKED, COMPARE_ROWS, TOOLS, type Cell, type ToolId } from "@/content/tools";
import { cn } from "@/lib/utils";

/** Serif italic coral words, the Lcino signature. */
export function Accent({ children }: { children: ReactNode }) {
  return (
    <em className="gradient-text -mr-[0.06em] pr-[0.06em] font-serif text-[1.08em] font-normal italic tracking-[-0.02em]">
      {children}
    </em>
  );
}

export function SectionHeading({
  title,
  children,
  className,
}: {
  title: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("max-w-2xl", className)}>
      <h2 className="text-balance text-3xl font-semibold leading-tight tracking-[-0.035em] sm:text-5xl">
        {title}
      </h2>
      {children && <p className="mt-4 text-lg leading-relaxed text-muted-foreground">{children}</p>}
    </div>
  );
}

export function CheckList({ items, className }: { items: string[]; className?: string }) {
  return (
    <ul className={cn("grid gap-x-6 gap-y-3 text-sm", className)}>
      {items.map((item) => (
        <li key={item} className="flex items-start gap-2.5">
          <Check className="mt-0.5 h-4 w-4 shrink-0 text-chart-2" />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

function CellValue({ value }: { value: Cell | undefined }) {
  if (value === true)
    return (
      <>
        <Check aria-hidden className="h-4 w-4 text-chart-2" />
        <span className="sr-only">Yes</span>
      </>
    );
  if (value === false || value === undefined)
    return (
      <>
        <Minus aria-hidden className="h-4 w-4 text-muted-foreground/60" />
        <span className="sr-only">No</span>
      </>
    );
  return <>{value}</>;
}

/** Feature table for any set of tools. Scrolls sideways on small screens. */
export function CompareTable({ tools, caption }: { tools: ToolId[]; caption: string }) {
  return (
    <figure>
      <div
        role="region"
        aria-label={caption}
        tabIndex={0}
        className="premium-card overflow-x-auto rounded-2xl"
      >
        <table
          className="w-full border-collapse text-left text-sm"
          style={{ minWidth: 170 + tools.length * 108 }}
        >
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr className="border-b border-border">
              <th
                scope="col"
                className="sticky left-0 z-10 w-44 bg-card px-4 py-4 font-medium sm:px-5"
              >
                <span className="sr-only">Feature</span>
              </th>
              {tools.map((id) => {
                const guide = guideAbout(id);
                return (
                  <th
                    key={id}
                    scope="col"
                    className={cn("px-4 py-4 font-semibold", id === "lcinoly" && "bg-primary/10")}
                  >
                    {guide ? (
                      <Link
                        to="/guides/$slug"
                        params={{ slug: guide.slug }}
                        className="underline decoration-border underline-offset-4 hover:decoration-current"
                      >
                        {TOOLS[id].name}
                      </Link>
                    ) : (
                      TOOLS[id].name
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {COMPARE_ROWS.map((row) => (
              <tr key={row.label} className="border-b border-border last:border-0">
                <th
                  scope="row"
                  className="sticky left-0 z-10 bg-card px-4 py-3.5 font-medium leading-snug sm:px-5"
                >
                  {row.label}
                </th>
                {tools.map((id) => (
                  <td
                    key={id}
                    className={cn(
                      "px-4 py-3.5 leading-snug",
                      id === "lcinoly" ? "bg-primary/10 font-medium" : "text-muted-foreground",
                    )}
                  >
                    <CellValue value={row.cells[id]} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <figcaption className="mt-4 text-sm leading-relaxed text-muted-foreground">
        US dollars a month, read on {CHECKED.label} from{" "}
        {tools
          .filter((id) => id !== "lcinoly")
          .map((id, i, all) => (
            <span key={id}>
              {i > 0 && (i === all.length - 1 ? " and " : ", ")}
              <a
                href={TOOLS[id].source}
                target="_blank"
                rel="noopener noreferrer"
                className="underline underline-offset-4 hover:text-foreground"
              >
                {id === "tinyurl"
                  ? "a review of TinyURL's plans"
                  : `${TOOLS[id].name}'s pricing page`}
              </a>
            </span>
          ))}
        , with details from their help pages. Plans change, so check before you buy.
      </figcaption>
    </figure>
  );
}

export function GuideCard({ guide, className }: { guide: GuideMeta; className?: string }) {
  return (
    <Link
      to="/guides/$slug"
      params={{ slug: guide.slug }}
      className={cn(
        "premium-card tilt-card group flex flex-col overflow-hidden rounded-2xl",
        className,
      )}
    >
      <MiniVisual id={guide.visual} className="h-40 rounded-none" />
      <span className="flex flex-1 flex-col p-5 sm:p-6">
        <span className="text-lg font-semibold leading-snug tracking-[-0.015em]">
          {guide.heading}
        </span>
        <span className="mt-2.5 text-sm leading-relaxed text-muted-foreground">
          {guide.description}
        </span>
      </span>
    </Link>
  );
}

export function GuideGrid({ except, className }: { except?: string; className?: string }) {
  return (
    <div className={cn("grid gap-5 sm:grid-cols-2 lg:grid-cols-3", className)}>
      {GUIDES.filter((g) => g.slug !== except).map((g) => (
        <GuideCard key={g.slug} guide={g} />
      ))}
    </div>
  );
}
