import {
  Figure,
  G,
  Home,
  PlainTable,
  ShortAnswer,
  Src,
  ToolReview,
} from "@/components/marketing/guide-parts";
import { FEATURE_COUNT } from "@/components/landing/features";
import type { ToolId } from "@/content/tools";
import type { Faq } from "@/lib/seo";

export const tableTools: ToolId[] = [
  "lcinoly",
  "shortio",
  "bitly",
  "dub",
  "rebrandly",
  "linktree",
  "tinyurl",
];

export function intro() {
  return (
    <>
      <ShortAnswer>
        <p>
          The best URL shortener for most creators and small businesses is one that is free at your
          volume, runs on your own domain and lets you change a link later. On those three points:
        </p>
        <ul>
          <li>
            <strong>Lcinoly</strong> is our pick if you want links, a bio page and analytics in one
            free account, or want links on the domain your website already uses.
          </li>
          <li>
            <strong>Short.io</strong> is the strongest free plan for a separate short domain.
          </li>
          <li>
            <strong>Dub</strong> suits software companies that track sign-ups and sales.
          </li>
          <li>
            <strong>Bitly</strong> and <strong>Rebrandly</strong> suit larger teams with a budget.
          </li>
          <li>
            <strong>Linktree</strong> is for a bio page only, and <strong>TinyURL</strong> for a
            quick link you will never measure.
          </li>
        </ul>
      </ShortAnswer>
      <p>
        A URL shortener turns a long web address into a short one and forwards anyone who opens it.
        That part has been free and easy for twenty years. What separates the tools today is
        everything around it: whose name is on the link, what happens when the destination changes,
        and how much you learn about the people who click.
      </p>
      <p>
        It is also where the costs hide. Several well-known tools have cut their free plans to a
        handful of links a month, so the right choice depends less on features and more on which
        limit you will hit first.
      </p>
    </>
  );
}

