import { deleteCookie, getCookie, getRequestIP, setCookie } from "@tanstack/react-start/server";

export const ADMIN_SESSION_COOKIE = "klepu_admin_session";
const SEVEN_DAYS_SECONDS = 60 * 60 * 24 * 7;

function isProduction(): boolean {
  return process.env["NODE_ENV"] === "production";
}

export function getClientIp(): string | null {
  try {
    return getRequestIP({ xForwardedFor: true }) ?? null;
  } catch {
    return null;
  }
}

export function getAdminSessionToken(): string | undefined {
  return getCookie(ADMIN_SESSION_COOKIE);
}

export function setAdminSessionCookie(token: string): void {
  setCookie(ADMIN_SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isProduction(),
    path: "/",
    maxAge: SEVEN_DAYS_SECONDS,
  });
}

export function clearAdminSessionCookie(): void {
  deleteCookie(ADMIN_SESSION_COOKIE, {
    httpOnly: true,
    sameSite: "lax",
    secure: isProduction(),
    path: "/",
  });
}
