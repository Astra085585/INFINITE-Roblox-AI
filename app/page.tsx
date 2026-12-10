"use client";

import { useState, useRef, useEffect } from "react";

type Message = {
  role: "user" | "assistant";
  text: string;
  actionsCount?: number;
};

type ChatSession = {
  id: string;
  title: string;
  messages: Message[];
  updatedAt: number;
};

const QUICK_PROMPTS = [
  {
    title: "Create a Speed Sword",
    subtitle: "Tool in StarterPack with +40 WalkSpeed",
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
    subtitle: "Neon red part that defeats players",
    prompt:
      "Create a glowing red neon LavaPart in Workspace with a script that kills any player who touches it.",
  },
  {
    title: "Coin Collector System",
    subtitle: "Spinning coins + leaderstats Coins",
    prompt:
      "Create a spinning gold Coin part in Workspace and a script that adds +10 Coins to the player's leaderstats when touched.",
  },
];

export default function Home() {
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);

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
    const cleanText = textToSend.trim();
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
        body: JSON.stringify({ messages: updatedMessages }),
      });
      const data = await res.json();
      const assistantMsg: Message = {
        role: "assistant",
        text: data.reply || "Sorry, something went wrong.",
        actionsCount: data.actionsCount || 0,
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

  const handleCopy = (text: string, idx: number) => {
    navigator.clipboard.writeText(text);
    setCopiedIdx(idx);
    setTimeout(() => setCopiedIdx(null), 1500);
  };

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

        <div className="p-3 border-t border-neutral-800/80 flex items-center gap-2.5 text-xs text-neutral-400">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          <span>INFINITE Roblox Studio AI</span>
        </div>
      </aside>
      <section className="flex-1 flex flex-col h-full relative">
        <header className="h-14 px-4 flex items-center justify-between border-b border-neutral-800/80 bg-[#171717]/90 backdrop-blur">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="p-2 rounded-lg text-neutral-400 hover:text-white hover:bg-neutral-800 transition"
              title="Toggle sidebar"
            >
              ☰
            </button>
            <div className="flex items-center gap-2">
              <span className="font-semibold text-sm tracking-wide">
                INFINITE
              </span>
              <span className="text-[11px] px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                Roblox Luau Engine
              </span>
            </div>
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
                  Describe any script, weapon, obby mechanic, or 3D system.
                  INFINITE writes the Luau code and queues it for Roblox Studio.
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
                      <div className="whitespace-pre-wrap">{msg.text}</div>

                      {msg.role === "assistant" && (
                        <div className="mt-3 pt-2 border-t border-neutral-800/80 flex items-center justify-between gap-4 text-xs">
                          {msg.actionsCount && msg.actionsCount > 0 ? (
                            <span className="text-emerald-400 flex items-center gap-1.5 font-medium">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                              {msg.actionsCount} Studio action
                              {msg.actionsCount > 1 ? "s" : ""} queued for sync
                            </span>
                          ) : (
                            <span className="text-neutral-500">
                              Luau Assistant
                            </span>
                          )}

                          <button
                            onClick={() => handleCopy(msg.text, idx)}
                            className="text-neutral-400 hover:text-white transition"
                          >
                            {copiedIdx === idx ? "Copied!" : "Copy"}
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
                placeholder="Describe a Roblox script, part, weapon, or game system..."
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
