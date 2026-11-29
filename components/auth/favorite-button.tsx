"use client";

import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { FvIcon } from "@/components/fv/icons";
import { useAuth } from "@/lib/auth/auth-context";

/** 찜(하트) 버튼. 로그인 전에 누르면 로그인 화면으로 보내고, 로그인 뒤 이 화면으로 돌아온다. */
export function FavoriteButton({ itemId, name, compact = false }: { itemId: string; name: string; compact?: boolean }) {
  const { status, favoriteIds, toggleFavorite } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const on = favoriteIds.has(itemId);

  const onClick = async () => {
    if (status !== "user") { router.push(`/login?next=${encodeURIComponent(pathname)}`); return; }
    setBusy(true); setMessage("");
    try {
      const added = await toggleFavorite(itemId);
      setMessage(added ? `${name}을(를) 찜했어요.` : `${name} 찜을 해제했어요.`);
    } catch {
      setMessage("찜을 바꾸지 못했어요. 다시 시도해 주세요.");
    } finally { setBusy(false); }
  };

  return <>
    <button type="button" className={`favorite-button${on ? " is-on" : ""}${compact ? " is-compact" : ""}`} aria-pressed={on}
      aria-label={on ? `${name} 찜 해제` : `${name} 찜하기`} disabled={busy || status === "loading"} onClick={onClick}>
      <FvIcon name="heart" size={compact ? 18 : 20} />{!compact && <span>{on ? "찜함" : "찜하기"}</span>}
    </button>
    <span className="sr-only" role="status">{message}</span>
  </>;
}
