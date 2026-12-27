import type { ComponentType } from "react";
import type { ToolId } from "@/content/tools";
import type { Faq } from "@/lib/seo";
import type { GuideSlug } from "./meta";
import * as shorteners from "./best-url-shorteners";
import * as bitly from "./best-bitly-alternatives";
import * as rebrandly from "./best-rebrandly-alternatives";
import * as shortio from "./best-short-io-alternatives";
import * as dub from "./best-dub-alternatives";
import * as linktree from "./best-linktree-alternatives";

export type Article = {
  intro: ComponentType;
  body: ComponentType;
  faqs: Faq[];
  tableTools: ToolId[];
};

export const ARTICLES: Record<GuideSlug, Article> = {
  "best-url-shorteners": shorteners,
  "best-bitly-alternatives": bitly,
  "best-rebrandly-alternatives": rebrandly,
  "best-short-io-alternatives": shortio,
  "best-dub-alternatives": dub,
  "best-linktree-alternatives": linktree,
};
