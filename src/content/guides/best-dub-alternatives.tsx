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

export const tableTools: ToolId[] = ["lcinoly", "dub", "shortio", "rebrandly", "bitly", "tinyurl"];

export function intro() {
  return (
    <>
      <ShortAnswer>
        <p>
          <strong>
            Lcinoly is the best Dub alternative for creators, affiliates and small businesses.
          </strong>{" "}
          It has routing, passwords, conversion tracking and bio pages in a free account, where Dub
          moves to $30 a month after 25 links.
        </p>
        <ul>
          <li>
            Choose <strong>Short.io</strong> if you mainly want an API and a short domain.
          </li>
          <li>
            Choose <strong>Rebrandly</strong> for brand teams, or <strong>Bitly</strong> for a
            familiar name.
          </li>
          <li>
            Stay with <strong>Dub</strong> if you pay partners a commission or report on customer
            lifetime value.
          </li>
        </ul>
      </ShortAnswer>
      <p>
        Dub began as a link shortener and has become a revenue tool. Its pages now talk about
        partners, payouts and conversions more than links. For a software company, that is the
        attraction. For someone who shares a dozen links a week, it can feel like renting an office
        to post a letter.
      </p>
    </>
  );
}

export function body() {
  return (
    <>
      <h2 id="dub-cost">What Dub costs as you grow</h2>
      <PlainTable
        caption="Dub plans, paid monthly"
        head={["Plan", "Price", "New links a month", "Tracked events", "History"]}
        rows={[
          ["Free", "$0", "25", "1,000", "30 days"],
          ["Pro", "$30", "1,000", "50,000", "1 year"],
          ["Business", "$90", "10,000", "250,000", "3 years"],
          ["Advanced", "$300", "50,000", "1 million", "5 years"],
        ]}
      />
      <p>
        Paying yearly saves 10%. Passwords, end dates, cloaking and rules by place or device begin
        on Pro, and conversion tracking on Business. Source:{" "}
        <Src href="https://dub.co/pricing/links">Dub pricing</Src>. You may see $25 and $75 in older
        reviews; the prices on Dub's page were $30 and $90 when we checked.
      </p>

      <h2 id="do-you-need-it">Do you need revenue tracking, or conversions?</h2>
      <p>These sound alike and cost very different amounts, so it is worth being exact.</p>
      <p>
        <strong>Conversion tracking</strong> tells you that 14 people who clicked the link in your
        newsletter then signed up. You add a small snippet to your thank-you page. This is enough to
        decide which channel deserves your time.
      </p>
      <p>
        <strong>Revenue attribution</strong> follows the customer for months, adds up what they
        spent, and works out a partner's share. You connect your billing system, and someone looks
        after it.
      </p>
      <Figure
        visual="conversions"
        caption="For most small teams the useful question is simple: of the people who clicked, how many did the thing you hoped for?"
      />
      <p>
        If you read the second description and thought of a real report you owe someone, stay with
        Dub. If the first one was enough, you can pay much less, or nothing.
      </p>

      <h2 id="the-list">The five alternatives</h2>
      <ToolReview
        id="lcinoly"
        rank={1}
        visual="mcp"
        good={[
          "Conversion tracking is free, where Dub starts it at $90 a month",
          "Bio pages, which Dub does not list",
          "MCP server, command line tool and API included",
          "No monthly link cap",
        ]}
        bad={[
          "No partner payouts or lifetime value reports",
          "No team seats or A/B tests",
          "One year of history, where Dub Business keeps three",
        ]}
      >
        <p>
          Lcinoly covers the part of Dub that a small business uses each week: a link on your own
          domain, sent to the right page, with a clear view of who clicked and whether they signed
          up. Then it adds a <Home to="features">bio page</Home> for the profiles where you are
          allowed only one link.
        </p>
        <p>
          People who like Dub for its modern feel will miss less than they expect. You can search
          everything from the keyboard, arrange your own dashboard, or connect Claude or ChatGPT and
          ask how a link did this week.
        </p>
      </ToolReview>

      <ToolReview
        id="shortio"
        rank={2}
        visual="cli"
        good={[
          "1,000 free links against Dub's 25 a month",
          "Unlimited links and clicks for $18 a month",
          "API on every plan",
        ]}
        bad={["No partner tools", "Looks plainer than Dub", "Domain must be used only for links"]}
      >
        <p>
          Developers who chose Dub for its API should try Short.io first. For $18 a month there is
          no cap on links or tracked clicks, and the API allows 50 requests a second even on the
          free plan. Dub's own code is open source, so running it yourself is another route if you
          have the time.
        </p>
        <p>
          If a shared website domain or a bio page is what you need, compare the{" "}
          <G to="best-short-io-alternatives">Short.io alternatives</G> instead.
        </p>
      </ToolReview>

      <ToolReview
        id="rebrandly"
        rank={3}
        visual="domains"
        good={[
          "1,500 links a month on Professional, against 1,000 on Dub Pro",
          "Lower price than Dub Pro when billed yearly",
          "Mature brand and team controls",
        ]}
        bad={["Six months of data, where Dub Pro keeps a year", "10 free links a month"]}
      >
        <p>
          Rebrandly is Dub's closest match in price, but points the other way: towards brand
          managers rather than growth teams. Choose it when consistent branded links across markets
          matter more than what happened after the click. Our{" "}
          <G to="best-rebrandly-alternatives">Rebrandly comparison</G> has the detail.
        </p>
      </ToolReview>

      <ToolReview
        id="bitly"
        rank={4}
        visual="qr"
        good={["Cheaper first step than Dub, at $10 a month", "QR codes and landing pages"]}
        bad={[
          "100 links and 30 days of data at that price",
          "Destination changes are counted",
          "Ads on free links",
        ]}
      >
        <p>
          Bitly Core costs a third of Dub Pro and gives a tenth of the links. It suits a business
          that makes a few important links, often on printed material, and wants a name its
          customers have seen before. <G to="best-bitly-alternatives">Compare it with others</G>{" "}
          before paying for a year.
        </p>
      </ToolReview>

      <ToolReview
        id="tinyurl"
        rank={5}
        visual="alias"
        good={["Pro costs less than a third of Dub Pro", "Two years of history on Pro"]}
        bad={["125 links a month on the entry plan", "No statistics on Free"]}
      >
        <p>
          If Dub is far more than you need, TinyURL is about as far the other way as you can go. It
          is a plain shortener with branded domains on paid plans, and long history for the price.
        </p>
      </ToolReview>

      <h2 id="before-you-switch">Before you leave Dub</h2>
      <ul>
        <li>
          <strong>Save your reports.</strong> Export the click and sales data you want to keep. No
          tool can import another tool's history.
        </li>
        <li>
          <strong>List your webhooks and API calls.</strong> Anything that creates links by itself
          has to be pointed at the new tool.
        </li>
        <li>
          <strong>Move the domain last.</strong> Import links with the same names first, then change
          the DNS.
        </li>
        <li>
          <strong>Mind the free .link domain.</strong> If yours came with a Dub plan, check what
          happens to it when you cancel.
        </li>
      </ul>
      <p>
        Want to see all the main tools in one table? Read the{" "}
        <G to="best-url-shorteners">7 best URL shorteners</G>.
      </p>
    </>
  );
}

export const faqs: Faq[] = [
  {
    question: "Is Dub.co free?",
    answer:
      "It has a free plan with 25 new links a month, 1,000 tracked events, three domains and 30 days of history. The first paid plan, Pro, is $30 a month.",
  },
  {
    question: "What is the best free Dub alternative?",
    answer:
      "Lcinoly, for most people. It has no monthly link cap and includes conversion tracking, routing and bio pages. Short.io is the better choice if you want an API for a dedicated short domain.",
  },
  {
    question: "Can I use Dub on my main website domain?",
    answer:
      "Partly. Dub explains how to run it in a subfolder, such as yourname.com/go/, by adding a rewrite to your website. Lcinoly can place links directly after the domain, such as yourname.com/sale.",
  },
  {
    question: "Does Dub have a link in bio page?",
    answer:
      "We found no bio page builder on its pricing page in December 2026. Lcinoly, Linktree and Beacons do have one.",
  },
];
