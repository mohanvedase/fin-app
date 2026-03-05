"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import API_BASE_URL from "@/config";

interface DailyData {
  date: string; calories: number; protein: number; carbs: number; fat: number; fiber: number;
  day_type: "training" | "rest" | "unknown";
}
interface MacroSet { calories: number; protein: number; carbs: number; fat: number; }
interface TargetsResponse {
  today: MacroSet; day_type: string; training: MacroSet; rest: MacroSet; avg: MacroSet;
  training_freq: number; rest_days: number; weight_used: number; energy_deficit: number;
}

const FIBER_TARGET = 38;
const MENU_ITEMS = [
  { label: "Dashboard",        path: "/",        icon: "🏠" },
  { label: "Overview",         path: "/overview",icon: "📊" },
  { label: "Energy",           path: "/energy",  icon: "⚡" },
  { label: "Macro",            path: "/macro",   icon: "🥗" },
  { label: "Body Composition", path: "/report",  icon: "📋" },
  { label: "Workout",          path: "/program", icon: "🏋️" },
];

function getDayType(dateStr: string, freq: number): "training" | "rest" {
  const dow = new Date(dateStr).getDay();
  return ((dow + 6) % 7) < freq ? "training" : "rest";
}

function computeAvg(training: MacroSet, rest: MacroSet, trainingFreq: number, restDays: number): MacroSet {
  const total = trainingFreq + restDays;
  return {
    calories: Math.round((training.calories * trainingFreq + rest.calories * restDays) / total),
    protein:  Math.round((training.protein  * trainingFreq + rest.protein  * restDays) / total),
    fat:      Math.round((training.fat      * trainingFreq + rest.fat      * restDays) / total),
    carbs:    Math.round((training.carbs    * trainingFreq + rest.carbs    * restDays) / total),
  };
}

