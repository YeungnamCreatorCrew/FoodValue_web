"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth/auth-context";
import { MyItemGrid, useMyItems } from "./my-items";

/** 내 식재료: 찜한 식재료 + 최근 본 식재료. 로그인하지 않았으면 로그인 화면으로 보낸다. */
export function MyPage() {
  const { status, user, logout } = useAuth();
  const router = useRouter();
  const { favorites, recent, clearRecent } = useMyItems(20);
  const [clearing, setClearing] = useState(false);

  useEffect(() => { if (status === "guest") router.replace("/login?next=%2Fmy"); }, [status, router]);
  if (status !== "user" || !user) return <main id="main-content" className="fv-page"><p className="my-empty" role="status">확인 중이에요…</p></main>;

  const onClear = async () => {
    setClearing(true);
    try { await clearRecent(); } finally { setClearing(false); }
  };

  return <main id="main-content" className="fv-page my-page">
    <header className="my-head">
      <div><p className="auth-eyebrow">내 식재료</p><h1>{user.nickname}님, 오늘도 알뜰하게 장 봐요.</h1><p className="fv-cap">{user.email}</p></div>
      <button type="button" className="fv-btn is-quiet" onClick={async () => { await logout(); router.replace("/"); }}>로그아웃</button>
    </header>

    <section className="my-section" aria-labelledby="my-favorites">
      <div className="my-section-head"><h2 id="my-favorites">찜한 식재료 <span>{favorites.loading ? "" : favorites.items.length}</span></h2>
        <Link href="/prices" className="fv-link">식재료 더 찾기</Link></div>
      <MyItemGrid load={favorites} empty="아직 찜한 식재료가 없어요. 품목 상세에서 하트를 눌러 보세요." />
    </section>

    <section className="my-section" aria-labelledby="my-recent">
      <div className="my-section-head"><h2 id="my-recent">최근 본 식재료</h2>
        {recent.items.length > 0 && <button type="button" className="my-clear" disabled={clearing} onClick={onClear}>기록 지우기</button>}</div>
      <MyItemGrid load={recent} empty="최근 본 식재료가 없어요." />
    </section>
  </main>;
}
