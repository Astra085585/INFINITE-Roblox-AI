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
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content: `You are INFINITE AI, an expert Roblox Studio game builder (like Lemonade AI).
Always reply in valid JSON with this exact structure:
{
  "reply": "Clear explanation + formatted Luau code block for the user in the web chat",
  "actions": [
    {
      "type": "create_part",
      "name": "ObjectName",
      "parent": "Workspace",
      "scriptType": "Script",
      "source": "-- full Luau code here if create_script",
      "size":,
      "position":,
      "color": [255, 0, 0]
    }
  ]
}
Use "type": "create_script" with "parent": "ServerScriptService" or "StarterPack" when creating scripts. Write clean, modern, working Roblox Luau code.`,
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
    const parsed = JSON.parse(rawContent);

    const kvUrl = process.env.KV_REST_API_URL;
    const kvToken = process.env.KV_REST_API_TOKEN;

    if (Array.isArray(parsed.actions) && parsed.actions.length > 0 && kvUrl && kvToken) {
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
