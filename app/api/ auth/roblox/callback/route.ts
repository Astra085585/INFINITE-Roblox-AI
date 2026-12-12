import { NextResponse } from "next/server";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const code = searchParams.get("code");
  const clientId = process.env.ROBLOX_CLIENT_ID?.trim();
  const clientSecret = process.env.ROBLOX_CLIENT_SECRET?.trim();

  const homeUrl = ["https:/", "www." + "buildwithinfinite" + ".com"].join("/");
  const redirectUri = `${homeUrl}/api/auth/roblox/callback`;

  if (!code || !clientId || !clientSecret) {
    return NextResponse.redirect(homeUrl);
  }

  try {
    const tokenUrl = [
      "https:/",
      "apis." + "roblox" + ".com",
      "oauth",
      "v1",
      "token",
    ].join("/");

    const tokenRes = await fetch(tokenUrl, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        grant_type: "authorization_code",
        code,
        redirect_uri: redirectUri,
      }),
    });

    const tokenData = await tokenRes.json();
    if (!tokenRes.ok || !tokenData.access_token) {
      return NextResponse.redirect(homeUrl);
    }

    const userInfoUrl = [
      "https:/",
      "apis." + "roblox" + ".com",
      "oauth",
      "v1",
      "userinfo",
    ].join("/");

    const userRes = await fetch(userInfoUrl, {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });
    const userInfo = await userRes.json();

    const sessionPayload = JSON.stringify({
      userId: String(userInfo.sub || ""),
      username: String(
        userInfo.preferred_username || userInfo.name || "Creator"
      ),
      avatar: String(userInfo.picture || ""),
    });

    const response = NextResponse.redirect(homeUrl);
    response.cookies.set("infinite_roblox_user", sessionPayload, {
      httpOnly: false,
      secure: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });

    return response;
  } catch {
    return NextResponse.redirect(homeUrl);
  }
}