export function body() {
  return (
    <>
      <h2 id="how-we-chose">How we compared them</h2>
      <p>
        We read each company's pricing and help pages in December 2026 and compared seven things a
        small team runs into in its first year: free links, the first paid price, how long click
        data is kept, own domains, routing, passwords and bio pages. We did not time redirects or
        test uptime, so this guide makes no claims about speed.
      </p>
      <p>
        We make Lcinoly and put it first. To keep that honest, every tool below has a list of things
        to know before you choose it, ours included.
      </p>

      <h2 id="the-list">The seven tools</h2>
      <ToolReview
        id="lcinoly"
        rank={1}
        visual="rules"
        good={[
          "Routing, passwords, pixels and conversions are all free",
          "Works on a domain that already has a website",
          "Bio pages with 12 layouts in the same account",
          "One year of click history",
        ]}
        bad={[
          "New product, without a long track record",
          "No team seats, single sign-on or uptime contract",
          "An hourly limit on new links",
        ]}
      >
        <p>
          Most tools ask you to buy or set aside a second domain for short links. Lcinoly can sit
          beside your existing site instead. Your pages stay where they are, and
          yourname.com/podcast becomes a short link. WordPress sites use a plugin, and other sites
          can use a small <Home to="domains">Cloudflare route</Home>.
        </p>
        <p>
          The other reason to pick it is that nothing is held back for a paid plan. You can send
          iPhone users to one page and visitors from Germany to another, add a password, or connect
          the account to Claude or ChatGPT and ask for a link in plain words. There are{" "}
          <Home to="features">{FEATURE_COUNT} features on the home page</Home>, and all of them are
          in the free account.
        </p>
      </ToolReview>

      <ToolReview
        id="shortio"
        rank={2}
        visual="domains"
        good={[
          "1,000 links and five domains without paying",
          "API, QR codes and UTM builder on every plan",
          "The cheapest first upgrade here, at $5 a month",
        ]}
        bad={[
          "Needs a domain or subdomain used only for links",
          "Passwords and expiry start on Pro, at $18 a month",
          "One user until the Team plan, at $48 a month",
        ]}
      >
        <p>
          Short.io is the one to beat on free limits. It gives you 1,000 links and shows detailed
          statistics for your first 50,000 clicks. Developers like it because the API is open on
          every plan.
        </p>
        <p>
          It is a link tool first. There are simple posts you can use as a bio page, but not a page
          builder. If you like it and have outgrown one part of it, our list of{" "}
          <G to="best-short-io-alternatives">Short.io alternatives</G> covers where to go next.
        </p>
      </ToolReview>

      <ToolReview
        id="bitly"
        rank={3}
        visual="chart"
        good={[
          "The best-known name, with a large set of integrations",
          "QR codes and landing pages are part of the product",
          "Dynamic routing by country, region, device and platform on some paid plans",
        ]}
        bad={[
          "Five links a month on Free",
          "Free links show a preview page with an ad first",
          "Changing a destination is metered, even on paid plans",
        ]}
      >
        <p>
          Bitly is what many people mean when they say short link. For a company that wants an
          established vendor, it is an easy choice to defend. The free plan is now a trial in all
          but name: five links, two QR codes and no click history, and free links open{" "}
          <Src href="https://support.bitly.com/hc/en-us/articles/32874287800333-Why-are-there-ads-on-my-links">
            a preview page with an ad
          </Src>{" "}
          before your page.
        </p>
        <p>
          Core costs $10 a month when you pay for a year and raises that to 100 links with 30 days
          of data. If those numbers are why you are here, see the{" "}
          <G to="best-bitly-alternatives">best Bitly alternatives</G>.
        </p>
      </ToolReview>

      <ToolReview
        id="dub"
        rank={4}
        visual="conversions"
        good={[
          "Follows a click through to a sign-up and a sale",
          "Three domains and API access on Free",
          "A partner programme in the same product",
        ]}
        bad={[
          "25 links a month on Free, then $30 a month",
          "Conversion tracking starts on Business, at $90 a month",
          "No bio page builder listed",
        ]}
      >
        <p>
          Dub has a clean, modern interface and is aimed at software companies. If you want to know
          which link brought in revenue and pay a partner for it, few others do both.
        </p>
        <p>
          For someone sharing affiliate links or running a shop, much of that goes unused, and the
          step from free to $30 is steep. We compare gentler options in{" "}
          <G to="best-dub-alternatives">best Dub alternatives</G>.
        </p>
      </ToolReview>

      <ToolReview
        id="rebrandly"
        rank={5}
        visual="folders"
        good={[
          "Built around branded domains from the start",
          "Link galleries that work as simple bio pages",
          "Workspaces and roles for bigger teams",
        ]}
        bad={[
          "10 links a month and 100 clicks of data on Free",
          "Routing, passwords and expiry start on Professional",
          "Your website's own domain cannot be used",
        ]}
      >
        <p>
          Rebrandly's strength is running many domains for many brands. Essentials is $8 a month
          billed yearly for 250 links, and Professional is $22 for 1,500 links with routing and
          passwords.
        </p>
        <p>
          Those are fair prices for a marketing team, and a lot for one person. The{" "}
          <G to="best-rebrandly-alternatives">Rebrandly alternatives</G> guide looks at the same
          features at a lower cost.
        </p>
      </ToolReview>

      <ToolReview
        id="linktree"
        rank={6}
        visual="layouts"
        good={[
          "A bio page in a few minutes",
          "Unlimited basic links on the free plan",
          "Selling, email sign-ups and social scheduling in one place",
        ]}
        bad={[
          "Your page always lives on linktr.ee",
          "Removing the Linktree logo needs Pro",
          "Rules and routing need Premium",
        ]}
      >
        <p>
          Linktree is a bio page tool rather than a shortener, but the two jobs overlap so much that
          people compare them. It is quick and familiar. The trade is that you build an audience on
          an address you do not own, because{" "}
          <Src href="https://linktr.ee/help/en/articles/6571689-can-i-change-the-linktree-url-to-a-custom-domain">
            custom domains are not supported
          </Src>
          .
        </p>
        <p>
          If that matters to you, start with{" "}
          <G to="best-linktree-alternatives">Linktree alternatives</G> that do support one.
        </p>
      </ToolReview>

      <ToolReview
        id="tinyurl"
        rank={7}
        visual="alias"
        good={["No account needed for a single link", "Links do not expire on the free plan"]}
        bad={[
          "No click statistics on Free",
          "You cannot change where a free link goes",
          "Affiliate tags may be added to free shopping links unless you turn that off",
        ]}
      >
        <p>
          TinyURL still does the original job well: paste, copy, done. Use it for a link in a
          printed handout or a chat message. Its plan details are hard to read by machine, so we
          took them from{" "}
          <Src href="https://www.rebrandly.com/blog/tinyurl-pricing">Rebrandly's review</Src>, and
          Rebrandly is a competitor. Check TinyURL's own page before you pay.
        </p>
      </ToolReview>

      <h2 id="how-to-choose">How to choose in five minutes</h2>
      <p>Answer these in order and stop at the first one that rules a tool out.</p>
      <ol>
        <li>
          <strong>How many new links do you make in a month?</strong> More than 30 rules out the
          free plans of Bitly, Rebrandly, Dub and TinyURL.
        </li>
        <li>
          <strong>Whose name should be on the link?</strong> If it is yours, you need a tool with
          own domains on the plan you can afford.
        </li>
        <li>
          <strong>Do you already have a website?</strong> If you want links on the same domain, look
          at Lcinoly, or at Dub if a subfolder such as /go/ is fine.
        </li>
        <li>
          <strong>Will you compare one season with the next?</strong> Then 30 days of click history
          is not enough.
        </li>
        <li>
          <strong>Do you need a bio page as well?</strong> One account for both keeps the numbers in
          one place.
        </li>
      </ol>
      <Figure
        visual="domain"
        caption="Short links beside a live website: your pages stay on your site, and only the short word goes to the link tool."
      />
      <PlainTable
        caption="Which tool fits which person"
        head={["You are", "Start with", "Because"]}
        rows={[
          ["A creator or affiliate", "Lcinoly", "Links and bio page together, with no monthly cap"],
          ["A shop with a website", "Lcinoly", "Links on the domain customers already know"],
          ["A developer", "Short.io or Dub", "Open APIs and separate short domains"],
          ["A software company", "Dub", "Sales tracking and partner payouts"],
          ["A large marketing team", "Bitly or Rebrandly", "Roles, contracts and support"],
          ["Sharing one link today", "TinyURL", "No account"],
        ]}
      />

      <h2 id="own-domain">Why your own domain matters more than any feature</h2>
      <p>
        A link on someone else's domain works only as long as that company, and your plan with it,
        does. If you use your own domain, you can move to another tool later and every link you have
        ever printed or posted keeps working. That makes it the one setting to get right on the
        first day, whichever tool you pick.
      </p>
      <p>
        It also tells people who is behind the link before they tap it. A name they know is easier
        to trust than a string of random letters.
      </p>
    </>
  );
}

