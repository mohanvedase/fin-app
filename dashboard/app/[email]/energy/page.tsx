"use client";

import { useState, useEffect, useMemo } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";
import API_BASE_URL from "@/config";

const KCAL_PER_MIN = 0.086;

const MENU_ITEMS = [
  { label: "Dashboard",        path: "/",        icon: "🏠" },
  { label: "Overview",         path: "/",        icon: "📊" },
  { label: "Energy",           path: "/energy",  icon: "⚡" },
  { label: "Macro",            path: "/macro",   icon: "🥗" },
  { label: "Body Composition", path: "/report",  icon: "📋" },
  { label: "Workout",          path: "/program", icon: "🏋️" },
];

const CARDIO_DATA: Record<string, { name: string; factor: number }[]> = {
  "running": [
    { name: "jogging, general", factor: 0.117 },
    { name: "running, 5 mph (12 min/mile)", factor: 0.138 },
    { name: "running, 6 mph (10 min/mile)", factor: 0.163 },
    { name: "running, 7 mph (8.5 min/mile)", factor: 0.183 },
    { name: "running, 8 mph (7.5 min/mile)", factor: 0.197 },
    { name: "running, 10 mph (6 min/mile)", factor: 0.242 },
    { name: "running, cross country", factor: 0.150 },
    { name: "running, marathon", factor: 0.222 },
  ],
  "bicycling": [
    { name: "leisure, <10 mph", factor: 0.067 },
    { name: "10-11.9 mph, light effort", factor: 0.113 },
    { name: "12-13.9 mph, moderate effort", factor: 0.133 },
    { name: "14-15.9 mph, vigorous", factor: 0.167 },
    { name: "> 20 mph, racing", factor: 0.263 },
    { name: "stationary, moderate (90-100w)", factor: 0.113 },
    { name: "stationary, vigorous (101-160w)", factor: 0.147 },
    { name: "mountain, general", factor: 0.142 },
  ],
  "walking": [
    { name: "walking for pleasure", factor: 0.058 },
    { name: "walking, 2.5 mph", factor: 0.050 },
    { name: "walking, 3.5 mph, brisk", factor: 0.072 },
    { name: "walking, 4.0 mph, very brisk", factor: 0.083 },
    { name: "hiking, cross country", factor: 0.100 },
    { name: "stair climbing, slow", factor: 0.067 },
    { name: "stair climbing, fast", factor: 0.147 },
  ],
  "conditioning exercise": [
    { name: "resistance training (weight lifting), vigorous", factor: 0.100 },
    { name: "resistance training, general (8-15 reps)", factor: 0.058 },
    { name: "circuit training, moderate", factor: 0.072 },
    { name: "circuit training, vigorous (kettlebells)", factor: 0.133 },
    { name: "rowing, stationary, moderate", factor: 0.080 },
    { name: "rowing, stationary, vigorous", factor: 0.100 },
    { name: "elliptical trainer, moderate", factor: 0.083 },
    { name: "rope skipping, general", factor: 0.205 },
  ],
  "sports": [
    { name: "basketball, game", factor: 0.133 },
    { name: "soccer, competitive", factor: 0.167 },
    { name: "tennis, singles", factor: 0.133 },
    { name: "swimming laps, freestyle, fast", factor: 0.163 },
    { name: "boxing, punching bag", factor: 0.092 },
    { name: "martial arts, moderate", factor: 0.172 },
    { name: "volleyball, beach", factor: 0.133 },
  ],
  "water activities": [
    { name: "swimming laps, freestyle, slow", factor: 0.097 },
    { name: "swimming laps, freestyle, fast", factor: 0.163 },
    { name: "water jogging", factor: 0.163 },
    { name: "water aerobics", factor: 0.092 },
    { name: "kayaking, moderate", factor: 0.083 },
  ],
};

interface CardioRow {
  id: number; category: string; specific: string;
  factor: number; duration: number | string; frequency: number | string;
}

