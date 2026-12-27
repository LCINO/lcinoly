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

export const tableTools: ToolId[] = ["lcinoly", "linktree", "bitly", "shortio", "rebrandly"];

export function intro() {
  return (
    <>
      <ShortAnswer>
        <p>
          <strong>
            Lcinoly is the best Linktree alternative if you want the page on your own domain.
          </strong>{" "}
          It is free, has 12 layouts and 14 themes, adds short links and analytics, and does not put
          linktr.ee in your profile.
        </p>
        <ul>
          <li>
            Choose <strong>Beacons</strong> if you sell digital products or pitch to brands.
          </li>
          <li>
            Choose <strong>Carrd</strong> if you want a designed one-page site for $19 a year.
          </li>
          <li>
            Choose <strong>Bitly</strong> or <strong>Short.io</strong> if links matter more than the
            page.
          </li>
          <li>
            Stay with <strong>Linktree</strong> if you use its shop and social scheduling every
            week.
          </li>
        </ul>
      </ShortAnswer>
      <p>
        Linktree solved a real problem: one link in your profile, many places to send people. It is
        still the quickest way to do that. But the page lives on Linktree's address, and{" "}
        <Src href="https://linktr.ee/help/en/articles/6571689-can-i-change-the-linktree-url-to-a-custom-domain">
          no plan lets you change that
        </Src>
        . After a few years of posting, that is a lot of attention sent to a domain that is not
        yours.
      </p>
    </>
  );
}

