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

export const tableTools: ToolId[] = ["lcinoly", "rebrandly", "shortio", "dub", "bitly", "tinyurl"];

export function intro() {
  return (
    <>
      <ShortAnswer>
        <p>
          <strong>Lcinoly is the best Rebrandly alternative for one person or a small team.</strong>{" "}
          It includes the features Rebrandly starts at Professional, such as routing, passwords and
          end dates, in a free account, and it can use the domain your website is on.
        </p>
        <ul>
          <li>
            Choose <strong>Short.io</strong> if you want five short domains for free.
          </li>
          <li>
            Choose <strong>Dub</strong> for revenue tracking.
          </li>
          <li>
            Choose <strong>Bitly</strong> for its name and integrations.
          </li>
          <li>
            Stay with <strong>Rebrandly</strong> if several people manage several brands and need
            roles.
          </li>
        </ul>
      </ShortAnswer>
      <p>
        Rebrandly made its name with one idea: a link should carry your brand, not the shortener's.
        That idea is now standard, and most rivals offer your own domain on a free plan. What you
        pay Rebrandly for today is volume, routing and team control. If you need only one of those,
        you have cheaper choices.
      </p>
    </>
  );
}

export function body() {
  return (
    <>
      <h2 id="rebrandly-cost">Where Rebrandly's plans draw the line</h2>
      <PlainTable
        caption="Rebrandly plans, billed yearly"
        head={["Plan", "Price a month", "New links", "Click data", "Routing and passwords"]}
        rows={[
          ["Free", "$0", "10", "100 clicks, 30 days", "No"],
          ["Essentials", "$8", "250", "10,000 clicks, 3 months", "No"],
          ["Professional", "$22", "1,500", "25,000 clicks, 6 months", "Yes, 50 passwords a month"],
        ]}
      />
      <p>
        Paid month by month, those two plans are $11 and $32. Growth and Enterprise sit above them.
        Notice that data is limited twice, by clicks and by days, so one busy post can use up a
        month's reporting. Source:{" "}
        <Src href="https://www.rebrandly.com/pricing">Rebrandly pricing</Src>.
      </p>

      <h2 id="domain-question">The domain question to settle first</h2>
      <p>
        Rebrandly's help centre is clear that{" "}
        <Src href="https://support.rebrandly.com/hc/en-us/articles/227606688-Can-I-Use-My-Active-Website-as-my-URL-Shortener">
          you cannot use the domain of a live website
        </Src>
        . Pointing it at Rebrandly would take the site down. You need a second domain, or a
        subdomain such as go.yourname.com.
      </p>
      <p>
        For a big brand that is normal. For a small shop it means one more name to buy, renew and
        explain to customers. So before you compare prices, decide which of these you want:
      </p>
      <PlainTable
        caption="Three ways to put your name on a link"
        head={["Setup", "Looks like", "Works in"]}
        rows={[
          ["A second short domain", "yrnm.co/sale", "All tools in this guide on a suitable plan"],
          ["A subdomain", "go.yourname.com/sale", "Lcinoly, Rebrandly, Short.io, Dub"],
          ["Your website's own domain", "yourname.com/sale", "Lcinoly"],
        ]}
      />
      <Figure
        visual="domains"
        caption="One account can hold several domains, so each brand or client keeps its own name on its links."
      />

      <h2 id="the-list">The five alternatives</h2>
      <ToolReview
        id="lcinoly"
        rank={1}
        visual="domain"
        good={[
          "Uses the domain your site is on, which Rebrandly cannot",
          "Unlimited passwords, rules and end dates at no cost",
          "No limit on the number of clicks in your reports",
          "Full bio page builder instead of a link gallery",
        ]}
        bad={[
          "No workspaces or user roles",
          "Newer, with a smaller set of integrations",
          "Main-domain setup needs WordPress or Cloudflare",
        ]}
      >
        <p>
          Rebrandly protects your brand by giving links their own domain. Lcinoly goes a step
          further and lets them share the one you have already spent years building. People who know
          yourname.com see it again on your poster, your invoice and your video description.
        </p>
        <p>
          You can also add as many separate domains as you have brands and sort their links with
          folders and tags. What you do not get is a way to give a colleague limited access, so a
          larger team should read on. The <Home to="features">complete feature list</Home> is on our
          home page.
        </p>
      </ToolReview>

      <ToolReview
        id="shortio"
        rank={2}
        visual="cli"
        good={[
          "Five domains free, against Rebrandly's one",
          "Unlimited links and clicks at $18 a month",
          "Good API documentation",
        ]}
        bad={[
          "Your website's domain cannot be used here either",
          "Extra users start on Team, at $48 a month",
        ]}
      >
        <p>
          For pure value on separate domains, Short.io is hard to beat. Its Pro plan is cheaper than
          Rebrandly Professional and has no cap on links or clicks. City rules and mobile deep links
          wait on the Team plan.
        </p>
        <p>
          We compare it with four others in{" "}
          <G to="best-short-io-alternatives">best Short.io alternatives</G>.
        </p>
      </ToolReview>

      <ToolReview
        id="dub"
        rank={3}
        visual="conversions"
        good={[
          "Three domains on Free and ten on Pro",
          "A year of data on Pro, twice Rebrandly Professional",
          "Three users included on Pro",
        ]}
        bad={[
          "$30 a month is more than Rebrandly Professional billed yearly",
          "1,000 links on Pro",
        ]}
      >
        <p>
          Dub and Rebrandly Professional cost about the same. Rebrandly gives you more links, and
          Dub gives you longer data and more domains. Pick Dub if your question is what happened
          after the click. <G to="best-dub-alternatives">Dub has its own trade-offs</G>.
        </p>
      </ToolReview>

      <ToolReview
        id="bitly"
        rank={4}
        visual="qr"
        good={["Widely known and widely integrated", "Strong QR code tools"]}
        bad={[
          "Fewer links than Rebrandly at a higher price",
          "Destination changes are counted",
          "Ads on free links",
        ]}
      >
        <p>
          Bitly wins on recognition and loses on numbers: $29 a month for 500 links, where Rebrandly
          gives 1,500 for $22. Choose it when a partner or an existing system expects Bitly. If not,
          the <G to="best-bitly-alternatives">Bitly alternatives</G> guide will save you money.
        </p>
      </ToolReview>

      <ToolReview
        id="tinyurl"
        rank={5}
        visual="alias"
        good={["Three branded domains on Pro", "Two years of history on paid plans"]}
        bad={["Free plan has no statistics", "Pro starts at only 125 links a month"]}
      >
        <p>
          Once you pay, TinyURL is a reasonable branded link tool with long click history. For $9 a
          month billed yearly you get half the links of Rebrandly Essentials but eight times the
          history. The free plan has no branding.
        </p>
      </ToolReview>

      <h2 id="switching">Switching without losing your domain</h2>
      <p>
        If you brought your own domain to Rebrandly, you can take it with you. Export your links,
        import them into the new tool with the same names, check a few, then change the domain's
        DNS. If you registered the domain through Rebrandly, ask how to transfer it before you close
        the account.
      </p>
      <p>
        If you used Rebrandly's shared domain, those addresses stay behind. Replace the ones people
        still click, and take this chance to move to a name you own. For the wider picture, see our{" "}
        <G to="best-url-shorteners">comparison of seven URL shorteners</G>.
      </p>
    </>
  );
}

export const faqs: Faq[] = [
  {
    question: "Is there a free alternative to Rebrandly?",
    answer:
      "Yes. Lcinoly is free with no monthly link cap and includes routing and passwords. Short.io includes 1,000 links and five domains. Rebrandly's own free plan allows 10 links a month.",
  },
  {
    question: "Can I use my existing website domain with Rebrandly?",
    answer:
      "No. Rebrandly asks for a dedicated domain or a subdomain, because pointing your website's domain at it would take the site offline. Lcinoly can work beside a live website on the same domain.",
  },
  {
    question: "Is Rebrandly better than Bitly?",
    answer:
      "On price and limits, usually. Rebrandly Essentials gives 250 links for $8 a month billed yearly, and Bitly Core gives 100 for $10. Bitly is better known.",
  },
  {
    question: "Does Rebrandly have a link in bio page?",
    answer:
      "It has link galleries, with one on the free plan. For more design control, look at Lcinoly or a dedicated bio page tool.",
  },
];
