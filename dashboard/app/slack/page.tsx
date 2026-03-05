"use client";
import React, { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";

// ── Nav items ─────────────────────────────────────────────────────────────────
const MENU_ITEMS = [
  { label: "Dashboard", path: "/", icon: <DashboardIcon /> },
  { label: "Exercises",  path: "/exercises", icon: <DumbbellIcon /> },
  { label: "Slack",      path: "/slack", icon: <SlackIcon /> },
  { label: "Slack DMs", path: "/slack/dms", icon: <SlackDMIcon /> },

];

// ── Types ─────────────────────────────────────────────────────────────────────
interface SlackMessage {
  ts: string;
  text: string;
  username?: string;
  user?: string;
  bot_id?: string;
}

export default function SlackPage() {
  const router = useRouter();

  const [message,  setMessage]  = useState("");
  const [messages, setMessages] = useState<SlackMessage[]>([]);
  const [loading,  setLoading]  = useState(false);
  const [fetching, setFetching] = useState(true);
  const [showNav,  setShowNav]  = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(true);
  const [error,    setError]    = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  // ── Date strip (identical to other pages) ────────────────────────────────────
  const generateDateStrip = () => {
    const days  = ["S", "M", "T", "W", "Th", "F", "S"];
    const today = new Date();
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(today);
      d.setDate(today.getDate() - (6 - i));
      return {
        day:      days[d.getDay()],
        date:     d.getDate(),
        isToday:  d.toDateString() === today.toDateString(),
      };
    });
  };
  const dateStrip = generateDateStrip();

  // ── Fetch & send ──────────────────────────────────────────────────────────────
  const fetchMessages = async () => {
    try {
      const res = await fetch("/api/slack-messages");
      if (!res.ok) throw new Error("Failed to fetch");
      const data: SlackMessage[] = await res.json();
      setMessages(data);
      setError(null);
    } catch (err) {
      console.error("Fetch error:", err);
      setError("Could not load messages");
    } finally {
      setFetching(false);
    }
  };

  const sendMessage = async () => {
    if (!message.trim()) return;
    setLoading(true);
    try {
      const response = await fetch("/api/slack-messages", {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({ text: message }),
      });
      const data = await response.json();
      if (data.ok) {
        setMessage("");
        setTimeout(fetchMessages, 800);
      } else {
        setError("Failed to send: " + data.error);
      }
    } catch (err) {
      setError("Error sending message");
    }
    setLoading(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendMessage(); }
  };

  useEffect(() => {
    fetchMessages();
    const interval = setInterval(fetchMessages, 10000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // ── Helpers ───────────────────────────────────────────────────────────────────
  const fmtTime = (ts: string) =>
    new Date(parseFloat(ts) * 1000).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

  const fmtDate = (ts: string) =>
    new Date(parseFloat(ts) * 1000).toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" });

  const grouped: { date: string; msgs: SlackMessage[] }[] = [];
  messages.forEach((m) => {
    const d    = fmtDate(m.ts);
    const last = grouped[grouped.length - 1];
    if (last && last.date === d) last.msgs.push(m);
    else grouped.push({ date: d, msgs: [m] });
  });

  const isAdminMsg = (msg: SlackMessage) => !!msg.bot_id;

  return (
    <div className={`min-h-screen h-screen overflow-hidden flex flex-col ${isDarkMode ? "bg-[#0B1F35] text-white" : "bg-gray-50 text-gray-900"}`}>

      {/* ── SIDE NAV — matches home & exercises ───────────────────────────────── */}
      <div className={`fixed inset-y-0 left-0 transform ${showNav ? "translate-x-0" : "-translate-x-full"}
        ${isDarkMode ? "bg-[#0B1F35] text-white" : "bg-white text-gray-900"}
        w-[240px] z-50 transition-transform duration-300 border-r
        ${isDarkMode ? "border-gray-700" : "border-gray-200"} shadow-2xl`}>
        <div className="p-6 flex justify-between items-center">
          <h1 className="text-xl font-bold tracking-wider text-[#3B82F6]">CYMRON</h1>
          <button onClick={() => setShowNav(false)} className="hover:opacity-70"><CloseIcon /></button>
        </div>
        <nav className="mt-4">
          <ul>
            {MENU_ITEMS.map((item, i) => (
              <li key={i} className={`border-b ${isDarkMode ? "border-gray-700/50" : "border-gray-100"}`}>
                <button
                  onClick={() => { router.push(item.path); setShowNav(false); }}
                  className={`flex items-center w-full py-6 px-8 transition-colors ${isDarkMode ? "hover:bg-white/5" : "hover:bg-gray-50"}`}
                >
                  <span className={`mr-4 ${isDarkMode ? "text-gray-400" : "text-gray-500"}`}>{item.icon}</span>
                  <span className={`text-lg font-medium ${isDarkMode ? "text-white" : "text-gray-900"}`}>{item.label}</span>
                </button>
              </li>
            ))}
          </ul>
        </nav>
      </div>

      {showNav && <div className="fixed inset-0 bg-black/50 z-40" onClick={() => setShowNav(false)} />}

      {/* ── HEADER — matches home & exercises exactly ─────────────────────────── */}
      <div className={`px-4 md:px-6 pt-4 pb-3 shrink-0 ${isDarkMode ? "bg-[#0B1F35] text-white" : "bg-white text-gray-900"}`}>
        <div className="flex flex-col lg:flex-row lg:items-center gap-4 border-b border-gray-700/50 pb-4 relative">

          {/* Left: menu + toggle + title + avatar */}
          <div className="flex items-center justify-between w-full lg:w-auto">
            <div className="flex items-center">
              <button onClick={() => setShowNav(true)} className="mr-4 p-2 hover:bg-white/10 rounded-lg">
                <MenuIcon />
              </button>
              <div className={`flex items-center border ${isDarkMode ? "border-white/10 bg-[#0F1D3C]" : "border-gray-300 bg-gray-200"} rounded-full px-1`}>
                <button onClick={() => setIsDarkMode(true)}  className={`p-1 rounded-full ${isDarkMode ? "bg-white text-gray-900" : "text-gray-500"}`}><MoonIcon /></button>
                <button onClick={() => setIsDarkMode(false)} className={`p-1 rounded-full ${!isDarkMode ? "bg-white text-gray-900" : "text-white/50"}`}><SunIcon /></button>
              </div>
              <div className="ml-4">
                <p className="text-lg lg:text-xl font-bold tracking-wider uppercase">Team Channel</p>
                <p className="text-[10px] opacity-50 tracking-widest uppercase">Broadcast to all clients</p>
              </div>
            </div>
            <div className="h-10 w-10 lg:h-12 lg:w-12 rounded-full bg-gray-600 overflow-hidden relative lg:ml-6">
              <Image src="/cymron.png" alt="Profile" fill style={{ objectFit: "cover" }} />
            </div>
          </div>

          {/* Centre: date strip — absolute centred */}
          <div className="absolute left-1/2 -translate-x-1/2 hidden lg:flex">
            <div className="flex space-x-1">
              {dateStrip.map((item, idx) => (
                <div
                  key={idx}
                  className={`flex flex-col items-center justify-center w-[30px] h-[58px] rounded-full ${
                    item.isToday
                      ? isDarkMode ? "bg-gray-700" : "bg-gray-200"
                      : isDarkMode ? "border border-gray-600" : "border border-gray-300"
                  }`}
                >
                  <span className={`text-[10px] opacity-70 ${isDarkMode ? "text-white" : "text-gray-600"}`}>{item.day}</span>
                  <div className={`w-6 h-6 flex items-center justify-center mt-1 ${item.isToday ? "bg-[#DD3333] rounded-full" : ""}`}>
                    <span className={`text-xs font-bold ${isDarkMode || item.isToday ? "text-white" : "text-gray-800"}`}>{item.date}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Right: DMs button */}
          <div className="hidden lg:flex lg:ml-auto">
            <button
              onClick={() => router.push("/slack/dms")}
              className="flex items-center gap-2 px-4 py-2 bg-[#DD3333] hover:bg-[#c02020] text-white text-xs font-bold rounded-xl transition-all uppercase tracking-widest"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                  d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
              </svg>
              Direct Messages
            </button>
          </div>

        </div>
      </div>
      {/* ── END HEADER ─────────────────────────────────────────────────────────── */}

      {/* ── MAIN CONTENT ─────────────────────────────────────────────────────── */}
      <div className="flex-1 flex flex-col min-h-0 max-w-4xl w-full mx-auto px-4 md:px-6 py-4 gap-4">

        {/* Error banner */}
        {error && (
          <div className={`flex items-center justify-between px-4 py-2.5 rounded-xl text-sm border ${isDarkMode ? "bg-red-900/20 border-red-500/30 text-red-300" : "bg-red-50 border-red-200 text-red-600"}`}>
            <span>{error}</span>
            <button onClick={() => setError(null)} className="ml-3 opacity-60 hover:opacity-100">✕</button>
          </div>
        )}

        {/* Message list */}
        <div className="flex-1 overflow-y-auto space-y-6 [&::-webkit-scrollbar]:hidden">

          {fetching ? (
            <div className="flex flex-col items-center justify-center h-full gap-3">
              <svg className="w-6 h-6 animate-spin text-[#DD3333]" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
              <p className={`text-sm ${isDarkMode ? "text-white/40" : "text-gray-400"}`}>Loading messages…</p>
            </div>
          ) : grouped.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-center py-20">
              <div className={`w-16 h-16 rounded-2xl flex items-center justify-center mb-4 border ${isDarkMode ? "bg-white/[0.04] border-white/[0.06]" : "bg-gray-100 border-gray-200"}`}>
                <svg className="w-8 h-8 text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
                    d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                </svg>
              </div>
              <p className={`text-sm ${isDarkMode ? "text-white/30" : "text-gray-400"}`}>No messages yet. Send the first one!</p>
            </div>
          ) : (
            grouped.map(({ date, msgs }) => (
              <div key={date}>
                {/* Date separator */}
                <div className="flex items-center gap-3 mb-4">
                  <div className={`flex-1 h-px ${isDarkMode ? "bg-white/[0.06]" : "bg-gray-200"}`} />
                  <span className={`text-[11px] font-bold uppercase tracking-widest ${isDarkMode ? "text-white/30" : "text-gray-400"}`}>{date}</span>
                  <div className={`flex-1 h-px ${isDarkMode ? "bg-white/[0.06]" : "bg-gray-200"}`} />
                </div>

                <div className="space-y-3">
                  {msgs.map((msg) => {
                    const isAdmin = isAdminMsg(msg);
                    const name    = msg.username || "Member";
                    const initial = name.charAt(0).toUpperCase();

                    return (
                      <div key={msg.ts} className={`flex items-end gap-2.5 ${isAdmin ? "justify-end" : "justify-start"}`}>

                        {/* Avatar left (non-admin) */}
                        {!isAdmin && (
                          <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-cyan-400 flex items-center justify-center text-xs font-bold text-white shrink-0">
                            {initial}
                          </div>
                        )}

                        <div className={`flex flex-col max-w-[68%] ${isAdmin ? "items-end" : "items-start"}`}>
                          {!isAdmin && (
                            <span className={`text-[11px] mb-1 ml-1 ${isDarkMode ? "text-white/40" : "text-gray-400"}`}>{name}</span>
                          )}
                          <div className={`px-4 py-2.5 rounded-2xl text-sm leading-relaxed break-words ${
                            isAdmin
                              ? "bg-[#DD3333] text-white rounded-br-md"
                              : isDarkMode
                                ? "bg-gray-700/50 border border-white/10 text-gray-200 rounded-bl-md"
                                : "bg-white border border-gray-200 text-gray-800 rounded-bl-md"
                          }`}>
                            {msg.text}
                          </div>
                          <span className={`text-[10px] mt-1 mx-1 ${isDarkMode ? "text-white/30" : "text-gray-400"}`}>
                            {fmtTime(msg.ts)}
                          </span>
                        </div>

                        {/* Avatar right (admin) */}
                        {isAdmin && (
                          <div className="w-8 h-8 rounded-full bg-[#DD3333] flex items-center justify-center text-xs font-bold text-white shrink-0">
                            A
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))
          )}

          <div ref={bottomRef} />
        </div>

        {/* ── Message input ─────────────────────────────────────────────────── */}
        <div className={`shrink-0 rounded-2xl overflow-hidden border ${isDarkMode ? "bg-gray-700/50 border-white/10" : "bg-white border-gray-200"}`}>
          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Type a message to the team channel… (Enter to send)"
            rows={3}
            className={`w-full bg-transparent px-5 pt-4 pb-2 text-sm outline-none resize-none ${isDarkMode ? "text-white placeholder-white/20" : "text-gray-900 placeholder-gray-400"}`}
          />
          <div className={`flex items-center justify-between px-4 py-3 border-t ${isDarkMode ? "border-white/10" : "border-gray-100"}`}>
            <span className={`text-[10px] uppercase tracking-widest ${isDarkMode ? "text-white/30" : "text-gray-400"}`}>
              Sent to all clients via Slack
            </span>
            <button
              onClick={sendMessage}
              disabled={loading || !message.trim()}
              className="flex items-center gap-2 px-5 py-2 bg-[#DD3333] hover:bg-[#c02020]
                disabled:bg-white/[0.06] disabled:text-gray-600 disabled:cursor-not-allowed
                text-white text-xs font-bold rounded-xl transition-all uppercase tracking-widest border border-[#FF4444]/20"
            >
              {loading ? (
                <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
              ) : (
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                </svg>
              )}
              {loading ? "Sending…" : "Send"}
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}

// ── Icons ─────────────────────────────────────────────────────────────────────
function DashboardIcon() {
  return (
    <svg width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
      <path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z" />
    </svg>
  );
}
function DumbbellIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M6.5 7h11M6 17h12M6 4v16M18 4v16M4 7h2v10H4zM18 7h2v10h-2z" />
    </svg>
  );
}
function SlackIcon() {
  return (
    <svg width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round"
        d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
    </svg>
  );
}
function MenuIcon() {
  return (
    <svg width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
      <path d="M4 6h16M4 12h16M4 18h16" />
    </svg>
  );
}
function CloseIcon() {
  return (
    <svg width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
      <path d="M6 18L18 6M6 6l12 12" />
    </svg>
  );
}
function MoonIcon() {
  return (
    <svg width="14" height="14" fill="currentColor" viewBox="0 0 20 20">
      <path d="M17.293 13.293A8 8 0 016.707 2.707a8.001 8.001 0 1010.586 10.586z" />
    </svg>
  );
}
function SunIcon() {
  return (
    <svg width="14" height="14" fill="currentColor" viewBox="0 0 20 20">
      <path fillRule="evenodd" d="M10 2a1 1 0 011 1v1a1 1 0 11-2 0V3a1 1 0 011-1zm4 8a4 4 0 11-8 0 4 4 0 018 0z" clipRule="evenodd" />
    </svg>
  );
}
function SlackDMIcon() {
  return (
    <svg width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round"
        d="M17 8h2a2 2 0 012 2v6a2 2 0 01-2 2h-2v3l-4-3H9a2 2 0 01-2-2v-1" />
      <path strokeLinecap="round" strokeLinejoin="round"
        d="M3 4h11a2 2 0 012 2v6a2 2 0 01-2 2H9l-4 3V6a2 2 0 012-2z" />
    </svg>
  );
}