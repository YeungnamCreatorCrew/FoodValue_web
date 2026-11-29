"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { AuthApiError, authApi, type AuthResponseDto, type UserDto } from "./api";

/**
 * 로그인 상태. 토큰은 브라우저 localStorage에 두고 요청마다 Authorization 헤더로 보낸다
 * (웹과 WAS 주소가 달라도 동작하게 쿠키 대신 헤더를 쓴다).
 * 찜한 품목 id도 여기서 들고 있어서 어느 화면에서든 하트 상태가 같게 보인다.
 */
const TOKEN_KEY = "siknal-auth-token-v1";

type Status = "loading" | "guest" | "user";
interface AuthState {
  status: Status;
  user: UserDto | null;
  token: string | null;
  favoriteIds: ReadonlySet<string>;
  login(email: string, password: string): Promise<void>;
  signup(email: string, password: string, nickname: string): Promise<void>;
  logout(): Promise<void>;
  toggleFavorite(id: string): Promise<boolean>;
  /** 토큰이 만료됐을 때(401) 부른다. 로그인 전 상태로 되돌린다. */
  expire(): void;
}

const AuthContext = createContext<AuthState | null>(null);

const readToken = () => { try { return localStorage.getItem(TOKEN_KEY); } catch { return null; } };
const writeToken = (token: string | null) => {
  try { if (token) localStorage.setItem(TOKEN_KEY, token); else localStorage.removeItem(TOKEN_KEY); } catch { /* 저장소를 못 쓰면 이번 탭에서만 로그인 */ }
};

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>("loading");
  const [user, setUser] = useState<UserDto | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [favoriteIds, setFavoriteIds] = useState<ReadonlySet<string>>(new Set());

  const expire = useCallback(() => {
    writeToken(null); setToken(null); setUser(null); setFavoriteIds(new Set()); setStatus("guest");
  }, []);

  const loadFavorites = useCallback(async (value: string) => {
    try { setFavoriteIds(new Set((await authApi.favorites(value)).map(item => String(item.id)))); }
    catch { /* 찜 목록은 실패해도 로그인 상태는 유지 */ }
  }, []);

  const start = useCallback(async (response: AuthResponseDto) => {
    writeToken(response.accessToken); setToken(response.accessToken); setUser(response.user); setStatus("user");
    await loadFavorites(response.accessToken);
  }, [loadFavorites]);

  // 처음 열 때 저장된 토큰이 아직 유효한지 확인한다.
  useEffect(() => {
    const saved = readToken();
    let alive = true;
    // 토큰이 없을 때도 같은 비동기 흐름으로 처리한다(effect 안에서 바로 setState하지 않게).
    (saved ? authApi.me(saved) : Promise.reject(new AuthApiError(401, "로그인 전"))).then(me => {
      if (!alive || !saved) return;
      setToken(saved); setUser(me); setStatus("user"); void loadFavorites(saved);
    }).catch(error => {
      if (!alive) return;
      if (error instanceof AuthApiError && error.status === 401) expire();
      else setStatus("guest");  // 서버가 잠깐 안 될 때는 토큰을 지우지 않는다
    });
    return () => { alive = false; };
  }, [expire, loadFavorites]);

  const value = useMemo<AuthState>(() => ({
    status, user, token, favoriteIds, expire,
    login: async (email, password) => start(await authApi.login(email, password)),
    signup: async (email, password, nickname) => start(await authApi.signup(email, password, nickname)),
    logout: async () => {
      if (token) await authApi.logout(token).catch(() => undefined);
      expire();
    },
    toggleFavorite: async id => {
      if (!token) throw new AuthApiError(401, "로그인이 필요해요.");
      const on = !favoriteIds.has(id);
      const next = (add: boolean) => setFavoriteIds(current => {
        const copy = new Set(current); if (add) copy.add(id); else copy.delete(id); return copy;
      });
      next(on);  // 화면은 바로 바꾸고, 실패하면 되돌린다
      try {
        if (on) await authApi.addFavorite(token, id); else await authApi.removeFavorite(token, id);
      } catch (error) {
        next(!on);
        if (error instanceof AuthApiError && error.status === 401) expire();
        throw error;
      }
      return on;
    },
  }), [status, user, token, favoriteIds, expire, start]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth는 AuthProvider 안에서만 쓸 수 있어요.");
  return value;
}