export default function EnergyPage() {
  const params   = useParams();
  const router   = useRouter();
  const rawEmail = params.email;
  const email    = decodeURIComponent(Array.isArray(rawEmail) ? rawEmail[0] : rawEmail ?? "");

  const [isMounted,  setIsMounted]  = useState(false);
  const [showNav,    setShowNav]    = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(true);
  const [viewMode,   setViewMode]   = useState<"table" | "graph">("table");

  const [userName,     setUserName]     = useState("User");
  const [profileImage, setProfileImage] = useState("");

  const [gender,        setGender]        = useState(1);
  const [age,           setAge]           = useState<number | string>(25);
  const [bodyFat,       setBodyFat]       = useState<number | string>(15);
  const [height,        setHeight]        = useState<number | string>(1.75);
  const [weight,        setWeight]        = useState<number | string>(70);
  const [activityLevel, setActivityLevel] = useState("Sedentary");
  const [bmrCheckLbm,   setBmrCheckLbm]   = useState(1);
  const [thermicEffect, setThermicEffect] = useState<number | string>(1.1);
  const [duration,      setDuration]      = useState<number | string>(60);
  const [timesPerWeek,  setTimesPerWeek]  = useState<number | string>(4);

  const [cardioRows, setCardioRows] = useState<CardioRow[]>([
    { id: 1, category: "running",   specific: "running, 6 mph (10 min/mile)", factor: 0.163, duration: 30, frequency: 3 },
    { id: 2, category: "bicycling", specific: "12-13.9 mph, moderate effort",  factor: 0.133, duration: 60, frequency: 2 },
  ]);

  useEffect(() => { setIsMounted(true); }, []);
  const n = (x: number | string) => (x === "" ? 0 : Number(x));

  const weightInKg   = n(weight);
  const heightInM    = n(height);
  const leanBodyMass = weightInKg * ((100 - n(bodyFat)) / 100);
  const bmi          = heightInM > 0 ? weightInKg / (heightInM ** 2) : 0;
  const estBf        = Math.max(0, (1.2 * bmi) + (0.23 * n(age)) - (10.8 * gender) - 5.4);
  const esLBM        = weightInKg * ((100 - estBf) / 100);
  const lbmToUse     = bmrCheckLbm === 1 ? leanBodyMass : esLBM;

  const bmrLbm      = 370 + 21.6 * lbmToUse;
  const bmrNoLbm    = ((49.94 * weightInKg) + (2459.053 * heightInM) - (34.014 * n(age)) + (799.257 * gender) + 122.502) / 4.184;
  const selectedBmr = bmrCheckLbm === 1 ? bmrLbm : bmrNoLbm;

  const actFactor    = { Sedentary: 1.0, "Somewhat Active": gender === 1 ? 1.11 : 1.12, Active: gender === 1 ? 1.25 : 1.27, "Very Active": gender === 1 ? 1.48 : 1.45 }[activityLevel] ?? 1.0;
  const thermicToUse = Math.max(1.1, Math.min(1.25, n(thermicEffect)));
  const ree          = actFactor * selectedBmr * thermicToUse;
  const reePerMin    = ree / 1440;

  const grossWeightSession = KCAL_PER_MIN * n(duration) * weightInKg;
  const basalWeightSession = reePerMin * n(duration);
  const netWeightSession   = grossWeightSession - basalWeightSession;
  const avgDailyWeightsNet = (netWeightSession * n(timesPerWeek)) / 7;

  const processedCardio = useMemo(() => cardioRows.map(r => {
    const totalExp = weightInKg * r.factor * n(r.duration) * n(r.frequency);
    const basalExp = reePerMin * n(r.duration) * n(r.frequency);
    return { ...r, totalExp, basalExp, netExp: totalExp - basalExp };
  }), [cardioRows, weightInKg, reePerMin]);

  const totalWeeklyCardioNet = processedCardio.reduce((s, r) => s + r.netExp, 0);
  const avgDailyCardioNet    = totalWeeklyCardioNet / 7;

  const bmrVal       = selectedBmr;
  const lifestyleVal = (actFactor - 1) * bmrVal;
  const baseTotal    = bmrVal + lifestyleVal + avgDailyCardioNet + avgDailyWeightsNet;
  const digestionVal = baseTotal * (thermicToUse - 1);
  const finalTotal   = baseTotal + digestionVal;

  const trainingExp    = netWeightSession * thermicToUse;
  const tef            = avgDailyWeightsNet * thermicToUse;
  const restDayTEE     = finalTotal - tef;
  const trainingDayTEE = restDayTEE + trainingExp;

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
    if (!email) return;
    (async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/intake/${decodeURIComponent(email).toLowerCase()}`);
        if (!res.ok) return;
        const d = await res.json();
        if (d.age)             setAge(d.age);
        if (d.height)          setHeight(d.height / 100);
        if (d.weight)          setWeight(d.weight);
        if (d.body_fat)        setBodyFat(d.body_fat);
        if (d.full_name)       setUserName(d.full_name);
        if (d.profile_image)   setProfileImage(d.profile_image);
        if (d.gender)          setGender(d.gender?.toLowerCase().includes("female") ? 0 : 1);
        if (d.activity_level)  setActivityLevel(d.activity_level);
        if (d.thermic_effect)  setThermicEffect(d.thermic_effect);
        if (d.weight_duration) setDuration(d.weight_duration);
        if (d.weight_freq)     setTimesPerWeek(d.weight_freq);
      } catch (e) { console.error(e); }
    })();
  }, [email]);

  useEffect(() => {
    if (!email || !weight) return;
    const t = setTimeout(async () => {
      try {
        await fetch(`${API_BASE_URL}/energy/save`, {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: decodeURIComponent(email), activity_level: activityLevel || "Sedentary",
            thermic_effect: Number(thermicEffect) || 1.1, weight_duration: Number(duration) || 0,
            weight_freq: Number(timesPerWeek) || 0,
            cardio_weekly_mins: cardioRows.reduce((s, r) => s + Number(r.duration) * Number(r.frequency), 0),
            tee: isNaN(finalTotal) ? 0 : Math.round(finalTotal),
            lean_body_mass: Math.round(lbmToUse * 10) / 10,
            training_expenditure: Math.round(trainingExp),
            training_day_tee: Math.round(trainingDayTEE),
            rest_day_tee: Math.round(restDayTEE),
          }),
        });
      } catch (e) { console.error(e); }
    }, 1000);
    return () => clearTimeout(t);
  }, [activityLevel, thermicEffect, duration, timesPerWeek, cardioRows, email, weight, finalTotal, lbmToUse, trainingExp, trainingDayTEE, restDayTEE]);

  const addRow    = () => setCardioRows(r => [...r, { id: Date.now(), category: "walking", specific: "walking for pleasure", factor: 0.058, duration: 30, frequency: 1 }]);
  const removeRow = (id: number) => setCardioRows(r => r.filter(x => x.id !== id));
  const updateRow = (id: number, field: keyof CardioRow, value: any) =>
    setCardioRows(rows => rows.map(r => {
      if (r.id !== id) return r;
      if (field === "category") { const f = CARDIO_DATA[value]?.[0] ?? { name: "", factor: 0 }; return { ...r, category: value, specific: f.name, factor: f.factor }; }
      if (field === "specific") { const factor = CARDIO_DATA[r.category]?.find(x => x.name === value)?.factor ?? 0; return { ...r, specific: value, factor }; }
      return { ...r, [field]: value };
    }));

  const energyChartData = processedCardio.map(r => ({ name: r.specific.split(",")[0], basal: Math.round(r.basalExp), net: Math.round(r.netExp) }));

  const teeBreakdown = [
    { label: "BMR",                                value: Math.round(bmrVal),            pct: finalTotal > 0 ? bmrVal / finalTotal : 0,            bar: "bg-blue-500",    text: "text-blue-400"    },
    { label: `Lifestyle ×${actFactor.toFixed(2)}`, value: Math.round(lifestyleVal),       pct: finalTotal > 0 ? lifestyleVal / finalTotal : 0,       bar: "bg-cyan-400",    text: "text-cyan-400"    },
    { label: "Cardio (net)",                       value: Math.round(avgDailyCardioNet),  pct: finalTotal > 0 ? avgDailyCardioNet / finalTotal : 0,  bar: "bg-emerald-400", text: "text-emerald-400" },
    { label: "Weights (net)",                      value: Math.round(avgDailyWeightsNet), pct: finalTotal > 0 ? avgDailyWeightsNet / finalTotal : 0, bar: "bg-amber-400",   text: "text-amber-400"   },
    { label: `TEF ×${thermicToUse.toFixed(2)}`,    value: Math.round(digestionVal),       pct: finalTotal > 0 ? digestionVal / finalTotal : 0,       bar: "bg-red-400",     text: "text-red-400"     },
  ];

  // Style tokens
  const bg      = isDarkMode ? "bg-[#0B1F35]"  : "bg-gray-50";
  const cardBg  = isDarkMode ? "bg-gray-700/50" : "bg-white";
  const bdr     = isDarkMode ? "border-white/10": "border-gray-200";
  const inBg    = isDarkMode ? "bg-[#0B1F35] border-white/10 text-white" : "bg-gray-50 border-gray-300 text-gray-900";
  const lbl     = isDarkMode ? "text-white/50"  : "text-gray-400";
  const txt     = isDarkMode ? "text-white"     : "text-gray-900";
  const muted   = isDarkMode ? "text-white/40"  : "text-gray-400";
  const divL    = isDarkMode ? "divide-white/5" : "divide-gray-100";
  const innerBg = isDarkMode ? "bg-[#0B1F35]"  : "bg-gray-50";

  return (
    <div className={`min-h-screen ${bg} ${txt} font-sans pb-20 transition-colors duration-300`}>

      {/* NAV */}
      <div className={`fixed inset-y-0 left-0 transform ${showNav ? "translate-x-0" : "-translate-x-full"} ${isDarkMode ? "bg-[#0B1F35] text-white" : "bg-white text-gray-900"} w-[240px] z-50 transition-transform duration-300 border-r ${bdr} shadow-2xl`}>
        <div className="p-6 flex justify-between items-center">
          <h1 className="text-xl font-bold tracking-wider text-[#3B82F6]">CYMRON</h1>
          <button onClick={() => setShowNav(false)} className="hover:opacity-70">
            <svg width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>
        <nav className="mt-4"><ul>
          {MENU_ITEMS.map((item, i) => (
            <li key={i} className={`border-b ${isDarkMode ? "border-gray-700/50" : "border-gray-100"}`}>
              <button onClick={() => { router.push(item.label === "Dashboard" ? "/" : `/${encodeURIComponent(email)}${item.path}`); setShowNav(false); }}
                className={`flex items-center w-full py-6 px-8 transition-colors ${item.label === "Energy" ? `${isDarkMode ? "bg-white/5" : "bg-gray-50"} border-l-2 border-[#DD3333] ${txt}` : isDarkMode ? "text-gray-400 hover:bg-white/5 hover:text-white" : "text-gray-500 hover:bg-gray-50"}`}>
                <span className="mr-4 text-lg">{item.icon}</span>
                <span className="text-lg font-medium">{item.label}</span>
              </button>
            </li>
          ))}
        </ul></nav>
      </div>
      {showNav && <div className="fixed inset-0 bg-black/50 z-40" onClick={() => setShowNav(false)} />}

      {/* HEADER */}
      <div className={`px-4 md:px-6 pt-4 pb-3 sticky top-0 z-30 ${isDarkMode ? "bg-[#0B1F35]" : "bg-white"}`}>
        <div className="flex items-center justify-between border-b border-gray-700/50 pb-4 relative">
          <div className="flex items-center gap-3">
            <button onClick={() => setShowNav(true)} className="p-2 hover:bg-white/10 rounded-lg">
              <svg width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h16" /></svg>
            </button>
            <div className={`flex items-center border ${isDarkMode ? "border-white/10 bg-[#0F1D3C]" : "border-gray-300 bg-gray-200"} rounded-full px-1`}>
              <button onClick={() => setIsDarkMode(true)}  className={`p-1 rounded-full ${isDarkMode ? "bg-white text-gray-900" : "text-gray-500"}`}><svg width="14" height="14" fill="currentColor" viewBox="0 0 20 20"><path d="M17.293 13.293A8 8 0 016.707 2.707a8.001 8.001 0 1010.586 10.586z" /></svg></button>
              <button onClick={() => setIsDarkMode(false)} className={`p-1 rounded-full ${!isDarkMode ? "bg-white text-gray-900" : "text-white/50"}`}><svg width="14" height="14" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M10 2a1 1 0 011 1v1a1 1 0 11-2 0V3a1 1 0 011-1zm4 8a4 4 0 11-8 0 4 4 0 018 0z" clipRule="evenodd" /></svg></button>
            </div>
            <div>
              <p className="text-lg lg:text-xl font-bold tracking-wider uppercase">Energy Expenditure</p>
              <p className={`text-[10px] tracking-widest uppercase ${muted}`}>Metabolic Analysis</p>
            </div>
          </div>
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
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-full bg-gray-600 overflow-hidden shrink-0 ring-2 ring-white/10">
              {profileImage ? <img src={profileImage} className="w-full h-full object-cover" alt="" /> : <div className="w-full h-full flex items-center justify-center text-sm font-bold text-white bg-gradient-to-br from-blue-400 to-cyan-300">{userName.substring(0, 2).toUpperCase()}</div>}
            </div>
            <div className="hidden sm:flex flex-col">
              <span className={`text-lg font-bold leading-tight ${isDarkMode ? "text-white" : "text-gray-900"}`}>{userName}</span>
              <span className={`text-xs uppercase tracking-widest ${muted}`}>Client</span>
            </div>
          </div>
        </div>
      </div>

      {/* MAIN */}
      <main className="max-w-7xl mx-auto p-4 md:p-6 space-y-4">

        {/*
          ┌──────────────────────────┬──────────────────────────┐
          │ LEFT  (3 cards)          │ RIGHT (2 cards)          │
          │ ① Client Stats           │ ① TEE + Breakdown        │
          │ ② BMR Calculator         │ ② Lifestyle & TEF        │
          │    + Est Body Fat        │    (flex-1, fills space) │
          │ ③ Weight Training        │                          │
          └──────────────────────────┴──────────────────────────┘
          items-stretch so right col Lifestyle card grows to match left.
        */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">

          {/* ══ LEFT ═════════════════════════════════════════════════════════ */}
          <div className="flex flex-col gap-4">

            {/* LEFT ① — Client Stats */}
            <div className={`${cardBg} border ${bdr} rounded-2xl p-5`}>
              <p className={`text-[10px] font-bold uppercase tracking-widest mb-3 ${lbl}`}>Client Stats</p>
              <div className="grid grid-cols-2 gap-2.5 mb-3">
                {[
                  { label: "Gender",   val: gender === 1 ? "Male" : "Female", unit: "",    color: gender === 1 ? "text-blue-400" : "text-pink-400" },
                  { label: "Age",      val: age,     unit: "yrs", color: txt },
                  { label: "Height",   val: height,  unit: "m",   color: txt },
                  { label: "Weight",   val: weight,  unit: "kg",  color: txt },
                  { label: "Body Fat", val: bodyFat, unit: "%",   color: txt },
                ].map(({ label, val: vv, unit, color }) => (
                  <div key={label}>
                    <p className={`text-[10px] font-bold uppercase tracking-widest mb-1 ${lbl}`}>{label}</p>
                    <div className={`border rounded-lg px-3 py-2 flex justify-between items-center ${inBg}`}>
                      <span className={`text-sm font-semibold ${color}`}>{vv}</span>
                      <span className={`text-[10px] ${muted}`}>{unit}</span>
                    </div>
                  </div>
                ))}
              </div>
              <div className={`text-center py-2.5 border-t ${bdr}`}>
                <span className="text-2xl font-bold">{leanBodyMass.toFixed(1)}</span>
                <span className={`text-sm ml-1 ${muted}`}>kg LBM</span>
              </div>
            </div>

            {/* LEFT ② — BMR Calculator + Est Body Fat */}
            <div className={`${cardBg} border ${bdr} rounded-2xl p-5`}>
              <p className={`text-[10px] font-bold uppercase tracking-widest mb-3 ${lbl}`}>BMR Calculator</p>

              {/* Toggle */}
              <div className={`flex ${innerBg} rounded-lg p-1 mb-4 border ${bdr}`}>
                <button onClick={() => setBmrCheckLbm(1)} className={`flex-1 py-1.5 rounded-md text-xs font-bold uppercase tracking-wider transition-all ${bmrCheckLbm === 1 ? "bg-[#DD3333] text-white" : muted}`}>Use True BF%</button>
                <button onClick={() => setBmrCheckLbm(0)} className={`flex-1 py-1.5 rounded-md text-xs font-bold uppercase tracking-wider transition-all ${bmrCheckLbm === 0 ? "bg-[#DD3333] text-white" : muted}`}>Use Est. BF%</button>
              </div>

              {/* BMR boxes */}
              <div className="grid grid-cols-2 gap-3 mb-4">
                {[
                  { label: "BMR (LBM)",    val: Math.round(bmrLbm),   active: bmrCheckLbm === 1 },
                  { label: "BMR (No LBM)", val: Math.round(bmrNoLbm), active: bmrCheckLbm === 0 },
                ].map(({ label, val: vv, active }) => (
                  <div key={label} className={`text-center p-4 rounded-xl border transition-colors ${active ? "border-[#DD3333]/50 bg-[#DD3333]/5" : `${bdr} ${innerBg}`}`}>
                    <p className={`text-[10px] font-bold uppercase tracking-widest mb-2 ${active ? "text-[#DD3333]/70" : lbl}`}>{label}</p>
                    <div className={`text-2xl font-bold ${active ? "text-[#DD3333]" : txt}`}>{vv}</div>
                    <p className={`text-[10px] mt-1 ${muted}`}>kcal</p>
                  </div>
                ))}
              </div>

              {/* Selected BMR row */}
              <div className={`flex items-center justify-between px-3 py-2 rounded-lg mb-4 ${innerBg} border ${bdr}`}>
                <span className={`text-[10px] uppercase tracking-widest font-bold ${lbl}`}>Selected BMR</span>
                <span className="text-sm font-bold font-mono text-[#DD3333]">{Math.round(selectedBmr)} kcal</span>
              </div>

              {/* Divider */}
              <div className={`border-t ${bdr} pt-4`}>
                <p className={`text-[10px] font-bold uppercase tracking-widest mb-3 ${lbl}`}>Estimated Body Fat</p>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { label: "BMI",      val: bmi.toFixed(2)           },
                    { label: "Est. BF%", val: estBf.toFixed(1) + "%"   },
                    { label: "Est. LBM", val: esLBM.toFixed(1) + " kg" },
                  ].map(({ label, val: vv }) => (
                    <div key={label} className={`text-center p-2.5 rounded-xl border ${bdr} ${innerBg}`}>
                      <p className={`text-[10px] font-bold uppercase tracking-widest mb-1 ${lbl}`}>{label}</p>
                      <p className="font-mono text-sm font-bold">{vv}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* LEFT ③ — Weight Training */}
            <div className={`${cardBg} border ${bdr} rounded-2xl p-5`}>
              <p className={`text-[10px] font-bold uppercase tracking-widest mb-3 ${lbl}`}>Weight Training</p>
              <div className="flex gap-3 items-center">
                <div className="flex-1 space-y-2.5">
                  {[
                    { label: "Duration (min)", val: duration,     setter: setDuration },
                    { label: "Times / Week",   val: timesPerWeek, setter: setTimesPerWeek },
                  ].map(({ label, val: vv, setter }) => (
                    <div key={label}>
                      <p className={`text-[10px] font-bold uppercase tracking-widest mb-1 ${lbl}`}>{label}</p>
                      <input type="number" min="0" value={vv}
                        onChange={e => setter(e.target.value === "" ? "" : Math.max(0, Number(e.target.value)))}
                        className={`w-full border rounded-lg px-3 py-2 text-sm outline-none focus:border-[#DD3333] transition-colors ${inBg}`} />
                    </div>
                  ))}
                </div>
                <div className="w-24 h-24 rounded-xl bg-gradient-to-br from-[#380e15] to-[#1a0508] border border-red-500/30 flex flex-col items-center justify-center text-center shrink-0">
                  <p className="text-[9px] font-bold text-red-300 uppercase tracking-widest mb-0.5">Daily Avg</p>
                  <div className="text-2xl font-bold text-white">{Math.round(avgDailyWeightsNet)}</div>
                  <p className="text-[10px] text-red-400">kcal</p>
                </div>
              </div>
            </div>

          </div>

          {/* ══ RIGHT ════════════════════════════════════════════════════════ */}
          <div className="flex flex-col gap-4">

            {/* RIGHT ① — TEE + breakdown */}
            <div className={`${cardBg} border ${bdr} rounded-2xl p-5`}>
              <p className={`text-[10px] font-bold uppercase tracking-widest mb-3 ${lbl}`}>Total Energy Expenditure</p>

              <div className="text-center mb-4">
                <div className="text-7xl font-bold tracking-tighter">{Math.round(finalTotal)}</div>
                <p className={`text-xs uppercase tracking-widest mt-1 ${muted}`}>kcal / day</p>
              </div>

              <div className={`flex justify-around py-3 border-y ${bdr} mb-4`}>
                <div className="text-center">
                  <p className={`text-[10px] uppercase tracking-widest mb-1 ${muted}`}>Training Day</p>
                  <span className="text-xl font-bold">{Math.round(trainingDayTEE)}</span>
                  <span className={`text-xs ml-1 ${muted}`}>kcal</span>
                </div>
                <div className={`w-px ${isDarkMode ? "bg-white/10" : "bg-gray-200"}`} />
                <div className="text-center">
                  <p className={`text-[10px] uppercase tracking-widest mb-1 ${muted}`}>Rest Day</p>
                  <span className="text-xl font-bold">{Math.round(restDayTEE)}</span>
                  <span className={`text-xs ml-1 ${muted}`}>kcal</span>
                </div>
              </div>

              <p className={`text-[10px] font-bold uppercase tracking-widest mb-2 ${lbl}`}>Breakdown</p>
              <div className="flex h-4 rounded-lg overflow-hidden mb-3 gap-px">
                {teeBreakdown.map(({ label, pct, bar }) => (
                  <div key={label} className={bar} style={{ width: `${Math.max(0, pct * 100)}%` }} title={label} />
                ))}
              </div>
              <div className="space-y-1.5">
                {teeBreakdown.map(({ label, value, pct, bar, text }) => (
                  <div key={label} className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className={`w-2 h-2 rounded-sm shrink-0 ${bar}`} />
                      <span className={`text-xs ${muted}`}>{label}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className={`text-xs font-mono ${text}`}>{(pct * 100).toFixed(1)}%</span>
                      <span className={`text-xs font-bold font-mono w-10 text-right ${isDarkMode ? "text-white/70" : "text-gray-700"}`}>{value}</span>
                    </div>
                  </div>
                ))}
                <div className={`flex items-center justify-between pt-2 border-t ${bdr}`}>
                  <span className="text-xs font-bold uppercase tracking-widest text-[#DD3333]">Total</span>
                  <span className="text-xs font-bold font-mono text-[#DD3333]">{Math.round(finalTotal)}</span>
                </div>
              </div>
            </div>

            {/* RIGHT ② — Lifestyle & TEF — flex-1 so it stretches to match left column height */}
            <div className={`${cardBg} border ${bdr} rounded-2xl p-5 flex-1 flex flex-col`}>
              <p className={`text-[10px] font-bold uppercase tracking-widest mb-4 ${lbl}`}>Lifestyle & TEF</p>

              <div className="flex flex-col gap-3 flex-1">

                {/* Physical Activity Level */}
                <div>
                  <p className={`text-[10px] font-bold uppercase tracking-widest mb-1 ${lbl}`}>Physical Activity Level</p>
                  <div className="relative">
                    <select value={activityLevel} onChange={e => setActivityLevel(e.target.value)}
                      className={`w-full border rounded-lg px-3 py-2.5 text-sm appearance-none outline-none focus:border-[#DD3333] cursor-pointer ${inBg}`}>
                      {["Sedentary","Somewhat Active","Active","Very Active"].map(o => <option key={o}>{o}</option>)}
                    </select>
                    <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none opacity-50 text-[10px]">▼</div>
                  </div>
                </div>

                {/* Thermic Effect */}
                <div>
                  <p className={`text-[10px] font-bold uppercase tracking-widest mb-1 ${lbl}`}>Thermic Effect (1.10 – 1.25)</p>
                  <input type="number" step="0.01" min="1.1" max="1.25" value={thermicEffect}
                    onChange={e => setThermicEffect(e.target.value)}
                    className={`w-full border rounded-lg px-3 py-2.5 text-sm outline-none focus:border-[#DD3333] ${inBg}`} />
                </div>

                {/* 4-stat grid */}
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { label: "Activity Factor",  val: actFactor.toFixed(2),                                             sub: "multiplier"   },
                    { label: "Lifestyle kcal",   val: Math.round(lifestyleVal),                                         sub: "kcal / day"   },
                    { label: "TEF Contribution", val: Math.round(digestionVal),                                         sub: "kcal / day"   },
                    { label: "Net Exercise",     val: Math.round(avgDailyCardioNet + avgDailyWeightsNet),                sub: "daily avg"    },
                  ].map(({ label, val: vv, sub }) => (
                    <div key={label} className={`text-center p-3 rounded-xl border ${bdr} ${innerBg}`}>
                      <p className={`text-[10px] font-bold uppercase tracking-widest mb-1 ${lbl}`}>{label}</p>
                      <p className="text-lg font-bold font-mono">{vv}</p>
                      <p className={`text-[10px] mt-0.5 ${muted}`}>{sub}</p>
                    </div>
                  ))}
                </div>

                {/* REE hero — pushed to bottom */}
                <div className="mt-auto bg-gradient-to-br from-[#380e15] to-[#1a0508] border border-red-500/30 rounded-xl p-5 text-center">
                  <p className="text-[10px] font-bold text-red-200 uppercase tracking-widest mb-1">Resting Energy Expenditure</p>
                  <div className="text-4xl font-bold text-white">{Math.round(ree)}</div>
                  <p className="text-[10px] text-red-400 mt-1 tracking-widest uppercase">kcal / day</p>
                </div>

              </div>
            </div>

          </div>
        </div>

        {/* ── Cardio Block ─────────────────────────────────────────────────────── */}
        <div className={`${cardBg} border ${bdr} rounded-2xl overflow-hidden`}>
          <div className={`px-5 py-3.5 border-b ${bdr} flex flex-col md:flex-row justify-between items-center gap-3`}>
            <div className="flex items-center gap-4">
              <p className={`text-[10px] font-bold uppercase tracking-widest ${lbl}`}>Cardio Activity Log</p>
              <div className={`flex ${innerBg} rounded-lg p-1 border ${bdr}`}>
                {(["table","graph"] as const).map(m => (
                  <button key={m} onClick={() => setViewMode(m)} className={`px-4 py-1 rounded-md text-xs font-bold transition-all capitalize ${viewMode === m ? "bg-[#DD3333] text-white" : muted}`}>{m}</button>
                ))}
              </div>
            </div>
            {viewMode === "table" && (
              <button onClick={addRow} className="bg-[#DD3333] hover:bg-[#c02020] text-white text-xs font-bold px-4 py-1.5 rounded-lg transition uppercase tracking-widest">+ Add Activity</button>
            )}
          </div>
          <div className={`grid grid-cols-3 divide-x ${isDarkMode ? `${divL} bg-[#0B1F35]/50` : "divide-gray-100 bg-gray-50"}`}>
            {[
              { label: "Weekly Planned", val: totalWeeklyCardioNet.toFixed(0), red: false },
              { label: "Daily Avg",      val: avgDailyCardioNet.toFixed(0),    red: false },
              { label: "TEF-Corrected",  val: trainingExp.toFixed(0),          red: true  },
            ].map(({ label, val: vv, red }) => (
              <div key={label} className={`p-3 text-center ${red ? "bg-red-900/10" : ""}`}>
                <p className={`text-[10px] font-bold uppercase tracking-widest mb-1 ${red ? "text-red-300" : muted}`}>{label}</p>
                <div className="text-xl font-bold">{vv} <span className={`text-xs font-normal ${red ? "text-red-400" : muted}`}>kcal</span></div>
              </div>
            ))}
          </div>
          {isMounted && viewMode === "table" ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className={`text-[10px] uppercase font-bold tracking-widest ${isDarkMode ? "bg-gray-700/50 text-white/40" : "bg-gray-100 text-gray-400"}`}>
                  <tr>{["Type","Specific","Factor","Mins","Week","Total","Basal","Net",""].map(h => <th key={h} className="px-3 py-2.5">{h}</th>)}</tr>
                </thead>
                <tbody className={`divide-y ${divL}`}>
                  {processedCardio.map(row => (
                    <tr key={row.id} className={`transition ${isDarkMode ? "hover:bg-white/5" : "hover:bg-gray-50"}`}>
                      <td className="px-3 py-2"><select value={row.category} onChange={e => updateRow(row.id,"category",e.target.value)} className={`w-32 rounded border px-2 py-1 text-xs outline-none focus:border-[#DD3333] ${inBg}`}>{Object.keys(CARDIO_DATA).map(c => <option key={c} value={c}>{c}</option>)}</select></td>
                      <td className="px-3 py-2"><select value={row.specific} onChange={e => updateRow(row.id,"specific",e.target.value)} className={`w-48 rounded border px-2 py-1 text-xs outline-none focus:border-[#DD3333] ${inBg}`}>{CARDIO_DATA[row.category]?.map(x => <option key={x.name} value={x.name}>{x.name}</option>)}</select></td>
                      <td className={`px-3 py-2 font-mono text-xs ${muted}`}>{row.factor.toFixed(3)}</td>
                      <td className="px-3 py-2"><input type="number" min="0" value={row.duration} onChange={e => updateRow(row.id,"duration",e.target.value===""?"":Math.max(0,Number(e.target.value)))} className={`w-14 px-2 py-1 rounded border text-xs outline-none ${inBg}`} /></td>
                      <td className="px-3 py-2"><input type="number" min="0" value={row.frequency} onChange={e => updateRow(row.id,"frequency",e.target.value===""?"":Math.max(0,Number(e.target.value)))} className={`w-12 px-2 py-1 rounded border text-xs outline-none ${inBg}`} /></td>
                      <td className={`px-3 py-2 font-mono text-xs ${isDarkMode?"text-white/70":"text-gray-600"}`}>{Math.round(row.totalExp)}</td>
                      <td className={`px-3 py-2 font-mono text-xs ${muted}`}>{Math.round(row.basalExp)}</td>
                      <td className="px-3 py-2 font-mono text-xs font-bold text-[#DD3333]">{Math.round(row.netExp)}</td>
                      <td className="px-3 py-2"><button onClick={() => removeRow(row.id)} className={`hover:text-[#DD3333] transition text-lg ${muted}`}>×</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : isMounted && (
            <div className="p-4">
              <div className="h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={energyChartData}>
                    <defs>
                      <linearGradient id="gradNet"   x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#06b6d4" stopOpacity={0.9}/><stop offset="95%" stopColor="#06b6d4" stopOpacity={0.1}/></linearGradient>
                      <linearGradient id="gradBasal" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#475569" stopOpacity={0.9}/><stop offset="95%" stopColor="#1e293b" stopOpacity={0.5}/></linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#ffffff05" vertical={false}/>
                    <XAxis dataKey="name" stroke="#64748b" tick={{fontSize:11}}/>
                    <YAxis stroke="#64748b"/>
                    <Tooltip contentStyle={{backgroundColor:"#1e293b",border:"none",borderRadius:"8px",color:"#fff"}}/>
                    <Area type="monotone" dataKey="basal" stackId="1" stroke="#475569" fill="url(#gradBasal)" strokeWidth={2}/>
                    <Area type="monotone" dataKey="net"   stackId="1" stroke="#06b6d4" fill="url(#gradNet)"   strokeWidth={2}/>
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </div>

      </main>
    </div>
  );
}