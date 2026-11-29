"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { useAuth } from "@/lib/auth/auth-context";

/** 로그인 뒤 돌아갈 주소. 같은 사이트 안의 경로만 받는다(다른 사이트로 보내는 링크를 막는다). */
function nextPath() {
  if (typeof window === "undefined") return "/my";
  const next = new URLSearchParams(window.location.search).get("next");
  return next && next.startsWith("/") && !next.startsWith("//") && !["/login", "/signup"].includes(next) ? next : "/my";
}

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const { status, login, signup } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [nickname, setNickname] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const isSignup = mode === "signup";

  // 이미 로그인했으면 이 화면에 머물 이유가 없다.
  useEffect(() => { if (status === "user") router.replace(nextPath()); }, [status, router]);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(""); setBusy(true);
    try {
      if (isSignup) await signup(email, password, nickname); else await login(email, password);
      router.replace(nextPath());
    } catch (err) {
      setError(err instanceof Error ? err.message : "잠시 후 다시 시도해 주세요.");
    } finally { setBusy(false); }
  };

  const other = isSignup ? { href: "/login", text: "이미 계정이 있어요", cta: "로그인" } : { href: "/signup", text: "아직 계정이 없어요", cta: "회원가입" };

  return <main id="main-content" className="fv-page auth-page">
    <section className="auth-card" aria-labelledby="auth-title">
      <p className="auth-eyebrow">食널 {isSignup ? "회원가입" : "로그인"}</p>
      <h1 id="auth-title">{isSignup ? <>자주 사는 식재료를<br />찜해 두세요.</> : <>다시 만나서<br />반가워요.</>}</h1>
      <p className="auth-lead">{isSignup ? "찜한 식재료와 최근 본 식재료를 한곳에서 볼 수 있어요." : "로그인하면 찜한 식재료와 최근 본 식재료를 이어서 볼 수 있어요."}</p>

      <form className="auth-form" onSubmit={onSubmit} noValidate>
        <label>이메일
          <input type="email" autoComplete="email" required maxLength={255} value={email} onChange={e => setEmail(e.target.value)} />
        </label>
        {isSignup && <label>닉네임 <span className="auth-hint">2~20자</span>
          <input type="text" autoComplete="nickname" required minLength={2} maxLength={20} value={nickname} onChange={e => setNickname(e.target.value)} />
        </label>}
        <label>비밀번호 {isSignup && <span className="auth-hint">8자 이상, 영문과 숫자 함께</span>}
          <input type="password" autoComplete={isSignup ? "new-password" : "current-password"} required minLength={isSignup ? 8 : 1} maxLength={128}
            value={password} onChange={e => setPassword(e.target.value)} />
        </label>
        {error && <p className="auth-error" role="alert">{error}</p>}
        <button type="submit" className="fv-btn auth-submit" disabled={busy || !email || !password || (isSignup && !nickname)}>
          {busy ? "처리 중이에요…" : isSignup ? "가입하고 시작하기" : "로그인"}
        </button>
      </form>
      <p className="auth-switch">{other.text} <Link href={other.href}>{other.cta}</Link></p>
    </section>
  </main>;
}
