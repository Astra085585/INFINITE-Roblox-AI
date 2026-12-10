import { NextResponse } from "next/server";

type IncomingMessage = {
  role: "user" | "assistant";
  text: string;
};

// Temporary in-memory queue for Roblox Studio plugin sync
export let latestRobloxActions: any[] = [];

export async function POST(req: Request) {
  try {
    const { messages } = (await req.json()) as { messages: IncomingMessage[] };
    const groqKey = process.env.GROQ_API_KEY?.trim();

    if (!groqKey) {
      return NextResponse.json({
        reply: "Missing GROQ_API_KEY in .env.local",
      });
    }

    const res = await fetch("https://groq.com", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${groqKey}`,
      },
      body: JSON.stringify({
        model: "llama-3.3-70b-versatile",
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
      "type": "create_part" | "create_script",
      "name": "ObjectName",
      "parent": "Workspace" | "ServerScriptService" | "StarterPack",
      "scriptType": "Script" | "LocalScript",
      "source": "-- full Luau code here if create_script",
      "size":,
      "position":,
      "color": [255, 0, 0]
    }
  ]
}
Write clean, modern, working Roblox Luau code.`,
          },
          ...messages.map((m) => ({
            role: m.role === "assistant" ? "assistant" : "user",
            content: m.text,
          })),
        ],
      }),
    });

    const data = await res.json();

    if (!res.ok) {
      return NextResponse.json({
        reply: `Groq Error: ${data.error?.message || JSON.stringify(data)}`,
      });
    }

    const rawContent = data.choices?.[0]?.message?.content || "{}";
    const parsed = JSON.parse(rawContent);

    // Queue actions so Roblox Studio Plugin can pull and build them
    if (Array.isArray(parsed.actions) && parsed.actions.length > 0) {
      latestRobloxActions = parsed.actions;
    }

    return NextResponse.json({
      reply: parsed.reply || "Generated Roblox build instructions.",
      actionsCount: parsed.actions?.length || 0,
    });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({
      reply: `Server Error: ${msg}`,
    });
  }
}
