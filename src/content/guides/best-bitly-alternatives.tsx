import {
  Figure,
  G,
  Home,
  PlainTable,
  ShortAnswer,
  Src,
  ToolReview,
} from "@/components/marketing/guide-parts";
import type { ToolId } from "@/content/tools";
import type { Faq } from "@/lib/seo";

export const tableTools: ToolId[] = ["lcinoly", "bitly", "shortio", "dub", "rebrandly", "tinyurl"];

export function intro() {
  return (
    <>
      <ShortAnswer>
        <p>
          <strong>
            Lcinoly is the best Bitly alternative if you want to stop paying for limits.
          </strong>{" "}
          It is free with no monthly link cap, shows no ads before your page, keeps a year of click
          history and works on your own domain.
        </p>
        <ul>
          <li>
            Choose <strong>Short.io</strong> for 1,000 free links on a separate short domain.
          </li>
          <li>
            Choose <strong>Dub</strong> if you sell software and want to track revenue.
          </li>
          <li>
            Choose <strong>Rebrandly</strong> for many brands and domains in one team.
          </li>
          <li>
            Choose <strong>TinyURL</strong> for a single link with no account.
          </li>
          <li>
            Stay with <strong>Bitly</strong> if your company needs a long-established vendor.
          </li>
        </ul>
      </ShortAnswer>
      <p>
        People rarely leave Bitly because it stopped working. They leave because the free plan
        shrank around them. It now allows five links and two QR codes a month, and{" "}
        <Src href="https://support.bitly.com/hc/en-us/articles/32874287800333-Why-are-there-ads-on-my-links">
          free links open a preview page with an ad
        </Src>{" "}
        before visitors reach yours.
      </p>
    </>
  );
}

