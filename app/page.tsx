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

type RobloxUser = {
  userId: string;
  username: string;
  avatar?: string;
};

const AI_MODELS = [
  {
    id: "infinite-fast",
    name: "INFINITE Fast",
    badge: "8B • Instant",
    dot: "bg-sky-400",
    desc: "Sub-second responses for parts, colors & quick scripts",
  },
  {
    id: "infinite-standard",
    name: "INFINITE Standard",
    badge: "70B • Balanced",
    dot: "bg-amber-400",
    desc: "Clean Luau gameplay mechanics, tools & UI systems",
  },
  {
    id: "infinite-pro",
    name: "INFINITE Pro",
    badge: "120B • Flagship",
    dot: "bg-emerald-400",
    desc: "Deepest reasoning, full maps & multi-script architecture",
  },
];

const QUICK_PROMPTS = [
  {
    tag: "WEAPON SYSTEM",
    title: "Neon Speed Sword",
    subtitle: "StarterPack Tool + glowing blade + +40 WalkSpeed script",
    prompt:
      "Create a Roblox Tool named SpeedSword in StarterPack with a glowing neon blade part and a script that gives +40 WalkSpeed when equipped.",
  },
  {
    tag: "GAMEPLAY LOOP",
    title: "Obby Stage & Checkpoint",
    subtitle: "Leaderstats Stage tracker + glowing spawn pad",
    prompt:
      "Build a Roblox Obby stage system with a leaderstats Stage script in ServerScriptService and a glowing checkpoint pad in Workspace.",
  },
  {
    tag: "HAZARD & VFX",
    title: "Lava Kill Brick + Light",
    subtitle: "Neon red hazard with PointLight & instant touch kill",
    prompt:
      "Create a glowing red neon LavaPart in Workspace with a red PointLight and a script that kills any player who touches it.",
  },
  {
    tag: "ECONOMY + UI",
    title: "Coin Collector & HUD",
    subtitle: "Spinning gold coins + leaderstats + ScreenGui counter",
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
  const [robloxUser, setRobloxUser] = useState<RobloxUser | null>(null);
  const [guestKey, setGuestKey] = useState("INF-1000");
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

      const cookieMatch = document.cookie
        .split("; ")
        .find((row) => row.startsWith("infinite_roblox_user="));
      if (cookieMatch) {
        const rawVal = decodeURIComponent(cookieMatch.split("=")[1]);
        const userObj = JSON.parse(rawVal) as RobloxUser;
        if (userObj && userObj.userId) {
          setRobloxUser(userObj);
          setShowBuilder(true);
        }
      }

      let savedKey = localStorage.getItem("infinite_sync_key");
      if (!savedKey) {
        savedKey = "INF-" + Math.floor(1000 + Math.random() * 9000);
        localStorage.setItem("infinite_sync_key", savedKey);
      }
      setGuestKey(savedKey);
    } catch {}
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem("infinite_roblox_chats_v1", JSON.stringify(sessions));
    } catch {}
  }, [sessions]);

  const activeSyncKey = robloxUser ? `RBX-${robloxUser.userId}` : guestKey;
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

  const handleLogout = () => {
    document.cookie = "infinite_roblox_user=; path=/; max-age=0";
    setRobloxUser(null);
  };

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
        body: JSON.stringify({
          messages: updatedMessages,
          syncKey: activeSyncKey,
          modelTier,
        }),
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
    navigator.clipboard.writeText(activeSyncKey);
    setKeyCopied(true);
    setTimeout(() => setKeyCopied(false), 1500);
  };

  const renderMessageContent = (text: string, msgIdx: number) => {
    const parts = text.split(/(```[\s\(\S\)]*?```)/g);
    return parts.map((part, i) => {
      if (part.startsWith("```") && part.endsWith("```")) {
        const lines = part.slice(3, -3).split("\n");
        const lang = lines[0]?.trim() || "luau";
        const code = (lines[0]?.match(/^[a-zA-Z]+$/)
          ? lines.slice(1).join("\n")
          : lines.join("\n")
        ).trim();
        const codeId = `${msgIdx}-${i}`;
        return (
          <div
            key={i}
            className="my-3.5 rounded-xl overflow-hidden border border-white/10 bg-[#09090b] shadow-inner"
          >
            <div className="px-4 py-2 bg-white/[0.03] border-b border-white/[0.07] flex items-center justify-between text-[11px] font-mono">
              <div className="flex items-center gap-2 text-neutral-400">
                <span className="w-2 h-2 rounded-full bg-emerald-400/80" />
                <span>{lang || "luau"}</span>
              </div>
              <button
                onClick={() => handleCopy(code, codeId)}
                className="px-2.5 py-0.5 rounded-md bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 border border-emerald-500/20 transition"
              >
                {copiedIdx === codeId ? "Copied!" : "Copy Luau"}
              </button>
            </div>
            <pre className="p-4 text-xs font-mono text-emerald-200/95 overflow-x-auto leading-relaxed">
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
      <div className="min-h-screen bg-[#070709] bg-grid-pattern text-neutral-100 font-sans selection:bg-emerald-500/30">
        <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#070709]/75 backdrop-blur-2xl">
          <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="relative">
                <div className="absolute -inset-0.5 rounded-xl bg-gradient-to-tr from-emerald-500 to-cyan-400 opacity-50 blur-sm" />
                <img
                  src="/logo.png"
                  alt="INFINITE"
                  className="relative w-8 h-8 rounded-xl object-cover border border-white/20"
                />
              </div>
              <span className="font-bold tracking-widest text-sm text-white">
                INFINITE
              </span>
              <span className="hidden sm:inline-flex items-center gap-1.5 text-[11px] px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-300 border border-emerald-500/25 font-medium">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                Studio Sync 2.0
              </span>
            </div>

            <nav className="hidden md:flex items-center gap-8 text-xs font-medium uppercase tracking-wider text-neutral-400">
              <a href="#workflow" className="hover:text-white transition">
                Workflow
              </a>
              <a href="#models" className="hover:text-white transition">
                AI Engines
              </a>
              <button
                onClick={() => setShowBuilder(true)}
                className="hover:text-white transition"
              >
                IDE Workspace
              </button>
            </nav>

            <div className="flex items-center gap-3">
              {robloxUser ? (
                <button
                  onClick={() => setShowBuilder(true)}
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-400 to-teal-300 hover:brightness-110 text-black text-xs sm:text-sm font-semibold transition shadow-lg shadow-emerald-500/20"
                >
                  Open Studio (@{robloxUser.username}) &rarr;
                </button>
              ) : (
                <>
                  <button
                    onClick={() => setShowBuilder(true)}
                    className="hidden sm:inline-block px-3.5 py-2 rounded-xl text-neutral-300 hover:text-white text-xs font-medium transition"
                  >
                    Guest Mode
                  </button>
                  <a
                    href="/api/chat?login=1"
                    className="px-4 py-2 rounded-xl bg-white hover:bg-neutral-200 text-black text-xs sm:text-sm font-semibold transition shadow-lg shadow-white/10"
                  >
                    Sign in with Roblox
                  </a>
                </>
              )}
            </div>
          </div>
        </header>

        <section className="relative overflow-hidden pt-20 pb-24 px-6">
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[780px] h-[380px] bg-gradient-to-b from-emerald-500/20 via-cyan-500/10 to-transparent blur-3xl pointer-events-none" />

          <div className="max-w-4xl mx-auto text-center relative z-10">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/[0.04] border border-white/10 text-xs text-neutral-300 mb-7 backdrop-blur-md">
              <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-semibold text-[10px]">
                NEW
              </span>
              <span>Zero-config Roblox OAuth 2.0 + Live Explorer Context</span>
            </div>

            <h1 className="text-4xl sm:text-6xl md:text-7xl font-bold tracking-tight text-white leading-[1.06] mb-6">
              Ship Roblox games at the{" "}
              <span className="bg-gradient-to-r from-emerald-300 via-teal-200 to-cyan-300 bg-clip-text text-transparent">
                speed of thought.
              </span>
            </h1>

            <p className="text-base sm:text-lg text-neutral-400 max-w-2xl mx-auto mb-10 leading-relaxed">
              Your AI co-pilot wired directly into Roblox Studio. Generate
              production Luau scripts, Tools, ScreenGuis, and 3D Models—and
              sync them into your place in one click.
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <a
                href="/api/chat?login=1"
                className="w-full sm:w-auto px-8 py-4 rounded-2xl bg-gradient-to-r from-emerald-400 to-teal-300 hover:brightness-110 text-black font-semibold text-sm transition shadow-2xl shadow-emerald-500/25"
              >
                Sign in with Roblox &rarr;
              </a>
              <button
                onClick={() => setShowBuilder(true)}
                className="w-full sm:w-auto px-8 py-4 rounded-2xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-white font-medium text-sm transition backdrop-blur-md"
              >
                Launch AI Workspace
              </button>
            </div>
          </div>

          <div className="max-w-5xl mx-auto mt-16 rounded-2xl border border-white/10 bg-[#0d0d11]/90 backdrop-blur-2xl shadow-[0_25px_90px_-15px_rgba(16,185,129,0.18)] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-white/[0.08] bg-white/[0.02] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-rose-500/80" />
                <span className="w-3 h-3 rounded-full bg-amber-400/80" />
                <span className="w-3 h-3 rounded-full bg-emerald-400/80" />
                <span className="ml-3 text-xs text-neutral-400 font-mono">
                  INFINITE IDE &bull; Live Studio Bridge
                </span>
              </div>
              <div className="flex items-center gap-2 text-[11px] px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-emerald-300 font-mono">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                Connected to Roblox Studio
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-white/[0.08]">
              <div className="lg:col-span-5 p-6 text-left flex flex-col justify-between bg-white/[0.01]">
                <div>
                  <div className="text-[11px] font-mono uppercase tracking-wider text-emerald-400 mb-2">
                    01. Prompt in Plain English
                  </div>
                  <div className="p-4 rounded-xl bg-white/[0.04] border border-white/[0.08] text-sm text-neutral-200 mb-6">
                    &ldquo;Build a neon SpeedSword in StarterPack that grants +40
                    WalkSpeed when equipped.&rdquo;
                  </div>

                  <div className="text-[11px] font-mono uppercase tracking-wider text-cyan-400 mb-2">
                    02. Instant Studio Explorer Tree
                  </div>
                  <div className="space-y-2 text-xs font-mono">
                    <div className="p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 flex items-center justify-between">
                      <span>StarterPack.SpeedSword</span>
                      <span className="text-[10px] opacity-75">Tool</span>
                    </div>
                    <div className="p-2.5 rounded-lg bg-white/[0.03] border border-white/[0.07] text-neutral-300 flex items-center justify-between">
                      <span>└─ Handle (Neon)</span>
                      <span className="text-[10px] text-neutral-500">Part</span>
                    </div>
                    <div className="p-2.5 rounded-lg bg-white/[0.03] border border-white/[0.07] text-neutral-300 flex items-center justify-between">
                      <span>└─ ToolScript</span>
                      <span className="text-[10px] text-neutral-500">Script</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-7 p-6 bg-[#08080a] text-left">
                <div className="flex items-center justify-between text-[11px] font-mono text-neutral-500 mb-3">
                  <span>SpeedSword.ToolScript (Luau)</span>
                  <span className="text-emerald-400">Cmd+Z Undo Ready</span>
                </div>
                <pre className="text-xs font-mono text-emerald-300/95 overflow-x-auto leading-relaxed">
{`local tool = script.Parent
local SPEED_BONUS = 40

tool.Equipped:Connect(function()
    local character = tool.Parent
    local humanoid = character and character:FindFirstChildOfClass("Humanoid")
    if humanoid then
        humanoid.WalkSpeed += SPEED_BONUS
    end
end)

tool.Unequipped:Connect(function()
    local character = tool.Parent
    local humanoid = character and character:FindFirstChildOfClass("Humanoid")
    if humanoid then
        humanoid.WalkSpeed -= SPEED_BONUS
    end
end)`}
                </pre>
              </div>
            </div>
          </div>
        </section>
        <section
          id="workflow"
          className="max-w-6xl mx-auto px-6 py-20 border-t border-white/[0.08]"
        >
          <div className="text-center max-w-2xl mx-auto mb-14">
            <div className="text-xs font-mono uppercase tracking-widest text-emerald-400 mb-2">
              HOW IT WORKS
            </div>
            <h2 className="text-3xl sm:text-4xl font-bold text-white">
              From idea to playable Studio build in 10 seconds
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="p-7 rounded-2xl bg-[#0d0d11]/80 border border-white/[0.08] hover:border-emerald-500/30 transition">
              <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-mono text-sm font-bold flex items-center justify-center mb-4">
                1
              </div>
              <h3 className="text-lg font-semibold text-white mb-2">
                Sign in with Roblox
              </h3>
              <p className="text-sm text-neutral-400 leading-relaxed">
                Authenticate with official Roblox OAuth 2.0 so your web workspace
                automatically pairs with your Roblox Studio account.
              </p>
            </div>

            <div className="p-7 rounded-2xl bg-[#0d0d11]/80 border border-white/[0.08] hover:border-emerald-500/30 transition">
              <div className="w-9 h-9 rounded-xl bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 font-mono text-sm font-bold flex items-center justify-center mb-4">
                2
              </div>
              <h3 className="text-lg font-semibold text-white mb-2">
                Open INFINITE Studio Plugin
              </h3>
              <p className="text-sm text-neutral-400 leading-relaxed">
                Click Connect Roblox Account inside Roblox Studio. Zero manual
                keys, zero copy-pasting scripts into Explorer.
              </p>
            </div>

            <div className="p-7 rounded-2xl bg-[#0d0d11]/80 border border-white/[0.08] hover:border-emerald-500/30 transition">
              <div className="w-9 h-9 rounded-xl bg-teal-500/15 border border-teal-500/30 text-teal-300 font-mono text-sm font-bold flex items-center justify-center mb-4">
                3
              </div>
              <h3 className="text-lg font-semibold text-white mb-2">
                Prompt, Spawn &amp; Iterate
              </h3>
              <p className="text-sm text-neutral-400 leading-relaxed">
                Ask INFINITE to create weapons, UIs, or full obbies—or inspect
                and fix scripts already inside your open game.
              </p>
            </div>
          </div>
        </section>

        <section
          id="models"
          className="max-w-6xl mx-auto px-6 py-20 border-t border-white/[0.08]"
        >
          <div className="text-center max-w-2xl mx-auto mb-14">
            <div className="text-xs font-mono uppercase tracking-widest text-cyan-400 mb-2">
              MULTI-TIER AI ENGINES
            </div>
            <h2 className="text-3xl sm:text-4xl font-bold text-white">
              Choose the right engine for every task
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {AI_MODELS.map((m) => (
              <div
                key={m.id}
                className="p-7 rounded-2xl bg-[#0d0d11]/90 border border-white/[0.08] flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <span className="inline-flex items-center gap-2 text-xs font-mono text-neutral-300">
                      <span className={`w-2 h-2 rounded-full ${m.dot}`} />
                      {m.badge}
                    </span>
                  </div>
                  <h3 className="text-xl font-bold text-white mb-2">{m.name}</h3>
                  <p className="text-sm text-neutral-400 leading-relaxed mb-6">
                    {m.desc}
                  </p>
                </div>
                <button
                  onClick={() => {
                    setModelTier(m.id);
                    setShowBuilder(true);
                  }}
                  className="w-full py-2.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-xs font-semibold text-white transition"
                >
                  Build with {m.name} &rarr;
                </button>
              </div>
            ))}
          </div>
        </section>

        <footer className="border-t border-white/[0.08] py-10 px-6 text-center text-xs text-neutral-500 flex flex-col sm:flex-row items-center justify-between max-w-6xl mx-auto gap-4">
          <div className="flex items-center gap-2">
            <img src="/logo.png" alt="INFINITE" className="w-5 h-5 rounded" />
            <span>INFINITE AI &bull; buildwithinfinite.com</span>
          </div>
          <div className="flex items-center gap-6">
            <a href="/privacy" className="hover:text-neutral-300 transition">
              Privacy Policy
            </a>
            <a href="/terms" className="hover:text-neutral-300 transition">
              Terms of Service
            </a>
          </div>
        </footer>
      </div>
    );
  }

  return (
    <main className="h-screen bg-[#0a0a0d] text-neutral-100 flex overflow-hidden font-sans">
      <aside
        className={`${
          sidebarOpen ? "w-68" : "w-0"
        } bg-[#070709] border-r border-white/[0.08] transition-all duration-300 flex flex-col overflow-hidden shrink-0`}
      >
        <div className="p-3.5">
          <button
            onClick={handleNewChat}
            className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.09] border border-white/[0.08] text-sm font-medium text-white transition"
          >
            <span className="flex items-center gap-2.5">
              <img
                src="/logo.png"
                alt="INFINITE"
                className="w-5 h-5 rounded-md object-cover"
              />
              New Game Build
            </span>
            <span className="text-emerald-400 text-base font-bold">+</span>
          </button>
        </div>

        <div className="px-4 pt-2 pb-1.5 text-[10px] font-mono uppercase tracking-widest text-neutral-500">
          Project History
        </div>

        <nav className="flex-1 overflow-y-auto px-2.5 space-y-1">
          {sessions.length === 0 ? (
            <p className="text-xs text-neutral-600 px-3 py-4">
              Your Roblox build sessions will appear here.
            </p>
          ) : (
            sessions.map((session) => (
              <div
                key={session.id}
                onClick={() => setActiveId(session.id)}
                className={`group flex items-center justify-between px-3 py-2.5 rounded-xl text-xs sm:text-sm cursor-pointer transition ${
                  session.id === activeId
                    ? "bg-white/[0.08] text-white border border-white/[0.08]"
                    : "text-neutral-400 hover:bg-white/[0.04] hover:text-neutral-200"
                }`}
              >
                <span className="truncate pr-2">{session.title}</span>
                <button
                  onClick={(e) => handleDeleteChat(e, session.id)}
                  className="opacity-0 group-hover:opacity-100 text-xs text-neutral-500 hover:text-rose-400"
                >
                  ✕
                </button>
              </div>
            ))
          )}
        </nav>

        <div className="p-3.5 border-t border-white/[0.08] flex items-center justify-between text-xs text-neutral-400">
          {robloxUser ? (
            <div className="flex items-center gap-2 truncate">
              <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
              <span className="text-emerald-300 font-medium truncate">
                @{robloxUser.username}
              </span>
            </div>
          ) : (
            <a
              href="/api/chat?login=1"
              className="text-emerald-400 hover:text-emerald-300 font-medium"
            >
              Sign in with Roblox
            </a>
          )}
          {robloxUser ? (
            <button
              onClick={handleLogout}
              className="text-neutral-500 hover:text-rose-400 transition"
            >
              Log out
            </button>
          ) : (
            <button
              onClick={() => setShowBuilder(false)}
              className="text-neutral-400 hover:text-white transition"
            >
              Home
            </button>
          )}
        </div>
      </aside>
      <section className="flex-1 flex flex-col h-full relative bg-grid-pattern">
        <header className="h-14 px-4 flex items-center justify-between border-b border-white/[0.08] bg-[#0a0a0d]/80 backdrop-blur-xl gap-2">
          <div className="flex items-center gap-2.5">
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="p-2 rounded-lg text-neutral-400 hover:text-white hover:bg-white/[0.06] transition"
              title="Toggle sidebar"
            >
              ☰
            </button>

            <select
              value={modelTier}
              onChange={(e) => setModelTier(e.target.value)}
              className="bg-[#131318] hover:bg-[#1a1a22] text-xs sm:text-sm font-medium text-white border border-white/10 rounded-xl px-3 py-1.5 focus:outline-none focus:border-emerald-400 transition cursor-pointer"
            >
              {AI_MODELS.map((m) => (
                <option key={m.id} value={m.id} className="bg-[#0d0d11]">
                  {m.name} ({m.badge})
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            {robloxUser ? (
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-xs text-emerald-300 font-medium">
                {robloxUser.avatar && (
                  <img
                    src={robloxUser.avatar}
                    alt={robloxUser.username}
                    className="w-4 h-4 rounded-full"
                  />
                )}
                <span>@{robloxUser.username}</span>
              </div>
            ) : (
              <>
                <a
                  href="/api/chat?login=1"
                  className="text-xs px-3.5 py-1.5 rounded-xl bg-white hover:bg-neutral-200 text-black font-semibold transition"
                >
                  Sign in with Roblox
                </a>
                <button
                  onClick={handleCopyKey}
                  className="hidden md:inline-block text-xs px-2.5 py-1.5 rounded-xl bg-white/[0.05] border border-white/10 text-neutral-300 font-mono"
                >
                  {keyCopied ? "Copied!" : activeSyncKey}
                </button>
              </>
            )}
            <button
              onClick={() => setShowBuilder(false)}
              className="hidden sm:inline-block text-xs px-3 py-1.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-neutral-300 transition"
            >
              &larr; Home
            </button>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto px-4 py-8">
          <div className="max-w-3xl mx-auto">
            {messages.length === 0 ? (
              <div className="min-h-[65vh] flex flex-col items-center justify-center text-center">
                <div className="relative mb-5">
                  <div className="absolute -inset-1 rounded-2xl bg-gradient-to-tr from-emerald-500 to-cyan-400 opacity-40 blur-md" />
                  <img
                    src="/logo.png"
                    alt="INFINITE Logo"
                    className="relative w-14 h-14 rounded-2xl border border-white/15 object-cover"
                  />
                </div>
                <h1 className="text-2xl sm:text-4xl font-bold tracking-tight text-white mb-2.5">
                  {robloxUser
                    ? `Ready to build, @${robloxUser.username}`
                    : "What are we building in Roblox today?"}
                </h1>
                <p className="text-sm text-neutral-400 max-w-md mb-9">
                  {robloxUser
                    ? "Your Roblox account is linked live. Click Connect Roblox Account in Studio and pick a starter below."
                    : "Sign in with Roblox for 1-click automatic Studio sync, or test right away with a starter prompt."}
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 w-full max-w-2xl text-left">
                  {QUICK_PROMPTS.map((item, i) => (
                    <button
                      key={i}
                      onClick={() => sendMessage(item.prompt)}
                      className="p-4 rounded-2xl bg-[#111116]/90 hover:bg-[#17171f] border border-white/[0.08] hover:border-emerald-500/30 transition group backdrop-blur-md"
                    >
                      <div className="text-[10px] font-mono tracking-wider text-emerald-400 mb-1">
                        {item.tag}
                      </div>
                      <div className="text-sm font-semibold text-neutral-100 group-hover:text-white mb-1">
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
                    className={`flex gap-3.5 ${
                      msg.role === "user" ? "justify-end" : "justify-start"
                    }`}
                  >
                    {msg.role === "assistant" && (
                      <img
                        src="/logo.png"
                        alt="INFINITE"
                        className="w-8 h-8 rounded-xl border border-white/10 object-cover shrink-0 mt-1"
                      />
                    )}

                    <div
                      className={`max-w-[85%] rounded-2xl px-4 py-3.5 text-sm leading-relaxed ${
                        msg.role === "user"
                          ? "bg-gradient-to-br from-emerald-500/20 to-teal-500/15 border border-emerald-500/25 text-white"
                          : "bg-[#111116]/95 border border-white/[0.08] text-neutral-100 shadow-lg"
                      }`}
                    >
                      <div>
                        {msg.role === "assistant"
                          ? renderMessageContent(msg.text, idx)
                          : msg.text}
                      </div>

                      {msg.role === "assistant" && (
                        <div className="mt-3 pt-2.5 border-t border-white/[0.07] flex items-center justify-between gap-4 text-xs">
                          {msg.actionsCount && msg.actionsCount > 0 ? (
                            <span className="text-emerald-400 flex items-center gap-1.5 font-medium">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                              {msg.actionsCount} Studio action
                              {msg.actionsCount > 1 ? "s" : ""} synced to{" "}
                              {robloxUser ? `@${robloxUser.username}` : activeSyncKey}
                            </span>
                          ) : (
                            <span className="text-neutral-500 font-mono text-[11px]">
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
                  <div className="flex gap-3.5 items-center text-sm text-neutral-400">
                    <img
                      src="/logo.png"
                      alt="INFINITE"
                      className="w-8 h-8 rounded-xl border border-white/10 object-cover"
                    />
                    <div className="px-4 py-3 rounded-2xl bg-[#111116] border border-white/[0.08] animate-pulse text-emerald-300/90">
                      Synthesizing Luau &amp; Studio objects...
                    </div>
                  </div>
                )}

                <div ref={bottomRef} />
              </div>
            )}
          </div>
        </div>

        <div className="p-4 bg-gradient-to-t from-[#070709] via-[#070709]/95 to-transparent">
          <div className="max-w-3xl mx-auto">
            <div className="flex items-end gap-2.5 bg-[#111116]/95 border border-white/15 focus-within:border-emerald-400/60 rounded-2xl px-4 py-3 shadow-2xl backdrop-blur-xl transition">
              <textarea
                ref={textareaRef}
                rows={1}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Describe any Roblox weapon, GUI, obby, or 3D build..."
                className="flex-1 bg-transparent text-sm text-white placeholder-neutral-500 resize-none focus:outline-none max-h-40"
              />
              <button
                onClick={() => sendMessage(input)}
                disabled={!input.trim() || loading}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-400 to-teal-300 text-black text-xs font-bold hover:brightness-110 disabled:opacity-35 disabled:cursor-not-allowed transition shrink-0 shadow-md shadow-emerald-500/20"
              >
                Build &uarr;
              </button>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