export default function NutritionTrackerPage() {
  const params  = useParams();
  const router  = useRouter();
  const email   = decodeURIComponent(params.email as string);

  const [isDarkMode,    setIsDarkMode]    = useState(true);
  const [viewMode,      setViewMode]      = useState<"table" | "graph">("table");
  const [dailyData,     setDailyData]     = useState<DailyData[]>([]);
  const [targets,       setTargets]       = useState<TargetsResponse | null>(null);
  const [loading,       setLoading]       = useState(true);
  const [showNav,       setShowNav]       = useState(false);
  const [dateRange,     setDateRange]     = useState(7);
  const [userName,      setUserName]      = useState("User");
  const [profileImage,  setProfileImage]  = useState("");

  // Style tokens — mirrors Energy page
  const bg      = isDarkMode ? "bg-[#0B1F35]"   : "bg-gray-50";
  const cardBg  = isDarkMode ? "bg-gray-700/50"  : "bg-white";
  const bdr     = isDarkMode ? "border-white/10" : "border-gray-200";
  const inBg    = isDarkMode ? "bg-[#0B1F35] border-white/10 text-white" : "bg-gray-50 border-gray-300 text-gray-900";
  const lbl     = isDarkMode ? "text-white/50"   : "text-gray-400";
  const txt     = isDarkMode ? "text-white"      : "text-gray-900";
  const muted   = isDarkMode ? "text-white/40"   : "text-gray-400";
  const divL    = isDarkMode ? "divide-white/5"  : "divide-gray-100";
  const innerBg = isDarkMode ? "bg-[#0B1F35]"   : "bg-gray-50";

  const generateDateStrip = () => {
    const days = ["S","M","T","W","Th","F","S"];
    const today = new Date();
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(today); d.setDate(today.getDate() - (6 - i));
      return { day: days[d.getDay()], date: d.getDate(), isToday: d.toDateString() === today.toDateString() };
    });
  };
  const dateStrip = generateDateStrip();

  useEffect(() => {
    const fetchAll = async () => {
      if (!email) return;
      try {
        setLoading(true);
        const profileRes = await fetch(`${API_BASE_URL}/intake/${email}`);
        if (profileRes.ok) {
          const p = await profileRes.json();
          setUserName(p.full_name || "User");
          setProfileImage(p.profile_image || "");
        }

        const targetRes = await fetch(`${API_BASE_URL}/nutrition/targets/${email}`);
        let ft: TargetsResponse | null = null;
        if (targetRes.ok) {
          ft = await targetRes.json();
          try {
            const activeRes = await fetch(`${API_BASE_URL}/nutrition/targets/active/${encodeURIComponent(email)}`);
            if (activeRes.ok) {
              const active = await activeRes.json();
              if (active.has_targets && active.training && active.rest) {
                ft!.training = { calories: active.training.calories, protein: active.training.protein, fat: active.training.fat, carbs: active.training.carbs };
                ft!.rest     = { calories: active.rest.calories,     protein: active.rest.protein,     fat: active.rest.fat,     carbs: active.rest.carbs     };
                ft!.avg      = computeAvg(ft!.training, ft!.rest, ft!.training_freq, ft!.rest_days);
                const todayType = getDayType(new Date().toISOString().split("T")[0], ft!.training_freq);
                ft!.today = todayType === "training" ? ft!.training : ft!.rest;
              }
            }
          } catch (_) {}
          setTargets(ft);
        }

        const today = new Date();
        const daily: DailyData[] = [];
        for (let i = dateRange - 1; i >= 0; i--) {
          const d = new Date(today); d.setDate(today.getDate() - i);
          const dateStr = d.toISOString().split("T")[0];
          const dayType = ft ? getDayType(dateStr, ft.training_freq) : "unknown";
          try {
            const logsRes = await fetch(`${API_BASE_URL}/food-logs/${encodeURIComponent(email)}?date=${dateStr}`);
            if (logsRes.ok) {
              const logs = await logsRes.json();
              const totals = (Array.isArray(logs) ? logs : []).reduce(
                (acc: any, log: any) => ({ calories: acc.calories+(log.calories||0), protein: acc.protein+(log.protein||0), carbs: acc.carbs+(log.carbs||0), fat: acc.fat+(log.fat||0), fiber: acc.fiber+(log.fiber||0) }),
                { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 }
              );
              daily.push({ date: dateStr, day_type: dayType, ...totals });
            } else {
              daily.push({ date: dateStr, day_type: dayType, calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 });
            }
          } catch {
            daily.push({ date: dateStr, day_type: dayType, calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 });
          }
        }
        setDailyData(daily);
      } catch (e) { console.error(e); } finally { setLoading(false); }
    };
    fetchAll();
  }, [email, dateRange]);

  const fmtDate    = (s: string) => { const d = new Date(s); return `${d.toLocaleDateString("en-US",{month:"short"})} ${d.getDate()}`; };
  const fmtWeekday = (s: string) => new Date(s).toLocaleDateString("en-US",{weekday:"short"});

  const targetFor = (day: DailyData, metric: keyof MacroSet): number => {
    if (!targets) return 0;
    return (getDayType(day.date, targets.training_freq) === "training" ? targets.training : targets.rest)[metric];
  };

  const pct = (v: number, t: number) => t > 0 ? Math.round((v / t) * 100) : 0;
  const pctBadge = (v: number, t: number, inverse = false) => {
    const p = pct(v, t);
    if (inverse) return p > 110 ? "bg-[#DD3333]/15 text-[#DD3333]" : p >= 90 ? "bg-emerald-500/15 text-emerald-400" : "bg-amber-500/15 text-amber-400";
    return p > 100 ? "bg-blue-500/15 text-blue-400" : p >= 90 ? "bg-emerald-500/15 text-emerald-400" : "bg-[#DD3333]/15 text-[#DD3333]";
  };

  const TABLE_ROWS = [
    { label: "Calories", unit: "kcal", key: "calories" as const, dot: "#F97316", color: "text-orange-400", bar: "bg-orange-400", inverse: true,  isFiber: false },
    { label: "Protein",  unit: "g",    key: "protein"  as const, dot: "#38BDF8", color: "text-blue-400",   bar: "bg-blue-400",   inverse: false, isFiber: false },
    { label: "Carbs",    unit: "g",    key: "carbs"    as const, dot: "#34D399", color: "text-emerald-400",bar: "bg-emerald-400",inverse: true,  isFiber: false },
    { label: "Fat",      unit: "g",    key: "fat"      as const, dot: "#FBBF24", color: "text-amber-400",  bar: "bg-amber-400",  inverse: true,  isFiber: false },
    { label: "Fiber",    unit: "g",    key: "fiber"    as const, dot: "#00b894", color: "text-teal-400",   bar: "bg-teal-400",   inverse: false, isFiber: true  },
  ];

  if (loading) return (
    <div className={`min-h-screen ${bg} flex items-center justify-center ${txt}`}>
      <div className="flex flex-col items-center gap-3">
        <svg className="animate-spin w-8 h-8 text-[#DD3333]" fill="none" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
        </svg>
        <p className={`text-[10px] font-bold uppercase tracking-widest ${muted}`}>Loading Nutrition Data…</p>
      </div>
    </div>
  );

  return (
    <div className={`min-h-screen ${bg} ${txt} font-sans pb-20 transition-colors duration-300`}>

      {/* ── SLIDE NAV ─────────────────────────────────────────────────── */}
      <div className={`fixed inset-y-0 left-0 transform ${showNav ? "translate-x-0" : "-translate-x-full"} ${isDarkMode ? "bg-[#0B1F35] text-white" : "bg-white text-gray-900"} w-[240px] z-50 transition-transform duration-300 border-r ${bdr} shadow-2xl`}>
        <div className="p-6 flex justify-between items-center">
          <h1 className="text-xl font-bold tracking-wider text-[#3B82F6]">CYMRON</h1>
          <button onClick={() => setShowNav(false)} className="hover:opacity-70">
            <svg width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M6 18L18 6M6 6l12 12"/></svg>
          </button>
        </div>
        <nav className="mt-4"><ul>
          {MENU_ITEMS.map((item, i) => (
            <li key={i} className={`border-b ${isDarkMode ? "border-gray-700/50" : "border-gray-100"}`}>
              <button onClick={() => { router.push(item.label === "Dashboard" ? "/" : `/${encodeURIComponent(email)}${item.path}`); setShowNav(false); }}
                className={`flex items-center w-full py-6 px-8 transition-colors ${item.label === "Body Composition"
                  ? `${isDarkMode ? "bg-white/5" : "bg-gray-50"} border-l-2 border-[#DD3333] ${txt}`
                  : isDarkMode ? "text-gray-400 hover:bg-white/5 hover:text-white" : "text-gray-500 hover:bg-gray-50"}`}>
                <span className="mr-4 text-lg">{item.icon}</span>
                <span className="text-lg font-medium">{item.label}</span>
              </button>
            </li>
          ))}
        </ul></nav>
      </div>
      {showNav && <div className="fixed inset-0 bg-black/50 z-40" onClick={() => setShowNav(false)}/>}

      {/* ── HEADER ────────────────────────────────────────────────────── */}
      <div className={`px-4 md:px-6 pt-4 pb-3 sticky top-0 z-30 ${isDarkMode ? "bg-[#0B1F35]" : "bg-white"}`}>
        <div className="flex items-center justify-between border-b border-gray-700/50 pb-4 relative">
          <div className="flex items-center gap-3">
            <button onClick={() => setShowNav(true)} className="p-2 hover:bg-white/10 rounded-lg">
              <svg width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h16"/></svg>
            </button>
            <div className={`flex items-center border ${isDarkMode ? "border-white/10 bg-[#0F1D3C]" : "border-gray-300 bg-gray-200"} rounded-full px-1`}>
              <button onClick={() => setIsDarkMode(true)}  className={`p-1 rounded-full ${isDarkMode ? "bg-white text-gray-900" : "text-gray-500"}`}><svg width="14" height="14" fill="currentColor" viewBox="0 0 20 20"><path d="M17.293 13.293A8 8 0 016.707 2.707a8.001 8.001 0 1010.586 10.586z"/></svg></button>
              <button onClick={() => setIsDarkMode(false)} className={`p-1 rounded-full ${!isDarkMode ? "bg-white text-gray-900" : "text-white/50"}`}><svg width="14" height="14" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M10 2a1 1 0 011 1v1a1 1 0 11-2 0V3a1 1 0 011-1zm4 8a4 4 0 11-8 0 4 4 0 018 0z" clipRule="evenodd"/></svg></button>
            </div>
            <div>
              <p className="text-lg lg:text-xl font-bold tracking-wider uppercase">Nutrition Tracker</p>
              {targets && (
                <p className={`text-[10px] tracking-widest uppercase ${muted}`}>
                  {targets.training_freq} Training · {targets.rest_days} Rest · {Math.round(targets.energy_deficit * 100)}% Deficit
                </p>
              )}
            </div>
          </div>

          {/* Date strip — center */}
          <div className="absolute left-1/2 -translate-x-1/2 hidden lg:flex">
            <div className="flex space-x-1">
              {dateStrip.map((item, idx) => (
                <div key={idx} className={`flex flex-col items-center justify-center w-[30px] h-[58px] rounded-full ${item.isToday ? isDarkMode ? "bg-gray-700" : "bg-gray-200" : isDarkMode ? "border border-gray-600" : "border border-gray-300"}`}>
                  <span className={`text-[10px] opacity-70 ${isDarkMode ? "text-white" : "text-gray-600"}`}>{item.day}</span>
                  <div className={`w-6 h-6 flex items-center justify-center mt-1 ${item.isToday ? "bg-[#DD3333] rounded-full" : ""}`}>
                    <span className={`text-xs font-bold ${isDarkMode || item.isToday ? "text-white" : "text-gray-800"}`}>{item.date}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Avatar */}
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-full bg-gray-600 overflow-hidden shrink-0 ring-2 ring-white/10">
              {profileImage
                ? <img src={profileImage} className="w-full h-full object-cover" alt=""/>
                : <div className="w-full h-full flex items-center justify-center text-sm font-bold text-white bg-gradient-to-br from-blue-400 to-cyan-300">{userName.substring(0,2).toUpperCase()}</div>}
            </div>
            <div className="hidden sm:flex flex-col">
              <span className={`text-lg font-bold leading-tight ${isDarkMode ? "text-white" : "text-gray-900"}`}>{userName}</span>
              <span className={`text-xs uppercase tracking-widest ${muted}`}>Client</span>
            </div>
          </div>
        </div>
      </div>

      {/* ── MAIN ──────────────────────────────────────────────────────── */}
      <main className="max-w-7xl mx-auto p-4 md:p-6 space-y-4">

        {/* Target Cards */}
        {targets && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {([
              { label: "Training Day", sub: `${targets.training_freq}× per week`, key: "training" as const, accent: "#DD3333",  accentBg: "bg-[#DD3333]/10",  accentBdr: "border-[#DD3333]/20",  accentTxt: "text-[#DD3333]"  },
              { label: "Rest Day",     sub: `${targets.rest_days}× per week`,     key: "rest"     as const, accent: "#3B82F6",  accentBg: "bg-blue-500/10",   accentBdr: "border-blue-500/20",   accentTxt: "text-blue-400"   },
              { label: "Daily Average",sub: "Weighted Average",                   key: "avg"      as const, accent: "#A855F7",  accentBg: "bg-purple-500/10", accentBdr: "border-purple-500/20", accentTxt: "text-purple-400" },
            ] as const).map(({ label, sub, key, accentBg, accentBdr, accentTxt }) => {
              const t = targets[key];
              const total = (t.protein * 4) + (t.fat * 9) + (t.carbs * 4) || 1;
              const macros = [
                { name: "Protein", val: t.protein, pct: (t.protein*4/total)*100, color: "#38BDF8", cls: "text-blue-400"   },
                { name: "Fat",     val: t.fat,     pct: (t.fat    *9/total)*100, color: "#FBBF24", cls: "text-amber-400"  },
                { name: "Carbs",   val: t.carbs,   pct: (t.carbs  *4/total)*100, color: "#34D399", cls: "text-emerald-400"},
              ];
              return (
                <div key={label} className={`${cardBg} border ${bdr} rounded-2xl p-5`}>
                  <div className="flex items-start justify-between mb-4">
                    <div>
                      <span className={`inline-flex text-[10px] font-bold uppercase tracking-widest px-2.5 py-1 rounded-lg ${accentBg} ${accentBdr} border ${accentTxt}`}>{label}</span>
                      <p className={`text-[10px] mt-1.5 ${muted}`}>{sub}</p>
                    </div>
                    <div className="text-right">
                      <div className={`text-3xl font-bold font-mono ${accentTxt}`}>{t.calories}</div>
                      <p className={`text-[10px] mt-0.5 ${muted}`}>kcal</p>
                    </div>
                  </div>

                  {/* Macro bar */}
                  <div className="flex h-2 rounded-full overflow-hidden mb-4 gap-px">
                    {macros.map(m => (
                      <div key={m.name} className="h-full" style={{ width:`${m.pct}%`, backgroundColor: m.color }}/>
                    ))}
                  </div>

                  {/* Macro grid */}
                  <div className="grid grid-cols-3 gap-2 mb-2">
                    {macros.map(m => (
                      <div key={m.name} className={`text-center p-2.5 rounded-xl border ${bdr} ${innerBg}`}>
                        <p className={`text-sm font-bold font-mono ${m.cls}`}>{m.val}g</p>
                        <p className={`text-[10px] mt-0.5 ${muted}`}>{m.name}</p>
                      </div>
                    ))}
                  </div>

                  {/* Fiber */}
                  <div className={`text-center p-2.5 rounded-xl border ${bdr} ${innerBg}`}>
                    <p className="text-sm font-bold font-mono text-teal-400">38g</p>
                    <p className={`text-[10px] mt-0.5 ${muted}`}>Fiber (daily)</p>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* ── Controls ──────────────────────────────────────────────────── */}
        <div className={`${cardBg} border ${bdr} rounded-2xl px-5 py-3.5 flex flex-col sm:flex-row justify-between items-center gap-3`}>
          <p className={`text-[10px] font-bold uppercase tracking-widest ${lbl}`}>Daily Macro Log</p>
          <div className="flex items-center gap-3">
            <select value={dateRange} onChange={e => setDateRange(parseInt(e.target.value))}
              className={`border rounded-lg px-3 py-2 text-xs font-bold outline-none focus:border-[#DD3333] cursor-pointer ${inBg}`}>
              <option value={7}>Last 7 days</option>
              <option value={14}>Last 14 days</option>
              <option value={30}>Last 30 days</option>
            </select>
            <div className={`flex ${innerBg} rounded-lg p-1 border ${bdr}`}>
              {(["table","graph"] as const).map(m => (
                <button key={m} onClick={() => setViewMode(m)}
                  className={`px-4 py-1 rounded-md text-xs font-bold uppercase tracking-wider transition-all ${viewMode === m ? "bg-[#DD3333] text-white" : muted}`}>
                  {m}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* ── TABLE VIEW ──────────────────────────────────────────────── */}
        {viewMode === "table" && (
          <div className={`${cardBg} border ${bdr} rounded-2xl overflow-hidden`}>
            <div className={`px-5 py-3 border-b ${bdr} flex items-center gap-3`}>
              <p className={`text-[10px] font-bold uppercase tracking-widest ${lbl}`}>Day-type targets</p>
              <span className="text-[#DD3333] text-[10px] font-bold uppercase tracking-widest">Train</span>
              <span className={`${muted} text-[10px]`}>/</span>
              <span className="text-blue-400 text-[10px] font-bold uppercase tracking-widest">Rest</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className={`border-b ${bdr}`}>
                    <th className={`px-5 py-3 text-left text-[10px] font-bold uppercase tracking-widest sticky left-0 z-10 w-36 ${lbl} ${isDarkMode ? "bg-gray-700/50" : "bg-white"}`}>Metric</th>
                    {dailyData.map(day => (
                      <th key={day.date} className="px-2 py-3 text-center min-w-[110px]">
                        <div className={`text-xs font-bold ${txt}`}>{fmtDate(day.date)}</div>
                        <div className={`text-[10px] mt-0.5 ${muted}`}>{fmtWeekday(day.date)}</div>
                        <div className={`inline-flex text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded-md mt-1.5 ${day.day_type === "training" ? "bg-[#DD3333]/15 text-[#DD3333]" : "bg-blue-500/15 text-blue-400"}`}>
                          {day.day_type === "training" ? "Train" : "Rest"}
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className={`divide-y ${divL}`}>
                  {TABLE_ROWS.map(({ label, unit, key, dot, inverse, isFiber }) => (
                    <tr key={key} className={`transition ${isDarkMode ? "hover:bg-white/5" : "hover:bg-gray-50"}`}>
                      <td className={`px-5 py-4 sticky left-0 z-10 ${isDarkMode ? "bg-gray-700/50" : "bg-white"}`}>
                        <div className="flex items-center gap-2.5">
                          <div className="w-2 h-2 rounded-sm shrink-0" style={{ backgroundColor: dot }}/>
                          <div>
                            <div className={`text-xs font-bold uppercase tracking-widest ${txt}`}>{label}</div>
                            <div className={`text-[10px] ${muted}`}>{unit}</div>
                          </div>
                        </div>
                      </td>
                      {dailyData.map(day => {
                        const val    = Math.round(isFiber ? day.fiber : (day[key as keyof DailyData] as number));
                        const target = isFiber ? FIBER_TARGET : targetFor(day, key as keyof MacroSet);
                        const p      = pct(val, target);
                        const hasData = val > 0;
                        return (
                          <td key={day.date} className="px-2 py-4 text-center">
                            {hasData ? (
                              <div className="flex flex-col items-center gap-1.5">
                                <span className="text-base font-bold font-mono leading-none">{val}</span>
                                <span className={`inline-flex text-[10px] font-bold px-2 py-0.5 rounded-full ${pctBadge(val, target, inverse)}`}>{p}%</span>
                                <span className={`text-[10px] ${muted}`}>/ {target}</span>
                              </div>
                            ) : <span className={`text-xl font-light ${muted}`}>—</span>}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ── GRAPH VIEW ──────────────────────────────────────────────── */}
        {viewMode === "graph" && (
          <div className="space-y-4">
            {TABLE_ROWS.map(({ label, key, dot, unit, isFiber }) => {
              const CHART_H = 160;
              const vals   = dailyData.map(d => isFiber ? d.fiber : d[key as keyof DailyData] as number);
              const trainT = isFiber ? FIBER_TARGET : targets?.training[key as keyof MacroSet] ?? 0;
              const restT  = isFiber ? FIBER_TARGET : targets?.rest[key as keyof MacroSet] ?? 0;
              const maxVal = Math.max(...vals, trainT) * 1.15 || 1;
              return (
                <div key={key} className={`${cardBg} border ${bdr} rounded-2xl p-5`}>
                  <div className={`flex items-center justify-between mb-5 pb-3 border-b ${bdr}`}>
                    <div className="flex items-center gap-2.5">
                      <div className="w-2 h-2 rounded-sm shrink-0" style={{ backgroundColor: dot }}/>
                      <p className={`text-[10px] font-bold uppercase tracking-widest ${lbl}`}>{label}</p>
                      <span className={`text-[10px] ${muted}`}>{unit}</span>
                    </div>
                    <div className={`flex items-center gap-4 text-[10px] font-bold uppercase tracking-widest ${lbl}`}>
                      <span>Target <span className="font-mono text-[#DD3333]">{trainT}</span></span>
                      {!isFiber && <span>Rest <span className={`font-mono ${txt}`}>{restT}</span></span>}
                    </div>
                  </div>
                  <div className="relative" style={{ height: CHART_H + 40 }}>
                    <div className="absolute left-0 right-0 bottom-10 flex items-end gap-1.5 px-0.5" style={{ height: CHART_H }}>
                      {dailyData.map((day, idx) => {
                        const val    = day[key as keyof DailyData] as number;
                        const target = isFiber ? FIBER_TARGET : targetFor(day, key as keyof MacroSet);
                        const barH   = maxVal > 0 ? (val / maxVal) * CHART_H : 0;
                        const p      = pct(val, target);
                        const barColor = val === 0 ? (isDarkMode ? "#ffffff10" : "#e5e7eb")
                          : p < 85   ? "rgba(221,51,51,0.6)"
                          : p > 110  ? "rgba(251,191,36,0.7)"
                          : dot;
                        return (
                          <div key={idx} className="flex-1 flex flex-col justify-end h-full group relative">
                            <div className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-30">
                              <div className={`${isDarkMode ? "bg-[#0B1F35]" : "bg-white"} border ${bdr} rounded-xl px-3 py-2 text-center shadow-xl whitespace-nowrap`}>
                                <div className={`text-sm font-bold font-mono ${txt}`}>{val}{unit}</div>
                                <div className="text-xs font-bold mt-0.5" style={{ color: barColor }}>{p}%</div>
                              </div>
                            </div>
                            <div className="w-full rounded-t-lg transition-all" style={{ height: barH, backgroundColor: barColor, minHeight: val > 0 ? 2 : 0 }}/>
                          </div>
                        );
                      })}
                    </div>
                    <div className="absolute bottom-0 left-0 right-0 h-9 flex items-end gap-1.5 px-0.5">
                      {dailyData.map((day, idx) => (
                        <div key={idx} className="flex-1 text-center pb-1">
                          <div className={`text-[10px] ${muted}`}>{fmtDate(day.date)}</div>
                          <div className={`text-[10px] font-bold ${day.day_type === "training" ? "text-[#DD3333]" : "text-blue-400"}`}>
                            {day.day_type === "training" ? "T" : "R"}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

      </main>
    </div>
  );
}