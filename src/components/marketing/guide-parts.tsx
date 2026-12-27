import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, ArrowUpRight, Check, Minus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MiniVisual, type MiniId } from "@/components/landing/mini-visuals";
import type { GuideSlug } from "@/content/guides/meta";
import { TOOLS, type ToolId } from "@/content/tools";

/** Building blocks for guide articles. */

/** Link to another guide. */
export function G({ to, children }: { to: GuideSlug; children: ReactNode }) {
  return (
    <Link to="/guides/$slug" params={{ slug: to }}>
      {children}
    </Link>
  );
}

/** Link to a section of the home page. */
export function Home({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link to="/" hash={to}>
      {children}
    </Link>
  );
}

/** Link to a source outside this site. */
export function Src({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  );
}

/** The answer first: what a reader, or a search assistant, came for. */
export function ShortAnswer({ children }: { children: ReactNode }) {
  return (
    <section
      aria-labelledby="short-answer"
      className="premium-card rounded-2xl p-6 leading-relaxed sm:p-8 [&>*+*]:mt-4 [&_li+li]:mt-2 [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:marker:text-primary"
    >
      <h2 id="short-answer" className="text-xl font-semibold tracking-tight">
        The short answer
      </h2>
      {children}
    </section>
  );
}

export function PlainTable({
  caption,
  head,
  rows,
}: {
  caption: string;
  head: string[];
  rows: Array<Array<ReactNode>>;
}) {
  return (
    <div
      role="region"
      aria-label={caption}
      tabIndex={0}
      className="premium-card overflow-x-auto rounded-2xl"
    >
      <table
        className="w-full border-collapse text-left text-[15px] leading-snug"
        style={{ minWidth: head.length * 125 }}
      >
        <caption className="border-b border-border px-5 py-4 text-left font-medium">
          {caption}
        </caption>
        <thead>
          <tr className="border-b border-border">
            {head.map((h) => (
              <th
                key={h}
                scope="col"
                className="px-5 py-3 text-sm font-medium text-muted-foreground"
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i} className="border-b border-border last:border-0">
              {row.map((cell, j) =>
                j === 0 ? (
                  <th key={j} scope="row" className="px-5 py-3.5 font-medium">
                    {cell}
                  </th>
                ) : (
                  <td key={j} className="px-5 py-3.5 text-muted-foreground">
                    {cell}
                  </td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** One ranked tool: facts card first, then the writer's own words. */
export function ToolReview({
  id,
  rank,
  visual,
  good,
  bad,
  children,
}: {
  id: ToolId;
  rank: number;
  visual?: MiniId;
  good: string[];
  bad: string[];
  children: ReactNode;
}) {
  const tool = TOOLS[id];
  const mine = id === "lcinoly";
  return (
    <section id={id} className="scroll-mt-24 border-t border-border pt-10">
      <h3 className="text-2xl font-semibold tracking-[-0.025em] sm:text-[1.75rem]">
        {rank}. {tool.name}
      </h3>
      <p className="mt-2 text-muted-foreground">Best for: {lowerFirst(tool.bestFor)}</p>

      <div className="premium-card group mt-6 overflow-hidden rounded-2xl">
        {visual && (
          <MiniVisual id={visual} play className="h-48 rounded-none [&_.motion-stage]:scale-110" />
        )}
        <dl className="grid gap-px bg-border sm:grid-cols-2 [&>div]:bg-card [&>div]:px-5 [&>div]:py-4">
          <div>
            <dt className="text-sm text-muted-foreground">Free plan</dt>
            <dd className="mt-1 text-[15px] leading-snug">{tool.freePlan}</dd>
          </div>
          <div>
            <dt className="text-sm text-muted-foreground">Paid plans from</dt>
            <dd className="mt-1 text-[15px] leading-snug">{tool.paidFrom}</dd>
          </div>
        </dl>
      </div>

      <div className="mt-6 [&>p+p]:mt-5">{children}</div>

      <div className="mt-6 grid gap-6 text-[15px] leading-snug sm:grid-cols-2">
        <div>
          <p className="font-medium">What is good</p>
          <ul className="mt-3 space-y-2.5">
            {good.map((g) => (
              <li key={g} className="flex gap-2.5">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-chart-2" /> {g}
              </li>
            ))}
          </ul>
        </div>
        <div>
          <p className="font-medium">What to know first</p>
          <ul className="mt-3 space-y-2.5">
            {bad.map((b) => (
              <li key={b} className="flex gap-2.5">
                <Minus className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" /> {b}
              </li>
            ))}
          </ul>
        </div>
      </div>

      <p className="mt-7">
        {mine ? (
          <Button asChild>
            <Link to="/signup" className="!text-primary-foreground !no-underline">
              Try Lcinoly free <ArrowRight />
            </Link>
          </Button>
        ) : (
          <a href={tool.url} target="_blank" rel="noopener noreferrer nofollow">
            Visit {tool.name} <ArrowUpRight className="inline h-4 w-4" />
          </a>
        )}
      </p>
    </section>
  );
}

const lowerFirst = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

/** A captioned motion drawing between paragraphs. */
export function Figure({ visual, caption }: { visual: MiniId; caption: string }) {
  return (
    <figure className="!my-9">
      <div className="premium-card overflow-hidden rounded-2xl">
        <MiniVisual id={visual} play className="h-56 rounded-none [&_.motion-stage]:scale-125" />
      </div>
      <figcaption className="mt-3 text-sm text-muted-foreground">{caption}</figcaption>
    </figure>
  );
}
