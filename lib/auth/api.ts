import type { PriceSummaryDto } from "@/lib/prices/dto";

// 시세 API와 같은 WAS 주소를 쓴다.
const baseUrl = (process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000").replace(/\/+$/, "");

export interface UserDto { id: number; email: string; nickname: string; createdAt: string }
export interface AuthResponseDto { accessToken: string; tokenType: string; expiresAt: string; user: UserDto }

export class AuthApiError extends Error {
  constructor(public status: number, message: string) { super(message); this.name = "AuthApiError"; }
}

/** WAS 오류 응답을 화면 문장으로. 400은 필드별 메시지 중 첫 번째를 쓴다(pydantic의 "Value error, " 머리말은 뗀다). */
async function errorMessage(response: Response) {
  try {
    const body = await response.json() as { detail?: unknown; errors?: { field: string; message: string }[] };
    const first = body.errors?.[0]?.message;
    if (first) return first.replace(/^Value error,\s*/, "");
    if (typeof body.detail === "string") return body.detail;
  } catch { /* 본문이 JSON이 아니면 아래 기본 문장 */ }
  return response.status === 401 ? "로그인이 필요해요." : `요청을 처리하지 못했어요. (${response.status})`;
}

async function request<T>(method: string, path: string, { token, body }: { token?: string | null; body?: unknown } = {}): Promise<T> {
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  let response: Response;
  try {
    response = await fetch(`${baseUrl}/api/v1${path}`, {
      method, headers, cache: "no-store", signal: AbortSignal.timeout(15000),
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new AuthApiError(0, "서버에 연결하지 못했어요. 잠시 후 다시 시도해 주세요.");
  }
  if (!response.ok) throw new AuthApiError(response.status, await errorMessage(response));
  return (response.status === 204 ? undefined : await response.json()) as T;
}

const itemPath = (id: string) => {
  if (!/^[1-9]\d*$/.test(id)) throw new AuthApiError(404, "올바른 품목 ID가 아닙니다.");
  return id;
};

export const authApi = {
  signup: (email: string, password: string, nickname: string) =>
    request<AuthResponseDto>("POST", "/auth/signup", { body: { email, password, nickname } }),
  login: (email: string, password: string) => request<AuthResponseDto>("POST", "/auth/login", { body: { email, password } }),
  logout: (token: string) => request<void>("POST", "/auth/logout", { token }),
  me: (token: string) => request<UserDto>("GET", "/auth/me", { token }),
  favorites: (token: string) => request<PriceSummaryDto[]>("GET", "/me/favorites", { token }),
  addFavorite: (token: string, id: string) => request<void>("PUT", `/me/favorites/${itemPath(id)}`, { token }),
  removeFavorite: (token: string, id: string) => request<void>("DELETE", `/me/favorites/${itemPath(id)}`, { token }),
  recent: (token: string, limit = 10) => request<PriceSummaryDto[]>("GET", `/me/recent?limit=${limit}`, { token }),
  recordView: (token: string, id: string) => request<void>("POST", `/me/recent/${itemPath(id)}`, { token }),
  clearRecent: (token: string) => request<void>("DELETE", "/me/recent", { token }),
};
