// RSS 수집과 품목별 수급 소식이 같은 20개 품목 기준을 사용한다.
export const itemMentions = {
  배추: /(?<!양)배추/,
  무: /(?:^|[^가-힣])(?:(?:가을|월동|겨울|고랭지|여름|봄|김장)\s*)?무(?=$|[^가-힣]|값|가격|농가|재배|출하|수급|(?:와|과|는|가|도|를|의)(?=[^가-힣]|$))/,
  양파: /양파/,
  깐마늘: /마늘/,
  대파: /대파/,
  양배추: /양배추/,
  오이: /(?:다다기\s*|백)?오이(?!도)/,
  청양고추: /청양\s*고추|매운\s*고추/,
  감자: /감자/,
  사과: /사과|홍로|아오리/,
  시금치: /시금치|섬초/,
  상추: /(?<!양)상추/,
  애호박: /애\s*호박/,
  토마토: /(?<!방울\s*)토마토/,
  당근: /당근(?!마켓)/,
  깻잎: /깻\s*잎/,
  파프리카: /파프\s*리카/,
  고구마: /고구마/,
  방울토마토: /방울\s*토마토/,
  배: /(?:^|[^가-힣0-9])(?:(?:신고|원황|화산|추황|황금|나주|성환)\s*)?(?<!\d\s*|(?:한|두|세|네|몇|수십|수백|수천)\s+)배(?=$|[^가-힣]|값|가격|농가|재배|출하|수급|(?:와|과|는|가|도|를|의)(?=[^가-힣]|$))/,
};

export type TrackedItem = keyof typeof itemMentions;
export const newsItemNames = Object.keys(itemMentions) as TrackedItem[];

// 짧거나 뜻이 여러 개인 품목명은 농산물 검색어로 한정한다.
export const itemSearchTerms: Record<TrackedItem, string> = {
  배추: '"배추"', 무: '("가을무" OR "월동무" OR "무 가격" OR "무 출하" OR "무값")',
  양파: '"양파"', 깐마늘: '("깐마늘" OR "마늘")', 대파: '"대파"', 양배추: '"양배추"',
  오이: '"오이"', 청양고추: '("청양고추" OR "청양 고추")', 감자: '"감자"',
  사과: '"사과" (농산물 OR 과일 OR 농가 OR 재배 OR 출하)', 시금치: '("시금치" OR "섬초")',
  상추: '"상추"', 애호박: '("애호박" OR "애 호박")', 토마토: '"토마토" -방울토마토',
  당근: '"당근" (농산물 OR 채소 OR 농가 OR 재배 OR 출하) -당근마켓', 깻잎: '"깻잎"',
  파프리카: '"파프리카"', 고구마: '"고구마"', 방울토마토: '("방울토마토" OR "방울 토마토")',
  배: '("배" OR "신고배" OR "나주배") (과일 OR 농가 OR 재배 OR 출하)',
};

const marketTopics = /가격|시세|물가|값|출하|생산|수급|작황|재배|파종|정식|수확|비축|재고|저장|수출|수입|소비|수요|유통|도매|경락|반입|피해|재해|병해충|화상병|바이러스|풍작|흉작/;
const unrelatedTopics = /당근마켓|중고거래|주가|주식시장|게임|성인병|다이어트|레시피|요리법|우주|달\s*(?:흙|토양)|자서전|일손\s*돕기|기부|나눔|경로당|한마당|명인\s*선정|신메뉴|포테이토/;

export function isItemNews(title: string, item: TrackedItem) {
  // 청양 지역의 건고추·구기자 축제를 청양고추 품종의 시세와 혼동하지 않는다.
  if (item === "청양고추" && /구기자|건고추|고추축제/.test(title)) return false;
  return itemMentions[item].test(title) && marketTopics.test(title) && !unrelatedTopics.test(title);
}

export function mentionsTrackedItem(title: string) {
  return Object.values(itemMentions).some(pattern => pattern.test(title));
}
