import type { H3Event } from "h3";
import type { PublicUser } from "~~/shared/auth";
import { getAuthService } from "./authService";

export const SESSION_COOKIE = "justquiz_session";

/** Read the raw session token from the request cookie, if present. */
export const getSessionToken = (event: H3Event): string | null =>
  getCookie(event, SESSION_COOKIE) ?? null;

/** Set the httpOnly session cookie. Also used by the registration flow. */
export const setSessionCookie = (
  event: H3Event,
  token: string,
  expiresAt: number
): void => {
  setCookie(event, SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: process.env.NODE_ENV === "production",
    expires: new Date(expiresAt),
  });
};

export const clearSessionCookie = (event: H3Event): void => {
  deleteCookie(event, SESSION_COOKIE, { path: "/" });
};

/** Resolve the logged-in user for a request, or null for guests. */
export const getSessionUser = (event: H3Event): PublicUser | null => {
  const token = getSessionToken(event);
  return token ? getAuthService().getSessionUser(token) : null;
};

/** Throw 401 unless the request carries a valid session. */
export const requireUser = (event: H3Event): PublicUser => {
  const user = getSessionUser(event);
  if (!user) {
    throw createError({ statusCode: 401, statusMessage: "Authentication required" });
  }
  return user;
};
