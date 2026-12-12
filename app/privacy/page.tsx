export default function PrivacyPage() {
  return (
    <main className="min-h-screen bg-[#0c0c0e] text-neutral-200 px-6 py-16 max-w-3xl mx-auto font-sans">
      <h1 className="text-3xl font-bold text-white mb-4">
        Privacy Policy — INFINITE AI
      </h1>
      <p className="text-sm text-neutral-400 mb-6">Last updated: December 2026</p>
      <div className="space-y-4 text-sm leading-relaxed text-neutral-300">
        <p>
          INFINITE AI (buildwithinfinite.com) uses Roblox OAuth 2.0 solely to
          verify your Roblox User ID and username so generated Luau scripts and
          Studio objects sync securely to your own Roblox Studio session.
        </p>
        <p>
          We never ask for your Roblox password, Robux balance, or inventory,
          and you can disconnect INFINITE AI anytime in Roblox Account Settings
          &rarr; Security &rarr; Connected Apps.
        </p>
      </div>
    </main>
  );
}
