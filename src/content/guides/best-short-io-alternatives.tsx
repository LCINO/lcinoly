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

export const tableTools: ToolId[] = ["lcinoly", "shortio", "dub", "rebrandly", "bitly", "tinyurl"];

export function intro() {
  return (
    <>
      <ShortAnswer>
        <p>
          <strong>
            Lcinoly is the best Short.io alternative if you want a bio page, free passwords and
            links on your website's own domain.
          </strong>{" "}
          Short.io is a very good link tool, so switch for one of those reasons rather than for
          price alone.
        </p>
        <ul>
          <li>
            Choose <strong>Dub</strong> if you need to connect clicks to sales.
          </li>
          <li>
            Choose <strong>Rebrandly</strong> for brand teams with roles and workspaces.
          </li>
          <li>
            Choose <strong>Bitly</strong> when a partner requires it.
          </li>
          <li>
            Stay with <strong>Short.io</strong> if you run a dedicated short domain through its API
            and never need a bio page.
          </li>
        </ul>
      </ShortAnswer>
      <p>
        Most lists like this one start by saying what is wrong with the original. That would be
        unfair here. Short.io gives 1,000 links, five domains and open API access for nothing, and
        its paid plans are among the cheapest around. The reasons to leave are specific, so let us
        go through them.
      </p>
    </>
  );
}

