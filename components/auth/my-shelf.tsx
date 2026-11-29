"use client";

import Image from "next/image";
import Link from "next/link";
import type { LivePrice } from "@/lib/prices/model";
import { formatNumber } from "@/lib/prices/format";
import { useAuth } from "@/lib/auth/auth-context";
import { useMyItems } from "./my-items";

function Chip({ item }: { item: LivePrice }) {
  return <Link href={`/prices/${item.id}`} prefetch={false} className="shelf-chip">
    <span className="shelf-photo">{item.image && <Image src={item.image} alt="" fill sizes="36px" />}</span>
    <span className="shelf-name">{item.name}</span>
    {item.currentPrice != null && <span className="shelf-price fv-num">{formatNumber(item.currentPrice)}원</span>}
  </Link>;
}

/** 홈의 '내 식재료' 줄. 로그인했고 찜이나 최근 본 품목이 있을 때만 보인다. */
export function MyShelf() {
  const { status } = useAuth();
  const { favorites, recent } = useMyItems(6);
  if (status !== "user" || favorites.loading || recent.loading) return null;
  const fav = favorites.items.slice(0, 6);
  const seen = recent.items.filter(item => !fav.some(f => f.id === item.id)).slice(0, 6);
  if (!fav.length && !seen.length) return null;
  return <section className="my-shelf" aria-label="내 식재료">
    {fav.length > 0 && <div className="shelf-row"><h2>찜한 식재료</h2><div className="shelf-list">{fav.map(item => <Chip key={item.id} item={item} />)}</div></div>}
    {seen.length > 0 && <div className="shelf-row"><h2>최근 본 식재료</h2><div className="shelf-list">{seen.map(item => <Chip key={item.id} item={item} />)}</div></div>}
    <Link href="/my" className="fv-link shelf-more">내 식재료 전체 보기</Link>
  </section>;
}
