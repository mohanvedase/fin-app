"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import API_BASE_URL from "@/config";

interface NutritionState {
  weight: number;
  lbm: number;
  tee: number;
  trainingTEE: number;
  restTEE: number;
  trainingFreq: number;
  bmr: number;
  activityLevel: string;
}

interface EditableMacros {
  calories: number;
  protein: number;
  fat: number;
  carbs: number;
}

// ─── Defined OUTSIDE component to prevent remount on re-render ───────────────
function EditCell({
  value,
  onChange,
  color = "text-white",
  isDarkMode,
}: {
  value: number;
  onChange: (v: number) => void;
  color?: string;
  isDarkMode: boolean;
}) {
  return (
    <input
      type="number"
      value={value}
      onChange={e => onChange(Number(e.target.value))}
      className={`w-20 border border-[#DD3333]/60 rounded-lg px-2 py-1 text-center font-bold text-sm outline-none focus:border-[#DD3333] focus:ring-1 focus:ring-[#DD3333]/30 transition-colors ${color} ${isDarkMode ? "bg-[#0B1F35]" : "bg-gray-50"}`}
    />
  );
}

const MENU_ITEMS = [
  { label: "Dashboard",        path: "/",        icon: "🏠" },
  { label: "Overview",         path: "/",        icon: "📊" },
  { label: "Energy",           path: "/energy",  icon: "⚡" },
  { label: "Macro",            path: "/macro",   icon: "🥗" },
  { label: "Body Composition", path: "/report",  icon: "📋" },
  { label: "Workout",          path: "/program", icon: "🏋️" },
];

const MEAL_CONFIG: any = {
  "Nutrition FULL": {
    train: [
      { name: "Breakfast", r: 0.18 }, { name: "Lunch", r: 0.18 },
      { name: "Post-Workout", r: 0.32 }, { name: "Dinner", r: 0.32 }
    ],
    rest: [
      { name: "Breakfast", r: 0.25 }, { name: "Afternoon", r: 0.25 }, { name: "Dinner", r: 0.50 }
    ]
  },
  "Nutrition Fasting": {
    train: [
      { name: "Brunch", r: 0.20 }, { name: "Pre-Workout", r: 0.20 }, { name: "Dinner", r: 0.60 }
    ],
    rest: [{ name: "Brunch", r: 0.45 }, { name: "Dinner", r: 0.55 }]
  },
  "Nutrition PSFM": {
    train: [
      { name: "Meal 1", r: 0.25 }, { name: "Meal 2", r: 0.25 },
      { name: "Meal 3", r: 0.25 }, { name: "Meal 4", r: 0.25 }
    ],
    rest: [
      { name: "Meal 1", r: 0.25 }, { name: "Meal 2", r: 0.25 },
      { name: "Meal 3", r: 0.25 }, { name: "Meal 4", r: 0.25 }
    ]
  },
  "Nutrition Cut Bulk Full": {
    train: [
      { name: "Breakfast", r: 0.18 }, { name: "Lunch", r: 0.18 },
      { name: "Pre-Workout", r: 0.22 }, { name: "Dinner", r: 0.42 }
    ],
    rest: [
      { name: "Breakfast", r: 0.28 }, { name: "Lunch", r: 0.33 }, { name: "Dinner", r: 0.39 }
    ]
  },
  "Nutrition Cut Bulk": {
    train: [
      { name: "Breakfast", r: 0.20 }, { name: "Lunch", r: 0.20 },
      { name: "Pre-Workout", r: 0.20 }, { name: "Dinner", r: 0.40 }
    ],
    rest: [{ name: "Brunch", r: 0.50 }, { name: "Dinner", r: 0.50 }]
  },
  "Nutrition Keto": {
    train: [
      { name: "Pre-workout", r: 0.06 }, { name: "Lunch", r: 0.31 },
      { name: "Pre-workout", r: 0.31 }, { name: "Dinner", r: 0.32 }
    ],
    rest: [
      { name: "Breakfast", r: 0.25 }, { name: "Lunch", r: 0.25 }, { name: "Dinner", r: 0.50 }
    ]
  },
  "Nutrition wPSMF 3": {
    train: [
      { name: "Brunch", r: 0.20 }, { name: "Pre-workout", r: 0.21 }, { name: "Dinner", r: 0.59 }
    ],
    rest: [{ name: "Brunch", r: 0.45 }, { name: "Dinner", r: 0.55 }]
  },
  "Nutrition wPSMF 4": {
    train: [
      { name: "Breakfast", r: 0.18 }, { name: "Lunch", r: 0.18 },
      { name: "Pre-workout", r: 0.18 }, { name: "Dinner", r: 0.46 }
    ],
    rest: [
      { name: "Breakfast", r: 0.25 }, { name: "Lunch", r: 0.25 },
      { name: "Afternoon", r: 0.25 }, { name: "Dinner", r: 0.25 }
    ]
  },
  "Nutrition VEGAN": {
    train: [
      { name: "Breakfast", r: 0.20 }, { name: "Lunch", r: 0.20 },
      { name: "Pre-workout", r: 0.20 }, { name: "Dinner", r: 0.40 }
    ],
    rest: [
      { name: "Breakfast", r: 0.25 }, { name: "Lunch", r: 0.25 }, { name: "Dinner", r: 0.50 }
    ]
  },
  "Nutrition 5 Meals": {
    train: [
      { name: "Pre-Workout", r: 0.06 }, { name: "Post-Workout", r: 0.24 },
      { name: "Lunch", r: 0.24 }, { name: "Afternoon", r: 0.24 }, { name: "Dinner", r: 0.22 }
    ],
    rest: [
      { name: "Breakfast", r: 0.34 }, { name: "Lunch", r: 0.17 },
      { name: "Afternoon", r: 0.17 }, { name: "Dinner", r: 0.32 }
    ]
  }
};

const DIET_TEXT: any = {
  "Nutrition FULL": {
    general: [
      "1) Your mean frequency is 4 meals per day. Maintain a fixed meal schedule within 1 hour of your regular mealtime.",
      "2) Low-calorie beverages (decaf coffee, herbal tea, water) are permitted indefinitely.",
      "3) Use a kitchen scale to weigh food accurately.",
      "4) Use the app Cronometer to track nutrition — add 'USDA' to food names for accurate values.",
      "5) Track all extra calories outside the schedule.",
      "6) Occasional treats are fine as long as you account for them.",
      "7) Use a spray of olive/coconut oil or no fat at all when pan frying."
    ],
    supplements: [
      "1) Take supplements after the biggest meals of the day.",
      "2) Omega-3: eat fatty fish 3x/week or take 10g natural fish oil (3g EPA+DHA).",
      "3) Vitamin D: 4000IU daily; skip on sunny days.",
      "4) Caffeine: 1 espresso (~100mg) 30 min before training if desired.",
      "5) Creatine monohydrate: 5-day loading at 20g/day, then 5g/day maintenance.",
      "6) Multivitamin on rest days if dietary recommendations aren't fully met.",
      "7) Iodized salt for iodine intake.",
      "8) Zinc 10mg if no whole grains, shellfish, liver, or red meat that day.",
      "9) Magnesium citrate 200mg with last meal if diet is low in vegetables/fish.",
      "10) Protein powder: whey + micellar casein blend (50-80% casein) if needed."
    ]
  }
};

