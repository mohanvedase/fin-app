"use client";

import { useState, useEffect, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import API_BASE_URL from "@/config";

// ─── Types ────────────────────────────────────────────────────────────────────
interface BodyComp {
  weight: number | null; height: number | null; age: number | null;
  waist: number | null; ankle: number | null; hip: number | null;
  body_fat: number | null; wrist: number | null;
}
interface MacroTargets { calories: number; protein: number; fat: number; carbs: number; }
interface FoodLog {
  calories: number; protein: number; fat: number; carbs: number; fiber: number;
  compliance?: string; hunger_score?: number; meal_timing?: string;
}
interface WellnessLog {
  mood: number | null; stress: number | null; energy: number | null;
  sleep_duration: number | null; sleep_quality: number | null;
  sleep_timing: string | null; notes: string;
}
interface DailyNutrition {
  date: string; logged: boolean;
  calories: number; protein: number; fat: number; carbs: number; fiber: number;
  day_type?: "training" | "rest";
  compliance?: string; hunger_score?: number; meal_timing?: string;
}
interface NutritionSummary {
  days: number; calorie_target: number;
  training_targets?: MacroTargets | null;
  rest_targets?: MacroTargets | null;
  daily: DailyNutrition[];
}
interface WellnessEntry {
  date: string; mood: number | null; stress: number | null;
  energy: number | null; sleep_quality: number | null; sleep_duration: number | null;
}
type RangeDays = 7 | 14 | 30;

// ─── Constants ────────────────────────────────────────────────────────────────
const MENU_ITEMS = [
  { label: "Dashboard",        path: "/",        icon: "🏠" },
  { label: "Overview",         path: "/overview",icon: "📊" },
  { label: "Energy",           path: "/energy",  icon: "⚡" },
  { label: "Macro",            path: "/macro",   icon: "🥗" },
  { label: "Body Composition", path: "/report",  icon: "📋" },
  { label: "Workout",          path: "/program", icon: "🏋️" },
];

const MOOD_LABELS  = ["", "😞 Terrible", "😕 Poor", "😐 Okay", "🙂 Good", "😄 Great"];
const SCORE_LABELS = ["", "Very Low", "Low", "Moderate", "High", "Very High"];

const fmt       = (v: number | null, dec = 1) => v != null ? v.toFixed(dec) : "—";
const round     = (v: number | null) => v != null ? Math.round(v) : 0;
const fmtDate   = (dateStr: string) => new Date(dateStr + "T00:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short" });
const dayLetter = (dateStr: string) => ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"][new Date(dateStr + "T00:00:00").getDay()];

// ─── Style token builder (mirrors Energy page exactly) ────────────────────────
function useTokens(isDarkMode: boolean) {
  return {
    bg:      isDarkMode ? "bg-[#0B1F35]"   : "bg-gray-50",
    cardBg:  isDarkMode ? "bg-gray-700/50"  : "bg-white",
    bdr:     isDarkMode ? "border-white/10" : "border-gray-200",
    inBg:    isDarkMode ? "bg-[#0B1F35] border-white/10 text-white" : "bg-gray-50 border-gray-300 text-gray-900",
    lbl:     isDarkMode ? "text-white/50"   : "text-gray-400",
    txt:     isDarkMode ? "text-white"      : "text-gray-900",
    muted:   isDarkMode ? "text-white/40"   : "text-gray-400",
    divL:    isDarkMode ? "divide-white/5"  : "divide-gray-100",
    innerBg: isDarkMode ? "bg-[#0B1F35]"   : "bg-gray-50",
  };
}

// ─── Shared UI ────────────────────────────────────────────────────────────────
function ScoreRing({ value, max = 5, color, size = 52 }: { value: number | null; max?: number; color: string; size?: number }) {
  const pct  = value != null ? value / max : 0;
  const r    = (size - 8) / 2;
  const circ = 2 * Math.PI * r;
  return (
    <svg width={size} height={size} className="rotate-[-90deg]">
      <circle cx={size/2} cy={size/2} r={r} fill="none" stroke="currentColor" strokeWidth={6} className="text-white/5"/>
      <circle cx={size/2} cy={size/2} r={r} fill="none" stroke={color} strokeWidth={6}
        strokeDasharray={`${circ * pct} ${circ}`} strokeLinecap="round"
        style={{ transition: "stroke-dasharray 0.6s ease" }}/>
    </svg>
  );
}

function MacroBar({ label, val, target, color, isDarkMode }: { label: string; val: number; target: number; color: string; isDarkMode: boolean }) {
  const T    = useTokens(isDarkMode);
  const pct  = target > 0 ? Math.min((val / target) * 100, 100) : 0;
  const over = target > 0 && val > target;
  return (
    <div className="space-y-1.5">
      <div className="flex justify-between text-sm">
        <span className={`text-xs font-bold uppercase tracking-widest ${T.lbl}`}>{label}</span>
        <span className={`font-bold font-mono text-xs ${over ? "text-[#DD3333]" : T.txt}`}>
          {val}<span className={`font-normal ${T.muted}`}>/{target}g</span>
        </span>
      </div>
      <div className={`h-2 rounded-full overflow-hidden ${isDarkMode ? "bg-white/5" : "bg-gray-200"}`}>
        <div className="h-full rounded-full transition-all duration-700"
          style={{ width: `${pct}%`, backgroundColor: over ? "#DD3333" : color }}/>
      </div>
    </div>
  );
}

function StatTile({ label, value, unit, sub, accent, isDarkMode }: {
  label: string; value: string | number; unit?: string; sub?: string; accent?: string; isDarkMode: boolean;
}) {
  const T = useTokens(isDarkMode);
  return (
    <div className={`${T.innerBg} rounded-2xl p-4 border ${T.bdr} hover:border-[#DD3333]/30 transition-colors`}>
      <p className={`text-[10px] font-bold uppercase tracking-widest mb-2 ${T.lbl}`}>{label}</p>
      <div className="flex items-end gap-1">
        <span className={`text-2xl font-bold leading-none ${T.txt}`} style={accent ? { color: accent } : {}}>{value}</span>
        {unit && <span className={`text-[10px] mb-0.5 font-medium ${T.muted}`}>{unit}</span>}
      </div>
      {sub && <p className={`text-[10px] mt-1 ${T.muted}`}>{sub}</p>}
    </div>
  );
}

function RangeToggle({ value, onChange, isDarkMode }: { value: RangeDays; onChange: (v: RangeDays) => void; isDarkMode: boolean }) {
  const T = useTokens(isDarkMode);
  return (
    <div className={`flex items-center gap-1 ${T.innerBg} rounded-lg p-1 border ${T.bdr}`}>
      {([7, 14, 30] as RangeDays[]).map(d => (
        <button key={d} onClick={() => onChange(d)}
          className={`px-4 py-1.5 rounded-md text-xs font-bold uppercase tracking-wider transition-all ${
            value === d ? "bg-[#DD3333] text-white" : T.muted
          }`}>
          {d}d
        </button>
      ))}
    </div>
  );
}

function SectionDivider({ title, isDarkMode }: { title: string; isDarkMode: boolean }) {
  const T = useTokens(isDarkMode);
  return (
    <div className="flex items-center gap-4 py-2">
      <div className={`h-px flex-1 ${isDarkMode ? "bg-white/5" : "bg-gray-200"}`}/>
      <span className={`text-[10px] font-bold uppercase tracking-widest ${T.muted}`}>{title}</span>
      <div className={`h-px flex-1 ${isDarkMode ? "bg-white/5" : "bg-gray-200"}`}/>
    </div>
  );
}

