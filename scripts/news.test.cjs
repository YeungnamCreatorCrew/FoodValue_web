/* eslint-disable @typescript-eslint/no-require-imports */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { test } = require("node:test");
const ts = require("typescript");

// 서비스의 확장자 없는 TS import를 Node 테스트에서 로드한다.
require.extensions[".ts"] = (module, filename) => {
  const { outputText } = ts.transpileModule(fs.readFileSync(filename, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
  });
  module._compile(outputText, filename);
};
const { getFoodNews } = require("../lib/news/food-news.ts");
const { getItemNews } = require("../lib/news/item-news.ts");
const { isItemNews, itemMentions, itemSearchTerms } = require("../lib/news/item-mentions.ts");
const { getSupplyFactors, getSupplyNews } = require("../lib/prices/supply-factors.ts");
const { classifyNews } = require("../lib/prices/why.ts");
const items = ["배추", "무", "양파", "깐마늘", "대파", "양배추", "오이", "청양고추", "감자", "사과", "시금치", "상추", "애호박", "토마토", "당근", "깻잎", "파프리카", "고구마", "방울토마토", "배"];
const fixedNow = Date.parse("2026-11-29T03:00:00Z");
const pubDate = new Date(fixedNow - 3600000).toUTCString();
const xmlText = text => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll('"', "&quot;");
const entry = (title, id, overrides = {}) => {
  const values = { link: `https://news.google.com/rss/articles/${id}?oc=5`, date: pubDate, publisher: "테스트신문", publisherUrl: "https://publisher.example", ...overrides };
  return `<item><title>${xmlText(title)} - ${values.publisher}</title><link>${xmlText(values.link)}</link><pubDate>${values.date}</pubDate><source url="${values.publisherUrl}">${values.publisher}</source></item>`;
};
const rss = entries => new Response(`<rss><channel><title>News</title>${entries.join("")}</channel></rss>`);
const searchedItem = input => {
  const url = new URL(String(input));
  if (url.host !== "news.google.com") return undefined;
  return items.find(item => url.searchParams.get("q")?.startsWith(itemSearchTerms[item] + " "));
};

