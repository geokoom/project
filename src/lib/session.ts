import "server-only";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import type { SessionPayload } from "@/lib/definitions";

const secretKey = process.env.SESSION_SECRET;
if (!secretKey) throw new Error("SESSION_SECRET 환경변수가 설정되지 않았습니다.");
const encodedKey = new TextEncoder().encode(secretKey);

const SESSION_COOKIE = "session";
const DEFAULT_SESSION_MS = 24 * 60 * 60 * 1000; // 1일
const REMEMBER_ME_SESSION_MS = 30 * 24 * 60 * 60 * 1000; // 30일

async function encrypt(payload: SessionPayload) {
  return new SignJWT({ userId: payload.userId })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(payload.expiresAt)
    .sign(encodedKey);
}

export async function decrypt(session: string | undefined = "") {
  try {
    const { payload } = await jwtVerify(session, encodedKey, { algorithms: ["HS256"] });
    return payload as { userId: number };
  } catch {
    return null;
  }
}

export async function createSession(userId: number, rememberMe = false) {
  const expiresAt = new Date(Date.now() + (rememberMe ? REMEMBER_ME_SESSION_MS : DEFAULT_SESSION_MS));
  const session = await encrypt({ userId, expiresAt });
  const cookieStore = await cookies();

  cookieStore.set(SESSION_COOKIE, session, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    // "로그인 상태 유지"를 선택하지 않으면 만료 시각을 지정하지 않아 브라우저
    // 세션 쿠키로 발급한다 — 브라우저(앱)를 완전히 종료하면 자동으로 삭제되어
    // 로그아웃된다. JWT 자체의 exp 클레임은 그와 별개로 항상 설정되어,
    // 브라우저가 세션 복원 기능으로 쿠키를 유지하더라도 서버 쪽에서 만료된다.
    ...(rememberMe ? { expires: expiresAt } : {}),
    sameSite: "lax",
    path: "/",
  });
}

export async function deleteSession() {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE);
}

export async function getSessionPayload() {
  const cookieStore = await cookies();
  const session = cookieStore.get(SESSION_COOKIE)?.value;
  if (!session) return null;
  return decrypt(session);
}
