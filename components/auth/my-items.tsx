"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { AuthApiError, authApi } from "@/lib/auth/api";
import { useAuth } from "@/lib/auth/auth-context";
import { mapSummary } from "@/lib/prices/mapper";
import type { LivePrice } from "@/lib/prices/model";
import { formatNumber, formatPercent } from "@/lib/prices/format";
import { FavoriteButton } from "./favorite-button";

type Load = { items: LivePrice[]; loading: boolean; error: string };

/** 찜한 품목과 최근 본 품목을 불러온다. 찜 목록은 하트를 누를 때마다 다시 맞춘다. */
export function useMyItems(recentLimit = 10) {
  const { status, token, favoriteIds, expire } = useAuth();
  const [favorites, setFavorites] = useState<Load>({ items: [], loading: true, error: "" });
  const [recent, setRecent] = useState<Load>({ items: [], loading: true, error: "" });

  const fail = useCallback((error: unknown) => {
    if (error instanceof AuthApiError && error.status === 401) expire();
    return error instanceof Error ? error.message : "불러오지 못했어요.";
  }, [expire]);

  useEffect(() => {
    if (status !== "user" || !token) return;
    let alive = true;
    authApi.favorites(token).then(rows => alive && setFavorites({ items: rows.map(mapSummary), loading: false, error: "" }))
      .catch(error => alive && setFavorites({ items: [], loading: false, error: fail(error) }));
    return () => { alive = false; };
  }, [status, token, favoriteIds, fail]);

  const loadRecent = useCallback(() => {
    if (status !== "user" || !token) return () => undefined;
    let alive = true;
    authApi.recent(token, recentLimit).then(rows => alive && setRecent({ items: rows.map(mapSummary), loading: false, error: "" }))
      .catch(error => alive && setRecent({ items: [], loading: false, error: fail(error) }));
    return () => { alive = false; };
  }, [status, token, recentLimit, fail]);
  useEffect(loadRecent, [loadRecent]);

  const clearRecent = async () => {
    if (!token) return;
    await authApi.clearRecent(token);
    setRecent({ items: [], loading: false, error: "" });
  };
  return { favorites, recent, clearRecent };
}

/** 찜·최근 본 품목 카드. 카드 전체는 상세로 가는 링크, 하트는 링크 밖의 별도 버튼이다. */
export function MyItemCard({ item }: { item: LivePrice }) {
  const rate = item.listIndicators?.seasonalDiffRate ?? null;
  const tone = rate == null ? "" : rate <= -0.1 ? " is-down" : rate >= 0.1 ? " is-up" : "";
  return <div className="my-card">
    <Link href={`/prices/${item.id}`} prefetch={false} className="my-card-link">
      <div className="my-card-photo">{item.image && <Image src={item.image} alt="" fill sizes="160px" />}</div>
      <div className="my-card-info">
        <p className="my-card-name">{item.name}<span>{item.unit}</span></p>
        <p className="my-card-price fv-num">{item.currentPrice == null ? "가격 확인 중" : <>{formatNumber(item.currentPrice)}<small>원</small></>}</p>
        <p className={`my-card-rate${tone}`}>{rate == null ? "평년 비교 준비 중" : `평년 대비 ${formatPercent(rate * 100)}`}</p>
      </div>
    </Link>
    <div className="my-card-heart"><FavoriteButton itemId={item.id} name={item.name} compact /></div>
  </div>;
}

export function MyItemGrid({ load, empty }: { load: Load; empty: string }) {
  if (load.loading) return <p className="my-empty" role="status">불러오는 중이에요…</p>;
  if (load.error) return <p className="my-empty">{load.error}</p>;
  if (!load.items.length) return <p className="my-empty">{empty}</p>;
  return <div className="my-grid">{load.items.map(item => <MyItemCard key={item.id} item={item} />)}</div>;
}
