"use client";

import { useState, useRef, useEffect } from "react";

type Message = {
  role: "user" | "assistant";
  text: string;
  actionsCount?: number;
  modelUsed?: string;
};

type ChatSession = {
  id: string;
  title: string;
  messages: Message[];
  updatedAt: number;
};

const AI_MODELS = [
  {
    id: "infinite-fast",
    name: "INFINITE Fast",
    badge: "Llama 3.1 8B • Instant",
    desc: "Ultra-fast scripts & simple parts",
  },
  {
    id: "infinite-standard",
    name: "INFINITE Standard",
    badge: "Llama 3.3 70B • Balanced",
    desc: "Reliable Luau & multi-part builds",
  },
  {
    id: "infinite-pro",
    name: "INFINITE Pro",
    badge: "GPT-OSS 120B • Flagship",
    desc: "Deepest reasoning & complex systems",
  },
];

const QUICK_PROMPTS = [
  {
    title: "Create a Speed Sword",
    subtitle: "Neon Tool in StarterPack with +40 WalkSpeed",
    prompt:
      "Create a Roblox Tool named SpeedSword in StarterPack with a glowing neon blade part and a script that gives +40 WalkSpeed when equipped.",
  },
  {
    title: "Build an Obby Checkpoint",
    subtitle: "Stage leaderstats + spawn teleport",
    prompt:
      "Build a Roblox Obby stage system with a leaderstats Stage script in ServerScriptService and a glowing checkpoint pad in Workspace.",
  },
  {
    title: "Lava Kill Brick",
    subtitle: "Neon red part with PointLight that kills on touch",
    prompt:
      "Create a glowing red neon LavaPart in Workspace with a red PointLight and a script that kills any player who touches it.",
  },
  {
    title: "Coin Collector + UI",
    subtitle: "Spinning gold coins + ScreenGui counter",
    prompt:
      "Create a spinning gold Coin part in Workspace, a leaderstats Coins script, and a clean ScreenGui counter in StarterGui.",
  },
];