// ─── Nutrition Behavior Chart ─────────────────────────────────────────────────
function NutritionBehaviorChart({ data, isDarkMode }: { data: DailyNutrition[]; isDarkMode: boolean }) {
  const T = useTokens(isDarkMode);
  const [activeTab, setActiveTab] = useState<"compliance" | "hunger" | "timing">("compliance");

  const COMPLIANCE_MAP: Record<string, { label: string; score: number; color: string }> = {
    full:    { label: "Full",    score: 4, color: "#10B981" },
    partial: { label: "Partial", score: 2, color: "#F59E0B" },
    none:    { label: "None",    score: 0, color: "#DD3333"  },
    missed:  { label: "Missed",  score: 0, color: "#DD3333"  },
  };

  const logged = data.filter(d => d.logged && d.calories > 0);
  const complianceCounts = {
    full:    logged.filter(d => d.compliance?.toLowerCase() === "full").length,
    partial: logged.filter(d => d.compliance?.toLowerCase() === "partial").length,
    none:    logged.filter(d => ["none","missed"].includes(d.compliance?.toLowerCase() ?? "")).length,
    unknown: logged.filter(d => !d.compliance).length,
  };

  const hungerVals = logged.filter(d => d.hunger_score != null).map(d => d.hunger_score as number);
  const avgHunger  = hungerVals.length > 0 ? (hungerVals.reduce((a, b) => a + b, 0) / hungerVals.length).toFixed(1) : null;

  const timingCounts: Record<string, number> = {};
  logged.forEach(d => { if (d.meal_timing) { const t = d.meal_timing.trim(); timingCounts[t] = (timingCounts[t] || 0) + 1; } });
  const timingEntries = Object.entries(timingCounts).sort((a, b) => b[1] - a[1]);

  const TABS = [
    { key: "compliance" as const, label: "Compliance",  color: "#10B981" },
    { key: "hunger"     as const, label: "Hunger",      color: "#F59E0B" },
    { key: "timing"     as const, label: "Meal Timing", color: "#3B82F6" },
  ];

  return (
    <div className="space-y-4">
      {/* Tab toggle */}
      <div className={`flex ${T.innerBg} rounded-lg p-1 border ${T.bdr} w-fit`}>
        {TABS.map(t => (
          <button key={t.key} onClick={() => setActiveTab(t.key)}
            className={`px-5 py-1.5 rounded-md text-xs font-bold uppercase tracking-wider transition-all ${
              activeTab === t.key ? "bg-[#DD3333] text-white" : T.muted
            }`}>
            {t.label}
          </button>
        ))}
      </div>

      {/* COMPLIANCE */}
      {activeTab === "compliance" && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[
              { label: "Full adherence", value: complianceCounts.full,    color: "#10B981" },
              { label: "Partial",        value: complianceCounts.partial, color: "#F59E0B" },
              { label: "Missed / None",  value: complianceCounts.none,    color: "#DD3333" },
              { label: "Not recorded",   value: complianceCounts.unknown, color: undefined  },
            ].map(item => (
              <div key={item.label} className={`${T.innerBg} rounded-2xl p-4 border ${T.bdr}`}>
                <p className={`text-[10px] font-bold uppercase tracking-widest mb-3 ${T.lbl}`}>{item.label}</p>
                <p className="text-4xl font-bold" style={{ color: item.color ?? (isDarkMode ? "#fff" : "#111") }}>{item.value}</p>
                <p className={`text-[10px] mt-1 ${T.muted}`}>of {logged.length} logged</p>
              </div>
            ))}
          </div>
          <div className={`${T.innerBg} rounded-2xl border ${T.bdr} p-5`}>
            <p className={`text-[10px] font-bold uppercase tracking-widest mb-4 ${T.lbl}`}>Daily Compliance</p>
            <div className="flex items-end gap-1.5" style={{ height: "100px" }}>
              {data.map(entry => {
                const c   = entry.compliance?.toLowerCase();
                const map = c ? COMPLIANCE_MAP[c] : null;
                const h   = map ? (map.score / 4) * 100 : entry.logged ? 10 : 0;
                const col = map?.color ?? (entry.logged ? (isDarkMode ? "#ffffff20" : "#e5e7eb") : (isDarkMode ? "#ffffff08" : "#f3f4f6"));
                const d   = new Date(entry.date + "T00:00:00");
                return (
                  <div key={entry.date} className="flex-1 flex flex-col items-center gap-1 group" style={{ height: "100%", justifyContent: "flex-end" }}>
                    <div className="w-full rounded-t-lg transition-all duration-500 group-hover:brightness-125"
                      style={{ height: `${Math.max(h, entry.logged ? 8 : 2)}%`, backgroundColor: col, opacity: !entry.logged ? 0.25 : 1 }}/>
                    <p className={`text-[10px] font-bold ${T.muted}`}>{["Su","Mo","Tu","We","Th","Fr","Sa"][d.getDay()]}</p>
                    <p className={`text-xs font-bold ${T.lbl}`}>{d.getDate()}</p>
                  </div>
                );
              })}
            </div>
            <div className="flex flex-wrap gap-4 mt-4">
              {[{ color:"#10B981",label:"Full"},{color:"#F59E0B",label:"Partial"},{color:"#DD3333",label:"Missed/None"},{color:isDarkMode?"#ffffff20":"#e5e7eb",label:"Logged (no data)"}].map(l=>(
                <div key={l.label} className="flex items-center gap-1.5">
                  <div className="w-2 h-2 rounded-sm" style={{ backgroundColor: l.color }}/>
                  <span className={`text-[10px] ${T.muted}`}>{l.label}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* HUNGER */}
      {activeTab === "hunger" && (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-3">
            {[
              { label: "Avg hunger",      value: avgHunger ? `${avgHunger}/10` : "—", color: "#F59E0B" },
              { label: "Days logged",     value: `${hungerVals.length}/${data.length}`, color: undefined },
              { label: "High hunger days",value: `${hungerVals.filter(v=>v>=7).length}`, color: "#DD3333" },
            ].map(item => (
              <div key={item.label} className={`${T.innerBg} rounded-2xl p-4 border ${T.bdr}`}>
                <p className={`text-[10px] font-bold uppercase tracking-widest mb-2 ${T.lbl}`}>{item.label}</p>
                <p className="text-3xl font-bold" style={{ color: item.color ?? (isDarkMode ? "#fff" : "#111") }}>{item.value}</p>
              </div>
            ))}
          </div>
          <div className={`${T.innerBg} rounded-2xl border ${T.bdr} p-5`}>
            <p className={`text-[10px] font-bold uppercase tracking-widest mb-4 ${T.lbl}`}>Hunger Score per Day (1–10)</p>
            <div className="flex items-end gap-1.5" style={{ height: "120px" }}>
              {data.map(entry => {
                const val = entry.hunger_score;
                const pct = val ? (val / 10) * 100 : 0;
                const col = !val ? (isDarkMode?"#ffffff08":"#f3f4f6") : val >= 8 ? "#DD3333" : val >= 5 ? "#F59E0B" : "#10B981";
                const d   = new Date(entry.date + "T00:00:00");
                return (
                  <div key={entry.date} className="flex-1 flex flex-col items-center gap-1 group relative" style={{ height: "100%", justifyContent: "flex-end" }}>
                    {val && <span className={`text-xs font-bold opacity-0 group-hover:opacity-100 transition-opacity mb-0.5`} style={{ color: col }}>{val}</span>}
                    <div className="w-full rounded-t-lg transition-all duration-500 group-hover:brightness-125"
                      style={{ height: `${Math.max(pct, val ? 6 : 2)}%`, backgroundColor: col, opacity: !val ? 0.25 : 1 }}/>
                    <p className={`text-[10px] font-bold ${T.muted}`}>{["Su","Mo","Tu","We","Th","Fr","Sa"][d.getDay()]}</p>
                    <p className={`text-xs font-bold ${T.lbl}`}>{d.getDate()}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* MEAL TIMING */}
      {activeTab === "timing" && (
        <div className="space-y-4">
          {timingEntries.length === 0 ? (
            <div className={`flex items-center gap-4 p-5 ${T.innerBg} border ${T.bdr} rounded-2xl`}>
              <span className="text-3xl">⏱️</span>
              <p className={`text-sm italic ${T.muted}`}>No meal timing data in this period</p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {timingEntries.slice(0, 4).map(([time, count]) => (
                  <div key={time} className={`${T.innerBg} rounded-2xl p-4 border ${T.bdr}`}>
                    <p className={`text-[10px] font-bold uppercase tracking-widest mb-1 ${T.lbl}`}>First meal</p>
                    <p className="text-2xl font-bold text-blue-400 font-mono">{time}</p>
                    <p className={`text-[10px] mt-1 ${T.muted}`}>{count} day{count !== 1 ? "s" : ""}</p>
                  </div>
                ))}
              </div>
              <div className={`${T.innerBg} rounded-2xl border ${T.bdr} p-5`}>
                <p className={`text-[10px] font-bold uppercase tracking-widest mb-4 ${T.lbl}`}>First Meal Timeline</p>
                <div className="space-y-2">
                  {data.filter(d => d.logged).map(entry => {
                    const d    = new Date(entry.date + "T00:00:00");
                    const time = entry.meal_timing;
                    let hourPos = 50;
                    if (time) {
                      const match = time.match(/(\d+):?(\d+)?\s*(am|pm)?/i);
                      if (match) {
                        let h = parseInt(match[1]);
                        const isPm = match[3]?.toLowerCase() === "pm";
                        if (isPm && h !== 12) h += 12;
                        if (!isPm && h === 12) h = 0;
                        hourPos = Math.min(Math.max(((h - 5) / 14) * 100, 2), 98);
                      }
                    }
                    return (
                      <div key={entry.date} className="flex items-center gap-3">
                        <div className="w-24 shrink-0 flex items-center gap-2 justify-end">
                          <span className={`text-xs font-bold ${T.lbl}`}>
                            {["Su","Mo","Tu","We","Th","Fr","Sa"][d.getDay()]} {d.getDate()}
                          </span>
                          {entry.day_type && (
                            <span className={`text-[9px] font-bold px-1 rounded ${entry.day_type==="training"?"bg-[#DD3333]/20 text-[#DD3333]":"bg-blue-500/20 text-blue-400"}`}>
                              {entry.day_type==="training"?"T":"R"}
                            </span>
                          )}
                        </div>
                        <div className={`flex-1 relative h-6 ${isDarkMode?"bg-white/5":"bg-gray-200"} rounded-full overflow-hidden border ${T.bdr}`}>
                          {time ? (
                            <div className="absolute top-0 h-full flex items-center" style={{ left: `${hourPos}%` }}>
                              <div className="w-3 h-3 rounded-full bg-blue-400 -translate-x-1/2 shrink-0"/>
                            </div>
                          ) : (
                            <div className="absolute inset-0 flex items-center justify-center">
                              <span className={`text-[10px] italic ${T.muted}`}>not logged</span>
                            </div>
                          )}
                        </div>
                        <div className="w-14 shrink-0">
                          <span className="text-xs font-bold text-blue-400 font-mono">{time ?? "—"}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className={`flex justify-between mt-2 pl-28 pr-16 text-[10px] font-mono ${T.muted}`}>
                  {["5am","7am","9am","11am","1pm","3pm","7pm"].map(t=><span key={t}>{t}</span>)}
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

// ─── Multi-Macro Bar Chart ────────────────────────────────────────────────────
function CalorieBarChart({ data, target, macroTargets, isDarkMode }: {
  data: DailyNutrition[]; target: number;
  macroTargets: { training: MacroTargets; rest: MacroTargets; avg: MacroTargets } | null;
  isDarkMode: boolean;
}) {
  const T = useTokens(isDarkMode);
  const [pinned,       setPinned]       = useState<DailyNutrition | null>(null);
  const [activeMetric, setActiveMetric] = useState<"calories"|"protein"|"fat"|"carbs"|"fiber">("calories");
  const [viewMode,     setViewMode]     = useState<"chart"|"table">("chart");

  const METRICS = [
    { key: "calories" as const, label: "Calories", unit: "kcal", color: "#DD3333",  tTarget: macroTargets?.training?.calories ?? target, rTarget: macroTargets?.rest?.calories ?? target },
    { key: "protein"  as const, label: "Protein",  unit: "g",    color: "#38BDF8",  tTarget: macroTargets?.training?.protein  ?? 0,      rTarget: macroTargets?.rest?.protein  ?? 0 },
    { key: "fat"      as const, label: "Fat",       unit: "g",    color: "#FBBF24",  tTarget: macroTargets?.training?.fat      ?? 0,      rTarget: macroTargets?.rest?.fat      ?? 0 },
    { key: "carbs"    as const, label: "Carbs",     unit: "g",    color: "#34D399",  tTarget: macroTargets?.training?.carbs    ?? 0,      rTarget: macroTargets?.rest?.carbs    ?? 0 },
    { key: "fiber"    as const, label: "Fiber",     unit: "g",    color: "#A78BFA",  tTarget: 38,                                         rTarget: 38 },
  ] as const;

  const metric  = METRICS.find(x => x.key === activeMetric)!;
  const getVal  = (entry: DailyNutrition): number => ((entry as any)[activeMetric] ?? 0) as number;
  const allVals = data.map(getVal);
  const maxVal  = Math.max(...allVals, metric.tTarget, metric.rTarget, 1);
  const hPct    = (v: number) => maxVal > 0 ? Math.min((v / maxVal) * 100, 100) : 0;

  const getDayType = (entry: DailyNutrition): "training" | "rest" | null => entry.day_type ?? null;

  const getBarColor = (entry: DailyNutrition): string => {
    const val = getVal(entry);
    if (!entry.logged || val === 0) return isDarkMode ? "#ffffff08" : "#e5e7eb";
    if (activeMetric === "calories") {
      const dt  = getDayType(entry);
      const tgt = dt === "rest" ? metric.rTarget : metric.tTarget;
      const pct = tgt > 0 ? (val / tgt) * 100 : 0;
      if (pct >= 90 && pct <= 110) return "#10B981";
      if (pct > 110)               return "#DD3333";
      if (pct >= 70)               return "#F59E0B";
      return "#6366F1";
    }
    return metric.color;
  };

  // ── Table helpers ──────────────────────────────────────────────────────────
  const getCalorieStatus = (val: number, tgt: number): { label: string; color: string } => {
    if (!val || !tgt) return { label: "—", color: isDarkMode ? "#ffffff30" : "#9ca3af" };
    const pct = (val / tgt) * 100;
    if (pct >= 90 && pct <= 110) return { label: "On target",    color: "#10B981" };
    if (pct > 110)               return { label: "Over",         color: "#DD3333" };
    if (pct >= 70)               return { label: "Below target", color: "#F59E0B" };
    return                              { label: "Low",          color: "#6366F1" };
  };

  const getMacroStatus = (val: number, tgt: number): string => {
    if (!tgt) return isDarkMode ? "#ffffff20" : "#d1d5db";
    const pct = (val / tgt) * 100;
    if (pct >= 90 && pct <= 110) return "#10B981";
    if (pct > 110)               return "#DD3333";
    if (pct >= 70)               return "#F59E0B";
    return "#6366F1";
  };

  const tableCols = [
    { key: "date",     label: "Date"    },
    { key: "day_type", label: "Day"     },
    { key: "calories", label: "Cal",    unit: "kcal", color: "#DD3333" },
    { key: "protein",  label: "Protein",unit: "g",    color: "#38BDF8" },
    { key: "fat",      label: "Fat",    unit: "g",    color: "#FBBF24" },
    { key: "carbs",    label: "Carbs",  unit: "g",    color: "#34D399" },
    { key: "fiber",    label: "Fiber",  unit: "g",    color: "#A78BFA" },
    { key: "status",   label: "Status"  },
  ];

  return (
    <div className="space-y-4">
      {/* Top bar: metric tabs + view toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Metric tabs */}
        <div className={`flex ${T.innerBg} rounded-lg p-1 border ${T.bdr} flex-wrap gap-1`}>
          {METRICS.map(m => (
            <button key={m.key} onClick={() => { setActiveMetric(m.key); setPinned(null); }}
              className={`flex items-center gap-1.5 px-4 py-1.5 rounded-md text-xs font-bold uppercase tracking-wider transition-all ${activeMetric === m.key ? "bg-[#DD3333] text-white" : T.muted}`}>
              <span className="w-2 h-2 rounded-sm shrink-0" style={{ backgroundColor: m.color }}/>
              {m.label}
            </button>
          ))}
        </div>

        {/* Chart / Table toggle */}
        <div className={`flex items-center ${T.innerBg} rounded-lg p-1 border ${T.bdr} shrink-0`}>
          <button onClick={() => setViewMode("chart")}
            className={`flex items-center gap-1.5 px-4 py-1.5 rounded-md text-xs font-bold uppercase tracking-wider transition-all ${viewMode === "chart" ? "bg-[#DD3333] text-white" : T.muted}`}>
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
              <rect x="1" y="7" width="2.5" height="6" rx="0.5" fill="currentColor"/>
              <rect x="5.5" y="4" width="2.5" height="9" rx="0.5" fill="currentColor"/>
              <rect x="10" y="1" width="2.5" height="12" rx="0.5" fill="currentColor"/>
            </svg>
            Chart
          </button>
          <button onClick={() => { setViewMode("table"); setPinned(null); }}
            className={`flex items-center gap-1.5 px-4 py-1.5 rounded-md text-xs font-bold uppercase tracking-wider transition-all ${viewMode === "table" ? "bg-[#DD3333] text-white" : T.muted}`}>
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
              <rect x="1" y="1" width="12" height="2.5" rx="0.5" fill="currentColor" opacity="0.5"/>
              <rect x="1" y="5.5" width="12" height="2.5" rx="0.5" fill="currentColor"/>
              <rect x="1" y="10" width="12" height="2.5" rx="0.5" fill="currentColor" opacity="0.7"/>
            </svg>
            Table
          </button>
        </div>
      </div>

      {/* ── CHART VIEW ───────────────────────────────────────────────────────── */}
      {viewMode === "chart" && (
        <>
          {/* Legend */}
          <div className={`flex flex-wrap items-center gap-x-5 gap-y-2 ${T.lbl} text-[10px] font-bold uppercase tracking-widest`}>
            {metric.tTarget > 0 ? (
              <div className="flex items-center gap-2">
                <svg width="16" height="4"><line x1="0" y1="2" x2="16" y2="2" stroke="#DD3333" strokeWidth="2" strokeDasharray="3 2"/></svg>
                <span className="text-[#DD3333]">Training: {metric.tTarget.toLocaleString()} {metric.unit}</span>
              </div>
            ) : (
              <span className="text-[#DD3333]">⚠️ Training target = 0</span>
            )}
            {metric.rTarget > 0 && metric.rTarget !== metric.tTarget && (
              <div className="flex items-center gap-2">
                <svg width="16" height="4"><line x1="0" y1="2" x2="16" y2="2" stroke="#3B82F6" strokeWidth="2" strokeDasharray="3 2"/></svg>
                <span className="text-blue-400">Rest: {metric.rTarget.toLocaleString()} {metric.unit}</span>
              </div>
            )}
          </div>

          {/* Bar chart */}
          <div className={`${T.innerBg} rounded-2xl p-5 border ${T.bdr}`}>
            <div className="relative" style={{ height: "200px" }}>
              <div className="absolute inset-0 pointer-events-none">
                {[25,50,75].map(p => (
                  <div key={p} className={`absolute w-full border-t ${T.bdr}`} style={{ bottom: `${p}%` }}/>
                ))}
                {metric.tTarget > 0 && (
                  <div className="absolute w-full flex items-center transition-all duration-500" style={{ bottom: `${hPct(metric.tTarget)}%` }}>
                    <div className="flex-1 border-t-2 border-dashed border-[#DD3333]/50"/>
                    <span className={`text-[10px] font-bold text-[#DD3333] ml-1 shrink-0 ${isDarkMode?"bg-[#0B1F35]":"bg-gray-50"} px-1 rounded`}>T</span>
                  </div>
                )}
                {metric.rTarget > 0 && metric.rTarget !== metric.tTarget && (
                  <div className="absolute w-full flex items-center transition-all duration-500" style={{ bottom: `${hPct(metric.rTarget)}%` }}>
                    <div className="flex-1 border-t-2 border-dashed border-blue-500/50"/>
                    <span className={`text-[10px] font-bold text-blue-400 ml-1 shrink-0 ${isDarkMode?"bg-[#0B1F35]":"bg-gray-50"} px-1 rounded`}>R</span>
                  </div>
                )}
              </div>
              <div className="flex items-end gap-1.5 h-full relative">
                {data.map(entry => {
                  const val      = getVal(entry);
                  const isPinned = pinned?.date === entry.date;
                  const dt       = getDayType(entry);
                  const tgt      = dt === "rest" ? metric.rTarget : metric.tTarget;
                  const isOver   = val > tgt * 1.1 && tgt > 0;
                  return (
                    <div key={entry.date} className="flex-1 flex flex-col items-center cursor-pointer group" style={{ height:"100%", justifyContent:"flex-end" }}
                      onClick={() => setPinned(prev => prev?.date === entry.date ? null : entry)}>
                      {isOver && (
                        <div className={`text-[10px] font-bold text-[#DD3333] mb-0.5 transition-opacity ${isPinned ? "opacity-100" : "opacity-0 group-hover:opacity-100"}`}>
                          +{Math.round(((val/tgt)-1)*100)}%
                        </div>
                      )}
                      <div className="w-full rounded-t-lg transition-all duration-300 group-hover:brightness-125"
                        style={{ height:`${Math.max(hPct(val), val>0?3:1)}%`, backgroundColor: getBarColor(entry), opacity: val===0?0.25:1, outline: isPinned?"2px solid white":"none", outlineOffset:"2px" }}/>
                    </div>
                  );
                })}
              </div>
            </div>
            <div className="flex gap-1.5 mt-3">
              {data.map(entry => {
                const d        = new Date(entry.date + "T00:00:00");
                const isPinned = pinned?.date === entry.date;
                const dt       = getDayType(entry);
                return (
                  <div key={entry.date} className="flex-1 flex flex-col items-center cursor-pointer"
                    onClick={() => setPinned(prev => prev?.date === entry.date ? null : entry)}>
                    <p className={`text-[10px] font-bold ${isPinned ? T.txt : T.muted}`}>{["Su","Mo","Tu","We","Th","Fr","Sa"][d.getDay()]}</p>
                    <p className={`text-xs font-bold ${isPinned ? T.txt : T.lbl}`}>{d.getDate()}</p>
                    {dt ? (
                      <span className={`text-[9px] font-bold mt-0.5 px-1 rounded ${dt==="training"?"bg-[#DD3333]/20 text-[#DD3333]":"bg-blue-500/20 text-blue-400"}`}>{dt==="training"?"T":"R"}</span>
                    ) : <span className={`text-[9px] mt-0.5 ${T.muted}`}>·</span>}
                  </div>
                );
              })}
            </div>
            {!pinned && (
              <p className={`text-center text-[10px] italic mt-4 ${T.muted}`}>
                Click a bar to view details &nbsp;·&nbsp;
                <span className="text-[#DD3333] font-bold not-italic">T</span> = Training &nbsp;·&nbsp;
                <span className="text-blue-400 font-bold not-italic">R</span> = Rest
              </p>
            )}
          </div>

          {/* Detail card */}
          {pinned && (
            <div className={`${T.cardBg} rounded-2xl border ${T.bdr} overflow-hidden`}>
              <div className="p-5 space-y-4">
                <div className="flex items-start justify-between">
                  <div>
                    <div className="flex items-center gap-3 mb-1">
                      <p className={`text-xs font-bold uppercase tracking-widest ${T.lbl}`}>{dayLetter(pinned.date)}, {fmtDate(pinned.date)}</p>
                      {getDayType(pinned) && (
                        <span className={`text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded-lg ${getDayType(pinned)==="training"?"bg-[#DD3333]/15 text-[#DD3333]":"bg-blue-500/15 text-blue-400"}`}>
                          {getDayType(pinned)==="training"?"🏋️ Training":"😴 Rest"}
                        </span>
                      )}
                    </div>
                    {activeMetric === "calories"
                      ? pinned.calories > 0
                        ? <p className={`text-4xl font-bold ${T.txt}`}>{pinned.calories.toLocaleString()}<span className={`text-sm font-normal ml-1 ${T.muted}`}>kcal</span></p>
                        : <p className={`text-lg font-bold italic ${T.muted}`}>No food logged</p>
                      : <p className="text-4xl font-bold" style={{ color: metric.color }}>{Math.round(getVal(pinned))}<span className={`text-sm font-normal ml-1 ${T.muted}`}>{metric.unit}</span></p>}
                  </div>
                  <div className="flex items-start gap-2">
                    {activeMetric === "calories" && pinned.calories > 0 && (() => {
                      const dt  = getDayType(pinned);
                      const tgt = dt === "rest" ? metric.rTarget : metric.tTarget;
                      if (tgt === 0) return null;
                      const p   = Math.round((pinned.calories / tgt) * 100);
                      const color = p>=90&&p<=110?"#10B981":p>110?"#DD3333":p>=70?"#F59E0B":"#6366F1";
                      const label = p>=90&&p<=110?"On target":p>110?"Over target":p>=70?"Below target":"Low intake";
                      return (
                        <div className="text-right">
                          <p className="text-xs font-bold" style={{ color }}>{label}</p>
                          <p className="text-3xl font-bold" style={{ color }}>{p}%</p>
                          <p className={`text-[10px] ${T.muted}`}>of {tgt.toLocaleString()} {dt ?? ""} target</p>
                        </div>
                      );
                    })()}
                    <button onClick={() => setPinned(null)}
                      className={`w-7 h-7 rounded-lg ${T.innerBg} border ${T.bdr} flex items-center justify-center ${T.muted} hover:${T.txt} transition-colors shrink-0 text-sm`}>✕</button>
                  </div>
                </div>

                {activeMetric === "calories" && pinned.calories > 0 && (
                  <div className={`space-y-3 pt-4 border-t ${T.bdr}`}>
                    <p className={`text-[10px] font-bold uppercase tracking-widest ${T.lbl}`}>Actual vs Targets</p>
                    {([
                      { label:"Calories", unit:"kcal", color:"#DD3333", actual:pinned.calories,              tTarget:macroTargets?.training?.calories??target, rTarget:macroTargets?.rest?.calories??target },
                      { label:"Protein",  unit:"g",    color:"#38BDF8", actual:(pinned as any).protein??0,   tTarget:macroTargets?.training?.protein??0,      rTarget:macroTargets?.rest?.protein??0 },
                      { label:"Fat",      unit:"g",    color:"#FBBF24", actual:(pinned as any).fat??0,       tTarget:macroTargets?.training?.fat??0,          rTarget:macroTargets?.rest?.fat??0 },
                      { label:"Carbs",    unit:"g",    color:"#34D399", actual:(pinned as any).carbs??0,     tTarget:macroTargets?.training?.carbs??0,        rTarget:macroTargets?.rest?.carbs??0 },
                      { label:"Fiber",    unit:"g",    color:"#A78BFA", actual:(pinned as any).fiber??0,     tTarget:38, rTarget:38 },
                    ]).map(row => {
                      const tPct = row.tTarget>0?Math.min((row.actual/row.tTarget)*100,100):0;
                      const rPct = row.rTarget>0?Math.min((row.actual/row.rTarget)*100,100):0;
                      const tOver= row.tTarget>0&&row.actual>row.tTarget*1.05;
                      const rOver= row.rTarget>0&&row.actual>row.rTarget*1.05;
                      return (
                        <div key={row.label} className={`${T.innerBg} rounded-xl p-4 border ${T.bdr} space-y-3`}>
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <span className="w-2 h-2 rounded-sm shrink-0" style={{ backgroundColor: row.color }}/>
                              <span className={`text-xs font-bold uppercase tracking-widest ${T.lbl}`}>{row.label}</span>
                            </div>
                            <span className="text-xl font-bold font-mono" style={{ color: row.color }}>
                              {Math.round(row.actual)}<span className={`text-xs font-normal ml-1 ${T.muted}`}>{row.unit}</span>
                            </span>
                          </div>
                          {row.tTarget > 0 && (
                            <div className="space-y-1">
                              <div className="flex justify-between items-center">
                                <span className="text-[10px] font-bold text-[#DD3333] flex items-center gap-1.5">
                                  <span className="w-1.5 h-1.5 rounded-full bg-[#DD3333] inline-block"/>Training · {row.tTarget.toLocaleString()} {row.unit}
                                </span>
                                <span className={`text-xs font-bold ${tOver?"text-[#DD3333]":T.txt}`}>{Math.round((row.actual/row.tTarget)*100)}%</span>
                              </div>
                              <div className={`h-2 ${isDarkMode?"bg-white/5":"bg-gray-200"} rounded-full overflow-hidden`}>
                                <div className="h-full rounded-full transition-all duration-700" style={{ width:`${tPct}%`, backgroundColor: tOver?"#DD3333":"#DD3333" }}/>
                              </div>
                            </div>
                          )}
                          {row.rTarget > 0 && row.rTarget !== row.tTarget && (
                            <div className="space-y-1">
                              <div className="flex justify-between items-center">
                                <span className="text-[10px] font-bold text-blue-400 flex items-center gap-1.5">
                                  <span className="w-1.5 h-1.5 rounded-full bg-blue-400 inline-block"/>Rest · {row.rTarget.toLocaleString()} {row.unit}
                                </span>
                                <span className={`text-xs font-bold ${rOver?"text-[#DD3333]":T.txt}`}>{Math.round((row.actual/row.rTarget)*100)}%</span>
                              </div>
                              <div className={`h-2 ${isDarkMode?"bg-white/5":"bg-gray-200"} rounded-full overflow-hidden`}>
                                <div className="h-full rounded-full transition-all duration-700" style={{ width:`${rPct}%`, backgroundColor: rOver?"#DD3333":"#3B82F6" }}/>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                    {/* Calorie contribution pie bar */}
                    {(() => {
                      const p=(pinned as any).protein??0, f=(pinned as any).fat??0, c=(pinned as any).carbs??0, fb=(pinned as any).fiber??0;
                      const total=p*4+f*9+c*4+fb*2;
                      if(total===0) return null;
                      const segs=[{label:"Protein",pct:(p*4/total)*100,color:"#38BDF8"},{label:"Fat",pct:(f*9/total)*100,color:"#FBBF24"},{label:"Carbs",pct:(c*4/total)*100,color:"#34D399"},{label:"Fiber",pct:(fb*2/total)*100,color:"#A78BFA"}];
                      return (
                        <div>
                          <p className={`text-[10px] font-bold uppercase tracking-widest mb-2 ${T.lbl}`}>Calorie Contribution</p>
                          <div className="flex h-7 rounded-xl overflow-hidden gap-px">
                            {segs.map(s=>s.pct>0&&<div key={s.label} className="flex items-center justify-center text-xs font-bold text-white" style={{width:`${s.pct}%`,backgroundColor:s.color}}>{s.pct>8?s.label.substring(0,1):""}</div>)}
                          </div>
                          <div className="flex gap-4 mt-2 flex-wrap">
                            {segs.map(s=><div key={s.label} className="flex items-center gap-1.5"><div className="w-2 h-2 rounded-sm" style={{backgroundColor:s.color}}/><span className={`text-[10px] ${T.muted}`}>{s.label} {s.pct.toFixed(0)}%</span></div>)}
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      )}

      {/* ── TABLE VIEW ───────────────────────────────────────────────────────── */}
      {viewMode === "table" && (
        <div className={`${T.innerBg} rounded-2xl border ${T.bdr} overflow-hidden`}>
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className={`border-b ${T.bdr}`}>
                  {/* Date */}
                  <th className={`text-left px-4 py-3 text-[10px] font-bold uppercase tracking-widest ${T.lbl} w-28`}>Date</th>
                  {/* Day type */}
                  <th className={`text-center px-3 py-3 text-[10px] font-bold uppercase tracking-widest ${T.lbl} w-16`}>Day</th>
                  {/* Macros */}
                  {[
                    { label: "Calories", color: "#DD3333" },
                    { label: "Protein",  color: "#38BDF8" },
                    { label: "Fat",      color: "#FBBF24" },
                    { label: "Carbs",    color: "#34D399" },
                    { label: "Fiber",    color: "#A78BFA" },
                  ].map(col => (
                    <th key={col.label} className="text-right px-3 py-3 w-24">
                      <span className="flex items-center justify-end gap-1.5">
                        <span className="w-2 h-2 rounded-sm shrink-0" style={{ backgroundColor: col.color }}/>
                        <span className={`text-[10px] font-bold uppercase tracking-widest ${T.lbl}`}>{col.label}</span>
                      </span>
                    </th>
                  ))}
                  {/* Status */}
                  <th className={`text-center px-4 py-3 text-[10px] font-bold uppercase tracking-widest ${T.lbl}`}>Status</th>
                </tr>
              </thead>
              <tbody className={`divide-y ${T.divL}`}>
                {[...data].reverse().map(entry => {
                  const d       = new Date(entry.date + "T00:00:00");
                  const dt      = getDayType(entry);
                  const tgt     = dt === "rest"
                    ? (macroTargets?.rest?.calories ?? target)
                    : (macroTargets?.training?.calories ?? target);
                  const status  = entry.logged && entry.calories > 0
                    ? getCalorieStatus(entry.calories, tgt)
                    : { label: "Not logged", color: isDarkMode ? "#ffffff20" : "#9ca3af" };

                  const pTarget = dt === "rest"
                    ? (macroTargets?.rest?.protein ?? 0)
                    : (macroTargets?.training?.protein ?? 0);
                  const fTarget = dt === "rest"
                    ? (macroTargets?.rest?.fat ?? 0)
                    : (macroTargets?.training?.fat ?? 0);
                  const cTarget = dt === "rest"
                    ? (macroTargets?.rest?.carbs ?? 0)
                    : (macroTargets?.training?.carbs ?? 0);

                  const protein = (entry as any).protein ?? 0;
                  const fat     = (entry as any).fat     ?? 0;
                  const carbs   = (entry as any).carbs   ?? 0;
                  const fiber   = (entry as any).fiber   ?? 0;

                  const calPct  = tgt > 0 && entry.calories > 0 ? Math.round((entry.calories / tgt) * 100) : null;

                  const isNotLogged = !entry.logged || entry.calories === 0;

                  return (
                    <tr key={entry.date}
                      className={`transition-colors ${isDarkMode ? "hover:bg-white/[0.03]" : "hover:bg-gray-50"} ${isNotLogged ? "opacity-40" : ""}`}>

                      {/* Date */}
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <div>
                            <p className={`text-xs font-bold ${T.txt}`}>{fmtDate(entry.date)}</p>
                            <p className={`text-[10px] ${T.muted}`}>{dayLetter(entry.date)}</p>
                          </div>
                        </div>
                      </td>

                      {/* Day type badge */}
                      <td className="px-3 py-3 text-center">
                        {dt ? (
                          <span className={`inline-block text-[9px] font-bold px-2 py-0.5 rounded-md ${dt === "training" ? "bg-[#DD3333]/15 text-[#DD3333]" : "bg-blue-500/15 text-blue-400"}`}>
                            {dt === "training" ? "Train" : "Rest"}
                          </span>
                        ) : (
                          <span className={`text-[10px] ${T.muted}`}>—</span>
                        )}
                      </td>

                      {/* Calories */}
                      <td className="px-3 py-3 text-right">
                        {entry.calories > 0 ? (
                          <div>
                            <p className="text-sm font-bold font-mono" style={{ color: "#DD3333" }}>
                              {entry.calories.toLocaleString()}
                            </p>
                            {calPct !== null && (
                              <div className="flex items-center justify-end gap-1 mt-1">
                                <div className={`h-1 rounded-full overflow-hidden`} style={{ width: "36px", backgroundColor: isDarkMode ? "rgba(255,255,255,0.06)" : "#e5e7eb" }}>
                                  <div className="h-full rounded-full" style={{ width: `${Math.min(calPct, 100)}%`, backgroundColor: status.color }}/>
                                </div>
                                <span className="text-[10px] font-bold" style={{ color: status.color }}>{calPct}%</span>
                              </div>
                            )}
                          </div>
                        ) : <span className={`text-xs ${T.muted}`}>—</span>}
                      </td>

                      {/* Protein */}
                      <td className="px-3 py-3 text-right">
                        {protein > 0 ? (
                          <div>
                            <p className="text-sm font-bold font-mono" style={{ color: "#38BDF8" }}>{Math.round(protein)}g</p>
                            {pTarget > 0 && (
                              <p className="text-[10px] font-bold mt-0.5" style={{ color: getMacroStatus(protein, pTarget) }}>
                                {Math.round((protein / pTarget) * 100)}%
                              </p>
                            )}
                          </div>
                        ) : <span className={`text-xs ${T.muted}`}>—</span>}
                      </td>

                      {/* Fat */}
                      <td className="px-3 py-3 text-right">
                        {fat > 0 ? (
                          <div>
                            <p className="text-sm font-bold font-mono" style={{ color: "#FBBF24" }}>{Math.round(fat)}g</p>
                            {fTarget > 0 && (
                              <p className="text-[10px] font-bold mt-0.5" style={{ color: getMacroStatus(fat, fTarget) }}>
                                {Math.round((fat / fTarget) * 100)}%
                              </p>
                            )}
                          </div>
                        ) : <span className={`text-xs ${T.muted}`}>—</span>}
                      </td>

                      {/* Carbs */}
                      <td className="px-3 py-3 text-right">
                        {carbs > 0 ? (
                          <div>
                            <p className="text-sm font-bold font-mono" style={{ color: "#34D399" }}>{Math.round(carbs)}g</p>
                            {cTarget > 0 && (
                              <p className="text-[10px] font-bold mt-0.5" style={{ color: getMacroStatus(carbs, cTarget) }}>
                                {Math.round((carbs / cTarget) * 100)}%
                              </p>
                            )}
                          </div>
                        ) : <span className={`text-xs ${T.muted}`}>—</span>}
                      </td>

                      {/* Fiber */}
                      <td className="px-3 py-3 text-right">
                        {fiber > 0 ? (
                          <div>
                            <p className="text-sm font-bold font-mono" style={{ color: "#A78BFA" }}>{Math.round(fiber)}g</p>
                            <p className="text-[10px] font-bold mt-0.5" style={{ color: getMacroStatus(fiber, 38) }}>
                              {Math.round((fiber / 38) * 100)}%
                            </p>
                          </div>
                        ) : <span className={`text-xs ${T.muted}`}>—</span>}
                      </td>

                      {/* Status badge */}
                      <td className="px-4 py-3 text-center">
                        <span className="inline-block text-[10px] font-bold px-2.5 py-1 rounded-lg"
                          style={{ backgroundColor: status.color + "20", color: status.color }}>
                          {status.label}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Table footer legend */}
          <div className={`px-4 py-3 border-t ${T.bdr} flex flex-wrap gap-x-5 gap-y-1.5`}>
            {[
              { color: "#10B981", label: "On target (90–110%)" },
              { color: "#F59E0B", label: "Below target (70–89%)" },
              { color: "#6366F1", label: "Low intake (<70%)" },
              { color: "#DD3333", label: "Over target (>110%)" },
            ].map(l => (
              <div key={l.label} className="flex items-center gap-1.5">
                <div className="w-2 h-2 rounded-sm" style={{ backgroundColor: l.color }}/>
                <span className={`text-[10px] ${T.muted}`}>{l.label}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── Summary row (always visible) ─────────────────────────────────────── */}
      {(() => {
        const logged  = data.filter(d=>d.logged&&d.calories>0);
        const tCal    = macroTargets?.training?.calories??target;
        const onT     = logged.filter(d=>{const p=(d.calories/tCal)*100;return p>=90&&p<=110;});
        const avgCal  = logged.length>0?Math.round(logged.reduce((s,d)=>s+d.calories,0)/logged.length):0;
        const avgProt = logged.length>0?Math.round(logged.reduce((s,d)=>s+((d as any).protein??0),0)/logged.length):0;
        return (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[
              {label:"Days logged",        value:`${logged.length}/${data.length}`,                    color:undefined},
              {label:"On training target", value:`${onT.length} days`,                                 color:"#10B981"},
              {label:"Avg calories",       value:avgCal>0?`${avgCal.toLocaleString()} kcal`:"—",       color:"#DD3333"},
              {label:"Avg protein",        value:avgProt>0?`${avgProt}g`:"—",                          color:"#38BDF8"},
            ].map(item=>(
              <div key={item.label} className={`${T.innerBg} rounded-2xl p-4 border ${T.bdr}`}>
                <p className={`text-[10px] font-bold uppercase tracking-widest mb-1 ${T.lbl}`}>{item.label}</p>
                <p className="text-xl font-bold" style={{color:item.color??(isDarkMode?"#fff":"#111")}}>{item.value}</p>
              </div>
            ))}
          </div>
        );
      })()}
    </div>
  );
}

// ─── Wellness Timeline ────────────────────────────────────────────────────────
function WellnessTimeline({ data, isDarkMode }: { data: WellnessEntry[]; isDarkMode: boolean }) {
  const T = useTokens(isDarkMode);
  const [selected, setSelected] = useState<WellnessEntry | null>(null);

  const metrics = [
    { key:"mood"          as const, label:"Mood",         color:"#A78BFA", desc:["","Terrible","Poor","Okay","Good","Great"] },
    { key:"energy"        as const, label:"Energy",       color:"#FBBF24", desc:["","Very Low","Low","Moderate","High","Very High"] },
    { key:"sleep_quality" as const, label:"Sleep Quality",color:"#38BDF8", desc:["","Very Poor","Poor","Fair","Good","Excellent"] },
    { key:"stress"        as const, label:"Stress",       color:"#DD3333", desc:["","Very Low","Low","Moderate","High","Very High"] },
  ];

  return (
    <div className="space-y-4">
      <div className={`${T.cardBg} rounded-2xl border ${T.bdr} overflow-hidden`}>
        <div className={`flex border-b ${T.bdr}`}>
          <div className={`w-32 shrink-0 px-4 py-3 ${T.cardBg}`}/>
          {data.map(entry => {
            const d = new Date(entry.date+"T00:00:00");
            const isSel = selected?.date === entry.date;
            return (
              <button key={entry.date} onClick={() => setSelected(isSel ? null : entry)}
                className={`flex-1 py-3 text-center transition-colors border-l ${T.bdr} ${isSel ? (isDarkMode?"bg-white/5":"bg-gray-100") : isDarkMode?"hover:bg-white/5":"hover:bg-gray-50"}`}>
                <p className={`text-[10px] font-bold ${T.muted}`}>{["Su","Mo","Tu","We","Th","Fr","Sa"][d.getDay()]}</p>
                <p className={`text-sm font-bold ${isSel ? T.txt : T.lbl}`}>{d.getDate()}</p>
              </button>
            );
          })}
        </div>
        {metrics.map(({ key, label, color }) => (
          <div key={key} className={`flex border-b ${T.bdr} last:border-0`}>
            <div className={`w-32 shrink-0 px-4 py-3 flex items-center ${T.cardBg}`}>
              <span className={`text-xs font-bold uppercase tracking-widest ${T.lbl}`}>{label}</span>
            </div>
            {data.map(entry => {
              const val   = entry[key] as number | null;
              const isSel = selected?.date === entry.date;
              const alpha = val ? Math.round((0.2 + (val/5)*0.8)*255).toString(16).padStart(2,"0") : "00";
              return (
                <button key={entry.date} onClick={() => setSelected(isSel ? null : entry)}
                  className={`flex-1 py-3 flex items-center justify-center border-l ${T.bdr} transition-all ${isSel?(isDarkMode?"bg-white/5":"bg-gray-100"):isDarkMode?"hover:bg-white/5":"hover:bg-gray-50"}`}>
                  {val != null ? (
                    <div className="w-8 h-8 rounded-lg flex items-center justify-center font-bold text-sm"
                      style={{ backgroundColor: color+alpha, color }}>
                      {val}
                    </div>
                  ) : (
                    <div className="w-8 h-8 rounded-lg flex items-center justify-center">
                      <div className={`w-1.5 h-1.5 rounded-full ${isDarkMode?"bg-white/10":"bg-gray-300"}`}/>
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </div>

      {selected && (
        <div className={`${T.cardBg} rounded-2xl border ${T.bdr} p-5`}>
          <div className="flex items-center justify-between mb-4">
            <div>
              <p className={`text-[10px] font-bold uppercase tracking-widest ${T.lbl}`}>{dayLetter(selected.date)}, {fmtDate(selected.date)}</p>
              <p className={`text-base font-bold mt-0.5 ${T.txt}`}>Wellness Detail</p>
            </div>
            <button onClick={() => setSelected(null)} className={`w-7 h-7 rounded-lg ${T.innerBg} border ${T.bdr} flex items-center justify-center ${T.muted} text-sm`}>✕</button>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {metrics.map(({ key, label, color, desc }) => {
              const val = selected[key] as number | null;
              return (
                <div key={key} className={`${T.innerBg} rounded-xl p-4 border ${T.bdr}`}>
                  <p className={`text-[10px] font-bold uppercase tracking-widest mb-2 ${T.lbl}`}>{label}</p>
                  {val != null ? (
                    <>
                      <p className="text-2xl font-bold" style={{ color }}>{val}<span className={`text-xs font-normal ml-1 ${T.muted}`}>/5</span></p>
                      <p className="text-xs font-medium mt-1" style={{ color }}>{desc[val]}</p>
                      <div className="flex gap-1 mt-2">
                        {[1,2,3,4,5].map(n=><div key={n} className="flex-1 h-1.5 rounded-full" style={{backgroundColor:n<=val?color:(isDarkMode?"#ffffff10":"#e5e7eb")}}/>)}
                      </div>
                    </>
                  ) : <p className={`text-xs italic mt-1 ${T.muted}`}>Not logged</p>}
                </div>
              );
            })}
          </div>
          {selected.sleep_duration != null && (
            <div className={`mt-3 ${T.innerBg} rounded-xl p-4 border ${T.bdr} flex items-center gap-4`}>
              <span className="text-2xl">💤</span>
              <div>
                <p className={`text-[10px] font-bold uppercase tracking-widest ${T.lbl}`}>Sleep Duration</p>
                <p className="text-2xl font-bold text-blue-400 mt-0.5">
                  {selected.sleep_duration}h
                  <span className={`text-xs font-normal ml-2 ${T.muted}`}>
                    {selected.sleep_duration>=7.5?"✅ Optimal":selected.sleep_duration>=6?"⚠️ Below target":"❌ Poor"}
                  </span>
                </p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Averages */}
      {(() => {
        const avg = (key: keyof WellnessEntry) => {
          const vals = data.map(d=>d[key] as number|null).filter(v=>v!=null) as number[];
          return vals.length>0?(vals.reduce((a,b)=>a+b,0)/vals.length).toFixed(1):null;
        };
        return (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {metrics.map(({ key, label, color }) => {
              const a = avg(key);
              const logged = data.filter(d=>d[key]!=null).length;
              return (
                <div key={key} className={`${T.innerBg} rounded-2xl p-4 border ${T.bdr}`}>
                  <p className={`text-[10px] font-bold uppercase tracking-widest mb-2 ${T.lbl}`}>{label}</p>
                  <p className="text-2xl font-bold" style={{ color: a?color:(isDarkMode?"#ffffff20":"#d1d5db") }}>{a ?? "—"}</p>
                  <p className={`text-[10px] mt-1 ${T.muted}`}>avg · {logged}/{data.length} days</p>
                </div>
              );
            })}
          </div>
        );
      })()}
    </div>
  );
}

// ─── Sleep Performance ────────────────────────────────────────────────────────
function SleepPerformance({ data, isDarkMode }: { data: WellnessEntry[]; isDarkMode: boolean }) {
  const T = useTokens(isDarkMode);
  const withSleep = data.filter(d => d.sleep_duration != null && d.sleep_duration > 0);
  if (!withSleep.length) return (
    <div className={`flex items-center gap-4 p-5 ${T.innerBg} border ${T.bdr} rounded-2xl`}>
      <span className="text-3xl">🌙</span>
      <p className={`text-sm italic ${T.muted}`}>No sleep duration data in this period</p>
    </div>
  );

  const durations = withSleep.map(d => d.sleep_duration as number);
  const avg       = durations.reduce((a,b)=>a+b,0)/durations.length;
  const best      = withSleep.reduce((a,b)=>b.sleep_duration!>a.sleep_duration!?b:a);
  const worst     = withSleep.reduce((a,b)=>b.sleep_duration!<a.sleep_duration!?b:a);
  const optimal   = withSleep.filter(d=>d.sleep_duration!>=7.5).length;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { label:"Avg sleep",      value:`${avg.toFixed(1)}h`,                   color:"#38BDF8", sub:"per night" },
          { label:"Best night",     value:`${best.sleep_duration?.toFixed(1)}h`,  color:"#10B981", sub:fmtDate(best.date) },
          { label:"Worst night",    value:`${worst.sleep_duration?.toFixed(1)}h`, color:"#DD3333", sub:fmtDate(worst.date) },
          { label:"Optimal nights", value:`${optimal}/${withSleep.length}`,       color:optimal>=withSleep.length*0.7?"#10B981":"#F59E0B", sub:"≥ 7.5h" },
        ].map(item => (
          <div key={item.label} className={`${T.innerBg} rounded-2xl p-4 border ${T.bdr}`}>
            <p className={`text-[10px] font-bold uppercase tracking-widest mb-2 ${T.lbl}`}>{item.label}</p>
            <p className="text-2xl font-bold" style={{ color: item.color }}>{item.value}</p>
            <p className={`text-[10px] mt-1 ${T.muted}`}>{item.sub}</p>
          </div>
        ))}
      </div>
      <div className={`${T.innerBg} rounded-2xl border ${T.bdr} p-5`}>
        <p className={`text-[10px] font-bold uppercase tracking-widest mb-5 ${T.lbl}`}>Sleep Duration per Night</p>
        <div className="flex items-end gap-2" style={{ height:"120px" }}>
          {data.map(entry => {
            const val  = entry.sleep_duration;
            const maxH = Math.max(...data.map(d=>d.sleep_duration??0), 10);
            const pct  = val?(val/maxH)*100:0;
            const col  = !val?(isDarkMode?"#ffffff08":"#e5e7eb"):val>=7.5?"#38BDF8":val>=6?"#F59E0B":"#DD3333";
            const d    = new Date(entry.date+"T00:00:00");
            return (
              <div key={entry.date} className="flex-1 flex flex-col items-center gap-1 group relative" style={{ height:"100%", justifyContent:"flex-end" }}>
                {val && <span className={`text-[10px] font-bold opacity-0 group-hover:opacity-100 transition-opacity`} style={{color:col}}>{val}h</span>}
                <div className="w-full rounded-t-lg transition-all duration-500"
                  style={{ height:`${Math.max(pct, val?4:1)}%`, backgroundColor:col, opacity:!val?0.25:1 }}/>
                <p className={`text-[10px] font-bold ${T.muted}`}>{["Su","Mo","Tu","We","Th","Fr","Sa"][d.getDay()]}</p>
                <p className={`text-xs font-bold ${T.lbl}`}>{d.getDate()}</p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────
export default function ClientOverviewPage() {
  const params = useParams();
  const router = useRouter();
  const email  = decodeURIComponent(params.email as string);

  const [isDarkMode,    setIsDarkMode]    = useState(true);
  const [loading,       setLoading]       = useState(true);
  const [showNav,       setShowNav]       = useState(false);
  const [selectedDate,  setSelectedDate]  = useState(new Date());
  const [activeSection, setActiveSection] = useState<"body"|"nutrition"|"wellness">("body");
  const [range,         setRange]         = useState<RangeDays>(14);

  const [userName,     setUserName]     = useState("Client");
  const [profileImage, setProfileImage] = useState("");
  const [bodyComp,     setBodyComp]     = useState<BodyComp>({ weight:null, height:null, age:null, waist:null, ankle:null, hip:null, body_fat:null, wrist:null });
  const [macroTargets, setMacroTargets] = useState<{ training: MacroTargets; rest: MacroTargets; avg: MacroTargets } | null>(null);
  const [foodLog,      setFoodLog]      = useState<FoodLog>({ calories:0, protein:0, fat:0, carbs:0, fiber:0 });
  const [dayType,      setDayType]      = useState<"training"|"rest">("training");
  const [wellness,     setWellness]     = useState<WellnessLog>({ mood:null, stress:null, energy:null, sleep_duration:null, sleep_quality:null, sleep_timing:null, notes:"" });

  const [nutritionSummary, setNutritionSummary] = useState<NutritionSummary | null>(null);
  const [wellnessHistory,  setWellnessHistory]  = useState<WellnessEntry[]>([]);
  const [perfLoading,      setPerfLoading]      = useState(false);

  // Style tokens
  const T = useTokens(isDarkMode);

  const dateStr = selectedDate.toISOString().split("T")[0];

  const fetchAll = useCallback(async () => {
    if (!email) return;
    setLoading(true);
    try {
      const enc = encodeURIComponent(email);
      const profileRes = await fetch(`${API_BASE_URL}/intake/${enc}`);
      if (profileRes.ok) {
        const p = await profileRes.json();
        setUserName(p.full_name || "Client");
        setProfileImage(p.profile_image || "");
        setBodyComp({
          weight:   p.weight   ? parseFloat(String(p.weight).replace(/[^0-9.]/g,""))   : null,
          height:   p.height   ? parseFloat(String(p.height).replace(/[^0-9.]/g,""))   : null,
          age:      p.age      ? parseInt(String(p.age).replace(/[^0-9]/g,""))          : null,
          body_fat: p.body_fat ? parseFloat(String(p.body_fat).replace(/[^0-9.]/g,"")) : null,
          waist: p.waist ? parseFloat(String(p.waist).replace(/[^0-9.]/g,"")) : null,
          hip:   p.hip   ? parseFloat(String(p.hip).replace(/[^0-9.]/g,""))   : null,
          ankle: p.ankle_circumference ? parseFloat(String(p.ankle_circumference).replace(/[^0-9.]/g,"")) : null,
          wrist: p.wrist_circumference ? parseFloat(String(p.wrist_circumference).replace(/[^0-9.]/g,"")) : null,
        });
      }
      const [targetRes, activeRes] = await Promise.all([
        fetch(`${API_BASE_URL}/nutrition/targets/${enc}`),
        fetch(`${API_BASE_URL}/nutrition/targets/active/${enc}`),
      ]);
      if (targetRes.ok) {
        const t = await targetRes.json();
        setDayType(t.day_type === "training" ? "training" : "rest");
        let training=t.training, rest=t.rest, avg=t.avg;
        if (activeRes.ok) {
          const active = await activeRes.json();
          if (active.has_targets && active.training && active.rest) { training=active.training; rest=active.rest; avg=active.avg??avg; }
        }
        setMacroTargets({ training, rest, avg });
      }
      const foodRes = await fetch(`${API_BASE_URL}/tracker/${enc}?date=${dateStr}`);
      if (foodRes.ok) {
        const raw  = await foodRes.json();
        const logs = Array.isArray(raw) ? raw : (raw.food || []);
        const totals = logs.reduce(
          (acc: any, l: any) => ({ calories:acc.calories+(l.calories||0), protein:acc.protein+(l.protein||0), fat:acc.fat+(l.fat||0), carbs:acc.carbs+(l.carbs||0), fiber:acc.fiber+(l.fiber||0), compliance:l.compliance||acc.compliance, hunger_score:l.hunger_score??acc.hunger_score, meal_timing:l.meal_timing||acc.meal_timing }),
          { calories:0, protein:0, fat:0, carbs:0, fiber:0, compliance:null, hunger_score:null, meal_timing:null }
        );
        setFoodLog(totals);
      }
      try {
        const wRes = await fetch(`${API_BASE_URL}/wellness/${enc}?date=${dateStr}`);
        if (wRes.ok) {
          const w = await wRes.json();
          setWellness({ mood:w.mood??null, stress:w.stress??null, energy:w.energy??null, sleep_duration:w.sleep_duration??null, sleep_quality:w.sleep_quality??null, sleep_timing:w.sleep_timing??null, notes:w.notes??"" });
        }
      } catch(_) {}
    } catch(e) { console.error(e); }
    finally { setLoading(false); }
  }, [email, dateStr]);

  const fetchPerformance = useCallback(async () => {
    if (!email) return;
    setPerfLoading(true);
    try {
      const enc = encodeURIComponent(email);
      const [nutRes, wellRes] = await Promise.all([
        fetch(`${API_BASE_URL}/nutrition/summary/${enc}?days=${range}`),
        fetch(`${API_BASE_URL}/wellness/${enc}/history?limit=${range}`),
      ]);
      if (nutRes.ok) {
        const nutData = await nutRes.json();
        setNutritionSummary(nutData);
        if (nutData.training_targets && nutData.rest_targets) {
          setMacroTargets(prev => prev ? { ...prev, training:nutData.training_targets, rest:nutData.rest_targets } : prev);
        }
      }
      if (wellRes.ok) {
        const d = await wellRes.json();
        setWellnessHistory([...d].sort((a,b)=>a.date.localeCompare(b.date)).slice(-range));
      }
    } catch(e) { console.error(e); }
    finally { setPerfLoading(false); }
  }, [email, range]);

  useEffect(() => { fetchAll(); },         [fetchAll]);
  useEffect(() => { fetchPerformance(); }, [fetchPerformance]);

  const todayTargets = macroTargets ? (dayType==="training" ? macroTargets.training : macroTargets.rest) : null;
  const bmi = bodyComp.weight && bodyComp.height ? bodyComp.weight / Math.pow(bodyComp.height/100, 2) : null;

  const generateDateStrip = () => {
    const days = ["S","M","T","W","Th","F","S"];
    const today = new Date();
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(today); d.setDate(today.getDate() - (6 - i));
      return { day: days[d.getDay()], date: d.getDate(), fullDate: new Date(d), isToday: d.toDateString()===today.toDateString(), isSelected: d.toDateString()===selectedDate.toDateString() };
    });
  };
  const dateStrip = generateDateStrip();

  // Shared wellness score row
  const WellnessScoreRow = ({ label, value, color, labelFn }: { label: string; value: number | null; color: string; labelFn?: (v: number) => string }) => (
    <div className={`flex items-center gap-4 py-3.5 border-b ${T.bdr} last:border-0`}>
      <div className="relative w-[52px] h-[52px] shrink-0">
        <ScoreRing value={value} color={color} size={52}/>
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="text-sm font-bold" style={{ color: value!=null?color:(isDarkMode?"#ffffff20":"#d1d5db") }}>{value ?? "—"}</span>
        </div>
      </div>
      <div className="flex-1 min-w-0">
        <p className={`text-[10px] font-bold uppercase tracking-widest ${T.lbl}`}>{label}</p>
        <p className={`text-sm font-bold mt-0.5 truncate ${T.txt}`}>
          {value!=null ? (labelFn?labelFn(value):SCORE_LABELS[value]||"—") : <span className={`italic ${T.muted}`}>Not logged today</span>}
        </p>
      </div>
      <div className="flex gap-1.5 shrink-0">
        {[1,2,3,4,5].map(n=><div key={n} className="w-2.5 h-2.5 rounded-full" style={{backgroundColor:value!=null&&n<=value?color:(isDarkMode?"#ffffff10":"#e5e7eb")}}/>)}
      </div>
    </div>
  );

  // Performance section wrapper
  const PerfSection = ({ title, icon, children }: { title: string; icon: string; children: React.ReactNode }) => (
    <div className="space-y-4 mt-4">
      <SectionDivider title="Performance History" isDarkMode={isDarkMode}/>
      <div className={`${T.cardBg} border ${T.bdr} rounded-2xl p-5 space-y-4`}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="text-xl">{icon}</span>
            <div>
              <p className={`text-[10px] font-bold uppercase tracking-widest ${T.lbl}`}>{title}</p>
              <p className={`text-xs mt-0.5 ${T.muted}`}>Last {range} days</p>
            </div>
          </div>
          <RangeToggle value={range} onChange={setRange} isDarkMode={isDarkMode}/>
        </div>
        {perfLoading ? (
          <div className={`flex items-center justify-center py-16 ${T.innerBg} rounded-2xl border ${T.bdr}`}>
            <div className="flex flex-col items-center gap-3">
              <svg className="animate-spin w-7 h-7 text-[#DD3333]" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
              </svg>
              <p className={`text-xs ${T.muted}`}>Loading performance data…</p>
            </div>
          </div>
        ) : children}
      </div>
    </div>
  );

  if (loading) return (
    <div className={`min-h-screen ${T.bg} flex items-center justify-center ${T.txt}`}>
      <div className="flex flex-col items-center gap-3">
        <svg className="animate-spin w-8 h-8 text-[#DD3333]" fill="none" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
        </svg>
        <p className={`text-[10px] font-bold uppercase tracking-widest ${T.muted}`}>Loading Overview…</p>
      </div>
    </div>
  );

  return (
    <div className={`min-h-screen ${T.bg} ${T.txt} font-sans pb-20 transition-colors duration-300`}>

      {/* ── SLIDE NAV ───────────────────────────────────────────────────── */}
      <div className={`fixed inset-y-0 left-0 transform ${showNav?"translate-x-0":"-translate-x-full"} ${isDarkMode?"bg-[#0B1F35] text-white":"bg-white text-gray-900"} w-[240px] z-50 transition-transform duration-300 border-r ${T.bdr} shadow-2xl`}>
        <div className="p-6 flex justify-between items-center">
          <h1 className="text-xl font-bold tracking-wider text-[#3B82F6]">CYMRON</h1>
          <button onClick={() => setShowNav(false)} className="hover:opacity-70">
            <svg width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M6 18L18 6M6 6l12 12"/></svg>
          </button>
        </div>
        <nav className="mt-4"><ul>
          {MENU_ITEMS.map((item, i) => (
            <li key={i} className={`border-b ${isDarkMode?"border-gray-700/50":"border-gray-100"}`}>
              <button onClick={() => { router.push(item.label==="Dashboard"?"/":`/${encodeURIComponent(email)}${item.path}`); setShowNav(false); }}
                className={`flex items-center w-full py-6 px-8 transition-colors ${item.label==="Overview"
                  ? `${isDarkMode?"bg-white/5":"bg-gray-50"} border-l-2 border-[#DD3333] ${T.txt}`
                  : isDarkMode?"text-gray-400 hover:bg-white/5 hover:text-white":"text-gray-500 hover:bg-gray-50"}`}>
                <span className="mr-4 text-lg">{item.icon}</span>
                <span className="text-lg font-medium">{item.label}</span>
              </button>
            </li>
          ))}
        </ul></nav>
      </div>
      {showNav && <div className="fixed inset-0 bg-black/50 z-40" onClick={() => setShowNav(false)}/>}

      {/* ── HEADER ──────────────────────────────────────────────────────── */}
      <div className={`px-4 md:px-6 pt-4 pb-3 sticky top-0 z-30 ${isDarkMode?"bg-[#0B1F35]":"bg-white"}`}>
        <div className="flex items-center justify-between border-b border-gray-700/50 pb-4 relative">
          <div className="flex items-center gap-3">
            <button onClick={() => setShowNav(true)} className="p-2 hover:bg-white/10 rounded-lg">
              <svg width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h16"/></svg>
            </button>
            <div className={`flex items-center border ${isDarkMode?"border-white/10 bg-[#0F1D3C]":"border-gray-300 bg-gray-200"} rounded-full px-1`}>
              <button onClick={() => setIsDarkMode(true)}  className={`p-1 rounded-full ${isDarkMode?"bg-white text-gray-900":"text-gray-500"}`}><svg width="14" height="14" fill="currentColor" viewBox="0 0 20 20"><path d="M17.293 13.293A8 8 0 016.707 2.707a8.001 8.001 0 1010.586 10.586z"/></svg></button>
              <button onClick={() => setIsDarkMode(false)} className={`p-1 rounded-full ${!isDarkMode?"bg-white text-gray-900":"text-white/50"}`}><svg width="14" height="14" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M10 2a1 1 0 011 1v1a1 1 0 11-2 0V3a1 1 0 011-1zm4 8a4 4 0 11-8 0 4 4 0 018 0z" clipRule="evenodd"/></svg></button>
            </div>
            <div>
              <p className="text-lg lg:text-xl font-bold tracking-wider uppercase">Client Overview</p>
              <p className={`text-[10px] tracking-widest uppercase ${T.muted}`}>
                {selectedDate.toLocaleDateString("en-GB",{weekday:"long",day:"numeric",month:"long"})}
                &nbsp;·&nbsp;
                <span className={dayType==="training"?"text-[#DD3333]":"text-blue-400"}>
                  {dayType==="training"?"Training Day":"Rest Day"}
                </span>
              </p>
            </div>
          </div>

          {/* Date strip — center */}
          <div className="absolute left-1/2 -translate-x-1/2 hidden lg:flex">
            <div className="flex space-x-1">
              {dateStrip.map((item, idx) => (
                <button key={idx} onClick={() => setSelectedDate(item.fullDate)}
                  className={`flex flex-col items-center justify-center w-[30px] h-[58px] rounded-full transition-all ${
                    item.isSelected ? isDarkMode?"bg-gray-700":"bg-gray-200"
                    : isDarkMode?"border border-gray-600 hover:border-gray-400":"border border-gray-300 hover:border-gray-400"}`}>
                  <span className={`text-[10px] opacity-70 ${isDarkMode?"text-white":"text-gray-600"}`}>{item.day}</span>
                  <div className={`w-6 h-6 flex items-center justify-center mt-1 ${item.isSelected?"bg-[#DD3333] rounded-full":""}`}>
                    <span className={`text-xs font-bold ${isDarkMode||item.isSelected?"text-white":"text-gray-800"}`}>{item.date}</span>
                  </div>
                </button>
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
              <span className={`text-lg font-bold leading-tight ${isDarkMode?"text-white":"text-gray-900"}`}>{userName}</span>
              <span className={`text-xs uppercase tracking-widest ${T.muted}`}>Client</span>
            </div>
          </div>
        </div>
      </div>

      {/* ── MAIN ────────────────────────────────────────────────────────── */}
      <main className="max-w-7xl mx-auto p-4 md:p-6 space-y-4">

        {/* Section Tabs */}
        <div className={`flex ${T.innerBg} rounded-lg p-1 border ${T.bdr} w-fit`}>
          {([
            { id:"body"      as const, label:"Body Composition", icon:"⚖️" },
            { id:"nutrition" as const, label:"Nutrition",        icon:"🥗" },
            { id:"wellness"  as const, label:"Wellness",         icon:"🧠" },
          ]).map(tab => (
            <button key={tab.id} onClick={() => setActiveSection(tab.id)}
              className={`flex items-center gap-2 px-5 py-2 rounded-md text-xs font-bold uppercase tracking-wider transition-all ${activeSection===tab.id?"bg-[#DD3333] text-white":T.muted}`}>
              <span>{tab.icon}</span>
              <span className="hidden sm:inline">{tab.label}</span>
            </button>
          ))}
        </div>

        {/* ══════════════════════════════════════════════════════════════ */}
        {/* BODY COMPOSITION                                               */}
        {/* ══════════════════════════════════════════════════════════════ */}
        {activeSection === "body" && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <StatTile isDarkMode={isDarkMode} label="Weight"   value={fmt(bodyComp.weight,1)}   unit="kg"  sub="Body weight"/>
              <StatTile isDarkMode={isDarkMode} label="Height"   value={fmt(bodyComp.height,0)}   unit="cm"  sub="Standing height"/>
              <StatTile isDarkMode={isDarkMode} label="Age"      value={bodyComp.age??"—"}         unit="yrs" sub="Current age"/>
              <StatTile isDarkMode={isDarkMode} label="Body Fat" value={fmt(bodyComp.body_fat,1)} unit="%"   accent="#F59E0B" sub="Measured %"/>
            </div>

            <div className={`${T.cardBg} border ${T.bdr} rounded-2xl p-5`}>
              <p className={`text-[10px] font-bold uppercase tracking-widest mb-4 ${T.lbl}`}>Circumference Measurements</p>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <StatTile isDarkMode={isDarkMode} label="Waist" value={fmt(bodyComp.waist,1)} unit="cm" sub="Navel level"/>
                <StatTile isDarkMode={isDarkMode} label="Hip"   value={fmt(bodyComp.hip,1)}   unit="cm" sub="Widest point"/>
                <StatTile isDarkMode={isDarkMode} label="Ankle" value={fmt(bodyComp.ankle,1)} unit="cm" sub="Smallest point"/>
                <StatTile isDarkMode={isDarkMode} label="Wrist" value={fmt(bodyComp.wrist,1)} unit="cm" sub="Smallest point"/>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* BMI */}
              <div className={`${T.cardBg} border ${T.bdr} rounded-2xl p-5`}>
                <p className={`text-[10px] font-bold uppercase tracking-widest mb-4 ${T.lbl}`}>BMI Index</p>
                {bmi != null ? (() => {
                  const bmiCat = bmi<18.5?{label:"Underweight",color:"#60A5FA"}:bmi<25?{label:"Normal",color:"#10B981"}:bmi<30?{label:"Overweight",color:"#F59E0B"}:{label:"Obese",color:"#DD3333"};
                  const pct    = Math.min(((bmi-15)/25)*100,100);
                  return (
                    <div>
                      <div className="flex items-end gap-2 mb-4">
                        <span className="text-5xl font-bold leading-none" style={{color:bmiCat.color}}>{bmi.toFixed(1)}</span>
                        <span className="text-base font-bold mb-1.5" style={{color:bmiCat.color}}>{bmiCat.label}</span>
                      </div>
                      <div className={`relative h-2.5 ${isDarkMode?"bg-white/5":"bg-gray-200"} rounded-full overflow-hidden mb-3`}>
                        <div className="absolute inset-0 flex rounded-full overflow-hidden">
                          <div className="h-full" style={{width:"19%",backgroundColor:"#60A5FA30"}}/>
                          <div className="h-full" style={{width:"26%",backgroundColor:"#10B98130"}}/>
                          <div className="h-full" style={{width:"20%",backgroundColor:"#F59E0B30"}}/>
                          <div className="h-full flex-1" style={{backgroundColor:"#DD333330"}}/>
                        </div>
                        <div className="absolute top-0 h-full w-1 rounded-full -translate-x-1/2" style={{left:`${pct}%`,backgroundColor:bmiCat.color}}/>
                      </div>
                      <div className={`flex justify-between text-[10px] font-mono ${T.muted}`}>
                        <span>15</span><span>18.5</span><span>25</span><span>30</span><span>40</span>
                      </div>
                    </div>
                  );
                })() : <p className={`text-sm ${T.muted}`}>Weight or height data missing</p>}
              </div>

              {/* Composition */}
              <div className={`${T.cardBg} border ${T.bdr} rounded-2xl p-5`}>
                <p className={`text-[10px] font-bold uppercase tracking-widest mb-4 ${T.lbl}`}>Composition Estimate</p>
                {bodyComp.weight && bodyComp.body_fat ? (() => {
                  const fat  = bodyComp.weight! * (bodyComp.body_fat!/100);
                  const lean = bodyComp.weight! - fat;
                  return (
                    <div className="space-y-4">
                      <div className="flex h-8 rounded-xl overflow-hidden gap-px">
                        <div className="flex items-center justify-center text-xs font-bold text-white" style={{width:`${100-bodyComp.body_fat!}%`,backgroundColor:"#3B82F6"}}>{(100-bodyComp.body_fat!).toFixed(0)}%</div>
                        <div className="flex items-center justify-center text-xs font-bold text-white" style={{width:`${bodyComp.body_fat!}%`,backgroundColor:"#F59E0B"}}>{bodyComp.body_fat!.toFixed(0)}%</div>
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div className={`${T.innerBg} rounded-xl p-3 border border-blue-500/20`}>
                          <p className="text-[10px] font-bold text-blue-400 uppercase tracking-widest">Lean Mass</p>
                          <p className="text-xl font-bold text-blue-300 mt-1">{lean.toFixed(1)}<span className={`text-xs font-normal ml-1 ${T.muted}`}>kg</span></p>
                        </div>
                        <div className={`${T.innerBg} rounded-xl p-3 border border-amber-500/20`}>
                          <p className="text-[10px] font-bold text-amber-400 uppercase tracking-widest">Fat Mass</p>
                          <p className="text-xl font-bold text-amber-300 mt-1">{fat.toFixed(1)}<span className={`text-xs font-normal ml-1 ${T.muted}`}>kg</span></p>
                        </div>
                      </div>
                    </div>
                  );
                })() : <p className={`text-sm ${T.muted}`}>Body fat % required</p>}
              </div>
            </div>

            {!bodyComp.weight && !bodyComp.body_fat && !bodyComp.waist && (
              <div className={`flex items-center gap-4 p-5 ${T.innerBg} border ${T.bdr} rounded-2xl`}>
                <span className="text-3xl">📋</span>
                <div>
                  <p className={`text-sm font-bold ${T.txt}`}>No body measurements on file</p>
                  <p className={`text-xs mt-0.5 ${T.muted}`}>Complete the intake form to populate this section.</p>
                </div>
              </div>
            )}

            <PerfSection title="Body Measurements Summary" icon="📏">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {[
                  { label:"Weight",   value:fmt(bodyComp.weight,1),    unit:"kg", color:"#38BDF8" },
                  { label:"Body Fat", value:fmt(bodyComp.body_fat,1),  unit:"%",  color:"#F59E0B" },
                  { label:"BMI",      value:bmi?bmi.toFixed(1):"—",    unit:"",   color:bmi?(bmi<18.5?"#60A5FA":bmi<25?"#10B981":bmi<30?"#F59E0B":"#DD3333"):"" },
                  { label:"Height",   value:fmt(bodyComp.height,0),    unit:"cm", color:"#A78BFA" },
                ].map(item => (
                  <div key={item.label} className={`${T.innerBg} rounded-2xl p-4 border ${T.bdr}`}>
                    <p className={`text-[10px] font-bold uppercase tracking-widest mb-2 ${T.lbl}`}>{item.label}</p>
                    <p className="text-2xl font-bold" style={{ color: item.color||undefined }}>
                      {item.value}<span className={`text-xs font-normal ml-1 ${T.muted}`}>{item.unit}</span>
                    </p>
                  </div>
                ))}
              </div>
            </PerfSection>
          </div>
        )}

        {/* ══════════════════════════════════════════════════════════════ */}
        {/* NUTRITION                                                      */}
        {/* ══════════════════════════════════════════════════════════════ */}
        {activeSection === "nutrition" && (
          <div className="space-y-4">
            {/* Calorie hero */}
            <div className={`${T.cardBg} border ${T.bdr} rounded-2xl p-5`}>
              <div className="flex items-center justify-between mb-4">
                <div>
                  <p className={`text-[10px] font-bold uppercase tracking-widest ${T.lbl}`}>Calorie Intake Today</p>
                  <p className={`text-3xl font-bold mt-1 ${T.txt}`}>{round(foodLog.calories)}<span className={`text-sm font-normal ml-1 ${T.muted}`}>/ {round(todayTargets?.calories??0)} kcal</span></p>
                </div>
                <div className="text-right">
                  <p className={`text-[10px] font-bold uppercase tracking-widest ${T.muted}`}>{foodLog.calories>(todayTargets?.calories??0)?"Excess":"Remaining"}</p>
                  <p className={`text-2xl font-bold mt-0.5 ${foodLog.calories>(todayTargets?.calories??0)?"text-[#DD3333]":"text-emerald-400"}`}>
                    {foodLog.calories>(todayTargets?.calories??0)?"+":""}{Math.abs(round((todayTargets?.calories??0)-foodLog.calories))}<span className={`text-xs font-normal ml-1 ${T.muted}`}>kcal</span>
                  </p>
                </div>
              </div>
              {todayTargets && (
                <div className={`h-2 ${isDarkMode?"bg-white/5":"bg-gray-200"} rounded-full overflow-hidden mb-1`}>
                  <div className="h-full rounded-full transition-all duration-700"
                    style={{ width:`${Math.min((foodLog.calories/todayTargets.calories)*100,100)}%`, backgroundColor:foodLog.calories>todayTargets.calories?"#DD3333":"#DD3333" }}/>
                </div>
              )}
              <p className={`text-[10px] ${T.muted}`}>{Math.round((foodLog.calories/(todayTargets?.calories||1))*100)}% of daily target</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Macros */}
              <div className={`${T.cardBg} border ${T.bdr} rounded-2xl p-5 space-y-4`}>
                <p className={`text-[10px] font-bold uppercase tracking-widest ${T.lbl}`}>Macronutrients</p>
                <MacroBar isDarkMode={isDarkMode} label="Protein" val={round(foodLog.protein)} target={round(todayTargets?.protein??0)} color="#38BDF8"/>
                <MacroBar isDarkMode={isDarkMode} label="Fat"     val={round(foodLog.fat)}     target={round(todayTargets?.fat??0)}     color="#FBBF24"/>
                <MacroBar isDarkMode={isDarkMode} label="Carbs"   val={round(foodLog.carbs)}   target={round(todayTargets?.carbs??0)}   color="#34D399"/>
                <MacroBar isDarkMode={isDarkMode} label="Fiber"   val={round(foodLog.fiber)}   target={38}                              color="#A78BFA"/>
              </div>

              {/* Target comparison */}
              {macroTargets && (
                <div className={`${T.cardBg} border ${T.bdr} rounded-2xl p-5`}>
                  <p className={`text-[10px] font-bold uppercase tracking-widest mb-4 ${T.lbl}`}>Target Comparison</p>
                  <div className="space-y-2">
                    {([
                      {label:"Training Day",  targets:macroTargets.training, accentTxt:"text-[#DD3333]",  accentBg:"bg-[#DD3333]/10" },
                      {label:"Rest Day",      targets:macroTargets.rest,     accentTxt:"text-blue-400",   accentBg:"bg-blue-500/10"  },
                      {label:"Daily Average", targets:macroTargets.avg,      accentTxt:"text-purple-400", accentBg:"bg-purple-500/10" },
                    ]).map(({ label, targets, accentTxt, accentBg }) => (
                      <div key={label} className={`${T.innerBg} rounded-xl p-4 border ${T.bdr}`}>
                        <div className="flex items-center justify-between mb-3">
                          <span className={`text-[10px] font-bold uppercase tracking-widest px-2.5 py-1 rounded-lg ${accentBg} ${accentTxt}`}>{label}</span>
                          <span className={`text-xl font-bold font-mono ${T.txt}`}>{round(targets.calories)}<span className={`text-xs font-normal ml-1 ${T.muted}`}>kcal</span></span>
                        </div>
                        <div className="grid grid-cols-3 gap-2 text-center">
                          {[{k:"Protein",v:targets.protein,c:"#38BDF8"},{k:"Fat",v:targets.fat,c:"#FBBF24"},{k:"Carbs",v:targets.carbs,c:"#34D399"}].map(m=>(
                            <div key={m.k} className={`${T.cardBg} rounded-lg p-2 border ${T.bdr}`}>
                              <p className="text-sm font-bold font-mono" style={{color:m.c}}>{round(m.v)}<span className={`text-[10px] font-normal ${T.muted}`}>g</span></p>
                              <p className={`text-[10px] ${T.muted}`}>{m.k}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Behavior chips */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {[
                {label:"Compliance",    value:foodLog.compliance||"—",                                         icon:"✅" },
                {label:"Hunger Score",  value:foodLog.hunger_score!=null?`${foodLog.hunger_score}/10`:"—",     icon:"🍽️"},
                {label:"Meal Timing",   value:foodLog.meal_timing||"—",                                        icon:"⏱️"},
              ].map(({ label, value, icon }) => (
                <div key={label} className={`${T.cardBg} border ${T.bdr} rounded-2xl p-4 flex items-center gap-4`}>
                  <div className={`w-10 h-10 rounded-xl ${T.innerBg} border ${T.bdr} flex items-center justify-center text-lg shrink-0`}>{icon}</div>
                  <div>
                    <p className={`text-[10px] font-bold uppercase tracking-widest ${T.lbl}`}>{label}</p>
                    <p className={`text-sm font-bold mt-0.5 ${T.txt}`}>{value}</p>
                  </div>
                </div>
              ))}
            </div>

            <PerfSection title="Nutrition Performance" icon="🥗">
              {nutritionSummary ? (
                <div className="space-y-6">
                  <CalorieBarChart data={nutritionSummary.daily} target={nutritionSummary.calorie_target} macroTargets={macroTargets} isDarkMode={isDarkMode}/>
                  <SectionDivider title="Nutrition Behavior" isDarkMode={isDarkMode}/>
                  <NutritionBehaviorChart data={nutritionSummary.daily} isDarkMode={isDarkMode}/>
                </div>
              ) : <p className={`text-sm italic py-8 text-center ${T.muted}`}>No nutrition history available</p>}
            </PerfSection>
          </div>
        )}

        {/* ══════════════════════════════════════════════════════════════ */}
        {/* WELLNESS                                                       */}
        {/* ══════════════════════════════════════════════════════════════ */}
        {activeSection === "wellness" && (
          <div className="space-y-4">
            {!wellness.mood && !wellness.stress && !wellness.energy && !wellness.sleep_quality && (
              <div className={`flex items-center gap-3 px-5 py-4 ${T.innerBg} border ${T.bdr} rounded-2xl`}>
                <span className="text-2xl">📱</span>
                <div>
                  <p className={`text-sm font-bold ${T.txt}`}>No wellness data logged yet</p>
                  <p className={`text-xs mt-0.5 ${T.muted}`}>Client hasn't logged today's wellness from the app.</p>
                </div>
              </div>
            )}

            {/* Score rings */}
            <div className={`${T.cardBg} border ${T.bdr} rounded-2xl p-5`}>
              <div className="flex items-center justify-between mb-5">
                <p className={`text-[10px] font-bold uppercase tracking-widest ${T.lbl}`}>Wellness Snapshot — Today</p>
                {wellness.mood && <span className={`text-[10px] ${T.muted}`}>Logged · {dateStr}</span>}
              </div>
              <div className="grid grid-cols-5 gap-4">
                {([
                  {label:"Mood",    val:wellness.mood,         color:"#A78BFA", icon:"😊"},
                  {label:"Stress",  val:wellness.stress,       color:"#DD3333", icon:"🧠"},
                  {label:"Energy",  val:wellness.energy,       color:"#FBBF24", icon:"⚡"},
                  {label:"Sleep Q", val:wellness.sleep_quality,color:"#38BDF8", icon:"🌙"},
                  {label:"Sleep h", val:wellness.sleep_duration?Math.min(Math.round((wellness.sleep_duration/12)*5),5):null, color:"#34D399", icon:"💤"},
                ]).map(({ label, val, color, icon }) => (
                  <div key={label} className="flex flex-col items-center gap-2.5">
                    <div className="relative">
                      <ScoreRing value={val} color={color} size={64}/>
                      <div className="absolute inset-0 flex items-center justify-center"><span className="text-xl">{icon}</span></div>
                    </div>
                    <div className="text-center">
                      <p className={`text-[10px] font-bold uppercase tracking-wider ${T.lbl}`}>{label}</p>
                      <p className="text-sm font-bold mt-0.5" style={{color:val?color:(isDarkMode?"#ffffff20":"#d1d5db")}}>{val!=null?`${val}/5`:"—"}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Mental */}
              <div className={`${T.cardBg} border ${T.bdr} rounded-2xl p-5`}>
                <div className="flex items-center justify-between mb-4">
                  <p className={`text-[10px] font-bold uppercase tracking-widest ${T.lbl}`}>Mental Wellbeing</p>
                  <span className={`text-[10px] italic ${T.muted}`}>App logged</span>
                </div>
                <WellnessScoreRow label="Mood"   value={wellness.mood}   color="#A78BFA" labelFn={v=>MOOD_LABELS[v]}/>
                <WellnessScoreRow label="Stress" value={wellness.stress} color="#DD3333"/>
                <WellnessScoreRow label="Energy" value={wellness.energy} color="#FBBF24"/>
              </div>
              {/* Sleep */}
              <div className={`${T.cardBg} border ${T.bdr} rounded-2xl p-5`}>
                <div className="flex items-center justify-between mb-4">
                  <p className={`text-[10px] font-bold uppercase tracking-widest ${T.lbl}`}>Sleep</p>
                  <span className={`text-[10px] italic ${T.muted}`}>App logged</span>
                </div>
                <WellnessScoreRow label="Sleep Quality" value={wellness.sleep_quality} color="#38BDF8"/>
                <div className="grid grid-cols-2 gap-3 mt-4">
                  <div className={`${T.innerBg} rounded-xl p-4 border ${T.bdr}`}>
                    <p className={`text-[10px] font-bold uppercase tracking-widest mb-1 ${T.lbl}`}>Duration</p>
                    <p className={`text-2xl font-bold ${T.txt}`}>{wellness.sleep_duration??<span className={T.muted}>—</span>}<span className={`text-xs font-normal ml-1 ${T.muted}`}>{wellness.sleep_duration?"h":""}</span></p>
                    <p className={`text-[10px] mt-1 ${T.muted}`}>{wellness.sleep_duration?wellness.sleep_duration>=7.5?"✅ Optimal":wellness.sleep_duration>=6?"⚠️ Below":"❌ Poor":"Not logged"}</p>
                  </div>
                  <div className={`${T.innerBg} rounded-xl p-4 border ${T.bdr}`}>
                    <p className={`text-[10px] font-bold uppercase tracking-widest mb-1 ${T.lbl}`}>Bedtime</p>
                    <p className={`text-2xl font-bold font-mono ${T.txt}`}>{wellness.sleep_timing??"—"}</p>
                    <p className={`text-[10px] mt-1 ${T.muted}`}>Time fell asleep</p>
                  </div>
                </div>
              </div>
            </div>

            {wellness.notes && (
              <div className={`${T.cardBg} border ${T.bdr} rounded-2xl p-5`}>
                <p className={`text-[10px] font-bold uppercase tracking-widest mb-2 ${T.lbl}`}>Client Notes</p>
                <p className={`text-sm leading-relaxed ${T.txt}`}>{wellness.notes}</p>
              </div>
            )}

            <PerfSection title="Wellness Trends" icon="🧠">
              {wellnessHistory.length > 0 ? (
                <div className="space-y-6">
                  <WellnessTimeline data={wellnessHistory} isDarkMode={isDarkMode}/>
                  <SectionDivider title="Sleep Duration History" isDarkMode={isDarkMode}/>
                  <SleepPerformance data={wellnessHistory} isDarkMode={isDarkMode}/>
                </div>
              ) : <p className={`text-sm italic py-8 text-center ${T.muted}`}>No wellness history for this period</p>}
            </PerfSection>
          </div>
        )}

      </main>
    </div>
  );
}