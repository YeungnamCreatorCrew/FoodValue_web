import { XMLParser } from "fast-xml-parser";
import { isItemNews, itemSearchTerms, type TrackedItem } from "./item-mentions";
import type { NewsItem } from "./food-news";

const parser = new XMLParser({
  ignoreAttributes: false, parseTagValue: false,
  isArray: (_name, path) => path === "rss.channel.item",
});
type SearchEntry = { title?: unknown; link?: unknown; pubDate?: unknown; source?: { "#text"?: unknown; "@_url"?: unknown } };
export const newsPeriods = [45, 90, 180, 365] as const;
export type NewsPeriod = (typeof newsPeriods)[number];

async function searchItemNews(item: TrackedItem, days: number): Promise<NewsItem[]> {
  const endpoint = new URL("https://news.google.com/rss/search");
  endpoint.search = new URLSearchParams({
    q: `${itemSearchTerms[item]} (가격 OR 시세 OR 경락 OR 출하 OR 생산 OR 수급 OR 재배 OR 수출 OR 작황) when:${days}d`,
    hl: "ko", gl: "KR", ceid: "KR:ko",
  }).toString();
  const response = await fetch(endpoint.href, {
    next: { revalidate: 1800 }, signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error(`Item news RSS HTTP ${response.status}`);
  const channel = parser.parse(await response.text())?.rss?.channel;
  if (!channel) throw new Error("Item news RSS channel is missing");
  const entries: SearchEntry[] = channel.item ?? [];
  const now = Date.now();
  const cutoff = now - days * 86400000;

  return entries.flatMap(entry => {
    const publisher = entry.source;
    if (typeof entry.title !== "string" || typeof entry.link !== "string" || typeof entry.pubDate !== "string"
      || typeof publisher?.["#text"] !== "string" || typeof publisher["@_url"] !== "string") return [];
    const publisherName = publisher["#text"].trim();
    const suffix = ` - ${publisherName}`;
    const heading = entry.title.replace(/\s+/g, " ").trim();
    const title = heading.endsWith(suffix) ? heading.slice(0, -suffix.length).trim() : heading;
    if (!publisherName || !isItemNews(title, item)) return [];

    const url = URL.parse(entry.link.trim());
    const publisherUrl = URL.parse(publisher["@_url"]);
    // 검색 결과 링크만 허용하며 외부 본문이나 이미지는 서버에서 따라가지 않는다.
    if (!url || url.protocol !== "https:" || url.host !== "news.google.com" || !/^\/rss\/articles\/[\w-]+$/.test(url.pathname)
      || url.username || url.password || !publisherUrl || !["https:", "http:"].includes(publisherUrl.protocol)
      || publisherUrl.username || publisherUrl.password) return [];
    const publishedAt = Date.parse(entry.pubDate);
    if (!Number.isFinite(publishedAt) || publishedAt < cutoff || publishedAt > now) return [];
    const date = new Date(publishedAt + 9 * 3600000).toISOString().slice(0, 10);
    return [{ title, url: url.href, publishedAt, date,
      source: { id: "search", name: publisherName, host: publisherUrl.host, articlePreview: false } }];
  });
}

/** 기간을 지정하거나, 최신 기사가 없으면 최대 1년까지 순서대로 넓혀 검색한다. */
export async function getItemNews(item: TrackedItem, period?: NewsPeriod): Promise<NewsItem[]> {
  if (period) return searchItemNews(item, period);
  for (const days of newsPeriods) {
    const articles = await searchItemNews(item, days);
    if (articles.length > 0) return articles;
  }
  return [];
}