export default function Home() {
  const [showBuilder, setShowBuilder] = useState(false);
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [copiedIdx, setCopiedIdx] = useState<string | null>(null);
  const [syncKey, setSyncKey] = useState("INF-1000");
  const [keyCopied, setKeyCopied] = useState(false);
  const [modelTier, setModelTier] = useState("infinite-pro");

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("infinite_roblox_chats_v1");
      if (saved) {
        const parsed = JSON.parse(saved) as ChatSession[];
        setSessions(parsed);
        if (parsed.length > 0) setActiveId(parsed[0].id);
      }
      let savedKey = localStorage.getItem("infinite_sync_key");
      if (!savedKey) {
        savedKey = "INF-" + Math.floor(1000 + Math.random() * 9000);
        localStorage.setItem("infinite_sync_key", savedKey);
      }
      setSyncKey(savedKey);
    } catch {}
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem("infinite_roblox_chats_v1", JSON.stringify(sessions));
    } catch {}
  }, [sessions]);

  const activeSession = sessions.find((s) => s.id === activeId) || null;
  const messages = activeSession?.messages || [];

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, loading]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [input]);

  const handleNewChat = () => {
    setActiveId(null);
    setInput("");
  };

  const handleDeleteChat = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    setSessions((prev) => prev.filter((s) => s.id !== id));
    if (activeId === id) setActiveId(null);
  };

  const sendMessage = async (textToSend: string) => {
    if (!textToSend.trim() || loading) return;
    setShowBuilder(true);
    const cleanText = textToSend.trim();
    const currentModelName =
      AI_MODELS.find((m) => m.id === modelTier)?.name || "INFINITE Pro";

    const userMsg: Message = {
      role: "user",
      text: cleanText,
    };

    let targetId = activeId;
    let updatedMessages: Message[] = [];

    if (!targetId) {
      targetId = Date.now().toString();
      updatedMessages = [userMsg];
      setSessions((prev) => [
        {
          id: targetId!,
          title: cleanText.slice(0, 34) + (cleanText.length > 34 ? "..." : ""),
          messages: updatedMessages,
          updatedAt: Date.now(),
        },
        ...prev,
      ]);
      setActiveId(targetId);
    } else {
      const current = sessions.find((s) => s.id === targetId)?.messages || [];
      updatedMessages = [...current, userMsg];
      setSessions((prev) =>
        prev.map((s) =>
          s.id === targetId
            ? { ...s, messages: updatedMessages, updatedAt: Date.now() }
            : s
        )
      );
    }

    setInput("");
    setLoading(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: updatedMessages, syncKey, modelTier }),
      });
      const data = await res.json();
      const assistantMsg: Message = {
        role: "assistant",
        text: data.reply || "Sorry, something went wrong.",
        actionsCount: data.actionsCount || 0,
        modelUsed: currentModelName,
      };
      setSessions((prev) =>
        prev.map((s) =>
          s.id === targetId
            ? {
                ...s,
                messages: [...updatedMessages, assistantMsg],
                updatedAt: Date.now(),
              }
            : s
        )
      );
    } catch {
      setSessions((prev) =>
        prev.map((s) =>
          s.id === targetId
            ? {
                ...s,
                messages: [
                  ...updatedMessages,
                  { role: "assistant", text: "Error connecting to INFINITE AI." },
                ],
              }
            : s
        )
      );
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage(input);
    }
  };

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedIdx(id);
    setTimeout(() => setCopiedIdx(null), 1500);
  };

  const handleCopyKey = () => {
    navigator.clipboard.writeText(syncKey);
    setKeyCopied(true);
    setTimeout(() => setKeyCopied(false), 1500);
  };

  const renderMessageContent = (text: string, msgIdx: number) => {
    const parts = text.split(/(```[\s\(\S\)]*?```)/g);
    return parts.map((part, i) => {
      if (part.startsWith("```") && part.endsWith("```")) {
        const lines = part.slice(3, -3).split("\n");
        const lang = lines[0]?.trim() || "lua";
        const code = (lines[0]?.match(/^[a-zA-Z]+$/)
          ? lines.slice(1).join("\n")
          : lines.join("\n")
        ).trim();
        const codeId = `${msgIdx}-${i}`;
        return (
          <div
            key={i}
            className="my-3 rounded-xl overflow-hidden border border-neutral-700/80 bg-[#121215]"
          >
            <div className="px-3.5 py-1.5 bg-[#1b1b20] border-b border-neutral-800 flex items-center justify-between text-[11px] text-neutral-400 font-mono">
              <span>{lang || "luau"}</span>
              <button
                onClick={() => handleCopy(code, codeId)}
                className="text-emerald-400 hover:text-emerald-300 transition"
              >
                {copiedIdx === codeId ? "Copied Code!" : "Copy Code"}
              </button>
            </div>
            <pre className="p-3.5 text-xs font-mono text-emerald-300/95 overflow-x-auto leading-relaxed">
              {code}
            </pre>
          </div>
        );
      }
      return (
        <span key={i} className="whitespace-pre-wrap">
          {part}
        </span>
      );
    });
  };
  if (!showBuilder) {
    return (
      <div className="min-h-screen bg-[#0c0c0e] text-neutral-100 font-sans selection:bg-emerald-500/30">
        <header className="sticky top-0 z-30 border-b border-white/10 bg-[#0c0c0e]/80 backdrop-blur-xl">
          <div className="max-w-6xl mx-auto px-5 h-16 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <img
                src="/logo.png"
                alt="INFINITE"
                className="w-8 h-8 rounded-xl object-cover border border-white/15"
              />
              <span className="font-bold tracking-wider text-base text-white">
                INFINITE
              </span>
              <span className="hidden sm:inline-block text-[11px] px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                Studio Engine v1.0
              </span>
            </div>

            <nav className="hidden md:flex items-center gap-7 text-sm text-neutral-400">
              <a href="#features" className="hover:text-white transition">
                AI Tiers
              </a>
              <a href="#workflow" className="hover:text-white transition">
                Studio Sync
              </a>
              <button
                onClick={() => setShowBuilder(true)}
                className="hover:text-white transition"
              >
                Workspace
              </button>
            </nav>

            <button
              onClick={() => setShowBuilder(true)}
              className="px-4 py-2 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-black text-xs sm:text-sm font-semibold transition shadow-lg shadow-emerald-500/20"
            >
              Launch Builder &rarr;
            </button>
          </div>
        </header>

        <section className="relative overflow-hidden pt-16 pb-20 px-5">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(16,185,129,0.14),transparent_55%)] pointer-events-none" />
          <div className="max-w-4xl mx-auto text-center relative z-10">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/5 border border-white/10 text-xs text-emerald-300 mb-6">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              3 Speed &amp; Reasoning Tiers &bull; Live Studio Explorer Sync
            </div>

            <h1 className="text-4xl sm:text-6xl font-bold tracking-tight text-white leading-[1.1] mb-6">
              Build Roblox games at the{" "}
              <span className="bg-gradient-to-r from-emerald-300 via-teal-200 to-cyan-300 bg-clip-text text-transparent">
                speed of thought.
              </span>
            </h1>

            <p className="text-base sm:text-lg text-neutral-400 max-w-2xl mx-auto mb-9 leading-relaxed">
              Switch between instant and flagship AI engines. INFINITE scans
              your open Roblox Studio Explorer, writes clean Luau scripts, and
              spawns Tools, GUIs, and 3D Models directly into your game.
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3.5">
              <button
                onClick={() => setShowBuilder(true)}
                className="w-full sm:w-auto px-7 py-3.5 rounded-2xl bg-white hover:bg-neutral-200 text-black font-semibold text-sm transition shadow-xl"
              >
                Start Building Free &rarr;
              </button>
              <button
                onClick={() =>
                  sendMessage(
                    "Create a Roblox Tool named SpeedSword in StarterPack with a glowing neon blade part and a script that gives +40 WalkSpeed when equipped."
                  )
                }
                className="w-full sm:w-auto px-7 py-3.5 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 text-neutral-200 font-medium text-sm transition"
              >
                Try Live Demo Prompt
              </button>
            </div>
          </div>

          <div className="max-w-4xl mx-auto mt-14 rounded-2xl border border-white/10 bg-[#141417] shadow-2xl overflow-hidden">
            <div className="px-4 py-3 border-b border-white/10 bg-[#19191d] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-red-500/70" />
                <span className="w-3 h-3 rounded-full bg-yellow-500/70" />
                <span className="w-3 h-3 rounded-full bg-emerald-500/70" />
                <span className="ml-2 text-xs text-neutral-400 font-mono">
                  INFINITE Studio Bridge — Live Sync
                </span>
              </div>
              <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 font-medium">
                ● Private Key Sync
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-white/10">
              <div className="p-5 text-left">
                <div className="text-[11px] uppercase tracking-wider text-neutral-500 mb-2">
                  Creator Prompt
                </div>
                <div className="p-3.5 rounded-xl bg-white/5 text-sm text-neutral-200 mb-4">
                  &ldquo;Make a glowing neon SpeedSword that gives +40 WalkSpeed
                  when equipped.&rdquo;
                </div>
                <div className="text-[11px] uppercase tracking-wider text-neutral-500 mb-2">
                  Studio Actions Queued
                </div>
                <div className="space-y-2 text-xs font-mono">
                  <div className="p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-300">
                    + Create Tool &rarr; StarterPack.SpeedSword
                  </div>
                  <div className="p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-300">
                    + Create Script &rarr; SpeedSword.ToolScript
                  </div>
                </div>
              </div>

              <pre className="p-5 text-xs font-mono text-emerald-300/90 overflow-x-auto leading-relaxed bg-[#101013]">
{`local tool = script.Parent
local BOOST = 40

tool.Equipped:Connect(function()
    local char = tool.Parent
    local hum = char:FindFirstChild("Humanoid")
    if hum then
        hum.WalkSpeed += BOOST
    end
end)

tool.Unequipped:Connect(function()
    local char = tool.Parent
    local hum = char:FindFirstChild("Humanoid")
    if hum then
        hum.WalkSpeed -= BOOST
    end
end)`}
              </pre>
            </div>
          </div>
        </section>
        <section
          id="features"
          className="max-w-6xl mx-auto px-5 py-16 border-t border-white/10"
        >
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="p-6 rounded-2xl bg-[#141417] border border-white/10">
              <div className="text-emerald-400 font-mono text-xs mb-2">
                01 / 3 AI TIERS
              </div>
              <h3 className="text-lg font-semibold text-white mb-2">
                Fast, Standard &amp; Pro
              </h3>
              <p className="text-sm text-neutral-400 leading-relaxed">
                Pick INFINITE Fast for instant parts, INFINITE Standard for
                balanced scripting, or INFINITE Pro for complex game systems.
              </p>
            </div>

            <div className="p-6 rounded-2xl bg-[#141417] border border-white/10">
              <div className="text-emerald-400 font-mono text-xs mb-2">
                02 / WORKSPACE AWARE
              </div>
              <h3 className="text-lg font-semibold text-white mb-2">
                Live Explorer Context
              </h3>
              <p className="text-sm text-neutral-400 leading-relaxed">
                INFINITE scans your open Studio hierarchy so you can ask it to
                edit existing parts, fix scripts, and group builds cleanly.
              </p>
            </div>

            <div className="p-6 rounded-2xl bg-[#141417] border border-white/10">
              <div className="text-emerald-400 font-mono text-xs mb-2">
                03 / PRIVATE SYNC KEYS
              </div>
              <h3 className="text-lg font-semibold text-white mb-2">
                One-Click Studio Plugin
              </h3>
              <p className="text-sm text-neutral-400 leading-relaxed">
                Paste your personal Sync Key into the INFINITE Studio widget to
                spawn Tools, ScreenGuis, PointLights, and Models with full Undo.
              </p>
            </div>
          </div>
        </section>

        <footer
          id="workflow"
          className="border-t border-white/10 py-8 px-5 text-center text-xs text-neutral-500"
        >
          INFINITE AI &bull; buildwithinfinite.com
        </footer>
      </div>
    );
  }

  return (
    <main className="h-screen bg-[#171717] text-neutral-100 flex overflow-hidden font-sans">
      <aside
        className={`${
          sidebarOpen ? "w-64" : "w-0"
        } bg-[#111111] border-r border-neutral-800/80 transition-all duration-300 flex flex-col overflow-hidden shrink-0`}
      >
        <div className="p-3 flex items-center justify-between">
          <button
            onClick={handleNewChat}
            className="flex-1 flex items-center justify-between px-3 py-2.5 rounded-xl bg-neutral-800/70 hover:bg-neutral-800 text-sm font-medium text-neutral-100 transition"
          >
            <span className="flex items-center gap-2">
              <img
                src="/logo.png"
                alt="INFINITE"
                className="w-5 h-5 rounded-md object-cover"
              />
              New game build
            </span>
            <span className="text-neutral-400 text-base">+</span>
          </button>
        </div>

        <div className="px-3 pt-2 pb-1 text-[11px] font-medium uppercase tracking-wider text-neutral-500">
          Recent Builds
        </div>

        <nav className="flex-1 overflow-y-auto px-2 space-y-1">
          {sessions.length === 0 ? (
            <p className="text-xs text-neutral-500 px-3 py-4">
              Your Roblox build history will appear here.
            </p>
          ) : (
            sessions.map((session) => (
              <div
                key={session.id}
                onClick={() => setActiveId(session.id)}
                className={`group flex items-center justify-between px-3 py-2.5 rounded-xl text-sm cursor-pointer transition ${
                  session.id === activeId
                    ? "bg-neutral-800 text-white"
                    : "text-neutral-400 hover:bg-neutral-800/50 hover:text-neutral-200"
                }`}
              >
                <span className="truncate pr-2">{session.title}</span>
                <button
                  onClick={(e) => handleDeleteChat(e, session.id)}
                  className="opacity-0 group-hover:opacity-100 text-xs text-neutral-500 hover:text-red-400"
                >
                  ✕
                </button>
              </div>
            ))
          )}
        </nav>

        <div className="p-3 border-t border-neutral-800/80 flex items-center justify-between text-xs text-neutral-400">
          <button
            onClick={handleCopyKey}
            className="flex items-center gap-2 text-emerald-400 hover:text-emerald-300 font-mono transition"
            title="Click to copy your Studio Sync Key"
          >
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>{keyCopied ? "Copied!" : syncKey}</span>
          </button>
          <button
            onClick={() => setShowBuilder(false)}
            className="text-neutral-400 hover:text-white transition"
          >
            Home
          </button>
        </div>
      </aside>
      <section className="flex-1 flex flex-col h-full relative">
        <header className="h-14 px-4 flex items-center justify-between border-b border-neutral-800/80 bg-[#171717]/90 backdrop-blur gap-2">
          <div className="flex items-center gap-2 sm:gap-3">
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="p-2 rounded-lg text-neutral-400 hover:text-white hover:bg-neutral-800 transition"
              title="Toggle sidebar"
            >
              ☰
            </button>

            <select
              value={modelTier}
              onChange={(e) => setModelTier(e.target.value)}
              className="bg-[#212121] hover:bg-[#2a2a2a] text-xs sm:text-sm font-medium text-white border border-neutral-700/80 rounded-xl px-3 py-1.5 focus:outline-none focus:border-emerald-400 transition cursor-pointer"
              title="Choose AI Model Tier"
            >
              {AI_MODELS.map((m) => (
                <option key={m.id} value={m.id} className="bg-[#171717]">
                  {m.name} ({m.badge})
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleCopyKey}
              className="text-xs px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 font-mono transition"
              title="Paste this key into your Roblox Studio plugin"
            >
              {keyCopied ? "Copied Key!" : `Key: ${syncKey}`}
            </button>
            <button
              onClick={() => setShowBuilder(false)}
              className="hidden sm:inline-block text-xs px-3 py-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-300 transition"
            >
              &larr; Home
            </button>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto px-4 py-6">
          <div className="max-w-3xl mx-auto">
            {messages.length === 0 ? (
              <div className="min-h-[65vh] flex flex-col items-center justify-center text-center">
                <img
                  src="/logo.png"
                  alt="INFINITE Logo"
                  className="w-14 h-14 rounded-2xl mb-4 shadow-lg border border-neutral-800 object-cover"
                />
                <h1 className="text-2xl sm:text-3xl font-semibold text-white mb-2">
                  What are we building in Roblox today?
                </h1>
                <p className="text-sm text-neutral-400 max-w-md mb-8">
                  Paste your Sync Key (
                  <span className="text-emerald-400 font-mono">{syncKey}</span>)
                  into the INFINITE Studio plugin, pick an AI tier above, and
                  start building.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full max-w-2xl text-left">
                  {QUICK_PROMPTS.map((item, i) => (
                    <button
                      key={i}
                      onClick={() => sendMessage(item.prompt)}
                      className="p-4 rounded-2xl bg-[#212121] hover:bg-[#2a2a2a] border border-neutral-800/90 transition group"
                    >
                      <div className="text-sm font-medium text-neutral-100 group-hover:text-white mb-1">
                        {item.title}
                      </div>
                      <div className="text-xs text-neutral-400">
                        {item.subtitle}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-6">
                {messages.map((msg, idx) => (
                  <div
                    key={idx}
                    className={`flex gap-3 ${
                      msg.role === "user" ? "justify-end" : "justify-start"
                    }`}
                  >
                    {msg.role === "assistant" && (
                      <img
                        src="/logo.png"
                        alt="INFINITE"
                        className="w-8 h-8 rounded-xl border border-neutral-800 object-cover shrink-0 mt-1"
                      />
                    )}

                    <div
                      className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                        msg.role === "user"
                          ? "bg-[#2f2f2f] text-white"
                          : "bg-[#212121] border border-neutral-800/80 text-neutral-100"
                      }`}
                    >
                      <div>
                        {msg.role === "assistant"
                          ? renderMessageContent(msg.text, idx)
                          : msg.text}
                      </div>

                      {msg.role === "assistant" && (
                        <div className="mt-3 pt-2 border-t border-neutral-800/80 flex items-center justify-between gap-4 text-xs">
                          {msg.actionsCount && msg.actionsCount > 0 ? (
                            <span className="text-emerald-400 flex items-center gap-1.5 font-medium">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                              {msg.actionsCount} Studio action
                              {msg.actionsCount > 1 ? "s" : ""} queued ({syncKey})
                            </span>
                          ) : (
                            <span className="text-neutral-500">
                              {msg.modelUsed || "INFINITE AI"}
                            </span>
                          )}

                          <button
                            onClick={() => handleCopy(msg.text, `msg-${idx}`)}
                            className="text-neutral-400 hover:text-white transition"
                          >
                            {copiedIdx === `msg-${idx}` ? "Copied!" : "Copy All"}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ))}

                {loading && (
                  <div className="flex gap-3 items-center text-sm text-neutral-400">
                    <img
                      src="/logo.png"
                      alt="INFINITE"
                      className="w-8 h-8 rounded-xl border border-neutral-800 object-cover"
                    />
                    <div className="px-4 py-3 rounded-2xl bg-[#212121] border border-neutral-800/80 animate-pulse">
                      Generating Roblox Luau &amp; Studio actions...
                    </div>
                  </div>
                )}

                <div ref={bottomRef} />
              </div>
            )}
          </div>
        </div>

        <div className="p-4 bg-gradient-to-t from-[#171717] via-[#171717] to-transparent">
          <div className="max-w-3xl mx-auto">
            <div className="flex items-end gap-2 bg-[#212121] border border-neutral-700/80 rounded-2xl px-4 py-3 shadow-xl">
              <textarea
                ref={textareaRef}
                rows={1}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Describe a Roblox script, part, weapon, GUI, or game system..."
                className="flex-1 bg-transparent text-sm text-white placeholder-neutral-500 resize-none focus:outline-none max-h-40"
              />
              <button
                onClick={() => sendMessage(input)}
                disabled={!input.trim() || loading}
                className="px-3.5 py-1.5 rounded-xl bg-white text-black text-xs font-semibold hover:bg-neutral-200 disabled:opacity-40 disabled:cursor-not-allowed transition shrink-0"
              >
                Build
              </button>
            </div>
            <p className="text-[11px] text-neutral-500 text-center mt-2">
              INFINITE generates Roblox Luau scripts &amp; Studio objects. Review
              scripts before publishing.
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
