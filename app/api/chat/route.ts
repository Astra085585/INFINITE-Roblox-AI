import { NextResponse } from "next/server";

type IncomingMessage = {
  role: "user" | "assistant";
  text: string;
};

export async function POST(req: Request) {
  try {
    const { messages } = (await req.json()) as { messages: IncomingMessage[] };
    const groqKey = process.env.GROQ_API_KEY?.trim();

    if (!groqKey) {
      return NextResponse.json({
        reply: "Missing GROQ_API_KEY in environment variables.",
      });
    }

    const endpoint = [
      "https:/",
      "api." + "groq" + ".com",
      "openai",
      "v1",
      "chat",
      "completions",
    ].join("/");

    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${groqKey}`,
      },
      body: JSON.stringify({
        model: "openai/gpt-oss-120b",
        max_tokens: 4096,
        temperature: 0.3,
        messages: [
          {
            role: "system",
            content: `You are INFINITE AI, an expert Roblox Studio game builder (like Lemonade AI).
Return ONLY a single raw JSON object (no markdown fences outside the JSON) with this exact structure:
{
  "reply": "Clear explanation + formatted Luau code block for the user",
  "actions": [
    {
      "type": "create_part",
      "name": "PartName",
      "parent": "Workspace",
      "material": "Neon",
      "shape": "Block",
      "canCollide": true,
      "size":,
      "position":,
      "color": [255, 215, 0]
    }
  ]
}
Supported action types:
1. "create_part": properties name, parent ("Workspace"), material ("SmoothPlastic", "Neon", "Grass", "Wood", "Brick"), shape ("Block", "Ball", "Cylinder"), canCollide (boolean), size [x,y,z], position [x,y,z], color [r,g,b].
2. "create_tool": creates a Roblox Tool in "StarterPack" with a Handle part and an inside Script! Properties: name, color [r,g,b], material ("Neon"), size, source ("-- Luau script where local tool = script.Parent").
3. "create_script": properties name, parent ("ServerScriptService" or "StarterPack"), scriptType ("Script" or "LocalScript"), source ("-- Luau code").
CRITICAL RULES:
- Never connect tool.Equipped unless script.Parent is a Tool (use "create_tool").
- For coin/collectible systems, spawn coins at Y = 3 above the baseplate and make sure the script checks hit.Parent:FindFirstChild("Humanoid") and uses game:GetService("Players"):GetPlayerFromCharacter(hit.Parent).
- Keep actions under 15 items so JSON always finishes cleanly.`,
          },
          ...messages.map((m) => ({
            role: m.role === "assistant" ? "assistant" : "user",
            content: m.text,
          })),
        ],
      }),
    });

    const rawText = await res.text();
    let data: any;
    try {
      data = JSON.parse(rawText);
    } catch {
      return NextResponse.json({
        reply: `API Response Error (${res.status}): ${rawText.slice(0, 150)}`,
      });
    }

    if (!res.ok) {
      return NextResponse.json({
        reply: `Groq Error: ${data.error?.message || JSON.stringify(data)}`,
      });
    }

    const rawContent = data.choices?.[0]?.message?.content || "{}";
    const jsonMatch = rawContent.match(/\{[\s\S]*\}/);
    let parsed: any = {};

    try {
      parsed = JSON.parse(jsonMatch ? jsonMatch[0] : rawContent);
    } catch {
      return NextResponse.json({
        reply: rawContent,
        actionsCount: 0,
      });
    }

    const kvUrl =
      process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
    const kvToken =
      process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;

    if (
      Array.isArray(parsed.actions) &&
      parsed.actions.length > 0 &&
      kvUrl &&
      kvToken
    ) {
      await fetch(`${kvUrl}/set/latest_roblox_actions`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${kvToken}`,
        },
        body: JSON.stringify(parsed.actions),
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
    return NextResponse.json({
      reply: `Server Error: ${msg}`,
    });
  }
}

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
