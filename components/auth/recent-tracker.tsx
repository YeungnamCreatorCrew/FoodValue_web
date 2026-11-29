"use client";

import { useEffect } from "react";
import { authApi } from "@/lib/auth/api";
import { useAuth } from "@/lib/auth/auth-context";

/** 품목 상세에 들어오면 '최근 본 식재료'에 남긴다. 로그인했을 때만, 화면에는 아무것도 그리지 않는다. */
export function RecentTracker({ itemId }: { itemId: string }) {
  const { status, token } = useAuth();
  useEffect(() => {
    if (status !== "user" || !token) return;
    authApi.recordView(token, itemId).catch(() => undefined);  // 기록 실패가 상세 화면을 막지 않게 한다
  }, [status, token, itemId]);
  return null;
}
