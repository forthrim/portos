import { NextRequest, NextResponse } from "next/server";
import { createAccessToken, TOKEN_COOKIE_NAME, verifyCredentials } from "@/lib/auth";

export async function POST(req: NextRequest) {
  const { username, password } = (await req.json()) as {
    username?: string;
    password?: string;
  };
  if (!username || !password || !verifyCredentials(username, password)) {
    return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });
  }
  const token = await createAccessToken(username);
  const res = NextResponse.json({ ok: true });
  res.cookies.set(TOKEN_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 60 * 60 * 24 * 30,
    path: "/",
  });
  return res;
}
