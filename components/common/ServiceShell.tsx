"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { FvIcon } from "@/components/fv/icons";
import { isTabActive, TABS } from "./tabs";
import { HelpDrawer } from "./help-drawer";
import { AccountMenu } from "@/components/auth/account-menu";

/** 탭에는 없지만 같은 헤더를 쓰는 화면(판단 방식, 회원 화면). */
const EXTRA_SERVICE_PATHS = ["/about", "/login", "/signup", "/my"];

export function ServiceShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  // 판단 방식(/about)은 탭에서 뺐지만 도움말의 '전체 보기'로 여는 같은 서비스 화면이다.
  const serviceArea = TABS.some(tab => isTabActive(pathname, tab.href)) || EXTRA_SERVICE_PATHS.includes(pathname);
  if (!serviceArea) {
    return <div className="service-shell flex min-h-dvh flex-col"><div className="mx-auto flex w-full max-w-[430px] flex-1 flex-col bg-slate-50 md:max-w-[720px] lg:max-w-[960px]">{children}</div></div>;
  }
  return <div className="fv-shell">
    <a href="#main-content" className="fv-skip">본문 바로가기</a>
    <header className="fv-header">
      <div className="fv-header-inner">
        <Link href="/" className="fv-logo" aria-label="식널 홈"><Image src="/brand/siknal-brush-v1.png" alt="食널" width={78} height={52} preload className="fv-brand-image" /></Link>
        <nav aria-label="주 메뉴" className="fv-nav">
          {TABS.map(tab => <Link key={tab.href} href={tab.href} prefetch={false} aria-current={isTabActive(pathname, tab.href) ? "page" : undefined}>{tab.label}</Link>)}
        </nav>
        <div className="fv-header-tools"><HelpDrawer /><AccountMenu /></div>
      </div>
    </header>
    {children}
    <nav aria-label="하단 메뉴" className="fv-tabbar">
      {TABS.map(tab => <Link key={tab.href} href={tab.href} prefetch={false} aria-current={isTabActive(pathname, tab.href) ? "page" : undefined}>
        <FvIcon name={tab.icon} size={22} />{tab.label}
      </Link>)}
    </nav>
  </div>;
}
