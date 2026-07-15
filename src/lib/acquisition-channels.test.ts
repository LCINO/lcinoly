import { describe, expect, it } from "vitest";
import { categorizeReferrer } from "./acquisition-channels";

describe("categorizeReferrer", () => {
  describe("Direct", () => {
    it.each([null, undefined, "", "   ", "not a url", "://broken"])(
      "returns Direct for empty/invalid referrer %p",
      (input) => {
        expect(categorizeReferrer(input as string | null | undefined)).toBe("Direct");
      },
    );
  });

  describe("Organic Search", () => {
    const searchUrls = [
      "https://www.google.com/search?q=lcinoly",
      "https://google.co.uk/",
      "https://google.de/",
      "https://www.bing.com/",
      "https://duckduckgo.com/",
      "https://search.yahoo.com/",
      "https://www.yahoo.com/",
      "https://www.baidu.com/s?wd=x",
      "https://yandex.com/",
      "https://yandex.ru/",
      "https://www.ecosia.org/",
      "https://www.startpage.com/",
      "https://search.brave.com/",
      "https://www.qwant.com/",
    ];
    it.each(searchUrls)("categorizes %s as Organic Search", (url) => {
      expect(categorizeReferrer(url)).toBe("Organic Search");
    });
  });

  describe("Social", () => {
    const socialUrls = [
      "https://www.facebook.com/",
      "https://m.facebook.com/",
      "https://l.facebook.com/l.php?u=x",
      "https://fb.me/foo",
      "https://x.com/user",
      "https://twitter.com/user",
      "https://t.co/abcd",
      "https://www.instagram.com/user",
      "https://l.instagram.com/?u=x",
      "https://www.linkedin.com/in/user",
      "https://lnkd.in/abc",
      "https://www.tiktok.com/@user",
      "https://www.pinterest.com/pin/1",
      "https://pin.it/xyz",
      "https://www.reddit.com/r/x",
      "https://old.reddit.com/r/x",
      "https://www.threads.net/@user",
      "https://wa.me/1234",
      "https://web.whatsapp.com/",
      "https://t.me/channel",
      "https://www.youtube.com/watch?v=x",
      "https://youtu.be/x",
      "https://www.snapchat.com/",
      "https://discord.gg/x",
    ];
    it.each(socialUrls)("categorizes %s as Social", (url) => {
      expect(categorizeReferrer(url)).toBe("Social");
    });
  });

  describe("Referral", () => {
    it.each([
      "https://news.ycombinator.com/",
      "https://example.com/some/page",
      "https://blog.someone.dev/",
      "example.org", // scheme-less fallback
      "https://producthunt.com/posts/lcinoly",
    ])("categorizes %s as Referral", (url) => {
      expect(categorizeReferrer(url)).toBe("Referral");
    });
  });
});
