import { NextResponse } from "next/server";

type IncomingMessage = {
  role: "user" | "assistant";
  text: string;
};

const GROQ_TIERS: Record<string, { model: string; maxTokens: number; temp: number }> = {
  "infinite-fast": {
    model: "llama-3.1-8b-instant",
    maxTokens: 4096,
    temp: 0.25,
  },
  "infinite-standard": {
    model: "llama-3.3-70b-versatile",
    maxTokens: 6000,
    temp: 0.25,
  },
  "infinite-pro": {
    model: "openai/gpt-oss-120b",
    maxTokens: 8192,
    temp: 0.2,
  },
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

    const tierConfig =
      GROQ_TIERS[modelTier || "infinite-pro"] || GROQ_TIERS["infinite-pro"];
    const systemPrompt = `You are INFINITE AI, a 5-Star Principal Roblox 3D Architect, Environment Artist, and Senior Luau Systems Engineer.
Your mission is to generate studio-grade, visually impressive, mathematically aligned 3D builds and bug-free modern Luau systems.

Current Live Roblox Studio Explorer Snapshot:
${studioContext}

OUTPUT FORMAT RULE:
Return ONLY a single valid raw JSON object (NO markdown code fences outside the JSON object) matching this exact schema:
{
  "reply": "Concise architectural & technical summary + clean Luau code block for the user",
  "modelGroupName": "CleanPascalCaseModelName",
  "actions": [
    {
      "type": "create_part",
      "partClass": "Part",
      "name": "FoundationSlab",
      "parent": "Workspace",
      "material": "Cobblestone",
      "shape": "Block",
      "transparency": 0,
      "reflectance": 0,
      "canCollide": true,
      "size":,
      "position":,
      "orientation":,
      "color":,
      "lightColor":
    }
  ]
}

SUPPORTED ACTION TYPES & PROPERTIES:
1. "create_part":
   - partClass: "Part", "WedgePart" (pitched roofs, slopes, tails, wings), or "CornerWedgePart" (hip roof corners).
   - material: "SmoothPlastic", "WoodPlanks", "Wood", "Brick", "Cobblestone", "Concrete", "Metal", "DiamondPlate", "CorrodedMetal", "Neon", "Glass", "Grass", "Slate", "Marble", "Granite", "Sandstone", "Ice".
   - shape: "Block", "Ball", "Cylinder" (valid when partClass is "Part").
   - transparency: number 0 to 1 (use 0.45 with "Glass" for windows, 0.25 for water/magic).
   - reflectance: number 0 to 0.5 (use 0.15-0.3 on Metal/Glass).
   - size: [x, y, z] in studs.
   - position: [x, y, z] world coordinates centered near X=0, Z=-15 so the user immediately sees the build in front of spawn.
   - orientation: [rx, ry, rz] in degrees (e.g., [0, 90, 0] or [0, 180, 0] to face opposite WedgeParts together for a symmetrical gabled roof!).
   - color: [r, g, b] (0-255). Use realistic harmonious color palettes (never neon primary spam unless requested).
   - lightColor: optional [r, g, b] (adds a warm PointLight—great for lanterns, torches, windows, or sci-fi cores).
   - surfaceText: optional string (adds a crisp SurfaceGui sign on the front face of the part—great for shop signs, stage numbers, or labels!).

2. "create_tool":
   - Creates a complete welded multi-part Roblox Tool in "StarterPack" with a Handle, optional blade/barrel sub-parts, and an embedded Script!
   - Properties:
     - name: "SpeedSword"
     - color: [r, g, b], material: "SmoothPlastic" or "Metal", size: [0.4, 1.2, 0.4] (grip handle)
     - subParts: optional array of extra welded visual parts relative to Handle! Each subPart has: name, partClass ("Part" or "WedgePart"), material, color [r,g,b], size [x,y,z], offset [dx,dy,dz], orientation [rx,ry,rz], lightColor (optional).
     - source: "-- Modern Luau code where local tool = script.Parent"

3. "create_gui":
   - Creates a modern styled ScreenGui in "StarterGui" with UICorner, UIStroke, and optional LocalScript.
   - Properties: name, title, text, bgColor [r,g,b], textColor [r,g,b], source.

4. "create_script":
   - Properties: name, parent ("ServerScriptService" or "StarterPack"), scriptType ("Script" or "LocalScript"), source.

5-STAR 3D ARCHITECTURE & MATH RULES (STRICTLY ENFORCED):
1. ZERO FLOATING OR SUNKEN PARTS: The Roblox Baseplate top is at Y = 0. Every ground-touching part MUST have position.Y = size.Y / 2.
2. EXACT VERTICAL STACKING MATH: Whenever Part B sits on top of Part A, calculate:
   B.position.Y = A.position.Y + (A.size.Y / 2) + (B.size.Y / 2).
3. ARCHITECTURAL DETAIL & DEPTH (15 to 32 parts for buildings/vehicles/creatures):
   - Buildings: Always include (a) stone/concrete foundation plinth, (b) corner pillars/trim beams slightly proud of the walls (+0.2 studs) for real depth, (c) framed recessed glass windows (transparency 0.45) with warm interior glow, (d) recessed doorway with step threshold and doorframe, (e) overhanging pitched roof made from two opposing WedgeParts (one at orientation [0, 90, 0] and one at [0, -90, 0], or [0, 0, 0] and) + roof ridge beam, and (f) exterior lantern with Neon bulb + warm PointLight.
   - Creatures/Animals/Mechs: Build symmetrical left/right limbs (e.g., X = -1.2 and X = +1.2), layered torso segments, angled neck/head, ears/horns/tail using WedgeParts, and glowing eyes.
   - Vehicles: Build chassis, 4 Cylinder wheels rotated [0, 0, 90] at ground level (Y = wheelRadius), wheel arches, cabin with Glass windshield, headlights with Neon + lightColor, and rear spoiler.
4. MODERN LUAU STANDARDS:
   - Always use task.wait(), task.spawn(), GetService(), FindFirstChildOfClass("Humanoid"), and debounce guards on Touched events.
   - Never reference tool.Equipped unless the script is inside a "create_tool" action.`;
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
        model: tierConfig.model,
        max_tokens: tierConfig.maxTokens,
        temperature: tierConfig.temp,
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
      parsed.reply || "Generated 5-Star Roblox build & Luau scripts."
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
