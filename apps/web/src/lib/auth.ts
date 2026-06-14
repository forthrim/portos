import { AsyncLocalStorage } from "node:async_hooks";
import { cookies } from "next/headers";
import { jwtVerify, SignJWT } from "jose";
import { HttpError } from "@/lib/errors";

const TOKEN_COOKIE = "portos_token";
const JWT_ALG = "HS256";
const JWT_EXPIRE_MINUTES = 60 * 24 * 30; // 30 days, matches PortOS default

// Request-scoped user override. The MCP route handler sets this from a Bearer
// token; pages/server actions fall back to the cookie.
const userContext = new AsyncLocalStorage<string>();

export function runWithUser<T>(userId: string, fn: () => Promise<T>): Promise<T> {
  return userContext.run(userId, fn);
}

function secretKey(): Uint8Array {
  const secret = process.env.SECRET_KEY;
  if (!secret) throw new Error("SECRET_KEY is not set");
  return new TextEncoder().encode(secret);
}

export async function getToken(): Promise<string | null> {
  const cookieStore = await cookies();
  return cookieStore.get(TOKEN_COOKIE)?.value ?? null;
}

export async function createAccessToken(userId: string): Promise<string> {
  return new SignJWT({ sub: userId })
    .setProtectedHeader({ alg: JWT_ALG })
    .setExpirationTime(`${JWT_EXPIRE_MINUTES}m`)
    .sign(secretKey());
}

export function verifyCredentials(username: string, password: string): boolean {
  return (
    username === process.env.PORTOS_USERNAME &&
    password === process.env.PORTOS_PASSWORD
  );
}

export async function isAuthenticated(): Promise<boolean> {
  const token = await getToken();
  if (!token) return false;
  try {
    await jwtVerify(token, secretKey());
    return true;
  } catch {
    return false;
  }
}

export async function getCurrentUserFromToken(token: string): Promise<string> {
  try {
    const { payload } = await jwtVerify(token, secretKey());
    const sub = payload.sub;
    if (typeof sub !== "string") {
      throw new HttpError(401, "Invalid token");
    }
    return sub;
  } catch (err) {
    if (err instanceof HttpError) throw err;
    throw new HttpError(401, "Invalid or expired token");
  }
}

export async function getCurrentUser(): Promise<string> {
  const override = userContext.getStore();
  if (override) return override;
  const token = await getToken();
  if (!token) throw new HttpError(401, "Not authenticated");
  return getCurrentUserFromToken(token);
}

export const TOKEN_COOKIE_NAME = TOKEN_COOKIE;
