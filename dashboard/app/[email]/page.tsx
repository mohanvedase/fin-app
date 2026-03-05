"use client";

import { useEffect, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import Image from "next/image";
import API_BASE_URL from "@/config";

// ── Shared menu items ─────────────────────────────────────────────────────
const MENU_ITEMS = [
  { label: "Dashboard", path: "/",        icon: "🏠" },
  { label: "Overview",  path: "/",        icon: "📊" },
  { label: "Energy",    path: "/energy",  icon: "⚡" },
  { label: "Macro",     path: "/macro",   icon: "🥗" },
  { label: "Body Composition",   path: "/report", icon: "📋" },
  { label: "Workout",   path: "/program", icon: "🏋️" },
];

// ── Types ─────────────────────────────────────────────────────────────────
interface ClientData {
  full_name: string;
  email: string;
  weight: number;
  height: number;
  age: number;
  body_fat: number;
  hip_circumference: number;
  waist_circumference: number;
  sleep_hours: number;
  sleep_quality: string;
  latest_steps: number;
  tee: number;
  goal1: string;
  goal2: string;
  goal3: string;
  created_at: string;
  measurement_system: string;
  profile_image?: string;
  current_program?: string;
  step_logs?: { steps: number }[];
  circumference_logs?: { waist: number; hip: number }[];
}

export default function ClientOverview() {
  const params = useParams();
  const router = useRouter();
  const email = decodeURIComponent(params.email as string);

  const [client, setClient] = useState<ClientData | null>(null);
  const [loading, setLoading] = useState(true);
  const [isDarkMode, setIsDarkMode] = useState(true);
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [showNav, setShowNav] = useState(false);

  // ── Fetch ───────────────────────────────────────────────────────────────
  useEffect(() => {
    let mounted = true;
    const fetchData = async () => {
      if (!email) return;
      try {
        setLoading(true);
        const res = await fetch(`${API_BASE_URL}/intake/${email}`);
        if (!res.ok) { setLoading(false); return; }
        const data = await res.json();
        if (!mounted) return;

        const rawGoals = data.goals || "";
        const goalList = rawGoals.split(",").map((g: string) => g.trim()).filter(Boolean);

        let displayWaist = data.waist;
        let displayHip = data.hip;
        if ((!displayWaist || displayWaist === 0) && data.circumference_logs?.length > 0) {
          displayWaist = data.circumference_logs[0].waist;
          displayHip   = data.circumference_logs[0].hip;
        }

        setClient({
          ...data,
          waist_circumference: displayWaist,
          hip_circumference: displayHip,
          tee: data.tee || 0,
          goal1: goalList[0] || "No specific goal",
          goal2: goalList[1] || "",
          goal3: goalList[2] || "",
          latest_steps: data.step_logs?.length > 0 ? data.step_logs[0].steps : 0,
        });
      } catch (err) {
        console.error("Fetch error:", err);
      } finally {
        if (mounted) setLoading(false);
      }
    };
    fetchData();
    return () => { mounted = false; };
  }, [email]);

  // ── Date strip ──────────────────────────────────────────────────────────
  const generateDateStrip = () => {
    const days = ["S", "M", "T", "W", "Th", "F", "S"];
    const today = new Date();
    return Array.from({ length: 7 }, (_, i) => {
      const date = new Date(today);
      date.setDate(today.getDate() - (6 - i));
      return {
        day: days[date.getDay()],
        date: date.getDate(),
        fullDate: new Date(date),
        isSelected: date.toDateString() === selectedDate.toDateString(),
      };
    });
  };

  if (loading) return (
    <div className="min-h-screen bg-[#07172C] flex items-center justify-center text-white">
      <div className="text-center space-y-3">
        <div className="w-10 h-10 border-2 border-[#DD3333]/30 border-t-[#DD3333] rounded-full animate-spin mx-auto" />
        <p className="text-sm text-gray-400">Loading profile for {email}…</p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#07172C] text-white relative">

      {/* ── MAIN CONTENT ─────────────────────────────────────────────────── */}
      <div className="flex flex-col h-screen overflow-hidden lg:mr-[500px]">

        {/* ── TOP BAR ──────────────────────────────────────────────────── */}
        <header className="flex items-center justify-between px-6 pt-5 pb-4 shrink-0 border-b border-white/[0.06]">
          {/* Left */}
          <div className="flex items-center gap-4">
            <button
              onClick={() => setShowNav(!showNav)}
              className="w-9 h-9 flex items-center justify-center rounded-xl bg-white/[0.06] hover:bg-white/10 transition-colors"
            >
              <svg className="w-5 h-5 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>

            {/* Dark/Light toggle */}
            <div className="flex items-center bg-[#0F1D3C] border border-white/10 rounded-full px-1.5 py-0.5">
              <button
                onClick={() => setIsDarkMode(true)}
                className={`p-1.5 rounded-full transition-colors ${isDarkMode ? "bg-white text-gray-800" : "text-white/60"}`}
              >
                <svg width="14" height="14" fill="currentColor" viewBox="0 0 20 20">
                  <path d="M17.293 13.293A8 8 0 016.707 2.707a8.001 8.001 0 1010.586 10.586z" />
                </svg>
              </button>
              <button
                onClick={() => setIsDarkMode(false)}
                className={`p-1.5 rounded-full transition-colors ${!isDarkMode ? "bg-white text-gray-800" : "text-white/60"}`}
              >
                <svg width="14" height="14" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M10 2a1 1 0 011 1v1a1 1 0 11-2 0V3a1 1 0 011-1zm4 8a4 4 0 11-8 0 4 4 0 018 0z" clipRule="evenodd" />
                </svg>
              </button>
            </div>
          </div>

          {/* Centre: date strip */}
          <div className="hidden lg:flex space-x-1 lg:space-x-2 items-center">
            {generateDateStrip().map((item, idx) => (
              <button
                key={idx}
                onClick={() => setSelectedDate(item.fullDate)}
                className={`flex flex-col items-center justify-center w-[34px] h-[60px] rounded-full transition-all ${
                  item.isSelected
                    ? "bg-[#616A77]/50 border border-transparent"
                    : "bg-transparent border border-white/10 hover:border-white/30"
                }`}
              >
                <span className="text-[10px] font-medium text-white/60 mb-1">{item.day}</span>
                <div className={`flex items-center justify-center w-7 h-7 ${item.isSelected ? "bg-[#DD3333] rounded-full shadow-md" : ""}`}>
                  <span className={`text-sm ${item.isSelected ? "font-bold text-white" : "text-white/90"}`}>
                    {item.date}
                  </span>
                </div>
              </button>
            ))}
          </div>

          {/* Right: spacer to balance header */}
          <div className="w-9" />
        </header>

        {/* ── SCROLLABLE GRID ──────────────────────────────────────────── */}
        <div className="flex-1 overflow-y-auto px-4 lg:px-6 pb-20 [&::-webkit-scrollbar]:hidden">
          <div className="grid grid-cols-12 gap-3 mt-4">

            {/* Sleep */}
            <div className="col-span-12 sm:col-span-6 bg-white/[0.07] backdrop-blur-xl rounded-2xl p-4 cursor-pointer shadow-xl transition-transform hover:scale-[1.02] border border-white/[0.05]">
              <div className="flex items-center gap-1 font-semibold text-sm text-gray-300 mb-2">
                Sleep <ArrowIcon />
              </div>
              <div className="flex justify-between items-center">
                <div>
                  <div className="flex items-end">
                    <span className="text-3xl font-bold">{client?.sleep_hours || "0"}</span>
                    <span className="text-xs mb-1 ml-1 text-gray-400">hr</span>
                  </div>
                  <div className="text-[9px] text-gray-500 mt-1">Sleep Hours</div>
                </div>
                <div className="text-right">
                  <div className="text-xl font-semibold capitalize">{client?.sleep_quality || "N/A"}</div>
                  <div className="text-[9px] text-gray-500">Quality</div>
                </div>
              </div>
            </div>

            {/* Weight */}
            <div className="col-span-12 sm:col-span-6 bg-white/[0.07] backdrop-blur-xl rounded-2xl p-4 cursor-pointer shadow-xl transition-transform hover:scale-[1.02] border border-white/[0.05]">
              <div className="flex items-center gap-1 font-semibold text-sm text-gray-300 mb-2">
                Weight <ArrowIcon />
              </div>
              <div className="flex items-end">
                <span className="text-3xl font-bold">{client?.weight || "0.0"}</span>
                <span className="text-xs mb-1 ml-1 text-gray-400">
                  {client?.measurement_system === "metric" ? "Kg" : "Lbs"}
                </span>
              </div>
            </div>

            {/* Nutrition */}
            <div className="col-span-12 bg-white/[0.07] backdrop-blur-xl rounded-2xl p-5 cursor-pointer shadow-xl transition-transform hover:scale-[1.01] border border-white/[0.05]">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2 font-semibold text-base">🥗 Nutrition</div>
                <div className="text-xs text-gray-400 bg-white/10 px-2 py-1 rounded-lg">Daily Goals</div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  { label: "Protein", color: "from-red-600 to-red-400", target: `${(parseFloat(String(client?.weight || 0)) * 2.2).toFixed(1)}g`, textColor: "text-red-200" },
                  { label: "Fat",     color: "from-yellow-600 to-yellow-400", target: `${(parseFloat(String(client?.weight || 0)) * 0.8).toFixed(1)}g`, textColor: "text-yellow-200" },
                  { label: "Carbs",   color: "from-blue-600 to-blue-400", target: `${(parseFloat(String(client?.weight || 0)) * 3.5).toFixed(1)}g`, textColor: "text-blue-200" },
                  { label: "Calories", color: "from-green-600 to-green-400", target: `${(parseFloat(String(client?.weight || 0)) * 30).toFixed(0)}`, textColor: "text-green-200" },
                ].map(({ label, color, target, textColor }) => (
                  <div key={label} className="bg-black/20 rounded-xl p-4 border border-white/5">
                    <div className="flex justify-between items-center mb-2">
                      <span className={`text-sm font-medium ${textColor}`}>{label}</span>
                      <span className="text-[10px] text-gray-400">Target: {target}</span>
                    </div>
                    <div className="text-2xl font-bold mb-3">0.0<span className="text-sm ml-1 font-normal text-gray-400">{label === "Calories" ? "kcal" : "g"}</span></div>
                    <div className="h-2 w-full bg-gray-700/50 rounded-full overflow-hidden">
                      <div className={`h-full bg-gradient-to-r ${color} rounded-full`} style={{ width: "0%" }} />
                    </div>
                    <div className="text-right text-[10px] text-gray-400 mt-1">0%</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Steps */}
            <div className="col-span-12 sm:col-span-6 bg-white/[0.07] backdrop-blur-xl rounded-2xl p-4 cursor-pointer shadow-xl transition-transform hover:scale-[1.02] border border-white/[0.05]">
              <div className="flex items-center gap-1 font-semibold text-sm text-gray-300 mb-2">
                Steps <ArrowIcon />
              </div>
              <div className="text-3xl font-bold">{client?.latest_steps || "0"}</div>
              <div className="text-[10px] text-gray-500 mt-1">10,000 Step Target</div>
            </div>

            {/* Mood */}
            <div className="col-span-12 sm:col-span-6 bg-white/[0.07] backdrop-blur-xl rounded-2xl p-4 cursor-pointer shadow-xl transition-transform hover:scale-[1.02] border border-white/[0.05]">
              <div className="flex items-center gap-1 font-semibold text-sm text-gray-300 mb-2">
                Mood <ArrowIcon />
              </div>
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl flex items-center justify-center bg-blue-500/20">
                  <span className="text-2xl">😊</span>
                </div>
                <div>
                  <div className="text-xl font-semibold">Calm</div>
                  <div className="text-[10px] text-gray-500">Current Status</div>
                </div>
              </div>
            </div>

            {/* Energy */}
            <div className="col-span-12 sm:col-span-6 bg-white/[0.07] backdrop-blur-xl rounded-2xl p-4 cursor-pointer shadow-xl transition-transform hover:scale-[1.02] border border-white/[0.05]">
              <div className="flex items-center gap-1 font-semibold text-sm text-gray-300 mb-2">
                Energy (TEE) <ArrowIcon />
              </div>
              <div className="flex items-end">
                <span className="text-3xl font-bold">{Math.round(client?.tee || 0)}</span>
                <span className="text-xs mb-1 ml-1 text-gray-400">kcal/day</span>
              </div>
            </div>

            {/* Program */}
            <div className="col-span-12 sm:col-span-6 bg-white/[0.07] backdrop-blur-xl rounded-2xl p-4 cursor-pointer shadow-xl transition-transform hover:scale-[1.02] border border-white/[0.05]">
              <div className="flex items-center gap-1 font-semibold text-sm text-gray-300 mb-2">
                Program <ArrowIcon />
              </div>
              <div className="text-lg font-semibold">{client?.current_program || "No program assigned"}</div>
            </div>
          </div>
        </div>
      </div>

      {/* ── RIGHT SIDEBAR (fixed, desktop) ───────────────────────────────── */}
      <div className="hidden lg:flex fixed top-0 right-0 h-full w-[500px] flex-col bg-[#0D1E31] border-l border-[#1F3247] pt-0 overflow-y-auto shadow-2xl [&::-webkit-scrollbar]:hidden">
        {/* Profile card */}
        <div className="p-5 border-b border-white/[0.06]">
          <div className="flex items-center gap-4 bg-white/[0.05] rounded-2xl p-4">
            <div className="h-16 w-16 rounded-full overflow-hidden bg-gray-700 relative shrink-0">
              <Image src={client?.profile_image || "/User.png"} alt="Profile" fill style={{ objectFit: "cover" }} />
            </div>
            <div>
              <div className="text-lg font-bold">{client?.full_name || "Unknown"}</div>
              <div className="text-xs text-gray-400">{client?.email}</div>
            </div>
          </div>
        </div>

        <div className="flex-1 px-5 pb-8 space-y-5 pt-5">
          {/* Payment */}
          <div>
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">Payment Status</p>
            <div className="bg-white/[0.05] rounded-2xl p-4 flex justify-between items-center border border-white/[0.06]">
              <span className="font-bold text-xl text-green-400">Active</span>
              <div className="text-right">
                <div className="text-xs text-gray-400">Joined</div>
                <div className="text-sm font-medium">
                  {client?.created_at ? new Date(client.created_at).toLocaleDateString() : "N/A"}
                </div>
              </div>
            </div>
          </div>

          {/* Anthropometric */}
          <div>
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">Anthropometric Data</p>
            <div className="bg-white/[0.05] rounded-2xl p-4 flex justify-between border border-white/[0.06]">
              {[
                { label: "Weight", val: client?.weight || 0 },
                { label: "Height", val: client?.height || 0 },
                { label: "Age", val: client?.age || 0 },
              ].map(({ label, val }) => (
                <div key={label} className="text-center flex-1">
                  <div className="text-2xl font-bold">{val}</div>
                  <div className="text-xs text-gray-400 mt-1">{label}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Body composition */}
          <div className="grid grid-cols-3 gap-2">
            {[
              { label: "Body Fat", val: `${client?.body_fat || 0}%` },
              { label: "Hip",      val: client?.hip_circumference || 0 },
              { label: "Waist",    val: client?.waist_circumference || 0 },
            ].map(({ label, val }) => (
              <div key={label} className="bg-white/[0.05] rounded-2xl p-3 py-6 text-center border border-white/[0.06]">
                <div className="text-xl font-bold">{val}</div>
                <div className="text-xs text-gray-400 mt-1">{label}</div>
              </div>
            ))}
          </div>

          {/* Goals */}
          <div>
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">Goals</p>
            <div className="bg-white/[0.05] rounded-2xl p-4 border border-white/[0.06]">
              <ul className="space-y-2 text-sm">
                {client?.goal1 && <li className="flex gap-2"><span className="text-[#DD3333]">•</span>{client.goal1}</li>}
                {client?.goal2 && <li className="flex gap-2"><span className="text-[#DD3333]">•</span>{client.goal2}</li>}
                {client?.goal3 && <li className="flex gap-2"><span className="text-[#DD3333]">•</span>{client.goal3}</li>}
                {!client?.goal1 && <li className="text-gray-400 italic">No goals set</li>}
              </ul>
            </div>
          </div>
        </div>
      </div>

      {/* ── SIDE NAV ─────────────────────────────────────────────────────── */}
      {showNav && <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-40" onClick={() => setShowNav(false)} />}
      <div className={`fixed top-0 left-0 h-full w-[240px] bg-[#0B1F35]/95 border-r border-white/10 z-50 flex flex-col transform transition-transform duration-300 ease-in-out ${showNav ? "translate-x-0" : "-translate-x-full"}`}>
        <div className="flex items-center justify-between px-6 py-5 border-b border-white/[0.07]">
          <span className="text-lg font-bold text-[#3B82F6] tracking-wider">CYMRON</span>
          <button onClick={() => setShowNav(false)} className="w-8 h-8 flex items-center justify-center rounded-lg text-gray-500 hover:text-white hover:bg-white/10 transition-colors">
            <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>
        <nav className="flex-1 py-3">
          {MENU_ITEMS.map((item, i) => (
            <button key={i} onClick={() => { router.push(item.label === "Dashboard" ? "/" : `/${encodeURIComponent(email)}${item.path}`); setShowNav(false); }}
              className={`flex items-center w-full px-6 py-4 text-sm font-medium transition-colors ${item.label === "Overview" ? "bg-white/[0.08] text-white border-l-2 border-[#DD3333]" : "text-gray-400 hover:text-white hover:bg-white/[0.04]"}`}>
              <span className="mr-3 text-lg">{item.icon}</span>{item.label}
            </button>
          ))}
        </nav>
      </div>
    </div>
  );
}

const ArrowIcon = () => (
  <svg className="w-3 h-3 ml-1 text-gray-500" viewBox="0 0 20 20" fill="currentColor">
    <path fillRule="evenodd" d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z" clipRule="evenodd" />
  </svg>
);