export const faqs: Faq[] = [
  {
    question: "What is the best free URL shortener in 2027?",
    answer:
      "Lcinoly and Short.io have the most useful free plans. Lcinoly has no monthly link cap and includes routing, passwords and a bio page. Short.io includes 1,000 links and five domains. Bitly, Rebrandly and Dub limit free accounts to 5, 10 and 25 new links a month.",
  },
  {
    question: "Which URL shortener lets me use my own domain for free?",
    answer:
      "Lcinoly, Short.io (five domains) and Dub (three domains) do. Rebrandly includes one domain on its free plan. Bitly includes a custom domain from its Core plan, and Linktree does not support them.",
  },
  {
    question: "Can I use my website's main domain for short links?",
    answer:
      "Bitly, Rebrandly and Short.io ask for a separate domain or a subdomain. Dub can work in a subfolder if you add a rewrite to your site. Lcinoly works on the main domain itself, through a WordPress plugin or a Cloudflare route.",
  },
  {
    question: "Do short links hurt SEO?",
    answer:
      "Not by themselves. Search engines follow redirects, and a 301 tells them that a page has moved for good. Use your full address for links between your own pages, and short links for posts, videos, print and email.",
  },
  {
    question: "Do short links expire?",
    answer:
      "Usually only if you set an end date or the tool's plan does so. The bigger risk is a service closing or an account ending, which is the reason to use a domain you own.",
  },
];
