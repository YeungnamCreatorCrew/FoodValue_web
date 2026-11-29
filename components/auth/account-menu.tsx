"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { FvIcon } from "@/components/fv/icons";
import { useAuth } from "@/lib/auth/auth-context";

/** 헤더 오른쪽: 로그인 전에는 [로그인], 로그인하면 [닉네임 · 내 식재료]. */
export function AccountMenu() {
  const { status, user } = useAuth();
  const pathname = usePathname();
  if (status === "loading") return <span className="account-button is-placeholder" aria-hidden="true" />;
  if (status === "user" && user) {
    return <Link href="/my" className="account-button" aria-current={pathname === "/my" ? "page" : undefined} aria-label={`${user.nickname}님의 내 식재료`}>
      <FvIcon name="user" size={18} /><span>{user.nickname}</span>
    </Link>;
  }
  const next = pathname && !["/login", "/signup"].includes(pathname) ? `?next=${encodeURIComponent(pathname)}` : "";
  return <Link href={`/login${next}`} className="account-button"><FvIcon name="user" size={18} /><span>로그인</span></Link>;
}