export function body() {
  return (
    <>
      <h2 id="bitly-cost">What Bitly costs now</h2>
      <p>
        The number to look at is not the price but how many links, edits and days of data come with
        it. These are Bitly's own figures.
      </p>
      <PlainTable
        caption="Bitly plans, billed yearly"
        head={["Plan", "Price a month", "New links", "Destination changes", "Click history"]}
        rows={[
          ["Free", "$0, with ads", "5", "None", "None"],
          ["Core", "$10", "100", "5", "30 days"],
          ["Growth", "$29", "500", "20", "120 days"],
          ["Premium", "$199", "3,000", "110", "1 year"],
        ]}
      />
      <p>
        Destination changes are the limit people miss. If you swap an affiliate offer in 30 old
        links, that is six months of changes on Core. Source:{" "}
        <Src href="https://bitly.com/pages/pricing">Bitly pricing</Src>.
      </p>

      <h2 id="reasons">Four good reasons to switch, and two to stay</h2>
      <ul>
        <li>
          <strong>You post more than once a week.</strong> Five links a month will not cover it.
        </li>
        <li>
          <strong>You do not want an ad in front of your page.</strong> That page is the first thing
          a visitor sees.
        </li>
        <li>
          <strong>You change links after sharing them.</strong> Lcinoly does not meter this.
        </li>
        <li>
          <strong>You compare months or seasons.</strong> 30 days of data cannot do that.
        </li>
      </ul>
      <p>
        Stay if your company has already approved Bitly and connected it to other systems, or if you
        need a contract and support team behind the tool. Moving has a cost too.
      </p>

      <h2 id="the-list">The five alternatives</h2>
      <ToolReview
        id="lcinoly"
        rank={1}
        visual="chart"
        good={[
          "No ad or preview page on free links",
          "Change a destination as often as you like",
          "A year of click history without paying",
          "Bio pages, which Bitly limits to two on Free",
        ]}
        bad={[
          "Far younger than Bitly",
          "No team seats or uptime contract yet",
          "Links with rules, passwords or pixels pass through a brief Lcinoly page",
        ]}
      >
        <p>
          The simplest way to describe the difference: on Bitly you plan around the allowance, and
          on Lcinoly you make the link. There is an hourly limit to stop abuse, but no monthly
          count, and editing an old link costs nothing.
        </p>
        <p>
          Bitly says your short domain{" "}
          <Src href="https://support.bitly.com/hc/en-us/articles/4405629202189">
            must be different from your website's domain
          </Src>
          . Lcinoly can use the same one. If your shop is at yourname.com, yourname.com/sale can be
          a short link while every page of the shop <Home to="domains">stays as it is</Home>.
        </p>
      </ToolReview>

      <ToolReview
        id="shortio"
        rank={2}
        visual="domains"
        good={[
          "1,000 free links in total, against five a month",
          "Five own domains on Free",
          "Hobby costs half as much as Bitly Core",
        ]}
        bad={[
          "Built with developers in mind",
          "Bio pages are basic",
          "Passwords and expiry need the $18 plan",
        ]}
      >
        <p>
          If you liked Bitly for plain links and reports and have a short domain, Short.io is the
          closest swap. The free plan covers a small business for a long time, and Hobby at $5 a
          month adds country rules.
        </p>
        <p>
          It keeps to links. For the case against it, read{" "}
          <G to="best-short-io-alternatives">best Short.io alternatives</G>.
        </p>
      </ToolReview>

      <ToolReview
        id="dub"
        rank={3}
        visual="conversions"
        good={[
          "Clear, modern analytics",
          "Three own domains on Free, where Bitly has none",
          "Passwords, expiry and routing on Pro",
        ]}
        bad={[
          "Free plan stops at 25 links a month",
          "Pro costs three times Bitly Core",
          "Sales tracking needs Business, at $90 a month",
        ]}
      >
        <p>
          Dub is an upgrade from Bitly rather than a saving. Pro is $30 a month for 1,000 links and
          a year of data, which on Bitly sits between Growth and Premium. For that kind of volume,
          Dub is the better deal.
        </p>
        <p>
          Below it, you pay for more than you use. See{" "}
          <G to="best-dub-alternatives">Dub alternatives</G> for smaller budgets.
        </p>
      </ToolReview>

      <ToolReview
        id="rebrandly"
        rank={4}
        visual="folders"
        good={[
          "250 links for less than Bitly charges for 100",
          "Routing, passwords and expiry on Professional",
          "Made for teams with several brands",
        ]}
        bad={[
          "Free plan is as tight as Bitly's: 10 links a month",
          "Data limits by number of clicks as well as by days",
        ]}
      >
        <p>
          Rebrandly gives you more for the same money at every step. Essentials is $8 a month billed
          yearly with 250 links and three months of data, against 100 links and 30 days on Bitly
          Core.
        </p>
        <p>
          The free plan is no escape from Bitly's, though. If you need to stay free, compare the{" "}
          <G to="best-rebrandly-alternatives">Rebrandly alternatives</G> first.
        </p>
      </ToolReview>

      <ToolReview
        id="tinyurl"
        rank={5}
        visual="alias"
        good={["30 links a month on Free", "Works without an account"]}
        bad={["No statistics on Free", "Free links cannot be edited"]}
      >
        <p>
          TinyURL answers a smaller question: you want this one address shorter, now. You give up
          measuring and editing, so it does not replace Bitly for a business.
        </p>
      </ToolReview>

      <h2 id="how-to-switch">How to move from Bitly without breaking links</h2>
      <ol>
        <li>
          <strong>Check which links you own.</strong> Links on your own domain can move with it.
          Links that start with bit.ly belong to Bitly and stay there.
        </li>
        <li>
          <strong>Export your links.</strong> Save the short name and the destination of each one to
          a CSV file.
        </li>
        <li>
          <strong>Import them into the new tool with the same names.</strong> In Lcinoly, that is
          Links, then Import CSV.
        </li>
        <li>
          <strong>Point your domain at the new tool last.</strong> Do it once the links are in
          place, so nobody lands on an error.
        </li>
        <li>
          <strong>Keep the Bitly account.</strong> Replace old bit.ly links where you can, starting
          with your profile, pinned posts and best videos.
        </li>
      </ol>
      <Figure
        visual="csv"
        caption="Same names, new home: importing links with their original aliases keeps every printed and posted address working."
      />
      <p>
        Not sure Bitly is even the right starting point? The{" "}
        <G to="best-url-shorteners">full list of URL shorteners</G> compares all seven main tools.
      </p>
    </>
  );
}

export const faqs: Faq[] = [
  {
    question: "What is the best free alternative to Bitly?",
    answer:
      "Lcinoly, if you want no monthly link cap, your own domain and a year of click history for free. Short.io is a strong second, with 1,000 free links and five domains.",
  },
  {
    question: "How many links can I make on Bitly for free?",
    answer:
      "Five links, two QR codes and two landing pages a month, according to Bitly's pricing page in December 2026. The free plan includes ads.",
  },
  {
    question: "Why do my Bitly links show an ad?",
    answer:
      "Bitly shows a preview page with an ad on links made with a free account. Bitly says that upgrading to a paid plan removes it.",
  },
  {
    question: "Can I move my bit.ly links to another service?",
    answer:
      "You can copy the destinations, but the bit.ly address itself stays with Bitly. Only links on a domain you own can move with you and keep working.",
  },
  {
    question: "Is there a Bitly alternative that works with Claude or ChatGPT?",
    answer:
      "Yes. Lcinoly, Short.io, Dub and Rebrandly all offer an MCP server, and so does Bitly. In Lcinoly it is included in the free account.",
  },
];
