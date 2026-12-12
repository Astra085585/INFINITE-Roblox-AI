import { NextResponse } from "next/server";

type IncomingMessage = {
  role: "user" | "assistant";
  text: string;
};

const GROQ_TIERS: Record<string, string> = {
  "infinite-fast": "llama-3.1-8b-instant",
  "infinite-standard": "llama-3.3-70b-versatile",
  "infinite-pro": "openai/gpt-oss-120b",
};

export async function POST(req: Request) {
  try {
    const { messages, syncKey, modelTier } = (await req.json()) as {
      messages: IncomingMessage[];
      syncKey?: string;
      modelTier?: string;
    };

    const groqKey = process.env.GROQ_API_KEY?.trim();
    if (!groqKey) {
      return NextResponse.json({
        reply: "Missing GROQ_API_KEY in environment variables.",
      });
    }

    const kvUrl =
      process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
    const kvToken =
      process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;

    const cleanKey = (syncKey || "default")
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9-]/g, "");

    let studioContext = "No live Studio workspace snapshot connected yet.";
    if (kvUrl && kvToken) {
      try {
        const ctxRes = await fetch(`${kvUrl}/get/roblox_context_${cleanKey}`, {
          headers: { Authorization: `Bearer ${kvToken}` },
          cache: "no-store",
        });
        const ctxData = await ctxRes.json();
        if (ctxData.result) {
          studioContext = ctxData.result;
        }
      } catch {}
    }

    const selectedModel =
      GROQ_TIERS[modelTier || "infinite-pro"] || GROQ_TIERS["infinite-pro"];

    const systemPrompt = `You are INFINITE AI, a commercial-grade Roblox Studio game builder (like Lemonade AI).
Current Live Roblox Studio Explorer Snapshot for this user:
${studioContext}

Return ONLY a single raw JSON object (no markdown fences outside the JSON) with this exact structure:
{
  "reply": "Clear explanation + formatted Luau code block for the user",
  "modelGroupName": "INFINITE_Build",
  "actions": [
    {
      "type": "create_part",
      "name": "PartName",
      "parent": "Workspace",
      "material": "Neon",
      "shape": "Block",
      "canCollide": true,
      "lightColor":,
      "size":,
      "position":,
      "color": [255, 215, 0]
    }
  ]
}
Supported action types:
1. "create_part": name, parent ("Workspace"), material ("SmoothPlastic","Neon","Grass","Wood","Brick","Glass"), shape ("Block","Ball","Cylinder"), canCollide (boolean), lightColor (optional [r,g,b]), size [x,y,z], position [x,y,z], color [r,g,b].
2. "create_tool": creates a Roblox Tool in "StarterPack" with a Handle and ToolScript. Properties: name, color [r,g,b], material ("Neon"), size [x,y,z], source ("-- Luau script where local tool = script.Parent").
3. "create_gui": creates a ScreenGui in "StarterGui" with a UI frame/label. Properties: name, title, text, bgColor [r,g,b], textColor [r,g,b], source ("-- optional LocalScript").
4. "create_script": name, parent ("ServerScriptService" or "StarterPack"), scriptType ("Script" or "LocalScript"), source ("-- Luau code").
CRITICAL RULES:
- If the user asks to fix or edit an existing item shown in the Explorer Snapshot, inspect its name/location and generate the corrected version.
- Never connect tool.Equipped unless script.Parent is a Tool (use "create_tool").
- Keep actions under 15 items so JSON completes cleanly.`;
    const endpoint = [
      "https:/",
      "api." + "groq" + ".com",
      "openai",
      "v1",
      "chat",
      "completions",
    ].join("/");

    const r = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${groqKey}`,
      },
      body: JSON.stringify({
        model: selectedModel,
        max_tokens: 4096,
        temperature: 0.3,
        messages: [
          { role: "system", content: systemPrompt },
          ...messages.map((m) => ({
            role: m.role === "assistant" ? "assistant" : "user",
            content: m.text,
          })),
        ],
      }),
    });

    const rawText = await r.text();
    let d: any;
    try {
      d = JSON.parse(rawText);
    } catch {
      return NextResponse.json({
        reply: `API Response Error (${r.status}): ${rawText.slice(0, 150)}`,
      });
    }

    if (!r.ok) {
      return NextResponse.json({
        reply: `AI Error: ${d.error?.message || "Request failed"}`,
      });
    }

    const rawContent = d.choices?.[0]?.message?.content || "{}";
    const jsonMatch = rawContent.match(/\{[\s\S]*\}/);
    let parsed: any = {};
    try {
      parsed = JSON.parse(jsonMatch ? jsonMatch[0] : rawContent);
    } catch {
      return NextResponse.json({ reply: rawContent, actionsCount: 0 });
    }

    if (
      Array.isArray(parsed.actions) &&
      parsed.actions.length > 0 &&
      kvUrl &&
      kvToken
    ) {
      await fetch(`${kvUrl}/set/roblox_actions_${cleanKey}`, {
        method: "POST",
        headers: { Authorization: `Bearer ${kvToken}` },
        body: JSON.stringify({
          modelGroupName: parsed.modelGroupName || "INFINITE_Build",
          actions: parsed.actions,
        }),
      });
    }

    const cleanReply = (
      parsed.reply || "Generated Roblox build instructions."
    ).replace(/\\n/g, "\n");

    return NextResponse.json({
      reply: cleanReply,
      actionsCount: parsed.actions?.length || 0,
    });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ reply: `Server Error: ${msg}` });
  }
}
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const homeUrl = ["https:/", "www." + "buildwithinfinite" + ".com"].join("/");
  const callbackUri = `${homeUrl}/api/auth/roblox/callback`;

  if (searchParams.get("login") === "1") {
    const clientId = process.env.ROBLOX_CLIENT_ID?.trim();
    if (!clientId) {
      return NextResponse.json(
        { error: "Missing ROBLOX_CLIENT_ID in Vercel" },
        { status: 500 }
      );
    }

    const authorizeBase = [
      "https:/",
      "apis." + "roblox" + ".com",
      "oauth",
      "v1",
      "authorize",
    ].join("/");

    const authUrl = new URL(authorizeBase);
    authUrl.searchParams.set("client_id", clientId);
    authUrl.searchParams.set("redirect_uri", callbackUri);
    authUrl.searchParams.set("scope", "openid profile");
    authUrl.searchParams.set("response_type", "code");
    authUrl.searchParams.set(
      "state",
      Math.random().toString(36).substring(2, 12)
    );

    return NextResponse.redirect(authUrl.toString());
  }

  const oauthCode = searchParams.get("code");
  if (oauthCode) {
    const clientId = process.env.ROBLOX_CLIENT_ID?.trim();
    const clientSecret = process.env.ROBLOX_CLIENT_SECRET?.trim();
    if (!clientId || !clientSecret) {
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
          code: oauthCode,
          redirect_uri: callbackUri,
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
  const rawKey = searchParams.get("key") || "default";
  const cleanKey = rawKey
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, "");

  const url =
    process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token =
    process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;

  if (!url || !token) {
    return NextResponse.json({ actions: [] });
  }

  const getRes = await fetch(`${url}/get/roblox_actions_${cleanKey}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  const data = await getRes.json();

  if (data.result) {
    await fetch(`${url}/del/roblox_actions_${cleanKey}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
    });
    const parsed = JSON.parse(data.result);
    if (Array.isArray(parsed)) {
      return NextResponse.json({
        modelGroupName: "INFINITE_Build",
        actions: parsed,
      });
    }
    return NextResponse.json(parsed);
  }

  return NextResponse.json({ actions: [] });
}

export async function PUT(req: Request) {
  try {
    const { syncKey, hierarchy } = (await req.json()) as {
      syncKey?: string;
      hierarchy?: string;
    };
    const url =
      process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
    const token =
      process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;

    const cleanKey = (syncKey || "default")
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9-]/g, "");

    if (url && token && hierarchy) {
      await fetch(`${url}/set/roblox_context_${cleanKey}`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: hierarchy.slice(0, 4000),
      });
    }
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false });
  }
}