type SaveStatus = "idle" | "saving" | "saved" | "error";

export default function NutritionScreen() {
  const params = useParams();
  const router = useRouter();
  const email  = decodeURIComponent(params.email as string);

  const [isDarkMode,    setIsDarkMode]    = useState(true);
  const [showNav,       setShowNav]       = useState(false);
  const [activeTab,     setActiveTab]     = useState<"optimization" | "breakdown">("optimization");
  const [loading,       setLoading]       = useState(true);
  const [dietType,      setDietType]      = useState("Nutrition FULL");
  const [trainingTime,  setTrainingTime]  = useState<"Morning" | "Evening">("Evening");

  const [userData, setUserData] = useState<NutritionState>({
    weight: 70, lbm: 60, tee: 2500, trainingTEE: 2800, restTEE: 2200,
    trainingFreq: 5, bmr: 1600, activityLevel: "Sedentary"
  });

  const [energyDeficit,  setEnergyDeficit]  = useState<number>(0.8);
  const [psfmMultiplier, setPsfmMultiplier] = useState<number>(12);
  const [isKeto,         setIsKeto]         = useState(false);
  const [isFatAdjusted,  setIsFatAdjusted]  = useState(false);

  const [isEditingTargets, setIsEditingTargets] = useState(false);
  const [editedTraining,   setEditedTraining]   = useState<EditableMacros>({ calories: 0, protein: 0, fat: 0, carbs: 0 });
  const [editedRest,       setEditedRest]       = useState<EditableMacros>({ calories: 0, protein: 0, fat: 0, carbs: 0 });
  const [saveStatus,       setSaveStatus]       = useState<SaveStatus>("idle");
  const [savedHistory,     setSavedHistory]     = useState<any[]>([]);
  const [showHistory,      setShowHistory]      = useState(false);
  const [notes,            setNotes]            = useState("");
  const [hasSavedOverride, setHasSavedOverride] = useState(false);

  const [userName,     setUserName]     = useState("User");
  const [profileImage, setProfileImage] = useState("");

  // ── Style tokens (mirrors Energy page) ──────────────────────────────────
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
    const days  = ["S","M","T","W","Th","F","S"];
    const today = new Date();
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(today);
      d.setDate(today.getDate() - (6 - i));
      return { day: days[d.getDay()], date: d.getDate(), isToday: d.toDateString() === today.toDateString() };
    });
  };
  const dateStrip = generateDateStrip();

  // ── Fetch user data ──────────────────────────────────────────────────────
  useEffect(() => {
    const fetchData = async () => {
      if (!email) return;
      try {
        setLoading(true);
        const res  = await fetch(`${API_BASE_URL}/intake/${email}`);
        if (!res.ok) throw new Error("Failed to fetch");
        const data = await res.json();
        const roughBMR = data.weight ? 10 * data.weight + 6.25 * (data.height || 170) - 5 * (data.age || 25) + 5 : 1600;
        setUserData({
          weight:        data.weight || 70,
          lbm:           data.lean_body_mass || (data.weight ? data.weight * 0.85 : 60),
          tee:           data.tee || 2500,
          trainingTEE:   data.training_day_tee || (data.tee + 300),
          restTEE:       data.rest_day_tee || (data.tee - 200),
          trainingFreq:  data.weight_freq || 5,
          bmr:           roughBMR,
          activityLevel: data.activity_level || "Sedentary"
        });
        if (data.full_name)     setUserName(data.full_name);
        if (data.profile_image) setProfileImage(data.profile_image);

        try {
          const activeRes = await fetch(`${API_BASE_URL}/nutrition/targets/active/${encodeURIComponent(email)}`);
          if (activeRes.ok) {
            const active = await activeRes.json();
            if (active.has_targets && active.training && active.rest) {
              setEditedTraining({ calories: active.training.calories, protein: active.training.protein, fat: active.training.fat, carbs: active.training.carbs });
              setEditedRest({ calories: active.rest.calories, protein: active.rest.protein, fat: active.rest.fat, carbs: active.rest.carbs });
              setHasSavedOverride(true);
            }
          }
        } catch (_) {}
      } catch (err) {
        console.error("Fetch error:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [email]);

  const fetchHistory = async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/nutrition/targets/history/${encodeURIComponent(email)}`);
      if (res.ok) { const data = await res.json(); setSavedHistory(data); }
    } catch (e) { console.error("History fetch error:", e); }
  };
  useEffect(() => { fetchHistory(); }, [email]);

  // ── Core calculations ────────────────────────────────────────────────────
  const calculations = useMemo(() => {
    const { weight, lbm, tee, trainingFreq, trainingTEE, restTEE, bmr } = userData;
    const restDays    = 7 - trainingFreq;
    const dailyTarget = tee * energyDeficit;
    const weeklyTarget = dailyTarget * 7;
    const avgDailyExerciseCost = Math.max(0, ((trainingTEE - restTEE) * trainingFreq) / 7);
    const ea = lbm > 0 ? (dailyTarget - avgDailyExerciseCost) / lbm : 0;

    const optimalProtein    = 1.8 * weight;
    const restDayProtein    = 1.6 * weight;
    const concurrentProtein = 2.1 * weight;
    const obeseProtein      = 2.3 * lbm;
    const obeseRestProtein  = 2.1 * lbm;
    const vegProtein        = optimalProtein * 1.2;
    const veganProtein      = optimalProtein * 1.5;
    const veganRestProtein  = optimalProtein * 1.33;

    const optimalFat       = (dailyTarget * 0.4) / 9;
    const nearMaxFat       = (bmr * 0.4) / 9;
    const minFat           = (dailyTarget * 0.2) / 9;
    const thirtyPercentFat = (dailyTarget * 0.3) / 9;

    const finalProtein      = optimalProtein;
    const finalAverageFat   = isFatAdjusted ? lbm : thirtyPercentFat;
    const finalAverageCarbs = Math.max(0, (dailyTarget - (finalProtein * 4) - (finalAverageFat * 9)) / 4);
    const dailyCalorieCheck = (finalAverageCarbs * 4) + (finalProtein * 4) + (finalAverageFat * 9);
    const isCalorieCheckCorrect = Math.abs(dailyCalorieCheck - dailyTarget) < 10;

    const cutMealDaily   = (optimalProtein / 7) * 9.7;
    const cutMealWeekly  = (cutMealDaily * restDays * trainingFreq) + (cutMealDaily * trainingFreq * (trainingFreq - restDays));
    const bulkMealWeekly = weeklyTarget - cutMealWeekly;
    const bulkMealDaily  = trainingFreq > 0 ? bulkMealWeekly / (trainingFreq * 4) : 0;

    const rdPro   = restDayProtein;
    const rdCals  = rdPro * psfmMultiplier;
    const rdFat   = Math.max(0, ((rdCals - (4 * rdPro)) / 8.5) * 0.5);
    const rdCarbs = Math.max(0, (rdCals - (rdPro * 4) - (rdFat * 9)) / 4);
    const rdEA    = lbm > 0 ? rdCals / lbm : 0;

    const tdPro        = restDayProtein;
    const tdCals       = trainingFreq > 0 ? (weeklyTarget - (rdCals * restDays)) / trainingFreq : 0;
    const weeklyFinalFat = finalAverageFat * 7;
    const tdFat        = trainingFreq > 3 ? Math.max(0, (weeklyFinalFat - (rdFat * restDays)) / trainingFreq) : (1280 / 9);
    const tdCarbs      = Math.max(0, (tdCals - (tdPro * 4) - (tdFat * 9)) / 4);
    const tdEA         = lbm > 0 ? (tdCals - (trainingTEE - restTEE)) / lbm : 0;

    const avgPro   = ((rdPro * restDays) + (tdPro * trainingFreq)) / 7;
    const avgCals  = ((rdCals * restDays) + (tdCals * trainingFreq)) / 7;
    const avgFat   = ((rdFat * restDays) + (tdFat * trainingFreq)) / 7;
    const avgCarbs = ((rdCarbs * restDays) + (tdCarbs * trainingFreq)) / 7;
    const avgEA    = ((rdEA * restDays) + (tdEA * trainingFreq)) / 7;

    return {
      dailyTarget, weeklyTarget, ea,
      optimalProtein, restDayProtein, concurrentProtein, obeseProtein, obeseRestProtein,
      vegProtein, veganProtein, veganRestProtein,
      optimalFat, nearMaxFat, minFat, thirtyPercentFat,
      finalAverageCarbs, finalProtein, finalAverageFat, dailyCalorieCheck, isCalorieCheckCorrect,
      cutMealDaily, cutMealWeekly, bulkMealDaily, bulkMealWeekly,
      rdPro, rdCals, rdFat, rdCarbs, rdEA,
      tdPro, tdCals, tdFat, tdCarbs, tdEA,
      avgPro, avgCals, avgFat, avgCarbs, avgEA,
      restDays, weeklyCheck: (rdCals * restDays) + (tdCals * trainingFreq), adjustedFat: isFatAdjusted ? lbm : 0
    };
  }, [userData, energyDeficit, psfmMultiplier, isFatAdjusted, isKeto]);

  const editedAvg = useMemo(() => {
    const freq  = userData.trainingFreq;
    const rest  = calculations.restDays;
    const total = freq + rest;
    return {
      calories: Math.round((editedTraining.calories * freq + editedRest.calories * rest) / total),
      protein:  Math.round((editedTraining.protein  * freq + editedRest.protein  * rest) / total),
      fat:      Math.round((editedTraining.fat       * freq + editedRest.fat       * rest) / total),
      carbs:    Math.round((editedTraining.carbs     * freq + editedRest.carbs     * rest) / total),
    };
  }, [editedTraining, editedRest, userData.trainingFreq, calculations.restDays]);

  const prevPsfm = useRef(psfmMultiplier);
  useEffect(() => {
    const psfmChanged = prevPsfm.current !== psfmMultiplier;
    prevPsfm.current  = psfmMultiplier;
    const shouldSync  = psfmChanged || (!isEditingTargets && !hasSavedOverride);
    if (!shouldSync) return;
    if (psfmChanged) setHasSavedOverride(false);
    setEditedTraining({ calories: Math.round(calculations.tdCals), protein: Math.round(calculations.tdPro), fat: Math.round(calculations.tdFat), carbs: Math.round(calculations.tdCarbs) });
    setEditedRest({ calories: Math.round(calculations.rdCals), protein: Math.round(calculations.rdPro), fat: Math.round(calculations.rdFat), carbs: Math.round(calculations.rdCarbs) });
  }, [calculations, isEditingTargets, hasSavedOverride, psfmMultiplier]);

  const handleSaveTargets = async () => {
    setSaveStatus("saving");
    try {
      const payload = {
        email, diet_type: dietType, training_freq: userData.trainingFreq,
        rest_days: calculations.restDays, energy_deficit: energyDeficit,
        psfm_multiplier: psfmMultiplier,
        training_calories: editedTraining.calories, training_protein: editedTraining.protein,
        training_fat: editedTraining.fat, training_carbs: editedTraining.carbs,
        rest_calories: editedRest.calories, rest_protein: editedRest.protein,
        rest_fat: editedRest.fat, rest_carbs: editedRest.carbs,
        avg_calories: editedAvg.calories, avg_protein: editedAvg.protein,
        avg_fat: editedAvg.fat, avg_carbs: editedAvg.carbs, notes,
      };
      const res = await fetch(`${API_BASE_URL}/nutrition/targets/save`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error("Save failed");
      setSaveStatus("saved");
      setIsEditingTargets(false);
      setHasSavedOverride(true);
      fetchHistory();
      setTimeout(() => setSaveStatus("idle"), 3000);
    } catch (e) {
      console.error("Save error:", e);
      setSaveStatus("error");
      setTimeout(() => setSaveStatus("idle"), 3000);
    }
  };

  const getMealBreakdown = () => {
    const tdPro = editedTraining.protein, tdFat = editedTraining.fat, tdCarbs = editedTraining.carbs, tdCals = editedTraining.calories;
    const rdPro = editedRest.protein, rdFat = editedRest.fat, rdCarbs = editedRest.carbs, rdCals = editedRest.calories;
    if (dietType === "Nutrition Keto") {
      const ketoCarbLimit = 40;
      return {
        train: [
          { name: "Pre-workout", p: Math.round(tdPro*0.2),  f: Math.round(tdFat*0.1), c: 0,  k: Math.round(tdCals*0.1) },
          { name: "Lunch",       p: Math.round(tdPro*0.26), f: Math.round(tdFat*0.3), c: 13, k: Math.round(tdCals*0.3) },
          { name: "Pre-workout", p: Math.round(tdPro*0.26), f: Math.round(tdFat*0.3), c: 13, k: Math.round(tdCals*0.3) },
          { name: "Dinner",      p: Math.round(tdPro*0.28), f: Math.round(tdFat*0.3), c: 14, k: Math.round(tdCals*0.3) },
        ],
        rest: [{ name: "Breakfast", r: 0.25 }, { name: "Lunch", r: 0.25 }, { name: "Dinner", r: 0.5 }]
          .map((m: any) => ({ name: m.name, p: Math.round(rdPro*m.r), f: Math.round(rdFat*m.r), c: Math.round(ketoCarbLimit*m.r), k: Math.round(rdCals*m.r) }))
      };
    }
    const config = MEAL_CONFIG[dietType] || MEAL_CONFIG["Nutrition FULL"];
    return {
      train: config.train.map((m: any) => ({ name: m.name, p: Math.round(tdPro*m.r), f: Math.round(tdFat*m.r), c: Math.round(tdCarbs*m.r), k: Math.round(tdCals*m.r) })),
      rest:  config.rest.map((m: any)  => ({ name: m.name, p: Math.round(rdPro*m.r), f: Math.round(rdFat*m.r), c: Math.round(rdCarbs*m.r), k: Math.round(rdCals*m.r) }))
    };
  };

  const meals       = getMealBreakdown();
  const currentText = DIET_TEXT[dietType] || DIET_TEXT["Nutrition FULL"];

  const saveButtonLabel =
    saveStatus === "saving" ? (
      <span className="flex items-center gap-2">
        <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
        </svg>
        Saving…
      </span>
    ) : saveStatus === "saved" ? (
      <span className="flex items-center gap-2">
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7"/></svg>
        Saved!
      </span>
    ) : saveStatus === "error" ? <span>⚠ Error — Retry</span>
    : (
      <span className="flex items-center gap-2">
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4"/></svg>
        Confirm & Save Targets
      </span>
    );

  if (loading) return (
    <div className={`min-h-screen ${bg} flex items-center justify-center ${txt}`}>
      <div className="flex flex-col items-center gap-3">
        <svg className="animate-spin w-8 h-8 text-[#DD3333]" fill="none" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
        </svg>
        <p className={`text-[10px] font-bold uppercase tracking-widest ${muted}`}>Loading Nutrition Strategy…</p>
      </div>
    </div>
  );

  return (
    <div className={`min-h-screen ${bg} ${txt} font-sans pb-20 transition-colors duration-300`}>

      {/* ── SLIDE NAV (matches Energy page exactly) ─────────────────────── */}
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
                className={`flex items-center w-full py-6 px-8 transition-colors ${item.label === "Macro" ? `${isDarkMode ? "bg-white/5" : "bg-gray-50"} border-l-2 border-[#DD3333] ${txt}` : isDarkMode ? "text-gray-400 hover:bg-white/5 hover:text-white" : "text-gray-500 hover:bg-gray-50"}`}>
                <span className="mr-4 text-lg">{item.icon}</span>
                <span className="text-lg font-medium">{item.label}</span>
              </button>
            </li>
          ))}
        </ul></nav>
      </div>
      {showNav && <div className="fixed inset-0 bg-black/50 z-40" onClick={() => setShowNav(false)}/>}

      {/* ── HEADER (matches Energy page exactly) ────────────────────────── */}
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
              <p className="text-lg lg:text-xl font-bold tracking-wider uppercase">Nutrition Strategy</p>
              <p className={`text-[10px] tracking-widest uppercase ${muted}`}>Macro Optimization</p>
            </div>
          </div>

          {/* Date strip — center (desktop only) */}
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

      {/* ── MAIN ────────────────────────────────────────────────────────── */}
      <main className="max-w-7xl mx-auto p-4 md:p-6 space-y-4">

        {/* Tab Toggle */}
        <div className="flex justify-center">
          <div className={`flex ${innerBg} rounded-lg p-1 border ${bdr}`}>
            {(["optimization","breakdown"] as const).map(tab => (
              <button key={tab} onClick={() => setActiveTab(tab)}
                className={`px-8 py-2 rounded-md text-xs font-bold uppercase tracking-wider transition-all capitalize ${activeTab === tab ? "bg-[#DD3333] text-white" : muted}`}>
                {tab === "optimization" ? "Macro Optimization" : "Breakdown"}
              </button>
            ))}
          </div>
        </div>

        {/* ══════════════════════════════════════════════════════════════════ */}
        {/* VIEW A: OPTIMIZATION                                              */}
        {/* ══════════════════════════════════════════════════════════════════ */}
        {activeTab === "optimization" && (
          <div className="space-y-4">

            {/* TOP ROW — TEE + Intake */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

              {/* TEE Card */}
              <div className={`${cardBg} border ${bdr} rounded-2xl p-5`}>
                <div className="flex items-center justify-between mb-4">
                  <p className={`text-[10px] font-bold uppercase tracking-widest ${lbl}`}>Total Energy Expenditure</p>
                  <div className="flex items-center gap-2 bg-gradient-to-r from-[#380e15] to-[#1a0508] border border-red-500/30 px-3 py-1.5 rounded-lg">
                    <span className={`text-[10px] font-bold uppercase tracking-widest text-red-300`}>Deficit</span>
                    <input type="number" step="0.1" value={energyDeficit}
                      onChange={e => setEnergyDeficit(parseFloat(e.target.value))}
                      className="w-12 text-sm font-bold text-white bg-transparent text-center outline-none"/>
                  </div>
                </div>
                <div className="space-y-2">
                  {[
                    { label: `Weight Training Days (${userData.trainingFreq})`, val: Math.round(userData.trainingTEE) },
                    { label: `Rest Days (${calculations.restDays})`,            val: Math.round(userData.restTEE) },
                  ].map(({ label, val }) => (
                    <div key={label} className={`flex justify-between items-center px-3 py-2 rounded-lg border ${bdr} ${innerBg}`}>
                      <span className={`text-xs ${muted}`}>{label}</span>
                      <span className="font-mono font-bold text-sm">{val}</span>
                    </div>
                  ))}
                  <div className={`flex justify-between items-center px-3 py-2 border-t ${bdr} mt-1`}>
                    <span className={`text-[10px] font-bold uppercase tracking-widest ${lbl}`}>Average TEE</span>
                    <span className="font-mono text-2xl font-bold text-[#DD3333]">{Math.round(userData.tee)}</span>
                  </div>
                </div>
              </div>

              {/* Calorie Intake Card */}
              <div className={`${cardBg} border ${bdr} rounded-2xl p-5`}>
                <p className={`text-[10px] font-bold uppercase tracking-widest mb-4 ${lbl}`}>Calorie Intake Targets</p>
                <div className="grid grid-cols-3 gap-3">
                  {[
                    { label: "Daily",   val: Math.round(calculations.dailyTarget),  color: txt },
                    { label: "Weekly",  val: Math.round(calculations.weeklyTarget), color: txt },
                    { label: "EA",      val: Math.round(calculations.ea),           color: "text-blue-400" },
                  ].map(({ label, val, color }) => (
                    <div key={label} className={`text-center p-4 rounded-xl border ${bdr} ${innerBg}`}>
                      <p className={`text-[10px] font-bold uppercase tracking-widest mb-2 ${lbl}`}>{label}</p>
                      <div className={`text-2xl font-bold font-mono ${color}`}>{val}</div>
                      <p className={`text-[10px] mt-1 ${muted}`}>kcal</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* MIDDLE ROW */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">

              {/* Controls */}
              <div className="lg:col-span-3 space-y-4">
                <div className={`${cardBg} border ${bdr} rounded-2xl p-5`}>
                  <p className={`text-[10px] font-bold uppercase tracking-widest mb-4 ${lbl}`}>Adjustments</p>
                  <div className="space-y-3">
                    {[
                      { label: "Keto Diet",      val: isKeto,        set: setIsKeto        },
                      { label: "Fat Adjustment", val: isFatAdjusted, set: setIsFatAdjusted },
                    ].map(({ label, val, set }) => (
                      <div key={label} className={`flex justify-between items-center px-3 py-2.5 rounded-lg border ${bdr} ${innerBg}`}>
                        <span className={`text-xs font-bold ${txt}`}>{label}</span>
                        <button onClick={() => set(!val)}
                          className={`w-8 h-4 rounded-full relative transition-colors ${val ? "bg-emerald-500" : isDarkMode ? "bg-white/10" : "bg-gray-300"}`}>
                          <div className={`absolute top-0.5 w-3 h-3 bg-white rounded-full shadow transition-all ${val ? "left-4" : "left-0.5"}`}/>
                        </button>
                      </div>
                    ))}
                    <div className={`flex justify-between items-center px-3 py-2.5 rounded-lg border ${bdr} ${innerBg}`}>
                      <span className={`text-[10px] font-bold uppercase tracking-widest ${lbl}`}>PSFM Mult.</span>
                      <input type="number" value={psfmMultiplier}
                        onChange={e => { const v = parseInt(e.target.value); if (!isNaN(v) && v > 0) setPsfmMultiplier(v); }}
                        className={`w-12 bg-transparent border-b ${bdr} text-center text-sm font-bold outline-none focus:border-[#DD3333] ${txt}`}/>
                    </div>
                  </div>
                </div>

                <div className={`${cardBg} border ${bdr} rounded-2xl p-5`}>
                  <p className={`text-[10px] font-bold uppercase tracking-widest mb-3 ${lbl}`}>Bulk / Cut</p>
                  <div className="space-y-2">
                    {[
                      { l: "Cut Daily",   v: calculations.cutMealDaily   },
                      { l: "Cut Weekly",  v: calculations.cutMealWeekly  },
                      { l: "Bulk Daily",  v: calculations.bulkMealDaily  },
                      { l: "Bulk Weekly", v: calculations.bulkMealWeekly },
                    ].map(({ l, v }, i) => (
                      <div key={l}>
                        {i === 2 && <div className={`border-t ${bdr} my-2`}/>}
                        <div className="flex justify-between items-center">
                          <span className={`text-xs ${muted}`}>{l}</span>
                          <span className="text-xs font-bold font-mono">{Math.round(v)}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Protein & Fat Table */}
              <div className={`lg:col-span-5 ${cardBg} border border-blue-500/30 rounded-2xl p-5 flex flex-col`}>
                <p className={`text-[10px] font-bold uppercase tracking-widest mb-4 text-blue-400`}>Protein & Fat Targets</p>
                <div className="flex-1 overflow-y-auto">
                  <div className={`grid grid-cols-4 text-[10px] font-bold uppercase tracking-widest mb-2 text-center border-b ${bdr} pb-2 ${lbl}`}>
                    <div className="text-left">Type</div>
                    <div>Daily</div><div>Weekly</div><div className="text-[#DD3333]">EA</div>
                  </div>
                  <div className="space-y-1 text-xs">
                    {[
                      { l: "Optimal Protein",    d: calculations.optimalProtein,    ea: calculations.tdEA, h: true },
                      { l: "Rest Day Protein",   d: calculations.restDayProtein,    ea: calculations.rdEA },
                      { l: "Concurrent Athlete", d: calculations.concurrentProtein, ea: null },
                      { l: "Obese Protein",      d: calculations.obeseProtein,      ea: null },
                      { l: "Obese Rest",         d: calculations.obeseRestProtein,  ea: null },
                      { l: "Vegetarian",         d: calculations.vegProtein,        ea: null },
                      { l: "Vegan",              d: calculations.veganProtein,      ea: null },
                      { l: "Vegan Rest",         d: calculations.veganRestProtein,  ea: null },
                    ].map((row, i) => (
                      <div key={i} className={`grid grid-cols-4 items-center text-center py-1.5 rounded ${row.h ? `${isDarkMode ? "bg-white/5" : "bg-gray-100"} font-bold ${txt}` : muted}`}>
                        <div className="text-left pl-2">{row.l}</div>
                        <div>{Math.round(row.d)}</div>
                        <div className={muted}>{Math.round(row.d * 7)}</div>
                        <div className="font-mono text-[#DD3333]">{row.ea ? Math.round(row.ea) : "—"}</div>
                      </div>
                    ))}
                    <div className={`border-t ${bdr} my-2`}/>
                    {[
                      { l: "Optimal Fat",  d: calculations.optimalFat       },
                      { l: "Near Maximal", d: calculations.nearMaxFat        },
                      { l: "Minimum Fat",  d: calculations.minFat            },
                      { l: "30% Fat",      d: calculations.thirtyPercentFat, h: true },
                    ].map((row, i) => (
                      <div key={i} className={`grid grid-cols-4 items-center text-center py-1.5 rounded ${row.h ? "text-blue-400 font-bold" : muted}`}>
                        <div className="text-left pl-2">{row.l}</div>
                        <div>{Math.round(row.d)}</div>
                        <div className={muted}>{Math.round(row.d * 7)}</div>
                        <div>—</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Target Breakdown */}
              <div className={`lg:col-span-4 ${cardBg} border ${bdr} rounded-2xl p-5 flex flex-col`}>
                <p className={`text-[10px] font-bold uppercase tracking-widest mb-4 ${lbl}`}>Target Breakdown</p>
                <div className="space-y-3 flex-1">
                  {[
                    { label: "Carbohydrates", val: Math.round(calculations.finalAverageCarbs), color: "text-emerald-400", bar: "bg-emerald-400" },
                    { label: "Protein",       val: Math.round(calculations.finalProtein),      color: "text-blue-400",    bar: "bg-blue-400"    },
                    { label: "Fat",           val: Math.round(calculations.finalAverageFat),   color: "text-amber-400",   bar: "bg-amber-400"   },
                  ].map(({ label, val, color, bar }) => (
                    <div key={label} className={`px-4 py-3 rounded-xl border ${bdr} ${innerBg} flex justify-between items-center`}>
                      <div className="flex items-center gap-2">
                        <div className={`w-2 h-2 rounded-sm ${bar}`}/>
                        <span className={`text-[10px] font-bold uppercase tracking-widest ${lbl}`}>{label}</span>
                      </div>
                      <div className={`font-mono font-bold text-xl ${color}`}>{val}<span className={`text-xs ml-1 ${muted}`}>g</span></div>
                    </div>
                  ))}
                  <div className={`border-t ${bdr} pt-3 mt-auto`}>
                    <div className="flex justify-between items-center mb-1">
                      <span className={`text-[10px] font-bold uppercase tracking-widest ${lbl}`}>Calorie Check</span>
                      <span className={`text-[10px] font-bold ${calculations.isCalorieCheckCorrect ? "text-emerald-400" : "text-[#DD3333]"}`}>
                        {calculations.isCalorieCheckCorrect ? "BALANCED" : "MISMATCH"}
                      </span>
                    </div>
                    <div className={`w-full ${isDarkMode ? "bg-white/10" : "bg-gray-200"} h-2 rounded-full overflow-hidden`}>
                      <div className={`h-full rounded-full ${calculations.isCalorieCheckCorrect ? "bg-emerald-400" : "bg-[#DD3333]"}`}
                        style={{ width: `${Math.min(100, (calculations.dailyCalorieCheck / calculations.dailyTarget) * 100)}%` }}/>
                    </div>
                    <div className={`flex justify-between mt-1 text-[10px] ${muted}`}>
                      <span>{Math.round(calculations.dailyCalorieCheck)} kcal</span>
                      <span>Target: {Math.round(calculations.dailyTarget)}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* ── DAILY MACRO STRATEGY TABLE ─────────────────────────────── */}
            <div className={`${cardBg} border ${bdr} rounded-2xl overflow-hidden`}>

              {/* Table header */}
              <div className={`px-5 py-4 border-b ${bdr} flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3`}>
                <div>
                  <div className="flex items-center gap-3">
                    <p className={`text-[10px] font-bold uppercase tracking-widest ${lbl}`}>Daily Macro Strategy</p>
                    {hasSavedOverride && !isEditingTargets && (
                      <span className="flex items-center gap-1 px-2 py-0.5 bg-emerald-900/30 border border-emerald-700/40 rounded-full text-[10px] font-bold text-emerald-400 uppercase tracking-wide">
                        <svg className="w-2.5 h-2.5" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd"/></svg>
                        Confirmed Override
                      </span>
                    )}
                  </div>
                  <p className={`text-[10px] mt-0.5 ${muted}`}>
                    Weekly Check:&nbsp;
                    <span className={Math.abs(calculations.weeklyCheck - calculations.weeklyTarget) < 50 ? "text-emerald-400 font-bold" : "text-[#DD3333]"}>
                      {Math.round(calculations.weeklyCheck)} kcal
                    </span>
                  </p>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  {hasSavedOverride && !isEditingTargets && (
                    <button
                      onClick={() => {
                        setHasSavedOverride(false);
                        setEditedTraining({ calories: Math.round(calculations.tdCals), protein: Math.round(calculations.tdPro), fat: Math.round(calculations.tdFat), carbs: Math.round(calculations.tdCarbs) });
                        setEditedRest({ calories: Math.round(calculations.rdCals), protein: Math.round(calculations.rdPro), fat: Math.round(calculations.rdFat), carbs: Math.round(calculations.rdCarbs) });
                      }}
                      className={`flex items-center gap-1.5 px-3 py-1.5 border ${bdr} ${innerBg} ${muted} hover:text-amber-400 hover:border-amber-600/40 rounded-lg text-xs font-bold transition-colors`}>
                      <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/></svg>
                      Reset to Calc
                    </button>
                  )}
                  <button onClick={() => { setShowHistory(!showHistory); if (!showHistory) fetchHistory(); }}
                    className={`flex items-center gap-1.5 px-3 py-1.5 border ${bdr} ${innerBg} ${muted} hover:${txt} rounded-lg text-xs font-bold transition-colors`}>
                    <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
                    History
                  </button>
                  <button
                    onClick={() => {
                      if (isEditingTargets) {
                        setHasSavedOverride(false);
                        setEditedTraining({ calories: Math.round(calculations.tdCals), protein: Math.round(calculations.tdPro), fat: Math.round(calculations.tdFat), carbs: Math.round(calculations.tdCarbs) });
                        setEditedRest({ calories: Math.round(calculations.rdCals), protein: Math.round(calculations.rdPro), fat: Math.round(calculations.rdFat), carbs: Math.round(calculations.rdCarbs) });
                        setNotes("");
                      }
                      setIsEditingTargets(!isEditingTargets);
                    }}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${isEditingTargets
                      ? `${isDarkMode ? "bg-white/10" : "bg-gray-200"} ${txt}`
                      : "bg-blue-500/10 border border-blue-500/30 text-blue-400 hover:bg-blue-500/20"}`}>
                    {isEditingTargets
                      ? <><svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12"/></svg>Cancel</>
                      : <><svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"/></svg>Edit Targets</>}
                  </button>
                </div>
              </div>

              {/* Edit mode banner */}
              {isEditingTargets && (
                <div className={`px-5 py-3 border-b ${bdr} flex items-center gap-2 bg-[#DD3333]/5`}>
                  <svg className="w-4 h-4 text-[#DD3333] shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"/></svg>
                  <p className={`text-[10px] text-[#DD3333] font-bold uppercase tracking-widest`}>
                    Edit mode active — click any value to override. Press <span className="underline">Confirm & Save</span> to persist.
                  </p>
                </div>
              )}

              {/* Table */}
              <div className="overflow-x-auto p-5">
                <table className="w-full text-sm text-center">
                  <thead className={`text-[10px] font-bold uppercase tracking-widest border-b ${bdr} pb-2 ${lbl}`}>
                    <tr>
                      <th className="pb-3 text-left">Day Type</th>
                      <th className="pb-3">Calories</th>
                      <th className="pb-3 text-blue-400">Protein</th>
                      <th className="pb-3 text-amber-400">Fat</th>
                      <th className="pb-3 text-emerald-400">Carbs</th>
                      <th className="pb-3">Kcal Check</th>
                      <th className="pb-3">EA</th>
                    </tr>
                  </thead>
                  <tbody className={`divide-y ${divL} text-xs font-mono`}>
                    {/* REST DAY */}
                    <tr className={`transition ${isDarkMode ? "hover:bg-white/5" : "hover:bg-gray-50"}`}>
                      <td className={`py-4 text-left font-sans font-bold text-[10px] uppercase tracking-widest ${lbl}`}>Rest Day</td>
                      {isEditingTargets ? (
                        <>
                          <td className="py-2"><EditCell isDarkMode={isDarkMode} value={editedRest.calories} onChange={v => setEditedRest(p => ({ ...p, calories: v }))}/></td>
                          <td className="py-2"><EditCell isDarkMode={isDarkMode} value={editedRest.protein}  onChange={v => setEditedRest(p => ({ ...p, protein: v }))}  color="text-blue-400"/></td>
                          <td className="py-2"><EditCell isDarkMode={isDarkMode} value={editedRest.fat}      onChange={v => setEditedRest(p => ({ ...p, fat: v }))}      color="text-amber-400"/></td>
                          <td className="py-2"><EditCell isDarkMode={isDarkMode} value={editedRest.carbs}    onChange={v => setEditedRest(p => ({ ...p, carbs: v }))}    color="text-emerald-400"/></td>
                        </>
                      ) : (
                        <>
                          <td className="font-bold">{editedRest.calories}</td>
                          <td className="text-blue-400">{editedRest.protein}</td>
                          <td className="text-amber-400">{editedRest.fat}</td>
                          <td className="text-emerald-400">{editedRest.carbs}</td>
                        </>
                      )}
                      <td className={muted}>{Math.round((editedRest.protein*4)+(editedRest.fat*9)+(editedRest.carbs*4))}</td>
                      <td className={muted}>{Math.round(calculations.rdEA)}</td>
                    </tr>

                    {/* TRAINING DAY */}
                    <tr className={`transition ${isDarkMode ? "bg-[#DD3333]/5 hover:bg-[#DD3333]/10" : "bg-red-50 hover:bg-red-100/50"}`}>
                      <td className="py-4 text-left font-sans font-bold text-[10px] uppercase tracking-widest text-[#DD3333]">Training Day</td>
                      {isEditingTargets ? (
                        <>
                          <td className="py-2"><EditCell isDarkMode={isDarkMode} value={editedTraining.calories} onChange={v => setEditedTraining(p => ({ ...p, calories: v }))}/></td>
                          <td className="py-2"><EditCell isDarkMode={isDarkMode} value={editedTraining.protein}  onChange={v => setEditedTraining(p => ({ ...p, protein: v }))}  color="text-blue-400"/></td>
                          <td className="py-2"><EditCell isDarkMode={isDarkMode} value={editedTraining.fat}      onChange={v => setEditedTraining(p => ({ ...p, fat: v }))}      color="text-amber-400"/></td>
                          <td className="py-2"><EditCell isDarkMode={isDarkMode} value={editedTraining.carbs}    onChange={v => setEditedTraining(p => ({ ...p, carbs: v }))}    color="text-emerald-400"/></td>
                        </>
                      ) : (
                        <>
                          <td className="font-bold">{editedTraining.calories}</td>
                          <td className="text-blue-400 font-bold">{editedTraining.protein}</td>
                          <td className="text-amber-400 font-bold">{editedTraining.fat}</td>
                          <td className="text-emerald-400 font-bold">{editedTraining.carbs}</td>
                        </>
                      )}
                      <td className={muted}>{Math.round((editedTraining.protein*4)+(editedTraining.fat*9)+(editedTraining.carbs*4))}</td>
                      <td className={muted}>{Math.round(calculations.tdEA)}</td>
                    </tr>

                    {/* AVERAGE */}
                    <tr className={`${isDarkMode ? "bg-[#0B1F35]/50" : "bg-gray-50"} ${muted} italic`}>
                      <td className="py-3 text-left font-sans text-[10px] uppercase tracking-widest">Average</td>
                      <td>{editedAvg.calories}</td>
                      <td>{editedAvg.protein}</td>
                      <td>{editedAvg.fat}</td>
                      <td>{editedAvg.carbs}</td>
                      <td>—</td>
                      <td>{Math.round(calculations.avgEA)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Save section */}
              {isEditingTargets && (
                <div className={`px-5 pb-5 space-y-3 border-t ${bdr} pt-4`}>
                  <div>
                    <p className={`text-[10px] font-bold uppercase tracking-widest mb-2 ${lbl}`}>
                      Notes / Reason for adjustment <span className={`font-normal normal-case ${muted}`}>(optional)</span>
                    </p>
                    <textarea value={notes} onChange={e => setNotes(e.target.value)} rows={2}
                      placeholder="e.g. Reduced carbs for cut phase, holiday adjustment…"
                      className={`w-full border rounded-xl px-4 py-3 text-sm placeholder-gray-600 outline-none focus:border-[#DD3333] transition-colors resize-none ${inBg}`}/>
                  </div>
                  {Math.abs((editedTraining.protein*4 + editedTraining.fat*9 + editedTraining.carbs*4) - editedTraining.calories) > 50 && (
                    <div className="flex items-center gap-2 px-4 py-3 bg-amber-900/20 border border-amber-700/40 rounded-xl">
                      <svg className="w-4 h-4 text-amber-400 shrink-0" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd"/></svg>
                      <span className="text-xs text-amber-300">
                        Training day macro calories ({Math.round(editedTraining.protein*4 + editedTraining.fat*9 + editedTraining.carbs*4)} kcal) don't match calorie target ({editedTraining.calories} kcal).
                      </span>
                    </div>
                  )}
                  <div className="flex justify-end">
                    <button onClick={handleSaveTargets} disabled={saveStatus === "saving"}
                      className={`flex items-center gap-2 px-8 py-2.5 rounded-xl font-bold text-sm transition-all ${
                        saveStatus === "saved"  ? "bg-emerald-600 text-white" :
                        saveStatus === "error"  ? "bg-amber-600 text-white" :
                        saveStatus === "saving" ? "bg-[#DD3333]/50 text-white/60 cursor-not-allowed" :
                        "bg-[#DD3333] hover:bg-red-600 text-white"
                      }`}>
                      {saveButtonLabel}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* History panel */}
            {showHistory && (
              <div className={`${cardBg} border ${bdr} rounded-2xl overflow-hidden`}>
                <div className={`flex justify-between items-center px-5 py-4 border-b ${bdr}`}>
                  <div>
                    <p className={`text-[10px] font-bold uppercase tracking-widest ${lbl}`}>Target History</p>
                    <p className={`text-[10px] mt-0.5 ${muted}`}>All previously saved macro targets for this client</p>
                  </div>
                  <button onClick={() => setShowHistory(false)} className={`${muted} hover:${txt} transition-colors`}>
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12"/></svg>
                  </button>
                </div>
                {savedHistory.length === 0 ? (
                  <div className={`p-8 text-center text-sm ${muted}`}>No saved targets yet. Save your first target above.</div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className={`w-full text-xs text-center divide-y ${divL}`}>
                      <thead className={`text-[10px] font-bold uppercase tracking-widest ${lbl} ${innerBg}`}>
                        <tr>
                          {["Saved At","Diet","Training Cal","Training P/F/C","Rest Cal","Rest P/F/C","Deficit","Notes"].map(h => (
                            <th key={h} className="px-4 py-3 text-left first:text-left">{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className={`divide-y ${divL}`}>
                        {savedHistory.map((h: any, i: number) => (
                          <tr key={i} className={`transition ${i === 0 ? "bg-[#DD3333]/5" : isDarkMode ? "hover:bg-white/5" : "hover:bg-gray-50"}`}>
                            <td className={`px-4 py-3 text-left font-mono ${muted}`}>
                              {i === 0 && <span className="text-[9px] text-[#DD3333] font-bold uppercase mr-1">Latest</span>}
                              {new Date(h.saved_at).toLocaleString("en-GB", { day:"2-digit", month:"short", year:"numeric", hour:"2-digit", minute:"2-digit" })}
                            </td>
                            <td className={`px-4 py-3 text-left ${txt}`}>{h.diet_type}</td>
                            <td className="px-4 py-3 font-bold">{h.training_calories}</td>
                            <td className="px-4 py-3">
                              <span className="text-blue-400">{h.training_protein}</span>
                              <span className={muted}> / </span>
                              <span className="text-amber-400">{h.training_fat}</span>
                              <span className={muted}> / </span>
                              <span className="text-emerald-400">{h.training_carbs}</span>
                            </td>
                            <td className={`px-4 py-3 ${muted}`}>{h.rest_calories}</td>
                            <td className="px-4 py-3">
                              <span className="text-blue-400">{h.rest_protein}</span>
                              <span className={muted}> / </span>
                              <span className="text-amber-400">{h.rest_fat}</span>
                              <span className={muted}> / </span>
                              <span className="text-emerald-400">{h.rest_carbs}</span>
                            </td>
                            <td className={`px-4 py-3 ${muted}`}>{h.energy_deficit}</td>
                            <td className={`px-4 py-3 text-left max-w-xs truncate ${muted}`}>{h.notes || "—"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* ══════════════════════════════════════════════════════════════════ */}
        {/* VIEW B: BREAKDOWN                                                 */}
        {/* ══════════════════════════════════════════════════════════════════ */}
        {activeTab === "breakdown" && (
          <div className="space-y-4">

            {/* Controls row */}
            <div className={`${cardBg} border ${bdr} rounded-2xl p-5 flex flex-col md:flex-row justify-between items-start md:items-center gap-4`}>
              {/* Morning/Evening toggle */}
              <div className={`flex ${innerBg} rounded-lg p-1 border ${bdr}`}>
                {(["Morning","Evening"] as const).map(t => (
                  <button key={t} onClick={() => setTrainingTime(t)}
                    className={`px-6 py-1.5 rounded-md text-xs font-bold uppercase tracking-wider transition-all ${trainingTime === t ? "bg-[#DD3333] text-white" : muted}`}>
                    {t}
                  </button>
                ))}
              </div>

              {/* Diet type + Fibre box */}
              <div className="flex flex-col md:flex-row items-start md:items-center gap-3">
                <div className="relative">
                  <select value={dietType} onChange={e => setDietType(e.target.value)}
                    className={`appearance-none border rounded-lg px-4 py-2.5 pr-8 text-sm font-bold outline-none focus:border-[#DD3333] cursor-pointer min-w-[220px] ${inBg}`}>
                    {Object.keys(MEAL_CONFIG).map(type => <option key={type} value={type}>{type}</option>)}
                  </select>
                  <div className={`absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-[10px] ${muted}`}>▼</div>
                </div>
                <div className={`border ${bdr} rounded-lg overflow-hidden text-xs`}>
                  <div className={`grid grid-cols-3 ${innerBg} ${lbl} text-[10px] font-bold uppercase tracking-widest p-2 text-center border-b ${bdr}`}>
                    <div/><div>Daily</div><div>Per Meal</div>
                  </div>
                  <div className={`grid grid-cols-3 p-2 text-center items-center ${cardBg}`}>
                    <div className={`font-bold text-left pl-1 ${txt}`}>Fibre</div>
                    <div className={muted}>38</div>
                    <div className={muted}>6</div>
                  </div>
                </div>
              </div>
            </div>

            {/* Training Day Table */}
            <div className={`${cardBg} border ${bdr} rounded-2xl overflow-hidden`}>
              <div className={`px-5 py-3 border-b ${bdr} flex justify-between items-center bg-[#DD3333]/5`}>
                <span className="text-[#DD3333] font-bold text-[10px] uppercase tracking-widest">
                  Training Days ({userData.trainingFreq}x)
                </span>
                <span className={`text-[10px] uppercase tracking-widest italic ${muted}`}>{trainingTime} Schedule</span>
              </div>
              <div className="p-5 overflow-x-auto">
                <table className="w-full text-sm text-center">
                  <thead className={`text-[10px] font-bold uppercase tracking-widest border-b ${bdr} ${lbl}`}>
                    <tr>
                      <th className="pb-3 text-left"/>
                      {meals.train.map((m: any, i: number) => <th key={i} className="pb-3 px-2">{m.name}</th>)}
                      <th className="pb-3 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className={`divide-y ${divL}`}>
                    {["Protein (g)", "Fat (g)", dietType === "Nutrition Keto" ? "Max Net Carbs" : "Carbohydrates (g)", "Kcal"].map((rowLabel, i) => (
                      <tr key={rowLabel} className={`transition ${i === 3
                        ? `${isDarkMode ? "bg-[#DD3333]/5" : "bg-red-50"} font-bold ${txt}`
                        : isDarkMode ? "hover:bg-white/5" : "hover:bg-gray-50"}`}>
                        <td className={`py-3 text-left font-bold text-[10px] uppercase tracking-widest ${i === 3 ? "text-[#DD3333]" : lbl}`}>{rowLabel}</td>
                        {meals.train.map((m: any, idx: number) => (
                          <td key={idx} className={`font-mono ${i===0?"text-blue-400":i===1?"text-amber-400":i===2?"text-emerald-400":""}`}>
                            {i===0?m.p:i===1?m.f:i===2?m.c:m.k}
                          </td>
                        ))}
                        <td className={`text-right font-mono font-bold ${i===0?"text-blue-400":i===1?"text-amber-400":i===2?"text-emerald-400":"text-[#DD3333]"}`}>
                          {i===0?editedTraining.protein:i===1?editedTraining.fat:i===2?(dietType==="Nutrition Keto"?40:editedTraining.carbs):editedTraining.calories}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Rest Day Table */}
            <div className={`${cardBg} border ${bdr} rounded-2xl overflow-hidden`}>
              <div className={`px-5 py-3 border-b ${bdr} flex justify-between items-center`}>
                <span className={`font-bold text-[10px] uppercase tracking-widest ${lbl}`}>
                  Rest Days ({calculations.restDays}x)
                </span>
              </div>
              <div className="p-5 overflow-x-auto">
                <table className="w-full text-sm text-center">
                  <thead className={`text-[10px] font-bold uppercase tracking-widest border-b ${bdr} ${lbl}`}>
                    <tr>
                      <th className="pb-3 text-left"/>
                      {meals.rest.map((m: any) => <th key={m.name} className="pb-3 px-2">{m.name}</th>)}
                      <th className="pb-3 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className={`divide-y ${divL}`}>
                    {["Protein (g)", "Kcal"].map((rowLabel, i) => (
                      <tr key={rowLabel} className={`transition ${i===1
                        ? `${isDarkMode?"bg-[#DD3333]/5":"bg-red-50"} font-bold ${txt}`
                        : isDarkMode?"hover:bg-white/5":"hover:bg-gray-50"}`}>
                        <td className={`py-3 text-left font-bold text-[10px] uppercase tracking-widest ${i===1?"text-[#DD3333]":lbl}`}>{rowLabel}</td>
                        {meals.rest.map((m: any) => (
                          <td key={m.name} className={`font-mono ${i===0?"text-blue-400":""}`}>{i===0?m.p:m.k}</td>
                        ))}
                        <td className={`text-right font-mono font-bold ${i===0?"text-blue-400":"text-[#DD3333]"}`}>
                          {i===0?editedRest.protein:editedRest.calories}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Info Cards */}
            <div className="grid grid-cols-1 gap-4">
              {[
                { title: "General Information", key: "general"     },
                { title: "Supplementation",      key: "supplements" },
              ].map(({ title, key }) => (
                <div key={key} className={`${cardBg} border ${bdr} rounded-2xl p-5`}>
                  <div className={`flex justify-between items-center mb-4 pb-3 border-b ${bdr}`}>
                    <p className={`text-[10px] font-bold uppercase tracking-widest ${lbl}`}>{title}</p>
                    <button className="bg-[#DD3333] hover:bg-red-600 text-white text-[10px] font-bold px-3 py-1.5 rounded-lg transition uppercase tracking-widest flex items-center gap-1.5">
                      <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"/></svg>
                      Edit
                    </button>
                  </div>
                  <ul className={`space-y-3 text-xs ${muted} leading-relaxed`}>
                    {currentText?.[key]?.map((line: string, i: number) => (
                      <li key={i} className="flex gap-2">
                        <span className="text-[#DD3333] shrink-0 font-bold">{i + 1}.</span>
                        <span>{line.replace(/^\d+\)\s*/, "")}</span>
                      </li>
                    )) || <li>No data available</li>}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}