export function body() {
  return (
    <>
      <h2 id="shortio-cost">What you get at each Short.io price</h2>
      <PlainTable
        caption="Short.io plans, paid monthly"
        head={["Plan", "Price", "Links", "Domains", "What it adds"]}
        rows={[
          ["Free", "$0", "1,000", "5", "API, QR codes, UTM, rules by mobile system"],
          ["Hobby", "$5", "2,500", "7", "Rules by country"],
          ["Pro", "$18", "Unlimited", "10", "Passwords, end dates, cloaking"],
          ["Team", "$48", "Unlimited", "50", "More users, rules by city, deep links"],
        ]}
      />
      <p>
        Paying yearly takes 17% off. The step that catches people is from Hobby to Pro: a single
        password or end date moves you from $5 to $18 a month. Source:{" "}
        <Src href="https://short.io/pricing/">Short.io pricing</Src>.
      </p>

      <h2 id="reasons">Three reasons people outgrow it</h2>
      <h3>1. Their website is already on the domain they want</h3>
      <p>
        Short.io's own documentation says a domain used for short links{" "}
        <Src href="https://docs.short.io/articles/useful-articles/can-i-use-the-same-domain-for-short.io-and-existing-website">
          cannot also host an existing website
        </Src>
        . It suggests a subdomain or a second domain. Many people are happy with that. Others want
        yourname.com/offer, because it is the address customers remember.
      </p>
      <Figure
        visual="domain"
        caption="On a shared domain, /about still opens the website, and /podcast opens the short link."
      />
      <h3>2. They need a proper bio page</h3>
      <p>
        Short.io has simple posts that can serve as a bio page. If your Instagram or TikTok profile
        is a real source of customers, you will want layouts, themes, galleries and email sign-ups,
        and that usually means paying for a second tool.
      </p>
      <h3>3. They need one Pro feature, not all of them</h3>
      <p>
        A photographer who protects client galleries with a password does not need unlimited links.
        On Short.io, the password brings the Pro price with it.
      </p>

      <h2 id="the-list">The five alternatives</h2>
      <ToolReview
        id="lcinoly"
        rank={1}
        visual="layouts"
        good={[
          "Passwords, end dates, cloaking and country rules for free",
          "Short links on the domain of a live website",
          "Bio pages with 12 layouts and 14 themes",
          "Backup addresses if your main page goes down",
        ]}
        bad={[
          "An hourly limit makes it unsuitable for bulk creation by API",
          "No rules by city, and no mobile deep links",
          "Reports go back one year",
        ]}
      >
        <p>
          Lcinoly fits the three cases above in one free account. Set a password on a gallery link,
          give it an end date, and place it on a bio page next to your booking form, all on your own
          domain.
        </p>
        <p>
          It is the wrong choice for a system that generates thousands of links an hour. Short.io's
          API allows 50 requests a second on every plan, and that is a job it does better. For
          people who make links by hand, from a{" "}
          <Home to="features">spreadsheet or an AI assistant</Home>, the limit will rarely come up.
        </p>
      </ToolReview>

      <ToolReview
        id="dub"
        rank={2}
        visual="conversions"
        good={[
          "Reports that lead from click to customer",
          "Works in a subfolder of your website with a rewrite",
          "Open API, like Short.io",
        ]}
        bad={[
          "Free plan drops from 1,000 links to 25 a month",
          "Pro at $30 is dearer than Short.io Pro",
        ]}
      >
        <p>
          Dub is the natural next step for a software team that likes Short.io's API but wants to
          know what a click was worth. It can also run at yourname.com/go/ if you can{" "}
          <Src href="https://dub.co/help/article/how-to-use-dub-with-subpath">
            add a rewrite rule to your site
          </Src>
          . For everyone else it costs more and gives fewer links. More in{" "}
          <G to="best-dub-alternatives">best Dub alternatives</G>.
        </p>
      </ToolReview>

      <ToolReview
        id="rebrandly"
        rank={3}
        visual="folders"
        good={["Workspaces that separate brands and people", "Link galleries on every plan"]}
        bad={[
          "Only 10 free links a month",
          "Pro-level features cost $22 a month, billed yearly, with a cap of 1,500 links",
        ]}
      >
        <p>
          Rebrandly makes sense when the problem is people rather than links: who may edit what, for
          which brand. On limits alone it is a step down from Short.io. The{" "}
          <G to="best-rebrandly-alternatives">Rebrandly guide</G> explains where its plans divide.
        </p>
      </ToolReview>

      <ToolReview
        id="bitly"
        rank={4}
        visual="chart"
        good={["Recognised by every partner and agency", "Landing pages and QR codes built in"]}
        bad={["Five free links a month, with ads", "$10 a month buys 100 links"]}
      >
        <p>
          Going from Short.io to Bitly means paying more for less, so there should be an outside
          reason. A client contract or an integration that only supports Bitly would be one. If you
          are weighing them up, see how{" "}
          <G to="best-bitly-alternatives">Bitly compares with five rivals</G>.
        </p>
      </ToolReview>

      <ToolReview
        id="tinyurl"
        rank={5}
        visual="alias"
        good={["Large bulk plans, from 50,000 links a month"]}
        bad={["No statistics on Free", "Links on Bulk plans expire after 90 days by default"]}
      >
        <p>
          TinyURL is worth a look only at the two extremes: one quick link, or tens of thousands a
          month for text messages. In between, Short.io is the better product.
        </p>
      </ToolReview>

      <h2 id="moving">Moving a short domain from Short.io</h2>
      <ol>
        <li>Export your links with their paths and destinations.</li>
        <li>Import the file into the new tool and compare the number of links.</li>
        <li>Open ten of them there, including one with a password or an end date.</li>
        <li>Change the DNS record of the domain to the new tool.</li>
        <li>Leave the old account open for two weeks in case you missed something.</li>
      </ol>
      <p>
        Settings such as passwords and country rules do not travel in a CSV file. Write them down
        and set them again by hand. If you are still deciding between more than these five, read the{" "}
        <G to="best-url-shorteners">overview of the best URL shorteners</G>.
      </p>
    </>
  );
}

export const faqs: Faq[] = [
  {
    question: "Is Short.io free?",
    answer:
      "Yes, up to 1,000 links and five domains for one user, with detailed statistics for your first 50,000 clicks. Paid plans start at $5 a month.",
  },
  {
    question: "Can Short.io use the same domain as my website?",
    answer:
      "No. Its documentation asks for a domain or subdomain used only for short links. Lcinoly can share a domain with a live website through a WordPress plugin or a Cloudflare route.",
  },
  {
    question: "Which Short.io alternative has free password protection?",
    answer:
      "Lcinoly. Short.io includes passwords from its Pro plan at $18 a month, Dub from Pro at $30, and Rebrandly from Professional.",
  },
  {
    question: "Is Short.io better than Bitly?",
    answer:
      "For most small teams, yes. It gives more free links, more domains and lower prices. Bitly is better known and has more ready-made integrations.",
  },
];
