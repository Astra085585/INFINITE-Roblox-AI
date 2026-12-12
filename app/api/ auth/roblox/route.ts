import { NextResponse } from "next/server";

export async function GET() {
  const clientId = process.env.ROBLOX_CLIENT_ID?.trim();
  const redirectUri = [
    "https:/",
    "www." + "buildwithinfinite" + ".com",
    "api",
    "auth",
    "roblox",
    "callback",
  ].join("/");

  if (!clientId) {
    return NextResponse.json(
      { error: "Missing ROBLOX_CLIENT_ID in Vercel environment variables." },
      { status: 500 }
    );
  }

  const state = Math.random().toString(36).substring(2, 15);
  const authorizeBase = [
    "https:/",
    "apis." + "roblox" + ".com",
    "oauth",
    "v1",
    "authorize",
  ].join("/");

  const authUrl = new URL(authorizeBase);
  authUrl.searchParams.set("client_id", clientId);
  authUrl.searchParams.set("redirect_uri", redirectUri);
  authUrl.searchParams.set("scope", "openid profile");
  authUrl.searchParams.set("response_type", "code");
  authUrl.searchParams.set("state", state);

  return NextResponse.redirect(authUrl.toString());
}