export function body() {
  return (
    <>
      <h2 id="linktree-cost">What Linktree charges for</h2>
      <PlainTable
        caption="Linktree plans for one person"
        head={["Plan", "Billed yearly", "Billed monthly", "Main additions"]}
        rows={[
          ["Free", "$0", "$0", "Unlimited basic links, email sign-ups"],
          ["Starter", "$7", "$9", "Personal styling, basic analytics"],
          ["Pro", "$14", "$17", "No Linktree logo, custom designs, 0% seller fees"],
          ["Premium", "$30", "$35", "Rules and routing, all-time analytics, data export"],
        ]}
      />
      <p>
        Prices are per month in US dollars and can differ by country. Source:{" "}
        <Src href="https://linktr.ee/s/pricing/">Linktree pricing</Src>. The pattern to notice is
        that looking like your own brand costs $14 a month, and even then the address says
        linktr.ee.
      </p>

      <h2 id="own-address">Why the address of your bio page matters</h2>
      <p>
        <strong>You keep it when you switch tools.</strong> If yourname.com/me stops suiting you in
        one tool, you point it at another and every profile, business card and old video still
        works. A linktr.ee address ends with the account.
      </p>
      <p>
        <strong>It builds your name.</strong> Each visit and mention goes to your site rather than
        to a platform you share with millions of others.
      </p>
      <p>
        <strong>It answers a doubt.</strong> Followers are careful with links, and an address that
        matches your name is easier to trust.
      </p>
      <Figure
        visual="layouts"
        caption="The same links in three layouts. In Lcinoly you can publish several pages and give each its own look."
      />

      <h2 id="the-list">The five alternatives</h2>
      <ToolReview
        id="lcinoly"
        rank={1}
        visual="blocks"
        good={[
          "Your own domain, or your website's domain, for free",
          "Several pages in one account",
          "Shows new YouTube videos and blog posts by itself",
          "Short links and QR codes share the same analytics",
        ]}
        bad={[
          "No built-in shop; donations go through Ko-fi or PayPal",
          "No social media scheduling",
          "Newer and less familiar than Linktree",
        ]}
      >
        <p>
          Lcinoly treats the bio page as part of your links rather than a separate product. A video
          link, a QR code on a poster and a button on your page all show up in{" "}
          <Home to="features">one set of reports</Home>, so you can tell which of them works.
        </p>
        <p>
          The builder has galleries, maps, email sign-ups, donations, and players for YouTube,
          Spotify and Vimeo. If you cannot decide on a style, describe the mood and let the AI
          suggest colours and a picture. If you sell courses or downloads directly from the page,
          though, the next tool is a better match.
        </p>
      </ToolReview>

      <ToolReview
        id="beacons"
        rank={2}
        visual="email"
        good={[
          "Shop, email marketing and media kit included",
          "Own domain from the Creator plan, free for the first year",
          "Replies to Instagram comments for you",
        ]}
        bad={[
          "9% seller fee on Free and Creator",
          "No fee only from Creator Plus, at $30 a month",
          "More tools than many people need",
        ]}
      >
        <p>
          Beacons is made for people who earn from their audience. You can sell a preset pack, send
          a newsletter and show brands a media kit without leaving it.
        </p>
        <p>
          Work out the fee before you choose a plan. At 9%, once you sell more than about $225 a
          month, the $20 between Creator and Creator Plus pays for itself. Source:{" "}
          <Src href="https://help.beacons.ai/en/articles/4695681">Beacons plans</Src>.
        </p>
      </ToolReview>

      <ToolReview
        id="carrd"
        rank={3}
        visual="theme"
        good={[
          "$19 a year with your own domain, for up to 10 sites",
          "Real freedom over the design",
          "Forms and payment widgets on paid plans",
        ]}
        bad={[
          "You design the page yourself",
          "No short links",
          "Click statistics need an outside tool",
        ]}
      >
        <p>
          Carrd makes one-page websites, and a bio page is just a small one. It is by far the
          cheapest paid tool in this list, and the results can look like nobody else's.
        </p>
        <p>
          It takes longer to set up, and you will need something like Google Analytics to see
          clicks. Source: <Src href="https://carrd.co/docs/pro/plans">Carrd plans</Src>.
        </p>
      </ToolReview>

      <ToolReview
        id="bitly"
        rank={4}
        visual="qr"
        good={["Pages, links and QR codes in one account", "Two pages on the free plan"]}
        bad={[
          "Five short links a month on Free",
          "Page design is limited",
          "Free plan carries ads",
        ]}
      >
        <p>
          If you already pay for Bitly, use its Pages before you buy a bio page tool. They are
          simple, and the numbers sit next to your links. Starting from nothing, it is an expensive
          way to get a bio page. Our <G to="best-bitly-alternatives">Bitly alternatives</G> guide
          shows why.
        </p>
      </ToolReview>

      <ToolReview
        id="shortio"
        rank={5}
        visual="domains"
        good={["Simple pages on your own short domain", "Included on every plan"]}
        bad={["Few design choices", "The domain cannot also host your website"]}
      >
        <p>
          Short.io lets you publish plain content pages on your short domain. They will not win a
          design prize, but for a list of links on a branded address they do the job for free. See
          also the <G to="best-short-io-alternatives">Short.io alternatives</G>.
        </p>
      </ToolReview>

      <h2 id="switch">Leaving Linktree in one afternoon</h2>
      <ol>
        <li>
          <strong>Look at your numbers first.</strong> Note the links people really use. Most pages
          can lose half of theirs.
        </li>
        <li>
          <strong>Build the new page with the best one at the top.</strong> Five to seven links are
          usually plenty.
        </li>
        <li>
          <strong>Change the link in every profile.</strong> Instagram, TikTok, YouTube, X,
          LinkedIn, and your email signature.
        </li>
        <li>
          <strong>Send the old page to the new one.</strong> Linktree offers a redirect on its paid
          plans. On Free, leave one button that says you have moved.
        </li>
        <li>
          <strong>Wait a month before you close it.</strong> Old posts keep sending people there.
        </li>
      </ol>
      <p>
        Do you need short links more than a page? Then begin with the{" "}
        <G to="best-url-shorteners">best URL shorteners</G> instead.
      </p>
    </>
  );
}

export const faqs: Faq[] = [
  {
    question: "Can I use my own domain with Linktree?",
    answer:
      "No. Linktree's help centre says custom domains are not supported, so every page stays at linktr.ee/username. Lcinoly, Beacons from its Creator plan and Carrd from Pro Standard support your own domain.",
  },
  {
    question: "What is the best free Linktree alternative?",
    answer:
      "Lcinoly, if you want your own domain, several pages and full analytics for free. Beacons is a good free choice for selling, but takes a 9% fee.",
  },
  {
    question: "Does Linktree take a fee when I sell?",
    answer:
      "Linktree's pricing page promises 0% fees on the Pro plan. Lower plans may charge a fee, so check the current rate before you sell there.",
  },
  {
    question: "Do I need a bio page if I have a website?",
    answer:
      "Often, yes. A home page has to serve everyone, and a bio page serves people who have just come from one of your posts. With Lcinoly both can be on the same domain.",
  },
  {
    question: "How many links should a bio page have?",
    answer:
      "Fewer than you think. Start with five to seven, put the one you care about most at the top, and remove any that nobody has clicked in a month.",
  },
];