test("전체 품목 뉴스 수집", async t => {
  t.mock.method(Date, "now", () => fixedNow);
  await t.test("매체 최신 RSS가 비어 있어도 20개 개별 검색 결과를 수집한다", async t => {
    const searched = new Set();
    t.mock.method(globalThis, "fetch", async input => {
      const item = searchedItem(input);
      if (!item) return rss([]);
      searched.add(item);
      return rss([entry(`${item} 생산량 감소`, `item-${items.indexOf(item)}`)]);
    });
    const result = await getFoodNews();
    assert.equal(result.unavailable, 0);
    assert.equal(result.items.length, 20);
    assert.equal(searched.size, 20);
    for (const item of items) {
      assert.ok(result.items.some(article => article.title === `${item} 생산량 감소`), item);
      const factors = await getSupplyFactors(item);
      assert.ok(factors.some(factor => factor.detail === `${item} 생산량 감소`), item);
    }
    assert.equal(result.items[0].source.name, "테스트신문");
    assert.equal(result.items[0].source.articlePreview, false);
  });

  await t.test("품목 선택은 해당 검색만 수행하고 중복 기사와 타 품목을 제외한다", async t => {
    const searched = [];
    t.mock.method(globalThis, "fetch", async input => {
      const item = searchedItem(input);
      if (!item) return rss([]);
      searched.push(item);
      return rss([entry("깻잎 경락값 분석", "perilla"), entry("깻잎 경락값 분석", "duplicate"), entry("양파 생산량 감소", "onion")]);
    });
    const result = await getFoodNews(undefined, "깻잎");
    assert.deepEqual(searched, ["깻잎"]);
    assert.equal(result.items.length, 1);
    const factors = await getSupplyFactors("깻잎");
    assert.equal(factors[0].label, "가격·유통 관련 소식");
    assert.equal(classifyNews(factors[0].label, factors[0].detail).push, "other");
  });

  await t.test("일부 검색 실패가 다른 품목의 뉴스 수집을 막지 않는다", async t => {
    t.mock.method(globalThis, "fetch", async input => {
      const item = searchedItem(input);
      if (!item) return rss([]);
      if (item === "감자") throw new Error("timeout");
      return rss([entry(`${item} 생산량 감소`, `item-${items.indexOf(item)}`)]);
    });
    const result = await getFoodNews("search");
    assert.equal(result.unavailable, 1);
    assert.equal(result.items.length, 19);
  });

  await t.test("지난 기사, 미래 날짜, 잘못된 링크와 출처를 거른다", async t => {
    t.mock.method(globalThis, "fetch", async () => rss([
      entry("깻잎 출하량 감소", "good"),
      entry("깻잎 재고 증가", "old", { date: new Date(fixedNow - 46 * 86400000).toUTCString() }),
      entry("깻잎 재배 확대", "future", { date: new Date(fixedNow + 86400000).toUTCString() }),
      entry("깻잎 가격 상승", "invalid-date", { date: "invalid" }),
      entry("깻잎 가격 하락", "bad-link", { link: "https://evil.example/rss/articles/id" }),
      entry("깻잎 생산량 증가", "bad-source", { publisherUrl: "javascript:alert(1)" }),
    ]));
    const result = await getItemNews("깻잎");
    assert.deepEqual(result.map(article => article.title), ["깻잎 출하량 감소"]);
  });

  await t.test("최근 기사가 없으면 90일로 넓히되 이전 소식을 현재 가격 판단에 쓰지 않는다", async t => {
    const windows = [];
    t.mock.method(globalThis, "fetch", async input => {
      if (!searchedItem(input)) return rss([]);
      const query = new URL(String(input)).searchParams.get("q");
      windows.push(query.endsWith("when:90d") ? 90 : 45);
      return query.endsWith("when:90d")
        ? rss([entry("청양고추 경락값 분석", "older-chili", { date: new Date(fixedNow - 60 * 86400000).toUTCString() })])
        : rss([]);
    });
    const result = await getFoodNews(undefined, "청양고추");
    assert.deepEqual(windows, [45, 90]);
    assert.equal(result.items.length, 1);
    assert.deepEqual(await getSupplyFactors("청양고추"), []);
    const supply = await getSupplyNews("청양고추");
    assert.equal(supply.factors.length, 0);
    assert.equal(supply.earlier.length, 1);
  });

  await t.test("동음이의어·다른 품종·홍보성 기사를 배제한다", () => {
    for (const [item, title] of [
      ["배", "쌀 생산성 2배 증가"], ["배", "쌀 생산성 두 배 증가"],
      ["배", "BYD 해외 출하 두 배 늘었다"], ["배", "배터리 생산량 증가"],
      ["무", "무역 수출 증가"], ["배추", "양배추 생산량 감소"],
      ["상추", "양상추 가격 상승"], ["토마토", "방울 토마토 출하량 감소"],
      ["당근", "당근마켓 중고거래 가격"], ["감자", "달 토양서 감자 재배 성공"],
      ["고구마", "고구마 수확 나눔"], ["깻잎", "깻잎 요리법"],
      ["청양고추", "청양 고추·구기자축제 건고추 가격 결정"],
    ]) assert.equal(isItemNews(title, item), false, title);
    assert.equal(itemMentions.배.test("신고배 수출 증가"), true);
    assert.equal(isItemNews("상추·깻잎 가격 상승", "깻잎"), true);
  });

  await t.test("최신 뉴스가 없으면 최대 1년까지 검색하고 명시한 기간도 지킨다", async t => {
    const windows = [];
    t.mock.method(globalThis, "fetch", async input => {
      const url = new URL(String(input));
      if (!searchedItem(input)) return rss([]);
      const days = Number(url.searchParams.get("q").match(/when:(\d+)d$/)[1]);
      windows.push(days);
      return days === 365 ? rss([entry("고구마 생산량 감소", "year-old", { date: new Date(fixedNow - 200 * 86400000).toUTCString() })]) : rss([]);
    });
    assert.equal((await getItemNews("고구마")).length, 1);
    assert.deepEqual(windows, [45, 90, 180, 365]);
    assert.equal((await getItemNews("고구마", 180)).length, 0);
    assert.equal((await getFoodNews(undefined, "고구마", 365)).items.length, 1);
    assert.equal((await getFoodNews(undefined, "고구마", 45)).items.length, 0);
  });

  await t.test("새 일반 기사에 수급 기사가 밀리지 않고 이전 수급 기사도 참고로 제공한다", async t => {
    t.mock.method(globalThis, "fetch", async input => {
      if (!searchedItem(input)) return rss([]);
      const query = new URL(String(input)).searchParams.get("q");
      if (query.endsWith("when:365d")) return rss([
        entry("고구마 생산량 감소", "past-supply", { date: new Date(fixedNow - 200 * 86400000).toUTCString() }),
      ]);
      return rss([
        ...Array.from({ length: 10 }, (_, i) => entry(`고구마 경락값 분석 ${i}`, `price-${i}`)),
        entry("고구마 수출 확대", "recent-supply", { date: new Date(fixedNow - 30 * 86400000).toUTCString() }),
      ]);
    });
    const supply = await getSupplyNews("고구마");
    assert.equal(supply.factors[0].detail, "고구마 수출 확대");
    assert.equal(supply.factors.length, 8);
    assert.equal(supply.earlier[0].title, "고구마 생산량 감소");
    assert.ok(supply.factors.every(factor => factor.detail !== "고구마 생산량 감소"));
  });
});
