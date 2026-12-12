import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const url =
    process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token =
    process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;

  if (!url || !token) {
    return NextResponse.json({ actions: [] });
  }

  const getRes = await fetch(url + "/get/latest_roblox_actions", {
    headers: { Authorization: "Bearer " + token },
    cache: "no-store",
  });
  const data = await getRes.json();

  if (data.result) {
    await fetch(url + "/del/latest_roblox_actions", {
      method: "POST",
      headers: { Authorization: "Bearer " + token },
    });
    return NextResponse.json({ actions: JSON.parse(data.result) });
  }

  return NextResponse.json({ actions: [] });
}
